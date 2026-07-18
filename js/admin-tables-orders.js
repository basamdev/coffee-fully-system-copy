// admin-tables-orders.js — Table Orders Management (consolidated view)
// Provides: Tables management, Orders monitor, Consolidated order modal with inline edit

(function() {
    'use strict';

    // Track currently selected table for keyboard shortcuts
    var currentSelectedTable = null;

    // Load dashboard table grid (called by admin-patch.js)
    window.loadDashboardTableGrid = function() {
        var grid = document.getElementById('dashboardTableGrid');
        if (!grid) return;
        POS_TABLES.subscribe(function(tables) {
            var html = '';
            var iconUrl = 'https://cdn-icons-png.flaticon.com/128/1663/1663945.png';
            var lang = localStorage.getItem('selectedLang') || 'ku';
            tables.forEach(function(t) {
                var num = t.numberInt || parseInt(t.number) || t.number;
                var conf = POS_TABLES.getStatusConfig(t.status, lang);
                html += '<div class="visual-table status-' + t.status + '" data-table="' + num + '">' +
                    '<div class="visual-table-top">' +
                        '<span class="visual-table-num">' + num + '</span>' +
                        '<span class="visual-table-status-dot" style="background:' + conf.color + '"></span>' +
                    '</div>' +
                    '<div class="visual-table-body">' +
                        '<img class="visual-table-icon" src="' + iconUrl + '" alt="table" style="width:28px;height:28px;object-fit:contain;opacity:0.7">' +
                    '</div>' +
                    '<div class="visual-table-info">' +
                        '<span class="visual-table-label" style="color:' + conf.color + ';font-size:0.9em;">' + conf.label + '</span>' +
                        '<span class="visual-table-total" style="font-size:0.8em;">' + (t.currentOrderTotal ? t.currentOrderTotal.toLocaleString() : '') + '</span>' +
                    '</div>' +
                '</div>';
            });
            grid.innerHTML = html;

            // Make table cards clickable to open order modal
            grid.querySelectorAll('.visual-table').forEach(function (card) {
                card.addEventListener('click', function (e) {
                    var num = parseInt(this.getAttribute('data-table'));
                    viewTableOrders(num);
                });
                card.style.cursor = 'pointer';
            });
        });
    };

    // Load Tables Management section (handled by admin-upgrade.js)
    // window.loadTableManagement is defined in admin-upgrade.js
    // window.renderVisualTables is defined in admin-upgrade.js

    // View consolidated orders for a table
    window.viewTableOrders = function(tableNum) {
        currentSelectedTable = tableNum; // Track selected table for keyboard shortcuts
        var lang = localStorage.getItem('selectedLang') || 'ku';

        // Get table status first to determine if reset button should be shown
        db.collection('tables').where('number', '==', Number(tableNum)).get().then(function(tableSnap) {
            var tableStatus = 'available';
            if (!tableSnap.empty) {
                tableStatus = tableSnap.docs[0].data().status || 'available';
            }

            // Fetch all active orders for this table (excluding completed)
            return db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
                return { snap: snap, tableStatus: tableStatus };
            });
        }).then(function(result) {
            var snap = result.snap;
            var tableStatus = result.tableStatus;
            var docs = snap.docs;
            
            // Allow adding items to available tables
            var allOrders = [];
            if (docs.length > 0) {
                allOrders = docs.map(function(doc) {
                    var o = doc.data();
                    o.id = doc.id;
                    return o;
                });
            }

            // Combine all items across orders
            var allItems = {};
            var grandTotal = 0;

            allOrders.forEach(function(order) {
                // Combine items by name
                (order.items || []).forEach(function(item) {
                    var name = item['name_' + lang] || item['name_ku'] || item['name_ar'] || item['name_en'] || item.name || '—';
                    var price = item.price || 0;
                    var qty = item.quantity || 1;
                    var image = item.image || '';
                    
                    if (!allItems[name]) {
                        allItems[name] = { name: name, price: price, qty: 0, image: image };
                    }
                    allItems[name].qty += qty;
                });

                // Add extras
                (order.extras || []).forEach(function(ex) {
                    var name = ex['name_' + lang] || ex['name_ku'] || ex['name_ar'] || ex['name_en'] || ex.name || 'Extra';
                    if (!allItems[name]) {
                        allItems[name] = { name: name, price: ex.price || 0, qty: 0, image: '', isExtra: true, isService: ex.isService || false, serviceId: ex.serviceId || null };
                    }
                    // Add quantity for all extras including service items
                    allItems[name].qty += (ex.quantity || 1);
                });
            });

            // Calculate grand total correctly - avoid double counting
            // Calculate from items and extras separately to ensure accuracy
            allOrders.forEach(function(order) {
                // Add items total
                (order.items || []).forEach(function(item) {
                    grandTotal += ((item.price || 0) * (item.quantity || 1));
                });
                // Add extras total (service items)
                (order.extras || []).forEach(function(ex) {
                    grandTotal += ((ex.price || 0) * (ex.quantity || 1));
                });
            });

            // Build modal HTML
            var itemsHtml = '';
            Object.keys(allItems).forEach(function(key) {
                var item = allItems[key];
                var subtotal = item.price * item.qty;
                var imageHtml = item.image 
                    ? '<img src="' + item.image + '" alt="' + item.name + '" class="item-thumb" style="width:32px;height:32px;border-radius:6px;object-fit:cover;border:2px solid rgba(212,175,55,0.25);">' 
                    : '<div class="item-thumb-placeholder" style="width:32px;height:32px;border-radius:6px;background:linear-gradient(135deg,rgba(212,175,55,0.15),rgba(212,175,55,0.05));display:flex;align-items:center;justify-content:center;font-size:1rem;border:2px solid rgba(212,175,55,0.25);">☕</div>';
                
                // Check if item is service (no quantity control) or tea/water (has quantity control)
                // Only the actual "Service" item should have no quantity - tea and water should have quantity
                var isServiceOnly = item.name && item.name.toLowerCase() === 'service';
                
                var actionControls = '';
                var qtyDisplay = '';
                if (isServiceOnly) {
                    // Service only: delete button, no quantity display
                    actionControls = '<button class="btn-sm btn-danger" onclick="deleteConsolidatedItem(' + tableNum + ', \'' + item.name.replace(/'/g, "\\'") + '\')" style="padding:5px 10px;background:linear-gradient(135deg,#C62828,#B71C1C);color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:600;font-size:0.7rem;transition:all 0.2s;box-shadow:0 3px 10px rgba(198,40,40,0.35);">🗑️ Delete</button>';
                    qtyDisplay = '<span class="item-subtotal" style="font-weight:800;color:#fff;font-size:0.9rem;">' + subtotal.toLocaleString() + '</span>';
                } else {
                    // Tea/water/regular items: quantity control + delete button
                    actionControls = '<div class="quantity-control" style="display:flex;align-items:center;gap:2px;background:rgba(255,255,255,0.06);padding:2px;border-radius:6px;border:1px solid rgba(212,175,55,0.2);">' +
                        '<input type="number" id="qty-input-' + item.name.replace(/'/g, "\\'").replace(/ /g, "_") + '" value="' + item.qty + '" min="1" style="width:50px;height:28px;background:rgba(0,0,0,0.3);border:1px solid rgba(212,175,55,0.3);color:#fff;border-radius:6px;padding:0 6px;text-align:center;font-weight:700;font-size:0.9rem;" onchange="updateItemQuantity(' + tableNum + ', \'' + item.name.replace(/'/g, "\\'") + '\', ' + item.price + ', this.value)">' +
                    '</div>' +
                    '<button class="btn-sm btn-danger" onclick="deleteConsolidatedItem(' + tableNum + ', \'' + item.name.replace(/'/g, "\\'") + '\')" style="padding:5px 10px;background:linear-gradient(135deg,#C62828,#B71C1C);color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:600;font-size:0.7rem;transition:all 0.2s;box-shadow:0 3px 10px rgba(198,40,40,0.35);">🗑️ Delete</button>';
                    qtyDisplay = '<span class="item-qty" style="font-weight:800;color:#D4AF37;font-size:0.9rem;">' + item.qty + 'x</span>' +
                        '<span style="color:rgba(212,175,55,0.5);font-size:0.7rem;">|</span>' +
                        '<span class="item-subtotal" style="font-weight:800;color:#fff;font-size:0.9rem;">' + subtotal.toLocaleString() + '</span>';
                }
                
                itemsHtml += '<div class="consolidated-item" style="display:flex;justify-content:space-between;align-items:center;padding:10px;background:linear-gradient(135deg,rgba(35,35,35,0.9),rgba(25,25,25,0.95);border-radius:10px;border:1px solid rgba(212,175,55,0.2);flex-wrap:wrap;gap:10px;transition:all 0.3s ease;box-shadow:0 3px 10px rgba(0,0,0,0.3);">' +
                    '<div class="item-left" style="display:flex;align-items:center;gap:10px;flex:1;min-width:140px;">' +
                        imageHtml +
                        '<div class="item-info">' +
                            '<div class="item-name" style="font-weight:700;color:#fff;font-size:0.85rem;margin-bottom:1px;">' + item.name + '</div>' +
                            '<div class="item-price" style="color:#D4AF37;font-size:0.75rem;font-weight:600;">' + item.price.toLocaleString() + ' IQD</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="item-right" style="display:flex;align-items:center;gap:10px;">' +
                        '<div style="display:flex;align-items:center;gap:4px;padding:4px 10px;background:rgba(212,175,55,0.12);border-radius:6px;border:1px solid rgba(212,175,55,0.25);">' +
                            qtyDisplay +
                        '</div>' +
                    '</div>' +
                    '<div class="item-actions" style="display:flex;flex-wrap:wrap;gap:6px;width:100%;margin-top:8px;padding-top:8px;border-top:1px solid rgba(212,175,55,0.15);">' +
                        actionControls +
                    '</div>' +
                '</div>';
            });

            var modalHtml = 
                '<div class="modal-overlay active" id="allTableOrdersModal" style="position:fixed;inset:0;background:rgba(0,0,0,0.5);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;">' +
                    '<div class="modal table-orders-modal" style="background:linear-gradient(180deg,#1e1e1e 0%,#151515 100%);border:2px solid rgba(212,175,55,0.3);border-radius:16px;max-width:500px;width:100%;max-height:85vh;overflow:hidden;position:relative;box-shadow:0 25px 70px rgba(0,0,0,0.5),0 0 0 1px rgba(212,175,55,0.15);">' +
                        '<div class="modal-content" style="padding:0;display:flex;flex-direction:column;height:100%;max-height:85vh;">' +
                            '<div class="table-orders-header" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:linear-gradient(135deg,rgba(212,175,55,0.1),rgba(212,175,55,0.03);border-bottom:2px solid rgba(212,175,55,0.2);flex-shrink:0;">' +
                                '<div class="table-orders-title">' +
                                    '<div style="display:flex;align-items:center;gap:8px;">' +
                                        '<div style="width:36px;height:36px;background:linear-gradient(135deg,#D4AF37,#B8910C);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:1.2rem;box-shadow:0 4px 12px rgba(212,175,55,0.35);">🪑</div>' +
                                        '<div>' +
                                            '<h3 style="margin:0;font-size:1.1rem;color:#fff;font-weight:800;letter-spacing:-0.5px;">Table ' + tableNum + '</h3>' +
                                        '</div>' +
                                    '</div>' +
                                '</div>' +
                                '<button class="modal-close-btn" onclick="closeAllTableOrdersModal()" style="background:rgba(198,40,40,0.8);border:none;color:#fff;font-size:1.1rem;cursor:pointer;padding:6px;border-radius:6px;transition:all 0.2s;width:32px;height:32px;display:flex;align-items:center;justify-content:center;">✕</button>' +
                            '</div>' +
                            '<div class="table-orders-content" style="flex:1;overflow-y:auto;padding:10px 14px;padding-bottom:20px;min-height:0;">' +
                                '<div id="consolidatedItemsList" class="consolidated-items-list" style="display:flex;flex-direction:column;gap:8px;">' +
                                    (itemsHtml || '<div style="padding:20px 14px;color:rgba(255,255,255,0.5);text-align:center;font-size:0.85rem;border:2px dashed rgba(212,175,55,0.25);border-radius:10px;">No items in order</div>') +
                                '</div>' +
                            '</div>' +
                            '<div class="table-orders-footer" style="padding:20px 14px;background:linear-gradient(180deg,rgba(212,175,55,0.06),transparent);border-top:2px solid rgba(212,175,55,0.2);flex-shrink:0;position:sticky;bottom:0;">' +
                                '<div class="table-orders-total" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:linear-gradient(135deg,rgba(212,175,55,0.15),rgba(212,175,55,0.06);border-radius:10px;border:1px solid rgba(212,175,55,0.25);margin-bottom:16px;">' +
                                    '<span style="color:rgba(255,255,255,0.8);font-size:0.9rem;font-weight:600;">Total</span>' +
                                    '<strong style="color:#D4AF37;font-size:1.2rem;font-weight:800;">' + grandTotal.toLocaleString() + ' IQD</strong>' +
                                '</div>' +
                                '<div class="table-orders-actions" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px;">' +
                                    '<button class="btn-primary" onclick="openAddItemsModal(' + tableNum + ')" style="padding:16px 20px;background:linear-gradient(135deg,#10B981,#059669);color:#fff;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:0.85rem;transition:all 0.3s;box-shadow:0 4px 14px rgba(16,185,129,0.35);">➕ Add Items</button>' +
                                    (allOrders.length > 0 ? '<button class="btn-primary" onclick="printTableBill(' + tableNum + ')" style="padding:16px 20px;background:linear-gradient(135deg,#D4AF37,#B8910C);color:#000;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:0.85rem;transition:all 0.3s;box-shadow:0 4px 14px rgba(212,175,55,0.35);">🖨️ Print</button>' : '') +
                                    (allOrders.length > 0 ? '<button class="btn-primary" onclick="openServiceModal(' + tableNum + ')" style="padding:16px 20px;background:linear-gradient(135deg,#6366F1,#4F46E5);color:#fff;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:0.85rem;transition:all 0.3s;box-shadow:0 4px 14px rgba(99,102,241,0.35);">🍵 Service</button>' : '') +
                                    (allOrders.length > 0 ? '<button class="btn-success" onclick="payAndCloseTable(' + tableNum + ')" style="padding:16px 20px;background:linear-gradient(135deg,#2E7D32,#1B5E20);color:#fff;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:0.85rem;transition:all 0.3s;box-shadow:0 4px 14px rgba(46,125,50,0.35);">💰 Pay</button>' : '') +
                                    (tableStatus === 'bill_ready' ? '<button class="btn-danger" onclick="resetTable(' + tableNum + ')" style="padding:16px 20px;background:linear-gradient(135deg,#C62828,#B71C1C);color:#fff;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:0.85rem;transition:all 0.3s;box-shadow:0 4px 14px rgba(198,40,40,0.35);">🔄 Reset</button>' : '') +
                                '</div>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            // Remove existing modal if any
            var existingModal = document.getElementById('allTableOrdersModal');
            if (existingModal) existingModal.remove();

            // Add modal to body
            document.body.insertAdjacentHTML('beforeend', modalHtml);
        }).catch(function(err) {
            alert('Error loading orders: ' + err.message);
        });
    };

    window.closeAllTableOrdersModal = function() {
        var modal = document.getElementById('allTableOrdersModal');
        if (modal) modal.remove();
    };

    // Increase item quantity
    window.increaseItemQuantity = function(tableNum, itemName, price) {
        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }
            var order = snap.docs[0].data();
            var lang = localStorage.getItem('selectedLang') || 'ku';
            order.id = snap.docs[0].id;

            // Check if item is in extras (including service items like Tea, Water)
            var extra = (order.extras || []).find(function(e) {
                var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                return name === itemName;
            });

            if (extra) {
                // Handle extras (including service items) - increase quantity
                var newExtras = order.extras.map(function(e) {
                    var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                    if (name === itemName) {
                        return Object.assign({}, e, { quantity: (e.quantity || 1) + 1 });
                    }
                    return e;
                });

                var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = newExtras.reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(order.id).update({
                    extras: newExtras,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            }

            // Check if item is in regular items
            var foundItem = order.items.find(function(i) {
                var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                return name === itemName;
            });

            if (foundItem) {
                var newItems = order.items.map(function(i) {
                    var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                    if (name === itemName) {
                        return Object.assign({}, i, { quantity: (i.quantity || 1) + 1 });
                    }
                    return i;
                });

                var newTotal = newItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = (order.extras || []).reduce(function(sum, e) { return sum + (e.price || 0); }, 0);

                return db.collection('orders').doc(order.id).update({
                    items: newItems,
                    totalPrice: newTotal + extrasTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            } else {
                alert('Item not found in order');
            }
        }).catch(function(err) {
            alert('Error updating quantity: ' + err.message);
        });
    };

    // Update item quantity directly from number input
    window.updateItemQuantity = function(tableNum, itemName, price, newQty) {
        newQty = parseInt(newQty);
        if (isNaN(newQty) || newQty < 1) {
            alert('Quantity must be at least 1');
            return;
        }
        
        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }
            var order = snap.docs[0].data();
            var lang = localStorage.getItem('selectedLang') || 'ku';
            order.id = snap.docs[0].id;

            // Check if item is in extras (including service items like Tea, Water)
            var extra = (order.extras || []).find(function(e) {
                var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                return name === itemName;
            });

            if (extra) {
                // Handle extras (including service items) - update quantity
                var newExtras = order.extras.map(function(e) {
                    var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                    if (name === itemName) {
                        return Object.assign({}, e, { quantity: newQty });
                    }
                    return e;
                });

                var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = newExtras.reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(order.id).update({
                    extras: newExtras,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            }

            // Check if item is in regular items
            var foundItem = order.items.find(function(i) {
                var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                return name === itemName;
            });

            if (foundItem) {
                var newItems = order.items.map(function(i) {
                    var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                    if (name === itemName) {
                        return Object.assign({}, i, { quantity: newQty });
                    }
                    return i;
                });

                var newTotal = newItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = (order.extras || []).reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);

                return db.collection('orders').doc(order.id).update({
                    items: newItems,
                    totalPrice: newTotal + extrasTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            } else {
                alert('Item not found in order');
            }
        }).catch(function(err) {
            alert('Error updating quantity: ' + err.message);
        });
    };

    // Decrease item quantity
    window.decreaseItemQuantity = function(tableNum, itemName, price) {
        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }
            var order = snap.docs[0].data();
            var lang = localStorage.getItem('selectedLang') || 'ku';
            order.id = snap.docs[0].id;

            // Check if item is in extras (including service items like Tea, Water)
            var extra = (order.extras || []).find(function(e) {
                var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                return name === itemName;
            });

            if (extra) {
                // Handle extras (including service items) - decrease quantity or remove if quantity is 1
                if ((extra.quantity || 1) > 1) {
                    var newExtras = order.extras.map(function(e) {
                        var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                        if (name === itemName) {
                            return Object.assign({}, e, { quantity: (e.quantity || 1) - 1 });
                        }
                        return e;
                    });

                    var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                    var extrasTotal = newExtras.reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);
                    var newTotal = itemsTotal + extrasTotal;

                    return db.collection('orders').doc(order.id).update({
                        extras: newExtras,
                        totalPrice: newTotal,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }).then(function() {
                        viewTableOrders(tableNum);
                    });
                } else {
                    // Remove item if quantity is 1
                    var newExtras = order.extras.filter(function(e) {
                        var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                        return name !== itemName;
                    });

                    var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                    var extrasTotal = newExtras.reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);
                    var newTotal = itemsTotal + extrasTotal;

                    return db.collection('orders').doc(order.id).update({
                        extras: newExtras,
                        totalPrice: newTotal,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }).then(function() {
                        viewTableOrders(tableNum);
                    });
                }
            }

            // Check if item is in regular items
            var foundItem = order.items.find(function(i) {
                var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                return name === itemName;
            });

            if (foundItem && foundItem.quantity > 1) {
                var newItems = order.items.map(function(i) {
                    var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                    if (name === itemName) {
                        return Object.assign({}, i, { quantity: (i.quantity || 1) - 1 });
                    }
                    return i;
                });

                var newTotal = newItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = (order.extras || []).reduce(function(sum, e) { return sum + (e.price || 0); }, 0);

                return db.collection('orders').doc(order.id).update({
                    items: newItems,
                    totalPrice: newTotal + extrasTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            } else if (foundItem && foundItem.quantity === 1) {
                if (confirm('Remove this item from the order?')) {
                    deleteConsolidatedItem(tableNum, itemName);
                }
            } else {
                alert('Item not found in order');
            }
        }).catch(function(err) {
            alert('Error updating quantity: ' + err.message);
        });
    };

    // Delete consolidated item
    window.deleteConsolidatedItem = function(tableNum, itemName) {
        if (!confirm('Remove ' + itemName + ' from the order?')) return;

        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }
            var order = snap.docs[0].data();
            var lang = localStorage.getItem('selectedLang') || 'ku';
            order.id = snap.docs[0].id;

            // Check if item is in extras
            var extra = (order.extras || []).find(function(e) {
                var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                return name === itemName;
            });

            if (extra) {
                // Handle extras (service items like Tea, Water, Service)
                var newExtras = order.extras.filter(function(e) {
                    var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                    return name !== itemName;
                });

                var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = newExtras.reduce(function(sum, e) { return sum + (e.price || 0); }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(order.id).update({
                    extras: newExtras,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            }

            // Check if item is in regular items
            var newItems = order.items.filter(function(i) {
                var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                return name !== itemName;
            });

            var newItemsTotal = newItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
            var extrasTotal = (order.extras || []).reduce(function(sum, e) { return sum + (e.price || 0); }, 0);

            return db.collection('orders').doc(order.id).update({
                items: newItems,
                totalPrice: newItemsTotal + extrasTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function() {
                viewTableOrders(tableNum);
            });
        }).catch(function(err) {
            alert('Error deleting item: ' + err.message);
        });
    };

    // Edit item quantity (prompt-based)
    window.editItemQuantity = function(tableNum, itemName, currentQty) {
        var qty = prompt('Edit quantity for: ' + itemName, currentQty);
        if (qty === null || qty === '') return;
        var newQty = parseInt(qty);
        if (isNaN(newQty) || newQty < 1) {
            alert('Please enter a valid quantity (1 or more)');
            return;
        }
        if (newQty === currentQty) return;

        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }
            var order = snap.docs[0].data();
            var lang = localStorage.getItem('selectedLang') || 'ku';
            order.id = snap.docs[0].id;

            // Check if item is in extras (non-service items like Tea, Water)
            var extra = (order.extras || []).find(function(e) {
                var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                return name === itemName && !e.isService;
            });

            if (extra) {
                var newExtras = order.extras.filter(function(e) {
                    var name = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                    return name !== itemName || e.isService;
                });

                for (var i = 0; i < newQty; i++) {
                    newExtras.push({
                        name: extra.name,
                        name_ku: extra.name_ku,
                        name_ar: extra.name_ar,
                        name_en: extra.name_en,
                        price: extra.price,
                        quantity: 1,
                        image: extra.image || ''
                    });
                }

                var itemsTotal = (order.items || []).reduce(function(sum, it) { return sum + ((it.price || 0) * (it.quantity || 1)); }, 0);
                var extrasTotal = newExtras.reduce(function(sum, e) { return sum + (e.price || 0); }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(order.id).update({
                    extras: newExtras,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            }

            // Check if item is in regular items
            var foundItem = order.items.find(function(i) {
                var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                return name === itemName;
            });

            if (foundItem) {
                var newItems = order.items.map(function(i) {
                    var name = i['name_' + lang] || i['name_ku'] || i['name_ar'] || i['name_en'] || i.name || '—';
                    if (name === itemName) {
                        return Object.assign({}, i, { quantity: newQty });
                    }
                    return i;
                });

                var newTotal = newItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = (order.extras || []).reduce(function(sum, e) { return sum + (e.price || 0); }, 0);

                return db.collection('orders').doc(order.id).update({
                    items: newItems,
                    totalPrice: newTotal + extrasTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            } else {
                alert('Item not found in order');
            }
        }).catch(function(err) {
            alert('Error updating quantity: ' + err.message);
        });
    };

    // Load Orders Monitor section
    window.loadOrdersMonitor = function() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = {
            all: 'All', pending: 'Pending', served: 'Served', order: 'Order', items: 'Items', 
            total: 'Total', time: 'Time', actions: 'Actions', preparing: 'Preparing', ready: 'Ready'
        };
        
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        
        var _ol = lang === 'ku' ? 'چاودێری داواکارییە زیندووەکان' : (lang === 'ar' ? 'مراقبة الطلبات المباشرة' : 'Live Orders Monitor');
        adminContent.innerHTML =
            '<div class="card">' +
                '<h2>📋 ' + _ol + '</h2>' +
                '<div class="orders-filter-bar">' +
                    '<button class="orders-filter-btn active" data-filter="all">' + S.all + '</button>' +
                    '<button class="orders-filter-btn" data-filter="pending">' + S.pending + '</button>' +
                    '<button class="orders-filter-btn" data-filter="preparing">' + S.preparing + '</button>' +
                    '<button class="orders-filter-btn" data-filter="ready">' + S.ready + '</button>' +
                    '<button class="orders-filter-btn" data-filter="completed">Served</button>' +
                '</div>' +
                '<div id="ordersMonitorList"><div class="loading">Loading orders...</div></div>' +
            '</div>';
        
        loadAllOrders('all');
        document.querySelectorAll('.orders-filter-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.orders-filter-btn').forEach(function(b) { b.classList.remove('active'); });
                this.classList.add('active');
                loadAllOrders(this.getAttribute('data-filter'));
            });
        });
    };

    function loadAllOrders(filter) {
        var container = document.getElementById('ordersMonitorList');
        if (!container) return;
        POS_ORDERS.subscribeOrders(function(orders, err) {
            if (err) { container.innerHTML = '<p style="color:#C62828">Error loading orders</p>'; return; }
            renderOrdersList(orders);
        }, { status: filter, limit: 50 });
    }

    function renderOrdersList(orders) {
        var container = document.getElementById('ordersMonitorList');
        if (!container) return;
        if (orders.length === 0) { container.innerHTML = '<p style="color:#888;padding:20px">No orders found</p>'; return; }
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var html = '';
        orders.forEach(function(o) {
            var statusColor = POS_ORDERS.getStatusColor(o.status);
            var statusLabel = POS_ORDERS.getStatusLabel(o.status, lang);
            var itemsHtml = '';
            (o.items || []).forEach(function(item) {
                itemsHtml += '<div class="order-monitor-item">' +
                    '<span class="omi-qty">' + (item.quantity || 1) + 'x</span>' +
                    '<span class="omi-name">' + (item['name_' + lang] || item.name || '—') + '</span>' +
                '</div>';
            });
            html += '<div class="order-monitor-card status-' + o.status + '">' +
                '<div class="order-monitor-top">' +
                    '<span class="order-monitor-table">Table ' + o.tableNumber + '</span>' +
                    '<span class="order-monitor-status" style="background:' + statusColor + '">' + statusLabel + '</span>' +
                    '<span class="order-monitor-time">' + formatTime(o.createdAt) + '</span>' +
                '</div>' +
                '<div class="order-monitor-items">' + itemsHtml + '</div>' +
                '<div class="order-monitor-bottom">' +
                    '<span class="order-monitor-total">' + (o.totalPrice || 0).toLocaleString() + ' IQD</span>' +
                    '<div class="order-monitor-actions">' +
                        (o.status !== 'completed' && o.status !== 'served'
                            ? '<button class="btn-sm btn-primary" onclick="POS_ORDERS.nextStatus(\'' + o.id + '\',\'' + (POS_AUTH.getUserData() ? POS_AUTH.getUserData().uid : '') + '\',\'' + (POS_AUTH.getUserData() ? (POS_AUTH.getUserData().displayName || POS_AUTH.getUserData().email) : '') + '\');">Next →</button>'
                            : ''
                        ) +
                        (o.status === 'ready' || o.status === 'served'
                            ? '<button class="btn-sm btn-success" onclick="openReceipt(\'' + (o.id || '') + '\', ' + o.tableNumber + ');">🖨️ Receipt</button>'
                            : ''
                        ) +
                    '</div>' +
                '</div>' +
            '</div>';
        });
        container.innerHTML = html;
    }

    function formatTime(ts) {
        if (!ts) return '—';
        var d;
        if (ts.toDate) d = ts.toDate();
        else if (ts.seconds) d = new Date(ts.seconds * 1000);
        else d = new Date(ts);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    // Open Service Modal - Directly adds service items to order
    window.openServiceModal = function(tableNum) {
        // Fetch service items from database and add them directly to order
        db.collection('serviceItems').get().then(function(serviceSnap) {
            if (serviceSnap.empty) {
                alert('No service items found in database');
                return;
            }

            db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
                if (snap.empty) {
                    alert('No active order found for this table');
                    return;
                }
                var order = snap.docs[0].data();
                order.id = snap.docs[0].id;
                var lang = localStorage.getItem('selectedLang') || 'ku';

                var extras = order.extras || [];
                var serviceItems = [];

                serviceSnap.forEach(function(doc) {
                    var item = doc.data();
                    item.id = doc.id;
                    item.quantity = 1;
                    serviceItems.push(item);
                });

                // Add all service items to extras with correct pricing
                serviceItems.forEach(function(serviceItem) {
                    var name = serviceItem['name_' + lang] || serviceItem.name_en || serviceItem.name || 'Service';
                    var existingExtra = extras.find(function(e) {
                        var extraName = e['name_' + lang] || e['name_ku'] || e['name_ar'] || e['name_en'] || e.name || '—';
                        return extraName === name;
                    });

                    if (existingExtra) {
                        existingExtra.quantity = (existingExtra.quantity || 1) + 1;
                        existingExtra.price = serviceItem.price || 0; // Update price from service page
                    } else {
                        extras.push({
                            name: serviceItem.name || 'Service',
                            name_ku: serviceItem.name_ku || serviceItem.name || 'Service',
                            name_ar: serviceItem.name_ar || serviceItem.name || 'Service',
                            name_en: serviceItem.name_en || serviceItem.name || 'Service',
                            price: serviceItem.price || 0,
                            quantity: 1,
                            isService: true,
                            id: serviceItem.id
                        });
                    }
                });

                var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = extras.reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(order.id).update({
                    extras: extras,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    viewTableOrders(tableNum);
                });
            });
        }).catch(function(err) {
            alert('Error adding service items: ' + err.message);
        });
    };

    // Increment service item quantity
    window.incrementServiceQty = function(index) {
        if (window.currentServiceItems && window.currentServiceItems[index]) {
            window.currentServiceItems[index].quantity++;
            document.getElementById('serviceQty-' + index).textContent = window.currentServiceItems[index].quantity;
        }
    };

    // Decrement service item quantity
    window.decrementServiceQty = function(index) {
        if (window.currentServiceItems && window.currentServiceItems[index]) {
            if (window.currentServiceItems[index].quantity > 1) {
                window.currentServiceItems[index].quantity--;
                document.getElementById('serviceQty-' + index).textContent = window.currentServiceItems[index].quantity;
            }
        }
    };

    // Add all service items with their quantities
    window.addAllServiceItems = function(tableNum) {
        if (!window.currentServiceItems) return;

        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }
            var order = snap.docs[0].data();
            order.id = snap.docs[0].id;

            var extras = order.extras || [];
            var lang = localStorage.getItem('selectedLang') || 'ku';

            // Add all service items with their quantities
            window.currentServiceItems.forEach(function(serviceItem) {
                if (serviceItem.quantity > 0) {
                    extras.push({
                        name: serviceItem.name || 'Service',
                        name_ku: serviceItem.name_ku || serviceItem.name || 'Service',
                        name_ar: serviceItem.name_ar || serviceItem.name || 'Service',
                        name_en: serviceItem.name_en || serviceItem.name || 'Service',
                        price: serviceItem.price || 0,
                        quantity: serviceItem.quantity,
                        image: serviceItem.image || '',
                        isService: true,
                        serviceId: serviceItem.id
                    });
                }
            });

            var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
            var extrasTotal = extras.reduce(function(sum, e) { return sum + ((e.price || 0) * (e.quantity || 1)); }, 0);
            var newTotal = itemsTotal + extrasTotal;

            return db.collection('orders').doc(order.id).update({
                extras: extras,
                totalPrice: newTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }).then(function() {
            closeServiceModal();
            viewTableOrders(tableNum);
        }).catch(function(err) {
            alert('Error adding service items: ' + err.message);
        });
    };

    window.closeServiceModal = function() {
        var modal = document.getElementById('serviceModal');
        if (modal) modal.remove();
    };

    // Add Service to Order
    window.addServiceToOrder = function(tableNum, serviceId) {
        db.collection('serviceItems').doc(serviceId).get().then(function(doc) {
            if (!doc.exists) {
                alert('Service not found');
                return;
            }
            var service = doc.data();

            db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
                if (snap.empty) {
                    alert('No active order found for this table');
                    return;
                }
                var order = snap.docs[0].data();
                order.id = snap.docs[0].id;

                var extras = order.extras || [];
                var lang = localStorage.getItem('selectedLang') || 'ku';

                // Add service item to extras
                extras.push({
                    name: service.name || 'Service',
                    name_ku: service.name_ku || service.name || 'Service',
                    name_ar: service.name_ar || service.name || 'Service',
                    name_en: service.name_en || service.name || 'Service',
                    price: service.price || 0,
                    quantity: 1,
                    image: service.image || '',
                    isService: true
                });

                var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                var extrasTotal = extras.reduce(function(sum, e) { return sum + (e.price || 0); }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(order.id).update({
                    extras: extras,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }).then(function() {
                closeServiceModal();
                viewTableOrders(tableNum);
            }).catch(function(err) {
                alert('Error adding service: ' + err.message);
            });
        }).catch(function(err) {
            alert('Error fetching service: ' + err.message);
        });
    };

    // Print Table Bill (sets table to bill_ready, does NOT save income, does NOT reset table)
    window.printTableBill = function(tableNum) {
        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }

            var allOrders = snap.docs.map(function(doc) {
                var o = doc.data();
                o.id = doc.id;
                return o;
            });

            var lang = localStorage.getItem('selectedLang') || 'ku';
            var allItems = {};
            var grandTotal = 0;

            allOrders.forEach(function(order) {
                (order.items || []).forEach(function(item) {
                    var name = item['name_' + lang] || item['name_ku'] || item['name_ar'] || item['name_en'] || item.name || '—';
                    var price = item.price || 0;
                    var qty = item.quantity || 1;
                    if (!allItems[name]) {
                        allItems[name] = { name: name, price: price, qty: 0 };
                    }
                    allItems[name].qty += qty;
                });

                (order.extras || []).forEach(function(ex) {
                    var name = ex['name_' + lang] || ex['name_ku'] || ex['name_ar'] || ex['name_en'] || ex.name || 'Extra';
                    if (!allItems[name]) {
                        allItems[name] = { name: name, price: ex.price || 0, qty: 0 };
                    }
                    allItems[name].qty += (ex.quantity || 1);
                });

                // Calculate total correctly - avoid double counting
                (order.items || []).forEach(function(item) {
                    grandTotal += ((item.price || 0) * (item.quantity || 1));
                });
                (order.extras || []).forEach(function(ex) {
                    grandTotal += ((ex.price || 0) * (ex.quantity || 1));
                });
            });

            var now = new Date();
            var dateStr = now.toLocaleDateString();
            var timeStr = now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

            // Generate professional print content
            var itemsHtml = '';
            Object.keys(allItems).forEach(function(key) {
                var item = allItems[key];
                var subtotal = item.price * item.qty;
                itemsHtml += '<tr><td style="vertical-align:middle;padding:8px 0;">' + item.qty + 'x ' + item.name + '</td><td style="text-align:right;padding:8px 0;border-bottom:1px dashed #e0e0e0;">' + subtotal.toLocaleString() + ' IQD</td></tr>';
            });

            var printContent = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Receipt</title>' +
                '<style>@page { margin: 0; size: 80mm auto; }*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Segoe UI",Arial,sans-serif;background:#f5f5f5;color:#000;padding:20px;font-size:14px}.rec{max-width:85mm;margin:0 auto;background:#fff;padding:24px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1)}.rec-header{text-align:center;margin-bottom:20px}.rec-logo{width:50px;height:50px;border-radius:50%;margin:0 auto 12px;background:linear-gradient(135deg,#D4AF37,#B8910C);display:flex;align-items:center;justify-content:center;font-size:24px;}.rec h1{font-size:1.3rem;font-weight:800;margin-bottom:4px;color:#1a1a2e}.rec .subtitle{font-size:0.75rem;color:#666;margin-bottom:8px}.rec-divider{height:2px;background:linear-gradient(90deg,transparent,#D4AF37,transparent);margin:16px 0}.rec-info{display:flex;justify-content:space-between;font-size:0.75rem;color:#444;margin-bottom:8px}.rec-info span{font-weight:600;color:#1a1a2e}.rec-items{margin:16px 0;font-size:0.85rem}.rec-item{padding:6px 0;border-bottom:1px dashed #e0e0e0}.rec-total{display:flex;justify-content:space-between;padding:12px 0;border-top:2px solid #D4AF37;border-bottom:2px solid #D4AF37;font-weight:800;font-size:1.1rem;margin-top:16px;color:#1a1a2e}.rec-footer{text-align:center;margin-top:20px;font-size:0.7rem;color:#666}.rec-footer p{margin:4px 0}</style></head><body>' +
                '<div class="rec">' +
                '<div class="rec-header"><div class="rec-logo">☕</div><h1>Sam Dev</h1><p class="subtitle">Premium Coffee House</p><p style="font-size:0.75rem;color:#666;">07506454656</p></div>' +
                '<div class="rec-divider"></div>' +
                '<div class="rec-info"><span>Table:</span><strong>' + tableNum + '</strong></div>' +
                '<div class="rec-info"><span>Date:</span><span>' + dateStr + '</span></div>' +
                '<div class="rec-info"><span>Time:</span><span>' + timeStr + '</span></div>' +
                '<div class="rec-divider"></div>' +
                '<table style="width:100%;border-collapse:collapse;"><tbody>' + itemsHtml + '</tbody></table>' +
                '<div class="rec-total"><span>TOTAL</span><span>' + grandTotal.toLocaleString() + ' IQD</span></div>' +
                '<div class="rec-footer">' +
                '<p>Thank you for dining with us!</p>' +
                '<p>We hope to see you again soon.</p>' +
                '</div></div></body></html>';

            var printWindow = window.open('', '_blank');
            printWindow.document.write(printContent);
            printWindow.document.close();
            printWindow.print();

            // Set table status to bill_ready (brown) after printing
            return db.collection('tables').where('number', '==', Number(tableNum)).get();
        }).then(function(snap) {
            if (!snap.empty) {
                var tableDoc = snap.docs[0];
                return tableDoc.ref.update({
                    status: 'bill_ready',
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        }).then(function() {
            // Notify captain that bill is ready (vibration/sound)
            if (window.POS_SOUND) {
                window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.BILL_READY);
            }
            closeAllTableOrdersModal();
            alert('Bill printed and ready. Captain will be notified.');
        }).catch(function(err) {
            alert('Error printing bill: ' + err.message);
        });
    };

    // Reset Table (clears orders without saving income, resets table to available)
    window.resetTable = function(tableNum) {
        if (!confirm('Reset table ' + tableNum + '? This will clear all orders without saving payment.')) return;

        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active orders found for this table');
                return;
            }

            var allOrders = snap.docs.map(function(doc) {
                var o = doc.data();
                o.id = doc.id;
                return o;
            });

            // Calculate total and item count for completed order
            var grandTotal = 0;
            var totalItems = 0;
            allOrders.forEach(function(order) {
                (order.items || []).forEach(function(item) {
                    grandTotal += ((item.price || 0) * (item.quantity || 1));
                    totalItems += (item.quantity || 1);
                });
                (order.extras || []).forEach(function(ex) {
                    grandTotal += ((ex.price || 0) * (ex.quantity || 1));
                    totalItems += (ex.quantity || 1);
                });
            });

            // Save to completedOrders collection for income tracking
            var completedOrderData = {
                tableNumber: Number(tableNum),
                orderId: allOrders.length > 0 ? allOrders[0].id : null,
                orders: allOrders.map(function(o) {
                    return {
                        id: o.id,
                        items: o.items || [],
                        extras: o.extras || [],
                        status: o.status,
                        createdAt: o.createdAt,
                        notes: o.notes || ''
                    };
                }),
                totalPrice: grandTotal,
                totalItems: totalItems,
                completedAt: firebase.firestore.FieldValue.serverTimestamp(),
                completedDate: new Date().toISOString().split('T')[0],
                completedTime: new Date().toLocaleTimeString(),
                completedMonth: new Date().toLocaleString('default', { month: 'long' }),
                completedYear: new Date().getFullYear(),
                paymentCompletionTime: new Date().toISOString()
            };

            return db.collection('completedOrders').add(completedOrderData).then(function(docRef) {
                // Mark all orders as completed (without saving to income)
                var batch = db.batch();
                allOrders.forEach(function(order) {
                    batch.update(db.collection('orders').doc(order.id), {
                        status: 'completed',
                        completedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                });
                return batch.commit();
            });
        }).then(function() {
            // Reset table to available
            return db.collection('tables').where('number', '==', Number(tableNum)).get();
        }).then(function(snap) {
            if (!snap.empty) {
                var tableDoc = snap.docs[0];
                return tableDoc.ref.update({
                    status: 'available',
                    currentOrderId: null,
                    currentOrderTotal: 0,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        }).then(function() {
            closeAllTableOrdersModal();
            alert('Table ' + tableNum + ' has been reset and is now available.');
        }).catch(function(err) {
            alert('Error resetting table: ' + err.message);
        });
    };

    // Add keyboard shortcuts for table operations
    document.addEventListener('keydown', function(e) {
        if (!currentSelectedTable) return;

        // Ctrl + P: Print Bill
        if (e.ctrlKey && e.key === 'p') {
            e.preventDefault();
            if (window.printTableBill) {
                window.printTableBill(currentSelectedTable);
            }
        }

        // F9: Pay
        if (e.key === 'F9') {
            e.preventDefault();
            if (window.payAndCloseTable) {
                window.payAndCloseTable(currentSelectedTable);
            }
        }

        // F8: Service
        if (e.key === 'F8') {
            e.preventDefault();
            if (window.openServiceModal) {
                window.openServiceModal(currentSelectedTable);
            }
        }

        // F10: Reset Table
        if (e.key === 'F10') {
            e.preventDefault();
            if (window.resetTable) {
                window.resetTable(currentSelectedTable);
            }
        }
    });

    // Pay & Close Table (saves income, clears orders, resets table)
    window.payAndCloseTable = function(tableNum) {
        if (!confirm('Process payment and close table ' + tableNum + '?')) return;

        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            if (snap.empty) {
                alert('No active order found for this table');
                return;
            }

            var allOrders = snap.docs.map(function(doc) {
                var o = doc.data();
                o.id = doc.id;
                return o;
            });

             var grandTotal = 0;
             var totalItems = 0;
             allOrders.forEach(function(order) {
                 var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                 var extrasTotal = (order.extras || []).reduce(function(sum, ex) { return sum + (ex.price || 0); }, 0);
                 grandTotal += itemsTotal + extrasTotal;
                 
                 (order.items || []).forEach(function(item) {
                     totalItems += (item.quantity || 1);
                 });
                 (order.extras || []).forEach(function(ex) {
                     totalItems += (ex.quantity || 1);
                 });
             });

             // Save to completedOrders for history tracking
             var now = new Date();
             var completedOrderData = {
                 tableNumber: Number(tableNum),
                 orderId: allOrders.length > 0 ? allOrders[0].id : null,
                 orders: allOrders.map(function(o) {
                     return {
                         id: o.id,
                         items: o.items || [],
                         extras: o.extras || [],
                         status: o.status,
                         createdAt: (o.createdAt && typeof o.createdAt.toDate === 'function') ? o.createdAt.toDate().toISOString() : (o.createdAt || now.toISOString()),
                         notes: o.notes || ''
                     };
                 }),
                 totalPrice: grandTotal,
                 totalItems: totalItems,
                 completedAt: firebase.firestore.FieldValue.serverTimestamp(),
                 completedDate: now.toISOString().split('T')[0],
                 completedTime: now.toLocaleTimeString(),
                 completedMonth: now.getMonth(),
                 completedYear: now.getFullYear(),
                 paymentCompletionTime: now.toISOString()
             };

             return db.collection('completedOrders').add(completedOrderData).then(function() {
                 // Save to income/sales for dashboard
                 var batch = db.batch();
                 allOrders.forEach(function(order) {
                     var extrasTotal = (order.extras || []).reduce(function(sum, ex) { return sum + (ex.price || 0); }, 0);
                     var itemsTotal = (order.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                     var orderTotal = itemsTotal + extrasTotal;
                     var incomeRef = db.collection('income').doc();
                     batch.set(incomeRef, {
                         tableNumber: tableNum,
                         amount: orderTotal,
                         items: order.items || [],
                         extras: order.extras || [],
                         createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                         createdBy: POS_AUTH ? POS_AUTH.getUserData().uid : 'admin'
                     });

                     // Mark order as completed
                     batch.update(db.collection('orders').doc(order.id), {
                         status: 'completed',
                         completedAt: firebase.firestore.FieldValue.serverTimestamp()
                     });
                 });
                 return batch.commit();
             });
        }).then(function() {
            // Reset table
            return db.collection('tables').where('number', '==', Number(tableNum)).get();
        }).then(function(snap) {
            if (!snap.empty) {
                var tableDoc = snap.docs[0];
                return tableDoc.ref.update({
                    status: 'available',
                    currentOrderId: null,
                    currentOrderTotal: 0,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        }).then(function() {
            closeAllTableOrdersModal();
            alert('Payment processed successfully. Table ' + tableNum + ' is now available.');
        }).catch(function(err) {
            alert('Error processing payment: ' + err.message);
        });
    };

    // Alias for openTableDetail (used by admin-upgrade.js)
    window.openTableDetail = viewTableOrders;

    // Open Add Items Modal - allows adding menu items to table order
    window.openAddItemsModal = function(tableNum) {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        
        // Fetch menu items from Firestore
        db.collection('menuItems').where('available', '==', true).get().then(function(snap) {
            if (snap.empty) {
                alert('No menu items available. Please add items in the Items section first.');
                return;
            }

            var items = snap.docs.map(function(doc) {
                var d = doc.data();
                d.id = doc.id;
                return d;
            });

            // Group items by category
            var categories = {};
            items.forEach(function(item) {
                var cat = item.category || 'Other';
                if (!categories[cat]) {
                    categories[cat] = [];
                }
                categories[cat].push(item);
            });

            // Build category tabs and item grid
            var categoryTabs = '';
            var categoryContent = '';
            var firstCategory = true;

            Object.keys(categories).forEach(function(catName, index) {
                var isActive = firstCategory ? 'active' : '';
                categoryTabs += '<button class="category-tab ' + isActive + '" data-category="' + catName + '" onclick="switchAddItemsCategory(\'' + catName + '\')" style="padding:10px 16px;background:' + (firstCategory ? 'linear-gradient(135deg,#D4AF37,#B8910C)' : 'rgba(255,255,255,0.05)') + ';color:' + (firstCategory ? '#000' : '#fff') + ';border:1px solid rgba(212,175,55,0.3);border-radius:8px;cursor:pointer;font-weight:600;font-size:0.85rem;transition:all 0.2s;flex-shrink:0;">' + catName + '</button>';
                
                var itemsHtml = '';
                categories[catName].forEach(function(item) {
                    var itemName = item['name_' + lang] || item['name_ku'] || item['name_ar'] || item['name_en'] || item.name || '—';
                    var itemImage = item.image || '';
                    var imageHtml = itemImage 
                        ? '<img src="' + itemImage + '" alt="' + itemName + '" style="width:48px;height:48px;border-radius:8px;object-fit:cover;border:2px solid rgba(212,175,55,0.25);">' 
                        : '<div style="width:48px;height:48px;border-radius:8px;background:linear-gradient(135deg,rgba(212,175,55,0.15),rgba(212,175,55,0.05));display:flex;align-items:center;justify-content:center;font-size:1.2rem;border:2px solid rgba(212,175,55,0.25);">☕</div>';
                    
                    itemsHtml += '<div class="menu-item-card" data-item-id="' + item.id + '" data-item-name="' + itemName.replace(/'/g, "\\'") + '" data-item-price="' + (item.price || 0) + '" data-item-image="' + (itemImage || '') + '" style="display:flex;align-items:center;gap:12px;padding:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(212,175,55,0.15);border-radius:10px;transition:all 0.2s;">' +
                        imageHtml +
                        '<div style="flex:1;">' +
                            '<div style="font-weight:700;color:#fff;font-size:0.9rem;margin-bottom:2px;">' + itemName + '</div>' +
                            '<div style="color:#D4AF37;font-weight:600;font-size:0.85rem;">' + (item.price || 0).toLocaleString() + ' IQD</div>' +
                        '</div>' +
                        '<div class="quantity-selector" style="display:flex;align-items:center;gap:4px;background:rgba(0,0,0,0.3);padding:4px;border-radius:8px;border:1px solid rgba(212,175,55,0.2);">' +
                            '<button class="qty-btn qty-minus" onclick="changeItemQuantity(\'' + item.id + '\', -1, event)" style="width:28px;height:28px;background:rgba(198,40,40,0.8);color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;font-size:1rem;display:flex;align-items:center;justify-content:center;transition:all 0.2s;">−</button>' +
                            '<input type="number" id="qty-input-' + item.id + '" value="0" min="0" max="99" onchange="setItemQuantity(\'' + item.id + '\', this.value, event)" onclick="event.stopPropagation()" style="width:40px;height:28px;background:rgba(0,0,0,0.5);border:1px solid rgba(212,175,55,0.3);color:#fff;border-radius:6px;padding:0;text-align:center;font-weight:700;font-size:0.9rem;" onclick="event.stopPropagation()">' +
                            '<button class="qty-btn qty-plus" onclick="changeItemQuantity(\'' + item.id + '\', 1, event)" style="width:28px;height:28px;background:linear-gradient(135deg,#10B981,#059669);color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;font-size:1rem;display:flex;align-items:center;justify-content:center;transition:all 0.2s;">+</button>' +
                        '</div>' +
                    '</div>';
                });

                categoryContent += '<div class="category-content ' + isActive + '" data-category="' + catName + '" style="display:' + (firstCategory ? 'block' : 'none') + ';">' +
                    '<div style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;padding-right:8px;">' +
                        itemsHtml +
                    '</div>' +
                '</div>';

                firstCategory = false;
            });

            var modalHtml = 
                '<div class="modal-overlay active" id="addItemsModal" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;z-index:10000;padding:20px;">' +
                    '<div class="modal" style="background:linear-gradient(180deg,#1e1e1e 0%,#151515 100%);border:2px solid rgba(212,175,55,0.3);border-radius:16px;max-width:600px;width:100%;max-height:85vh;overflow:hidden;position:relative;box-shadow:0 25px 70px rgba(0,0,0,0.5),0 0 0 1px rgba(212,175,55,0.15);">' +
                        '<div class="modal-content" style="padding:0;display:flex;flex-direction:column;height:100%;max-height:85vh;">' +
                            '<div class="modal-header" style="display:flex;justify-content:space-between;align-items:center;padding:16px 20px;background:linear-gradient(135deg,rgba(212,175,55,0.1),rgba(212,175,55,0.03);border-bottom:2px solid rgba(212,175,55,0.2);flex-shrink:0;">' +
                                '<h3 style="margin:0;font-size:1.2rem;color:#fff;font-weight:800;">➕ Add Items to Table ' + tableNum + '</h3>' +
                                '<button onclick="closeAddItemsModal()" style="background:rgba(198,40,40,0.8);border:none;color:#fff;font-size:1.1rem;cursor:pointer;padding:8px;border-radius:6px;transition:all 0.2s;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">✕</button>' +
                            '</div>' +
                            '<div style="padding:16px 20px;flex-shrink:0;">' +
                                '<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:8px;" id="addItemsCategoryTabs">' +
                                    categoryTabs +
                                '</div>' +
                            '</div>' +
                            '<div style="flex:1;overflow-y:auto;padding:0 20px 16px 20px;" id="addItemsCategoryContent">' +
                                categoryContent +
                            '</div>' +
                            '<div class="modal-footer" style="padding:20px;background:linear-gradient(180deg,rgba(212,175,55,0.06),transparent);border-top:2px solid rgba(212,175,55,0.2);flex-shrink:0;">' +
                                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;padding:12px;background:rgba(212,175,55,0.1);border-radius:10px;border:1px solid rgba(212,175,55,0.25);">' +
                                    '<span style="color:rgba(255,255,255,0.8);font-size:0.9rem;font-weight:600;">Selected: <span id="selectedItemsCount">0</span> items</span>' +
                                    '<span style="color:#D4AF37;font-weight:800;font-size:1rem;" id="selectedItemsTotal">0 IQD</span>' +
                                '</div>' +
                                '<div style="display:flex;gap:12px;">' +
                                    '<button onclick="closeAddItemsModal()" style="flex:1;padding:14px 20px;background:rgba(255,255,255,0.05);color:#fff;border:1px solid rgba(212,175,55,0.3);border-radius:10px;cursor:pointer;font-weight:700;font-size:0.9rem;transition:all 0.2s;">Cancel</button>' +
                                    '<button onclick="addSelectedItemsToTable(' + tableNum + ')" style="flex:1;padding:14px 20px;background:linear-gradient(135deg,#10B981,#059669);color:#fff;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:0.9rem;transition:all 0.3s;box-shadow:0 4px 14px rgba(16,185,129,0.35);">Add to Order</button>' +
                                '</div>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            // Remove existing modal if any
            var existingModal = document.getElementById('addItemsModal');
            if (existingModal) existingModal.remove();

            // Add modal to body
            document.body.insertAdjacentHTML('beforeend', modalHtml);

            // Initialize selected items tracking with quantities
            window.selectedMenuItems = {};
        }).catch(function(err) {
            alert('Error loading menu items: ' + err.message);
        });
    };

    window.closeAddItemsModal = function() {
        var modal = document.getElementById('addItemsModal');
        if (modal) modal.remove();
        window.selectedMenuItems = {};
    };

    window.changeItemQuantity = function(itemId, delta, event) {
        if (event) event.stopPropagation();
        var input = document.getElementById('qty-input-' + itemId);
        if (!input) return;
        
        var currentQty = parseInt(input.value) || 0;
        var newQty = currentQty + delta;
        
        if (newQty < 0) newQty = 0;
        if (newQty > 99) newQty = 99;
        
        input.value = newQty;
        updateSelectedItem(itemId, newQty);
    };

    window.setItemQuantity = function(itemId, value, event) {
        if (event) event.stopPropagation();
        var input = document.getElementById('qty-input-' + itemId);
        if (!input) return;
        
        var newQty = parseInt(value) || 0;
        if (newQty < 0) newQty = 0;
        if (newQty > 99) newQty = 99;
        
        input.value = newQty;
        updateSelectedItem(itemId, newQty);
    };

    window.updateSelectedItem = function(itemId, quantity) {
        // Find the item card to get item details
        var itemCard = document.querySelector('.menu-item-card[data-item-id="' + itemId + '"]');
        if (!itemCard) return;
        
        var itemName = itemCard.getAttribute('data-item-name');
        var itemPrice = parseFloat(itemCard.getAttribute('data-item-price'));
        var itemImage = itemCard.getAttribute('data-item-image');
        
        if (quantity > 0) {
            window.selectedMenuItems[itemId] = {
                id: itemId,
                name: itemName,
                price: itemPrice,
                image: itemImage,
                quantity: quantity
            };
            // Highlight the card
            itemCard.style.background = 'rgba(16,185,129,0.15)';
            itemCard.style.borderColor = 'rgba(16,185,129,0.5)';
        } else {
            delete window.selectedMenuItems[itemId];
            // Remove highlight
            itemCard.style.background = 'rgba(255,255,255,0.03)';
            itemCard.style.borderColor = 'rgba(212,175,55,0.15)';
        }
        
        updateSelectedItemsTotal();
    };

    window.switchAddItemsCategory = function(categoryName) {
        // Update tabs
        document.querySelectorAll('#addItemsCategoryTabs .category-tab').forEach(function(tab) {
            tab.classList.remove('active');
            tab.style.background = 'rgba(255,255,255,0.05)';
            tab.style.color = '#fff';
            if (tab.getAttribute('data-category') === categoryName) {
                tab.classList.add('active');
                tab.style.background = 'linear-gradient(135deg,#D4AF37,#B8910C)';
                tab.style.color = '#000';
            }
        });

        // Update content
        document.querySelectorAll('#addItemsCategoryContent .category-content').forEach(function(content) {
            content.style.display = 'none';
            if (content.getAttribute('data-category') === categoryName) {
                content.style.display = 'block';
            }
        });
    };

    window.updateSelectedItemsTotal = function() {
        var items = Object.values(window.selectedMenuItems);
        var count = items.length;
        var total = items.reduce(function(sum, item) {
            return sum + (item.price * item.quantity);
        }, 0);

        var countEl = document.getElementById('selectedItemsCount');
        var totalEl = document.getElementById('selectedItemsTotal');
        
        if (countEl) countEl.textContent = count;
        if (totalEl) totalEl.textContent = total.toLocaleString() + ' IQD';
    };

    window.addSelectedItemsToTable = function(tableNum) {
        var items = Object.values(window.selectedMenuItems);
        if (items.length === 0) {
            alert('Please select at least one item to add.');
            return;
        }

        // Get or create active order for this table
        db.collection('orders').where('tableNumber', '==', Number(tableNum)).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending', 'bill_requested', 'bill_ready']).get().then(function(snap) {
            var order;
            var orderId;

            if (snap.empty) {
                // Create new order
                var lang = localStorage.getItem('selectedLang') || 'ku';
                var newOrderData = {
                    tableNumber: Number(tableNum),
                    status: 'pending',
                    items: items.map(function(item) {
                        return {
                            id: item.id,
                            name: item.name,
                            name_ku: item.name,
                            name_ar: item.name,
                            name_en: item.name,
                            price: item.price,
                            quantity: item.quantity,
                            image: item.image
                        };
                    }),
                    extras: [],
                    totalPrice: items.reduce(function(sum, item) {
                        return sum + (item.price * item.quantity);
                    }, 0),
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                };

                return db.collection('orders').add(newOrderData).then(function(docRef) {
                    orderId = docRef.id;
                    // Update table status to occupied
                    return db.collection('tables').where('number', '==', Number(tableNum)).get().then(function(tableSnap) {
                        if (!tableSnap.empty) {
                            return tableSnap.docs[0].ref.update({
                                status: 'occupied',
                                currentOrderId: orderId,
                                currentOrderTotal: newOrderData.totalPrice,
                                orderStartTime: firebase.firestore.FieldValue.serverTimestamp(),
                                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                            });
                        }
                    });
                });
            } else {
                // Add to existing order
                order = snap.docs[0].data();
                orderId = snap.docs[0].id;
                
                var existingItems = order.items || [];
                var newItems = items.map(function(item) {
                    return {
                        id: item.id,
                        name: item.name,
                        name_ku: item.name,
                        name_ar: item.name,
                        name_en: item.name,
                        price: item.price,
                        quantity: item.quantity,
                        image: item.image
                    };
                });

                var updatedItems = existingItems.concat(newItems);
                var itemsTotal = updatedItems.reduce(function(sum, i) {
                    return sum + ((i.price || 0) * (i.quantity || 1));
                }, 0);
                var extrasTotal = (order.extras || []).reduce(function(sum, e) {
                    return sum + ((e.price || 0) * (e.quantity || 1));
                }, 0);
                var newTotal = itemsTotal + extrasTotal;

                return db.collection('orders').doc(orderId).update({
                    items: updatedItems,
                    totalPrice: newTotal,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }).then(function() {
                    // Update table total
                    return db.collection('tables').where('number', '==', Number(tableNum)).get().then(function(tableSnap) {
                        if (!tableSnap.empty) {
                            return tableSnap.docs[0].ref.update({
                                currentOrderTotal: newTotal,
                                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                            });
                        }
                    });
                });
            }
        }).then(function() {
            closeAddItemsModal();
            viewTableOrders(tableNum); // Refresh the table orders modal
            alert('Items added successfully to Table ' + tableNum);
        }).catch(function(err) {
            alert('Error adding items: ' + err.message);
        });
    };
})();