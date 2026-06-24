// kitchen.js — Kitchen Display Screen
// Shows incoming orders in realtime
// Status flow: pending -> preparing -> ready -> served

(function () {
    'use strict';

    var ordersUnsub = null;
    var audioCtx = null;

    // Offline-first database wrapper
    function offlineDB(collection, operation, data) {
        return new Promise(function(resolve, reject) {
            if (window.OfflineDB && !window.OfflineDB.isOnline()) {
                // Use local IndexedDB when offline
                if (operation === 'get') {
                    window.OfflineDB.getAll(collection).then(resolve).catch(reject);
                } else if (operation === 'add') {
                    window.OfflineDB.add(collection, data).then(function(id) {
                        window.OfflineDB.addToSyncQueue({ collection: collection, type: 'add', data: data });
                        resolve(id);
                    }).catch(reject);
                } else if (operation === 'update') {
                    window.OfflineDB.update(collection, data).then(function() {
                        window.OfflineDB.addToSyncQueue({ collection: collection, type: 'update', data: data });
                        resolve();
                    }).catch(reject);
                } else if (operation === 'delete') {
                    window.OfflineDB.remove(collection, data.id).then(function() {
                        window.OfflineDB.addToSyncQueue({ collection: collection, type: 'delete', data: data });
                        resolve();
                    }).catch(reject);
                }
            } else {
                // Use Firebase when online
                var db = firebase.firestore();
                if (operation === 'get') {
                    db.collection(collection).get().then(function(snap) {
                        var results = [];
                        snap.forEach(function(doc) {
                            var d = doc.data();
                            d.id = doc.id;
                            results.push(d);
                        });
                        resolve(results);
                    }).catch(reject);
                } else if (operation === 'add') {
                    db.collection(collection).add(data).then(resolve).catch(reject);
                } else if (operation === 'update') {
                    db.collection(collection).doc(data.id).update(data).then(resolve).catch(reject);
                } else if (operation === 'delete') {
                    db.collection(collection).doc(data.id).delete().then(resolve).catch(reject);
                }
            }
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        if (POS_AUTH.getUserData()) {
            var role = POS_AUTH.getUserData().role;
            if (role !== 'kitchen' && role !== 'admin') {
                window.location.href = 'login.html';
                return;
            }
            initKitchen();
        } else {
            POS_AUTH.onAuthChange(function (user, userData) {
                if (user && userData) {
                    var r = userData.role;
                    if (r !== 'kitchen' && r !== 'admin') {
                        window.location.href = 'login.html';
                        return;
                    }
                    initKitchen();
                }
            });
            setTimeout(function () {
                if (!POS_AUTH.isLoggedIn()) window.location.href = 'login.html';
            }, 5000);
        }
    });

    function initKitchen() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n.en) : { orders: 'Orders', pending: 'Pending', preparing: 'Preparing', noOrders: 'No orders waiting', notes: 'Notes:', start: 'Start Preparing', ready: 'Mark Ready' };
        renderLayout(S);
        loadOrders();
        // New order sound
        window.addEventListener('click', function initAudio() {
            try {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) {}
            window.removeEventListener('click', initAudio);
        }, { once: true });
    }

    function renderLayout(S) {
        S = S || {};
        var content = document.getElementById('kitchenContent');
        if (!content) return;
        content.innerHTML =
            '<div class="kitchen-header-bar">' +
                '<h1 class="kitchen-title">' + (S.orders || 'Kitchen Orders') + '</h1>' +
                '<div class="kitchen-stats" id="kitchenStats">' +
                    '<span class="kitchen-stat pending" id="kitchenPendingCount">0 ' + (S.pending || 'Pending') + '</span>' +
                    '<span class="kitchen-stat preparing" id="kitchenPreparingCount">0 ' + (S.preparing || 'Preparing') + '</span>' +
                '</div>' +
                '<button class="kitchen-sound-toggle" id="kitchenSoundToggle" title="Toggle sound">🔔</button>' +
            '</div>' +
            '<div class="kitchen-grid" id="kitchenGrid">' +
                '<div class="kitchen-empty-state">' +
                    '<div class="kitchen-empty-icon">👨‍🍳</div>' +
                    '<p>' + (S.noOrders || 'No orders waiting. New orders appear here in realtime.') + '</p>' +
                '</div>' +
            '</div>';
    }

    function loadOrders() {
        if (ordersUnsub) ordersUnsub();
        
        // Use offline-first wrapper for orders
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            offlineDB('orders', 'get').then(function(orders) {
                var kitchenOrders = orders.filter(function(o) {
                    return o.status === 'pending' || o.status === 'preparing' || o.status === 'ready';
                });
                if (kitchenOrders.length > 0) {
                    playNewOrderSound();
                }
                renderOrders(kitchenOrders);
            }).catch(function(err) {
                console.warn('Kitchen orders error:', err.message);
            });
        } else {
            ordersUnsub = POS_ORDERS.subscribeKitchenOrders(function (orders, err) {
                if (err) {
                    console.warn('Kitchen orders error:', err.message);
                    return;
                }
                if (orders.length > 0) {
                    playNewOrderSound();
                }
                renderOrders(orders);
            });
        }
    }

    function playNewOrderSound() {
        if (!audioCtx) return;
        try {
            var oscillator = audioCtx.createOscillator();
            var gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
            oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
            oscillator.frequency.setValueAtTime(784.0, audioCtx.currentTime + 0.2);
            gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0, audioCtx.currentTime + 0.3);
            oscillator.start();
            oscillator.stop(audioCtx.currentTime + 0.3);
        } catch (e) {}
    }

    function renderOrders(orders) {
        var grid = document.getElementById('kitchenGrid');
        var pendingEl = document.getElementById('kitchenPendingCount');
        var preparingEl = document.getElementById('kitchenPreparingCount');
        if (!grid) return;

        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n.en) : { noOrders: 'No orders waiting', start: 'Start Preparing', ready: 'Mark Ready' };
        var pending = 0, preparing = 0;
        orders.forEach(function (o) { if (o.status === 'pending') pending++; if (o.status === 'preparing') preparing++; });
        if (pendingEl) pendingEl.textContent = pending + ' ' + (POS_ORDERS.STATUS_LABELS[lang]?.pending || POS_ORDERS.STATUS_LABELS.en.pending || 'Pending');
        if (preparingEl) preparingEl.textContent = preparing + ' ' + (POS_ORDERS.STATUS_LABELS[lang]?.preparing || POS_ORDERS.STATUS_LABELS.en.preparing || 'Preparing');

        if (orders.length === 0) {
            grid.innerHTML =
                '<div class="kitchen-empty-state">' +
                    '<div class="kitchen-empty-icon">👨‍🍳</div>' +
                    '<p>' + (S.noOrders || 'No orders waiting. New orders appear here in realtime.') + '</p>' +
                '</div>';
            return;
        }
        var html = '';
        orders.forEach(function (o) {
            var statusColor = POS_ORDERS.getStatusColor(o.status);
            var statusLabel = POS_ORDERS.getStatusLabel(o.status, lang);
            var itemsHtml = '';
            (o.items || []).forEach(function (item) {
                itemsHtml += '<div class="kitchen-item">' +
                    '<span class="kitchen-item-qty">' + (item.quantity || 1) + 'x</span>' +
                    '<span class="kitchen-item-name">' + (item['name_' + lang] || item.name_en || item.name || '—') + '</span>' +
                    (item.notes ? '<span class="kitchen-item-note">(' + item.notes + ')</span>' : '') +
                '</div>';
            });
            var notesHtml = o.notes ? '<div class="kitchen-notes">📝 ' + o.notes + '</div>' : '';
            var timeStr = formatOrderTime(o.createdAt);

            html += '<div class="kitchen-order-card status-' + o.status + '" data-order-id="' + o.id + '">' +
                '<div class="kitchen-card-top">' +
                    '<div class="kitchen-table-badge">Table ' + o.tableNumber + '</div>' +
                    '<div class="kitchen-time">' + timeStr + '</div>' +
                    '<div class="kitchen-order-id">#' + o.id.substring(0, 6) + '</div>' +
                '</div>' +
                '<div class="kitchen-items-list">' + itemsHtml + '</div>' +
                notesHtml +
                '<div class="kitchen-card-bottom">' +
                    '<span class="kitchen-status-badge" style="background:' + statusColor + '">' + statusLabel + '</span>' +
                    '<div class="kitchen-action-btns">' +
                        (o.status === 'pending'
                            ? '<button class="kitchen-action-btn start" data-action="next" data-id="' + o.id + '">' + (S.start || 'Start Preparing') + '</button>'
                            : '<button class="kitchen-action-btn next" data-action="next" data-id="' + o.id + '">' + (S.ready || 'Mark Ready') + '</button>'
                        ) +
                    '</div>' +
                '</div>' +
            '</div>';
        });
        grid.innerHTML = html;

        // Wire action buttons
        grid.querySelectorAll('.kitchen-action-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var orderId = this.getAttribute('data-id');
                var ud = POS_AUTH.getUserData();
                POS_ORDERS.nextStatus(orderId, ud ? ud.uid : null, ud ? ud.displayName || ud.email : '');
            });
        });
    }

    function formatOrderTime(ts) {
        if (!ts) return '—';
        var d;
        if (ts.toDate) d = ts.toDate();
        else if (ts.seconds) d = new Date(ts.seconds * 1000);
        else d = new Date(ts);
        var mins = Math.floor((Date.now() - d.getTime()) / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return mins + 'm ago';
        return Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm ago';
    }

    // Cleanup on page unload
    window.addEventListener('beforeunload', function () {
        if (ordersUnsub) ordersUnsub();
    });
})();
