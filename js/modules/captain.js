// captain.js — Captain Order Interface
// Captain selects table, adds items, sends order to kitchen + admin

(function () {
    'use strict';

    var selectedTable = null;
    var currentItems = [];
    var productsCache = [];
    var currentCategory = 'all';
    var tablesUnsub = null;
    var productsUnsub = null;
    var editingOrderId = null;
    var orderUnsub = null;
    var audioContext = null;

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
        // Wait for auth to be ready, then init
        if (POS_AUTH.getUserData()) {
            initCaptain();
        } else {
            POS_AUTH.onAuthChange(function (user, userData) {
                if (user && userData) {
                    var role = userData.role;
                    if (role !== 'captain' && role !== 'admin') {
                        window.location.href = 'login.html';
                        return;
                    }
                    initCaptain();
                }
            });
            // Timeout fallback
            setTimeout(function () {
                if (!POS_AUTH.isLoggedIn()) window.location.href = 'login.html';
            }, 5000);
        }
    });

    function initCaptain() {
        var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : {};
        renderLayout(S);
        loadProducts();
        loadTables();
        wireEvents();
        loadNotifications();
        
        // Init audio for notifications
        window.addEventListener('click', initAudio, { once: true });
    }

    function initAudio() {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {}
    }

    function playNotificationSound() {
        if (!audioContext) return;
        try {
            var oscillator = audioContext.createOscillator();
            var gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime);
            oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
            gainNode.gain.setValueAtTime(0, audioContext.currentTime + 0.2);
            oscillator.start();
            oscillator.stop(audioContext.currentTime + 0.2);
        } catch (e) {}
    }

    function renderLayout(S) {
        S = S || {};
        var content = document.getElementById('captainContent');
        if (!content) return;
        content.innerHTML =
            '<div class="captain-layout">' +
                '<div class="captain-tables-panel">' +
                    '<h2 class="captain-section-title">' + (S.tables || 'Tables') + '</h2>' +
                    '<div class="captain-tables-grid" id="captainTablesGrid"></div>' +
                '</div>' +
                '<div class="captain-order-panel">' +
                    '<div class="captain-table-info" id="captainTableInfo">' +
                        '<p class="captain-no-table">' + (S.selectTable || 'Select a table to start') + '</p>' +
                    '</div>' +
                    '<div class="captain-products-area" id="captainProductsArea">' +
                        '<div class="captain-category-bar" id="captainCatBar"></div>' +
                        '<div class="captain-products-grid" id="captainProductsGrid"></div>' +
                    '</div>' +
                    '<div class="captain-order-summary" id="captainOrderSummary">' +
                        '<h3>' + (S.currentOrder || 'Current Order') + '</h3>' +
                        '<div class="captain-order-items" id="captainOrderItems"></div>' +
                        '<div class="captain-order-total-row">' +
                            '<span>' + (S.total || 'Total') + '</span>' +
                            '<span class="captain-order-total" id="captainOrderTotal">0 IQD</span>' +
                        '</div>' +
                        '<div class="captain-notes-wrap">' +
                            '<textarea class="captain-notes" id="captainNotes" placeholder="' + (S.notes || 'Order notes...') + '"></textarea>' +
                        '</div>' +
'<button class="captain-send-btn" id="captainSendBtn" disabled>' + (S.sendOrder || '📤 Send Order') + '</button>' +
                        '<button class="captain-print-bill-btn" id="captainPrintBillBtn" style="display:none;">🧾 Print Bill</button>' +
                        '<button class="captain-request-bill-btn" id="captainBillRequestBtn">' + (S.requestBill || '🧾 Request Bill') + '</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
    }

    function loadProducts() {
        if (productsUnsub) productsUnsub();
        productsUnsub = db.collection('menuItems').where('available', '==', true).onSnapshot(
            function (snap) {
                productsCache = [];
                snap.forEach(function (doc) {
                    var d = doc.data();
                    d.id = doc.id;
                    if (d.category !== 'Water') productsCache.push(d);
                });
                renderCategoryBar();
                renderProducts();
            },
            function () {
                // Fallback: try once
                db.collection('menuItems').where('available', '==', true).get().then(function (snap) {
                    productsCache = [];
                    snap.forEach(function (doc) {
                        var d = doc.data();
                        d.id = doc.id;
                        if (d.category !== 'Water') productsCache.push(d);
                    });
                    renderCategoryBar();
                    renderProducts();
                });
            }
        );
    }

    function renderCategoryBar() {
        var bar = document.getElementById('captainCatBar');
        if (!bar) return;
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var html = '<button class="captain-cat-btn active" data-cat="all">All</button>';
        // Fetch all categories from collection to get multi-language names
        if (window.db) {
            db.collection('categories').orderBy('name').get().then(function(snap){
                snap.forEach(function(doc){
                    var cat=doc.data();
                    var catName=cat['name_'+lang]||cat.name_en||cat.name||'—';
                    var catKey=cat.name_en||cat.name;
                    html += '<button class="captain-cat-btn" data-cat="' + catKey + '">' + catName + '</button>';
                });
                bar.innerHTML=html;
                wireCategoryButtons();
            }).catch(function(){
                // Fallback if categories collection fails
                var cats = {};
                productsCache.forEach(function (p) { if (p.category) cats[p.category] = true; });
                Object.keys(cats).forEach(function(c){
                    html += '<button class="captain-cat-btn" data-cat="' + c + '">' + c + '</button>';
                });
                bar.innerHTML=html;
                wireCategoryButtons();
            });
        } else {
            // Fallback if db not available
            var cats = {};
            productsCache.forEach(function (p) { if (p.category) cats[p.category] = true; });
            Object.keys(cats).forEach(function(c){
                html += '<button class="captain-cat-btn" data-cat="' + c + '">' + c + '</button>';
            });
            bar.innerHTML=html;
            wireCategoryButtons();
        }
    }

    function wireCategoryButtons() {
        var bar = document.getElementById('captainCatBar');
        if (!bar) return;
        bar.querySelectorAll('.captain-cat-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                currentCategory = this.getAttribute('data-cat');
                bar.querySelectorAll('.captain-cat-btn').forEach(function (b) { b.classList.remove('active'); });
                this.classList.add('active');
                renderProducts();
            });
        });
    }

    function renderProducts() {
        var grid = document.getElementById('captainProductsGrid');
        if (!grid) return;
        var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { noItems: 'No items', noItemsYet: 'No items yet', noProds: 'No products' };
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var filtered = currentCategory === 'all' ? productsCache : productsCache.filter(function (p) { return p.category === currentCategory; });
        if (filtered.length === 0) { grid.innerHTML = '<div class="captain-empty">' + (S.noItemsYet || S.noItems || 'No items yet') + '</div>'; return; }
        var html = '';
        filtered.forEach(function (p) {
            var name = p['name_' + lang] || p.name_en || 'Unnamed';
            var img = p.image || '';
            html += '<div class="captain-product-card" data-id="' + p.id + '" data-name="' + name + '" data-price="' + (p.price || 0) + '" data-image="' + img + '">' +
                '<div class="captain-product-img">' + (img ? '<img src="' + img + '" alt="' + name + '" loading="lazy">' : '<span>☕</span>') + '</div>' +
                '<div class="captain-product-name">' + name + '</div>' +
                '<div class="captain-product-price">' + (p.price || 0).toLocaleString() + ' IQD</div>' +
            '</div>';
        });
        grid.innerHTML = html;
        grid.querySelectorAll('.captain-product-card').forEach(function (card) {
            card.addEventListener('click', function (e) {
                e.stopPropagation();
                e.preventDefault();
                if (!selectedTable) { showToast('Select a table first'); return; }
                addToOrder(this);
            });
        });
    }

    function addToOrder(card) {
        var id = card.getAttribute('data-id');
        var name = card.getAttribute('data-name');
        var price = parseFloat(card.getAttribute('data-price'));
        var image = card.getAttribute('data-image');
        
        // Validate data before adding
        if (!id || !name || isNaN(price)) {
            console.error('Invalid product data:', { id: id, name: name, price: price });
            return;
        }
        
        var existing = currentItems.find(function (i) { return i.productId === id; });
        if (existing) {
            existing.quantity++;
        } else {
            currentItems.push({ productId: id, name: name, name_ku: name, name_ar: name, name_en: name, price: price, quantity: 1, image: image, notes: '' });
        }
        renderOrderSummary();
    }

    function renderOrderSummary() {
        var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { noItemsAdded: 'No items added', total: 'Total', sendOrder: 'Send Order', updateOrder: 'Update Order', notes: 'Order notes...' };
        var container = document.getElementById('captainOrderItems');
        var totalEl = document.getElementById('captainOrderTotal');
        var sendBtn = document.getElementById('captainSendBtn');
        var billBtn = document.getElementById('captainBillRequestBtn');
        var printBtn = document.getElementById('captainPrintBillBtn');
        if (!container) return;
        if (currentItems.length === 0) {
            container.innerHTML = '<div class="captain-empty-order">' + (S.noItemsAdded || 'No items added') + '</div>';
            if (totalEl) totalEl.textContent = '0 IQD';
            if (sendBtn) {
                sendBtn.disabled = true;
                sendBtn.textContent = S.sendOrder || 'Send Order';
            }
            // Hide print button when no items, show request bill button
            if (printBtn) printBtn.style.display = 'none';
            if (billBtn) billBtn.style.display = 'block';
            return;
        }
        var html = '';
        var total = 0;
        currentItems.forEach(function (item, idx) {
            var sub = item.price * item.quantity;
            total += sub;
            html += '<div class="captain-order-item">' +
                '<div class="captain-item-left">' +
                    '<span class="captain-item-name">' + item.name + '</span>' +
                    '<span class="captain-item-price">' + item.price.toLocaleString() + ' x ' + item.quantity + '</span>' +
                '</div>' +
                '<div class="captain-item-right">' +
                    '<span class="captain-item-sub">' + sub.toLocaleString() + '</span>' +
                    '<div class="captain-qty-ctrl">' +
                        '<button class="captain-qty-btn minus" data-idx="' + idx + '">−</button>' +
                        '<span class="captain-qty-val">' + item.quantity + '</span>' +
                        '<button class="captain-qty-btn plus" data-idx="' + idx + '">+</button>' +
                    '</div>' +
                    '<button class="captain-remove-btn" data-idx="' + idx + '">✕</button>' +
                '</div>' +
            '</div>';
        });
        if (container) container.innerHTML = html;
        if (totalEl) totalEl.textContent = total.toLocaleString() + ' IQD';
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.textContent = editingOrderId ? (S.updateOrder || 'Update Order') : (S.sendOrder || 'Send Order');
        }
        // Show print button when items are ready, show request bill button
        if (printBtn) printBtn.style.display = 'block';
        if (billBtn) billBtn.style.display = 'block';
    }

    function loadTables() {
        POS_TABLES.initTables().catch(function () {});
        tablesUnsub = POS_TABLES.subscribe(function (tables) {
            renderTables(tables);
        });
    }

    function loadNotifications() {
        var notificationsUnsub = db.collection('notifications').where('read', '==', false).orderBy('timestamp', 'desc').onSnapshot(function(snap) {
            snap.docChanges().forEach(function(change) {
                if (change.type === 'added') {
                    var notif = change.doc.data();
                    var lang = localStorage.getItem('selectedLang') || 'ku';
                    var message = '';
                    
                    if (notif.type === 'order_ready') {
                        message = '🔵 Table ' + notif.tableNumber + ' - Order Ready';
                        if (window.POS_SOUND) window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.READY);
                    } else if (notif.type === 'bill_request') {
                        message = '� Table ' + notif.tableNumber + ' - داواکردنی حساب';
                        if (window.POS_SOUND) window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.BILL_REQUEST);
                        // Vibrate for bill notification
                        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
                    }
                    
                    if (message) {
                        showToast(message);
                        // Mark as read
                        change.doc.ref.update({ read: true });
                    }
                }
            });
        });
    }

    function renderTables(tables) {
        var grid = document.getElementById('captainTablesGrid');
        if (!grid) return;
        var html = '';
        var statusConf = POS_TABLES.STATUS;
        var lang = localStorage.getItem('selectedLang') || 'ku';
        tables.forEach(function (t) {
            var conf = POS_TABLES.getStatusConfig(t.status, lang);
            var num = t.numberInt || parseInt(t.number) || t.number;
            var isSelected = selectedTable === num;
            html += '<div class="captain-table-card status-' + t.status + (isSelected ? ' selected' : '') + '" data-table="' + num + '">' +
                '<div class="captain-table-num">' + num + '</div>' +
                '<div class="captain-table-status" style="color:' + conf.color + '">' + conf.label + '</div>' +
                '<div class="captain-table-time">' + POS_TABLES.getElapsedTime(t) + '</div>' +
                '<div class="captain-table-total">' + (t.currentOrderTotal ? t.currentOrderTotal.toLocaleString() + ' IQD' : '') + '</div>' +
            '</div>';
        });
        grid.innerHTML = html;
        grid.querySelectorAll('.captain-table-card').forEach(function (card) {
            card.addEventListener('click', function () {
                var num = parseInt(this.getAttribute('data-table'));
                selectTable(num);
            });
        });
    }

    function selectTable(num) {
        selectedTable = num;
        editingOrderId = null;
        currentItems = [];
        var table = POS_TABLES.getTable(num);
        var info = document.getElementById('captainTableInfo');
        var billBtn = document.getElementById('captainBillRequestBtn');
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n.en) : { bill: 'Bill Requested' };
        if (info) {
            var conf = POS_TABLES.getStatusConfig(table ? table.status : 'empty', lang);
            info.innerHTML =
                '<div class="captain-table-selected">' +
                    '<span class="captain-table-num-big">Table ' + num + '</span>' +
                    '<span class="captain-table-status-badge" style="background:' + conf.bg + ';color:' + (table && table.status === 'bill_requested' ? '#E65100' : conf.color) + '">' + (table && table.status === 'bill_requested' ? '🟠 ' + (S.bill || 'Bill Requested') : conf.label) + '</span>' +
                '</div>';
        }
        // Request Bill button is always visible on Captain page - no hiding (except for bill_requested status)
        if (billBtn) {
            if (table && table.status !== 'bill_requested') {
                billBtn.style.display = 'block';
            } else {
                billBtn.style.display = 'none';
            }
        }
        loadAllTableOrders(num);
    }

    window.requestBillForTable = function(tableNum) {
        // Check if table has active orders first
        db.collection('orders').where('tableNumber', '==', tableNum).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending']).get().then(function(snap) {
            if (snap.empty) {
                alert('This table has no active orders.');
                return;
            }
            
            if (!confirm('Request bill for Table ' + tableNum + '?')) return;
            
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var S = window.i18n ? (window.i18n[lang] || window.i18n.en) : { bill: 'Bill Requested' };
            var c = POS_TABLES.getStatusConfig('bill_requested', lang);
            POS_TABLES.requestBill(tableNum).then(function() {
                showToast('Bill requested for Table ' + tableNum);
                renderTables(POS_TABLES.getTables());
                var info = document.getElementById('captainTableInfo');
                if (info) {
                    info.innerHTML =
                        '<div class="captain-table-selected">' +
                            '<span class="captain-table-num-big">Table ' + tableNum + '</span>' +
                            '<span class="captain-table-status-badge" style="background:' + c.bg + ';color:#E65100">' + (S.bill || 'Bill Requested') + '</span>' +
                        '</div>';
                }
                // Create notification in Firestore for admin
                db.collection('notifications').add({
                    type: 'bill_request',
                    tableNumber: tableNum,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                    read: false
                }).catch(function(err) {
                    console.warn('Failed to create notification:', err);
                });

                // Play sound and vibrate for bill request (admin only)
                if (window.POS_SOUND) {
                    window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.BILL_REQUEST);
                }
                // Vibrate for bill notification
                if (navigator.vibrate) navigator.vibrate([200, 100, 200]);

                // Print the receipt automatically when bill is requested (same as normal receipt)
                window.captainPrintCurrentOrder(tableNum);
            }).catch(function(err) {
                alert('Error requesting bill: ' + err.message);
            });
        }).catch(function(err) {
            alert('Error checking orders: ' + err.message);
        });
    };

    function loadAllTableOrders(tableNum) {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        db.collection('orders').where('tableNumber', '==', tableNum).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending']).get().then(function(snap) {
            if (snap.empty) {
                renderOrderSummary();
                renderTables(POS_TABLES.getTables());
                return;
            }
            
            var orders = [];
            snap.forEach(function(doc) {
                orders.push(doc.data());
            });
            
            // Check if any orders are being prepared or ready - if so, prevent editing
            var hasPreparingOrReady = orders.some(function(o) { return o.status === 'preparing' || o.status === 'ready'; });
            if (hasPreparingOrReady) {
                showToast('Cannot edit orders - some items are already being prepared or are ready', true);
                currentItems = [];
                editingOrderId = null;
                renderOrderSummary();
                renderTables(POS_TABLES.getTables());
                return;
            }
            
            if (orders.length === 1) {
                loadExistingOrder(orders[0].id);
            } else {
                var combinedItems = [];
                orders.forEach(function(order) {
                    (order.items || []).forEach(function(item) {
                        var existingIdx = combinedItems.findIndex(function(i) { return i.productId === item.productId; });
                        if (existingIdx !== -1) {
                            combinedItems[existingIdx].quantity += item.quantity || 1;
                        } else {
                            combinedItems.push({
                                productId: item.productId || '',
                                name: item['name_' + lang] || item.name_en || item.name || '',
                                name_ku: item.name_ku || item.name || '',
                                name_ar: item.name_ar || item.name || '',
                                name_en: item.name_en || item.name || '',
                                price: item.price || 0,
                                quantity: item.quantity || 1,
                                notes: item.notes || '',
                                image: item.image || ''
                            });
                        }
                    });
                });
                currentItems = combinedItems;
                editingOrderId = null;
                renderOrderSummary();
                renderTables(POS_TABLES.getTables());
            }
        }).catch(function(err) {
            console.warn('Error loading table orders:', err);
            renderOrderSummary();
            renderTables(POS_TABLES.getTables());
        });
    }

    function loadExistingOrder(orderId) {
        if (orderUnsub) orderUnsub();
        orderUnsub = POS_ORDERS.subscribeOrder(orderId, function (order, err) {
            if (err) {
                console.warn('Error loading order:', err);
                renderOrderSummary();
                renderTables(POS_TABLES.getTables());
                return;
            }
            if (order) {
                // Check if order can be edited (only pending orders can be edited)
                if (order.status === 'preparing' || order.status === 'ready') {
                    showToast('Cannot edit order - it is already being prepared or is ready', true);
                    editingOrderId = null;
                    currentItems = [];
                    renderOrderSummary();
                    return;
                }
                editingOrderId = order.id;
                currentItems = (order.items || []).map(function (item) {
                    return {
                        productId: item.productId || '',
                        name: item['name_' + (localStorage.getItem('selectedLang') || 'ku')] || item.name_en || item.name || '',
                        name_ku: item.name_ku || item.name || '',
                        name_ar: item.name_ar || item.name || '',
                        name_en: item.name_en || item.name || '',
                        price: item.price || 0,
                        quantity: item.quantity || 1,
                        notes: item.notes || '',
                        image: item.image || ''
                    };
                });
                renderOrderSummary();
                renderTables(POS_TABLES.getTables());
            }
        });
    }

    function wireEvents() {
        var sendBtn = document.getElementById('captainSendBtn');
        if (sendBtn) {
            sendBtn.addEventListener('click', function () {
                if (!selectedTable || currentItems.length === 0) return;
                var notes = document.getElementById('captainNotes') ? document.getElementById('captainNotes').value.trim() : '';
                var ud = POS_AUTH.getUserData();
                
                // Auto-add service items when sending order
                db.collection('serviceItems').get().then(function(serviceSnap) {
                    var serviceItems = [];
                    if (!serviceSnap.empty) {
                        serviceSnap.forEach(function(doc) {
                            var item = doc.data();
                            item.id = doc.id;
                            serviceItems.push(item);
                        });
                    }
                    
                    var actionPromise = POS_ORDERS.getActiveOrderAndMerge(
                        selectedTable,
                        currentItems.map(function(i) {
                            return {
                                productId: i.productId || '',
                                name: i.name,
                                name_ku: i.name_ku || i.name || '',
                                name_ar: i.name_ar || i.name || '',
                                name_en: i.name_en || i.name || '',
                                price: i.price,
                                quantity: i.quantity,
                                notes: i.notes || '',
                                image: i.image || ''
                            };
                        }),
                        notes,
                        ud ? ud.uid : null,
                        ud ? ud.displayName || ud.email : '',
                        serviceItems // Pass service items to be added
                    ).then(function(result) {
                        playNotificationSound();
                        showToast('Order sent! Table ' + selectedTable + ' has a new order batch.');
                        // Keep order editable after sending - don't clear currentItems
                        // currentItems = [];
                        // editingOrderId = null;
                        if (document.getElementById('captainNotes')) document.getElementById('captainNotes').value = '';
                        renderOrderSummary();
                        renderTables(POS_TABLES.getTables());
                    });
                    actionPromise.catch(function (e) {
                        showToast('Error: ' + e.message);
                    });
                }).catch(function(err) {
                    // If service items fetch fails, still send order without them
                    var actionPromise = POS_ORDERS.getActiveOrderAndMerge(
                        selectedTable,
                        currentItems.map(function(i) {
                            return {
                                productId: i.productId || '',
                                name: i.name,
                                name_ku: i.name_ku || i.name || '',
                                name_ar: i.name_ar || i.name || '',
                                name_en: i.name_en || i.name || '',
                                price: i.price,
                                quantity: i.quantity,
                                notes: i.notes || '',
                                image: i.image || ''
                            };
                        }),
                        notes,
                        ud ? ud.uid : null,
                        ud ? ud.displayName || ud.email : ''
                    ).then(function(result) {
                        playNotificationSound();
                        showToast('Order sent! Table ' + selectedTable + ' has a new order batch.');
                        if (document.getElementById('captainNotes')) document.getElementById('captainNotes').value = '';
                        renderOrderSummary();
                        renderTables(POS_TABLES.getTables());
                    });
                    actionPromise.catch(function (e) {
                        showToast('Error: ' + e.message);
                    });
                });
            });
        }
        var printBtn = document.getElementById('captainPrintBillBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                if (!selectedTable) return;
                window.captainPrintCurrentOrder(selectedTable);
            });
        }
        var billBtn = document.getElementById('captainBillRequestBtn');
        if (billBtn) {
            billBtn.addEventListener('click', function() {
                if (!selectedTable) return;
                window.requestBillForTable(selectedTable);
            });
        }
    }

    function showToast(msg) {
        var existing = document.querySelectorAll('.pos-toast');
        existing.forEach(function (t) { t.remove(); });
        var toast = document.createElement('div');
        toast.className = 'pos-toast';
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(function () { toast.classList.add('show'); }, 10);
        setTimeout(function () { toast.classList.remove('show'); setTimeout(function () { toast.remove(); }, 300); }, 2500);
    }

    // Print current active orders for table (Captain can print before requesting bill)
    window.captainPrintCurrentOrder = function(tableNum) {
        if (!tableNum) return;
        
        // Fetch all active orders for this table
        db.collection('orders').where('tableNumber', '==', tableNum).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending']).get().then(function(snap) {
            var allOrders = [];
            
            if (snap.empty) {
                alert('No active orders found for Table ' + tableNum);
                return;
            }
            
            snap.forEach(function(doc) {
                var order = doc.data();
                order.id = doc.id;
                allOrders.push(order);
            });

            // Combine all items from all orders (same logic as admin print)
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var allItems = {};
            var grandTotal = 0;
            
            allOrders.forEach(function(order) {
                var orderTotal = (order.totalPrice || 0) + (order.extras || []).reduce(function(s, e) { return s + (e.price || 0); }, 0);\n                grandTotal += orderTotal;
                
                // Combine items by name
                (order.items || []).forEach(function(item) {
                    var name = item['name_' + lang] || item.name_en || item.name || '—';
                    var price = item.price || 0;
                    var qty = item.quantity || 1;
                    
                    if (!allItems[name]) {
                        allItems[name] = { name: name, price: price, qty: 0 };
                    }
                    allItems[name].qty += qty;
                });
                
                // Add extras
                (order.extras || []).forEach(function(ex) {
                    var name = ex.name || 'Extra';
                    if (!allItems[name]) {
                        allItems[name] = { name: name, price: ex.price || 0, qty: 0, isExtra: true };
                    }
                    allItems[name].qty += 1;
                });
            });

            // Render professional receipt (same format as admin print)
            var itemsHtml = '';
            var total = 0;
            Object.keys(allItems).forEach(function(key) {
                var item = allItems[key];
                var sub = item.price * item.qty;
                total += sub;
                itemsHtml += '<tr><td style="vertical-align:middle;padding:8px 0;">' + item.qty + 'x ' + item.name + '</td><td style="text-align:right;padding:8px 0;border-bottom:1px dashed #e0e0e0;">' + sub.toLocaleString() + ' IQD</td></tr>';
            });

            var now = new Date();
            var dateStr = now.toLocaleDateString();
            var timeStr = now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

            var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Receipt</title>' +
                '<style>@page { margin: 0; size: 80mm auto; }*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Segoe UI",Arial,sans-serif;background:#f5f5f5;color:#000;padding:20px;font-size:14px}.rec{max-width:85mm;margin:0 auto;background:#fff;padding:24px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1)}.rec-header{text-align:center;margin-bottom:20px}.rec-logo{width:50px;height:50px;border-radius:50%;margin:0 auto 12px;background:linear-gradient(135deg,#D4AF37,#B8910C);display:flex;align-items:center;justify-content:center;font-size:24px;}.rec h1{font-size:1.3rem;font-weight:800;margin-bottom:4px;color:#1a1a2e}.rec .subtitle{font-size:0.75rem;color:#666;margin-bottom:8px}.rec-divider{height:2px;background:linear-gradient(90deg,transparent,#D4AF37,transparent);margin:16px 0}.rec-info{display:flex;justify-content:space-between;font-size:0.75rem;color:#444;margin-bottom:8px}.rec-info span{font-weight:600;color:#1a1a2e}.rec-items{margin:16px 0;font-size:0.85rem}.rec-item{padding:6px 0;border-bottom:1px dashed #e0e0e0}.rec-total{display:flex;justify-content:space-between;padding:12px 0;border-top:2px solid #D4AF37;border-bottom:2px solid #D4AF37;font-weight:800;font-size:1.1rem;margin-top:16px;color:#1a1a2e}.rec-footer{text-align:center;margin-top:20px;font-size:0.7rem;color:#666}.rec-footer p{margin:4px 0}</style></head><body>' +
                '<div class="rec">' +
                '<div class="rec-header"><div class="rec-logo">☕</div><h1>Sam Dev</h1><p class="subtitle">Premium Coffee House</p><p style="font-size:0.75rem;color:#666;">07506454656</p></div>' +
                '<div class="rec-divider"></div>' +
                '<div class="rec-info"><span>Table:</span><strong>' + tableNum + '</span></div>' +
                '<div class="rec-info"><span>Date:</span><span>' + dateStr + '</span></div>' +
                '<div class="rec-info"><span>Time:</span><span>' + timeStr + '</span></div>' +
                '<div class="rec-divider"></div>' +
                '<table style="width:100%;border-collapse:collapse;"><tbody>' + itemsHtml + '</tbody></table>' +
                '<div class="rec-total"><span>TOTAL</span><span>' + total.toLocaleString() + ' IQD</span></div>' +
                '<div class="rec-footer">' +
                '<p>Thank you for dining with us!</p>' +
                '<p>We hope to see you again soon.</p>' +
                '<p style="margin-top:12px;color:#D4AF37;font-weight:700;">www.alicoffee.com</p>' +
                '</div></div></body></html>';
            
            var w = window.open('', '_blank', 'width=420,height=750');
            w.document.write(html);
            w.document.close();
            w.focus();
            w.print();
            w.close();
            
            showToast('Receipt printed for Table ' + tableNum);
        }).catch(function(err) {
            alert('Error loading orders: ' + err.message);
        });
    };

    // Cleanup
    window.addEventListener('beforeunload', function () {
        if (orderUnsub) orderUnsub();
    });
})();
