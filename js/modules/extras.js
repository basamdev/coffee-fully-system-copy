// extras.js — Table Extras Module (Isolated)
// Adds extra charges ONLY to current table order, does NOT affect menu/cashier

(function () {
    'use strict';

    var EXTRAS_PRICES = {
        tea: 5000,
        water: 2000,
        serviceFee: 3000,
        tableFee: 7000
    };

    function getExtrasLabels() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n.en) : null;
        if (!S) {
            S = {
                extras: 'Extras', tea: 'Tea', water: 'Water', 
                serviceFee: 'Service Fee', tableFee: 'Table Fee',
                customItem: 'Custom Item', price: 'Price', add: 'Add', remove: 'Remove'
            };
        }
        return S;
    }

    function calculateExtrasTotal(extras) {
        if (!extras || !Array.isArray(extras)) return 0;
        return extras.reduce(function (sum, ex) { return sum + (parseFloat(ex.price) || 0); }, 0);
    }

    function addExtraToOrder(orderId, extra) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var extras = data.extras || [];
            extras.push({
                name: extra.name,
                price: parseFloat(extra.price) || 0
            });
            var newTotal = (data.totalPrice || 0) + (parseFloat(extra.price) || 0);
            return db.collection('orders').doc(orderId).update({
                extras: extras,
                totalPrice: newTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function () {
                if (window.POS_ORDERS && window.POS_ORDERS.orderCache[orderId]) {
                    window.POS_ORDERS.orderCache[orderId].extras = extras;
                    window.POS_ORDERS.orderCache[orderId].totalPrice = newTotal;
                }
                return { extras: extras, newTotal: newTotal };
            });
        });
    }

    function removeExtraFromOrder(orderId, extraIndex) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var extras = data.extras || [];
            if (extraIndex < 0 || extraIndex >= extras.length) throw new Error('Invalid extra index');
            var removedPrice = extras[extraIndex].price || 0;
            extras.splice(extraIndex, 1);
            var newTotal = (data.totalPrice || 0) - removedPrice;
            return db.collection('orders').doc(orderId).update({
                extras: extras,
                totalPrice: newTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function () {
                if (window.POS_ORDERS && window.POS_ORDERS.orderCache[orderId]) {
                    window.POS_ORDERS.orderCache[orderId].extras = extras;
                    window.POS_ORDERS.orderCache[orderId].totalPrice = newTotal;
                }
                return { extras: extras, newTotal: newTotal };
            });
        });
    }

    function updateOrderTotalWithExtras(orderId, baseTotal) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) return baseTotal;
            var data = doc.data();
            var extrasTotal = calculateExtrasTotal(data.extras);
            var newTotal = (data.totalPrice || baseTotal) + extrasTotal;
            return newTotal;
        });
    }

    function getOrderWithExtras(orderId, callback) {
        if (window.POS_ORDERS && window.POS_ORDERS.orderCache[orderId]) {
            callback(window.POS_ORDERS.orderCache[orderId]);
            return;
        }
        db.collection('orders').doc(orderId).get().then(function (doc) {
            if (doc.exists) {
                var data = doc.data();
                data.id = doc.id;
                callback(data);
            }
        }).catch(function (err) { callback(null); });
    }

    function showExtrasToast(msg) {
        var toast = document.createElement('div');
        toast.className = 'pos-toast show';
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(function() { toast.remove(); }, 3000);
    }

    window.openExtrasModal = function (orderId, tableNumber) {
        var modal = document.createElement('div');
        modal.id = 'extrasModal';
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:10000;';
        
        var html = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:28px;max-width:480px;width:90%;max-height:85vh;overflow-y:auto;">';
        html += '<h3 style="font-size:1.2rem;font-weight:800;color:var(--gold);margin-bottom:20px;">➕ Add Extras — Table ' + tableNumber + '</h3>';
        
        html += '<div style="margin-bottom:16px;"><strong style="color:var(--text-secondary);">Fixed Extras:</strong></div>';
        html += '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-bottom:20px;">';
        html += '<button class="extras-btn" data-name="Tea" data-price="' + EXTRAS_PRICES.tea + '" style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);cursor:pointer;font-size:0.9rem;">🍵 Tea <span style="color:var(--gold);font-weight:700;">' + EXTRAS_PRICES.tea.toLocaleString() + ' IQD</span></button>';
        html += '<button class="extras-btn" data-name="Water" data-price="' + EXTRAS_PRICES.water + '" style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);cursor:pointer;font-size:0.9rem;">💧 Water <span style="color:var(--gold);font-weight:700;">' + EXTRAS_PRICES.water.toLocaleString() + ' IQD</span></button>';
        html += '<button class="extras-btn" data-name="Service Fee" data-price="' + EXTRAS_PRICES.serviceFee + '" style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);cursor:pointer;font-size:0.9rem;">💰 Service Fee <span style="color:var(--gold);font-weight:700;">' + EXTRAS_PRICES.serviceFee.toLocaleString() + ' IQD</span></button>';
        html += '<button class="extras-btn" data-name="Table Fee" data-price="' + EXTRAS_PRICES.tableFee + '" style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);cursor:pointer;font-size:0.9rem;">🪑 Table Fee <span style="color:var(--gold);font-weight:700;">' + EXTRAS_PRICES.tableFee.toLocaleString() + ' IQD</span></button>';
        html += '</div>';
        
        html += '<div style="margin-bottom:16px;"><strong style="color:var(--text-secondary);">Custom Item:</strong></div>';
        html += '<div style="display:flex;gap:10px;margin-bottom:20px;">';
        html += '<input type="text" id="customExtraName" placeholder="Item name" style="flex:1;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);font-size:0.9rem;">';
        html += '<input type="number" id="customExtraPrice" placeholder="Price" min="0" style="width:100px;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);font-size:0.9rem;">';
        html += '</div>';
        
        html += '<div style="display:flex;gap:10px;margin-top:20px;"><button onclick="closeExtrasModal()" style="flex:1;height:44px;border-radius:10px;font-size:0.85rem;font-weight:700;cursor:pointer;background:var(--surface2);color:var(--text-muted);">Cancel</button><button onclick="addCustomExtra(\'' + orderId + '\')" style="flex:1;height:44px;border-radius:10px;font-size:0.85rem;font-weight:700;cursor:pointer;background:var(--gold);color:#000;">Add Custom</button></div>';
        
        html += '</div>';
        
        modal.innerHTML = html;
        document.body.appendChild(modal);
        
        modal.querySelectorAll('.extras-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                var name = this.getAttribute('data-name');
                var price = parseFloat(this.getAttribute('data-price'));
                addExtraToOrder(orderId, { name: name, price: price }).then(function() {
                    closeExtrasModal();
                    showExtrasToast('Added ' + name + ' to order');
                }).catch(function(err) { alert('Error: ' + err.message); });
            });
        });
        
        modal.addEventListener('click', function(e) {
            if (e.target === modal) closeExtrasModal();
        });
        
        var escHandler = function(e) { if (e.key === 'Escape') closeExtrasModal(); };
        setTimeout(function() { document.addEventListener('keydown', escHandler); }, 100);
        modal._escHandler = escHandler;
    }

    window.closeExtrasModal = function() {
        var modal = document.getElementById('extrasModal');
        if (modal) {
            if (modal._escHandler) document.removeEventListener('keydown', modal._escHandler);
            modal.remove();
        }
    }

    window.addCustomExtra = function(orderId) {
        var name = document.getElementById('customExtraName').value.trim();
        var price = parseFloat(document.getElementById('customExtraPrice').value) || 0;
        if (!name || price <= 0) { alert('Please enter valid name and price'); return; }
        addExtraToOrder(orderId, { name: name, price: price }).then(function() {
            closeExtrasModal();
            showExtrasToast('Added ' + name + ' to order');
        }).catch(function(err) { alert('Error: ' + err.message); });
    }

    window.removeExtra = function(orderId, extraIndex) {
        if (!confirm('Remove this extra item?')) return;
        removeExtraFromOrder(orderId, extraIndex).then(function() {
            showExtrasToast('Extra removed');
        }).catch(function(err) { alert('Error: ' + err.message); });
    }

    window.POS_EXTRAS = {
        EXTRAS_PRICES: EXTRAS_PRICES,
        calculateExtrasTotal: calculateExtrasTotal,
        addExtraToOrder: addExtraToOrder,
        removeExtraFromOrder: removeExtraFromOrder,
        getOrderWithExtras: getOrderWithExtras
    };

})();