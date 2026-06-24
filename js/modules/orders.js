// orders.js — Order Management System
// Status flow: pending → preparing → ready → payment_pending → completed
// Also handles cashier operations and sales recording

window.POS_ORDERS = (function () {
    'use strict';

    var STATUS_FLOW = ['pending', 'preparing', 'ready', 'payment_pending', 'completed'];

    var STATUS_LABELS = {
        ku: { pending: 'چاوەڕوان', preparing: 'ئامادەکردن', ready: 'ئامادەیە', payment_pending: 'چاوەڕوانی پارە', completed: 'تەواو' },
        ar: { pending: 'قيد الانتظار', preparing: 'قيد التحضير', ready: 'جاهز', payment_pending: 'في انتظار الدفع', completed: 'مكتمل' },
        en: { pending: 'Pending', preparing: 'Preparing', ready: 'Ready', payment_pending: 'Payment Pending', completed: 'Completed' },
    };

    var STATUS_COLORS = {
        pending: '#F57F17',
        preparing: '#0277BD',
        ready: '#2E7D32',
        payment_pending: '#E65100',
        completed: '#455A64',
    };

    var activeListeners = {};
    var orderCache = {};

    // ── Create Order (Captain) ──
    function createOrder(tableNumber, items, notes, captainId, captainName) {
        var total = 0;
        items.forEach(function (item) { total += (item.price || 0) * (item.quantity || 1); });
        var orderData = {
            tableNumber: tableNumber,
            items: items.map(function (item) {
                return {
                    productId: item.productId || '',
                    name: item.name || '',
                    name_ku: item.name_ku || item.name || '',
                    name_ar: item.name_ar || item.name || '',
                    name_en: item.name_en || item.name || '',
                    price: item.price || 0,
                    quantity: item.quantity || 1,
                    notes: item.notes || '',
                    image: item.image || '',
                };
            }),
            totalPrice: total,
            subtotal: total,
            tax: 0,
            discount: 0,
            notes: notes || '',
            status: 'pending',
            statusHistory: [{ status: 'pending', at: new Date().toISOString(), by: captainName || captainId || 'system' }],
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: captainId || null,
            createdByName: captainName || '',
        };
        return db.collection('orders').add(orderData).then(function (docRef) {
            orderCache[docRef.id] = orderData;
            orderCache[docRef.id].id = docRef.id;
            
            // Create notification for new order (Kitchen + Admin)
            db.collection('notifications').add({
                type: 'new_order',
                orderId: docRef.id,
                tableNumber: tableNumber,
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                read: false
            }).catch(function(err) { console.warn('Failed to create new order notification:', err); });

            // Play sound and vibrate for new order (kitchen only)
            if (window.POS_SOUND) {
                window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.NEW_ORDER);
            }

            return docRef.id;
        });
    }

    // ── Update Status (Kitchen / Cashier) ──
    function updateStatus(orderId, newStatus, by, byName) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var oldStatus = data.status;
            var history = data.statusHistory || [];
            history.push({ status: newStatus, at: new Date().toISOString(), by: byName || by || 'system' });
            
            // Create notifications for status changes
            var notificationPromises = [];
            
            // Preparing → notify Captain + Admin
            if (newStatus === 'preparing' && oldStatus !== 'preparing') {
                notificationPromises.push(
                    db.collection('notifications').add({
                        type: 'order_preparing',
                        orderId: orderId,
                        tableNumber: data.tableNumber,
                        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                        read: false
                    }).catch(function(err) { console.warn('Failed to create preparing notification:', err); })
                );
                if (window.POS_SOUND) {
                    window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.PREPARE);
                }
            }
            
            // Ready → notify Captain + Admin (with vibration for captain)
            if (newStatus === 'ready' && oldStatus !== 'ready') {
                notificationPromises.push(
                    db.collection('notifications').add({
                        type: 'order_ready',
                        orderId: orderId,
                        tableNumber: data.tableNumber,
                        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                        read: false
                    }).catch(function(err) { console.warn('Failed to create ready notification:', err); })
                );
                if (window.POS_SOUND) {
                    window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.READY);
                }
            }
            
            return Promise.all(notificationPromises).then(function() {
                return db.collection('orders').doc(orderId).update({
                    status: newStatus,
                    statusHistory: history,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                });
            });
        });
    }

    // ── Next Status (Kitchen advances order) ──
    function nextStatus(orderId, by, byName) {
        var order = orderCache[orderId];
        var currentStatus = order ? order.status : null;
        if (!currentStatus) {
            return db.collection('orders').doc(orderId).get().then(function (doc) {
                var idx = STATUS_FLOW.indexOf(doc.data().status);
                if (idx < STATUS_FLOW.length - 1) return updateStatus(orderId, STATUS_FLOW[idx + 1], by, byName);
                return null;
            });
        }
        var idx = STATUS_FLOW.indexOf(currentStatus);
        if (idx < STATUS_FLOW.length - 1) return updateStatus(orderId, STATUS_FLOW[idx + 1], by, byName);
        return Promise.resolve(null);
    }

    // ── Request Payment (Captain/Cashier marks table as waiting for bill) ──
    function requestPayment(orderId, by, byName) {
        return updateStatus(orderId, 'payment_pending', by, byName);
    }

    // ── Complete Order + Save to Sales + Close Table (Cashier) ──
    function completeOrder(orderId, paymentMethod, cashierName, tax, discount) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var subtotal = data.totalPrice || 0;
            var taxAmt = tax || 0;
            var discAmt = discount || 0;
            var finalTotal = subtotal + taxAmt - discAmt;
            // Save sale
            var now = new Date();
            var dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
            var saleData = {
                orderId: orderId,
                tableNumber: data.tableNumber,
                items: data.items,
                subtotal: subtotal,
                tax: taxAmt,
                discount: discAmt,
                total: finalTotal,
                paymentMethod: paymentMethod || 'cash',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                date: dateStr,
                cashier: cashierName || 'system',
                captain: data.createdByName || '',
            };
            return db.collection('sales').add(saleData).then(function () {
                // Clear order cache to ensure fresh state
                if (window.POS_ORDERS) {
                    POS_ORDERS.orderCache = {};
                }
                return updateStatus(orderId, 'completed', 'system', cashierName || 'system').then(function () {
                    return POS_TABLES.closeTable(data.tableNumber);
                }).then(function () {
                    return { total: finalTotal, saleId: saleData.timestamp };
                });
            });
        });
    }

    // ── Get table order (from cache) ──
    function getTableOrder(tableNumber) {
        for (var id in orderCache) {
            var o = orderCache[id];
            if (String(o.tableNumber) === String(tableNumber) && o.status !== 'completed') return o;
        }
        return null;
    }

    // ── Update Order (edit items, notes, reset status to pending) ──
    function updateOrder(orderId, updates) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var oldStatus = data.status;
            var newStatus = updates.status !== undefined ? updates.status : oldStatus;
            var history = data.statusHistory || [];
            if (updates.status) {
                history.push({ status: newStatus, at: new Date().toISOString(), by: updates.updatedBy || 'system', note: updates.note || 'Order updated' });
            }
            var updateData = {
                statusHistory: history,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            };
            if (updates.items) {
                var total = 0;
                updates.items.forEach(function (item) { total += (item.price || 0) * (item.quantity || 1); });
                updateData.items = updates.items;
                updateData.totalPrice = total;
            }
            if (updates.notes !== undefined) updateData.notes = updates.notes;
            if (updates.status) updateData.status = updates.status;
            if (updates.additionalItems) {
                var existingItems = data.items || [];
                updates.additionalItems.forEach(function(item) {
                    existingItems.push({
                        productId: item.productId || '',
                        name: item.name || '',
                        name_ku: item.name_ku || item.name || '',
                        name_ar: item.name_ar || item.name || '',
                        name_en: item.name_en || item.name || '',
                        price: parseFloat(item.price) || 0,
                        quantity: item.quantity || 1,
                        notes: item.notes || '',
                        image: item.image || '',
                    });
                });
                var newTotal = existingItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                updateData.items = existingItems;
                updateData.totalPrice = newTotal;
            }
            orderCache[orderId] = Object.assign({}, data, updateData, { id: orderId });
            return db.collection('orders').doc(orderId).update(updateData);
        });
    }

    // ── Add Item to Order ──
    function addOrderItem(orderId, item) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var items = data.items || [];
            var newItem = {
                productId: item.productId || '',
                name: item.name || '',
                name_ku: item.name_ku || item.name || '',
                name_ar: item.name_ar || item.name || '',
                name_en: item.name_en || item.name || '',
                price: parseFloat(item.price) || 0,
                quantity: item.quantity || 1,
                notes: item.notes || '',
                image: item.image || '',
            };
            items.push(newItem);
            var newTotal = items.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
            orderCache[orderId] = Object.assign({}, data, { items: items, totalPrice: newTotal });
            return db.collection('orders').doc(orderId).update({
                items: items,
                totalPrice: newTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function() {
                return { items: items, newTotal: newTotal };
            });
        });
    }

    // ── Subscribe to single order ──
    function subscribeOrder(orderId, callback) {
        var unsub = db.collection('orders').doc(orderId).onSnapshot(
            function (doc) {
                if (doc.exists) {
                    var data = doc.data();
                    data.id = doc.id;
                    orderCache[doc.id] = data;
                    callback(data, null);
                } else {
                    callback(null, { message: 'Order not found' });
                }
            },
            function (err) { callback(null, err); }
        );
        return unsub;
    }

    // ── Subscriptions ──
    function subscribeOrders(callback, filters) {
        filters = filters || {};
        var q = db.collection('orders');
        if (filters.status && filters.status !== 'all') q = q.where('status', '==', filters.status);
        if (filters.tableNumber) q = q.where('tableNumber', '==', filters.tableNumber);
        var unsub = q.onSnapshot(
            function (snap) {
                var orders = [];
                snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; orderCache[doc.id] = d; orders.push(d); });
                orders.sort(function (a, b) {
                    var aTime = a.createdAt ? (a.createdAt.toDate ? a.createdAt.toDate().getTime() : a.createdAt) : 0;
                    var bTime = b.createdAt ? (b.createdAt.toDate ? b.createdAt.toDate().getTime() : b.createdAt) : 0;
                    return bTime - aTime;
                });
                if (filters.limit) orders = orders.slice(0, filters.limit);
                callback(orders, null);
            },
            function (err) { console.warn('Orders error:', err.message); callback([], err); }
        );
        activeListeners[JSON.stringify(filters)] = unsub;
        return unsub;
    }

    function subscribeKitchenOrders(callback) {
        // Kitchen only sees pending and preparing orders (ready orders disappear from kitchen)
        var q = db.collection('orders').where('status', 'in', ['pending', 'preparing']);
        var unsub = q.onSnapshot(
            function (snap) {
                var orders = [];
                snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; orderCache[doc.id] = d; orders.push(d); });
                orders.sort(function (a, b) {
                    var aTime = a.createdAt ? (a.createdAt.toDate ? a.createdAt.toDate().getTime() : a.createdAt) : 0;
                    var bTime = b.createdAt ? (b.createdAt.toDate ? b.createdAt.toDate().getTime() : b.createdAt) : 0;
                    return aTime - bTime;
                });
                callback(orders, null);
            },
            function (err) { callback([], err); }
        );
        activeListeners['kitchen'] = unsub;
        return unsub;
    }

    function subscribeCashierOrders(callback) {
        var q = db.collection('orders').where('status', 'in', ['ready', 'payment_pending']);
        var unsub = q.onSnapshot(
            function (snap) {
                var orders = [];
                snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; orderCache[doc.id] = d; orders.push(d); });
                orders.sort(function (a, b) {
                    var aTime = a.createdAt ? (a.createdAt.toDate ? a.createdAt.toDate().getTime() : a.createdAt) : 0;
                    var bTime = b.createdAt ? (b.createdAt.toDate ? b.createdAt.toDate().getTime() : b.createdAt) : 0;
                    return aTime - bTime;
                });
                callback(orders, null);
            },
            function (err) { callback([], err); }
        );
        activeListeners['cashier'] = unsub;
        return unsub;
    }

    function getStatusLabel(status, lang) { return (STATUS_LABELS[lang || 'en'] || STATUS_LABELS.en)[status] || status; }
    function getStatusColor(status) { return STATUS_COLORS[status] || '#888'; }

    function getTableOrders(tableNumber, callback) {
        db.collection('orders').where('tableNumber', '==', tableNumber).get().then(function(snap) {
            var orders = [];
            snap.forEach(function(doc) {
                var d = doc.data();
                d.id = doc.id;
                orders.push(d);
            });
            orders.sort(function(a, b) {
                var aTime = a.createdAt ? (a.createdAt.toDate ? a.createdAt.toDate().getTime() : a.createdAt) : 0;
                var bTime = b.createdAt ? (b.createdAt.toDate ? b.createdAt.toDate().getTime() : b.createdAt) : 0;
                return bTime - aTime;
            });
            if (callback) callback(orders);
            return orders;
        }).catch(function(err) {
            if (callback) callback([]);
            return [];
        });
    }

    function completeTableOrders(tableNumber, paymentMethod, cashierName, tax, discount) {
        return getTableOrders(tableNumber).then(function(orders) {
            var activeOrders = orders.filter(function(o) { return o.status !== 'completed'; });
            if (!activeOrders.length) return Promise.resolve({ total: 0, sales: [] });
            
            var sales = [];
            var total = 0;
            var batch = db.batch();
            
            activeOrders.forEach(function(order) {
                var subtotal = order.totalPrice || 0;
                var extrasTotal = (order.extras || []).reduce(function(sum, ex) { return sum + (ex.price || 0); }, 0);
                var finalTotal = subtotal + extrasTotal + (tax || 0) - (discount || 0);
                
                var now = new Date();
                var dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
                var saleData = {
                    orderId: order.id,
                    tableNumber: order.tableNumber,
                    items: order.items,
                    extras: order.extras || [],
                    subtotal: subtotal,
                    extrasTotal: extrasTotal,
                    tax: tax || 0,
                    discount: discount || 0,
                    total: finalTotal,
                    paymentMethod: paymentMethod || 'cash',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                    date: dateStr,
                    cashier: cashierName || 'system',
                    captain: order.createdByName || '',
                };
                sales.push(saleData);
                total += finalTotal;
                
                var orderRef = db.collection('orders').doc(order.id);
                batch.update(orderRef, {
                    status: 'completed',
                    paymentMethod: paymentMethod || 'cash',
                    completedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
            
            return batch.commit().then(function() {
                var salePromises = sales.map(function(sale) { return db.collection('sales').add(sale); });
                return Promise.all(salePromises).then(function() {
                    // Clear all order cache for this table to ensure fresh state
                    if (window.POS_ORDERS) {
                        POS_ORDERS.orderCache = {};
                    }
                    return POS_TABLES.closeTable(tableNumber);
                }).then(function() {
                    return { total: total, sales: sales };
                });
            });
        });
    }

    function addServiceItemToOrder(orderId, item) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var extras = data.extras || [];
            var qty = item.quantity || 1;
            var unitPrice = (parseFloat(item.price) || 0) / qty;
            
            // Add individual items for each quantity
            for (var i = 0; i < qty; i++) {
                var newExtra = {
                    name: item.name || '',
                    price: unitPrice,
                    quantity: 1,
                    image: item.image || '',
                };
                extras.push(newExtra);
            }
            
            var itemsTotal = (data.items || []).reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
            var extrasTotal = extras.reduce(function(sum, e) { return sum + (e.price || 0); }, 0);
            var newTotal = itemsTotal + extrasTotal;
            orderCache[orderId] = Object.assign({}, data, { extras: extras, totalPrice: newTotal });
            return db.collection('orders').doc(orderId).update({
                extras: extras,
                totalPrice: newTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function() {
                return { extras: extras, newTotal: newTotal };
            });
        });
    }

    function addItemsToOrder(orderId, itemsToAdd) {
        return db.collection('orders').doc(orderId).get().then(function (doc) {
            if (!doc.exists) throw new Error('Order not found');
            var data = doc.data();
            var existingItems = data.items || [];
            itemsToAdd.forEach(function(item) {
                var existingIdx = existingItems.findIndex(function(i) { return i.productId === item.productId; });
                if (existingIdx !== -1) {
                    existingItems[existingIdx].quantity += (item.quantity || 1);
                } else {
                    existingItems.push({
                        productId: item.productId || '',
                        name: item.name || '',
                        name_ku: item.name_ku || item.name || '',
                        name_ar: item.name_ar || item.name || '',
                        name_en: item.name_en || item.name || '',
                        price: parseFloat(item.price) || 0,
                        quantity: item.quantity || 1,
                        notes: item.notes || '',
                        image: item.image || '',
                    });
                }
            });
            var newTotal = existingItems.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
            orderCache[orderId] = Object.assign({}, data, { items: existingItems, totalPrice: newTotal });
            return db.collection('orders').doc(orderId).update({
                items: existingItems,
                totalPrice: newTotal,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function() {
                return { items: existingItems, newTotal: newTotal };
            });
        });
    }

    function getActiveOrderAndMerge(tableNumber, items, notes, captainId, captainName) {
        // First, check if there's an active order for this table that can be merged
        return db.collection('orders').where('tableNumber', '==', tableNumber).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending']).get().then(function(snap) {
            if (!snap.empty) {
                // Found active orders - merge into the most recent one
                var docs = snap.docs.sort(function(a, b) {
                    var aTime = a.data().createdAt ? (a.data().createdAt.toDate ? a.data().createdAt.toDate().getTime() : a.data().createdAt.seconds * 1000) : 0;
                    var bTime = b.data().createdAt ? (b.data().createdAt.toDate ? b.data().createdAt.toDate().getTime() : b.data().createdAt.seconds * 1000) : 0;
                    return bTime - aTime;
                });
                
                var targetOrderDoc = docs[0];
                var targetOrderId = targetOrderDoc.id;
                var targetOrder = targetOrderDoc.data();
                
                // Merge items into the existing order
                return addItemsToOrder(targetOrderId, items).then(function(result) {
                    // Update table status and total
                    var table = window.POS_TABLES ? window.POS_TABLES.getTable(tableNumber) : null;
                    if (table) {
                        // Recalculate accumulated total from all active orders
                        var accumulatedTotal = 0;
                        db.collection('orders').where('tableNumber', '==', tableNumber).where('status', 'in', ['pending', 'preparing', 'ready', 'payment_pending']).get().then(function(snap) {
                            snap.forEach(function(doc) {
                                var order = doc.data();
                                accumulatedTotal += (order.totalPrice || 0) + (order.extras || []).reduce(function(s, e) { return s + (e.price || 0); }, 0);
                            });
                            window.POS_TABLES.setTableStatus(tableNumber, 'occupied', { 
                                orderId: targetOrderId, 
                                total: accumulatedTotal 
                            });
                        }).catch(function(err) {
                            console.warn('Error accumulating totals:', err);
                            // Fallback: use the updated order total
                            window.POS_TABLES.setTableStatus(tableNumber, 'occupied', { 
                                orderId: targetOrderId, 
                                total: result.newTotal 
                            });
                        });
                    }
                    if (window.POS_SOUND) {
                        window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.NEW_ORDER);
                    }
                    return { merged: true, orderId: targetOrderId, isNewBatch: true };
                });
            } else {
                // No active orders - create a new one
                return createOrder(tableNumber, items, notes, captainId, captainName).then(function(newOrderId) {
                    var table = window.POS_TABLES ? window.POS_TABLES.getTable(tableNumber) : null;
                    if (table) {
                        var newTotal = items.reduce(function(sum, i) { return sum + ((i.price || 0) * (i.quantity || 1)); }, 0);
                        window.POS_TABLES.setTableStatus(tableNumber, 'occupied', { 
                            orderId: newOrderId, 
                            total: newTotal 
                        });
                    }
                    if (window.POS_SOUND) {
                        window.POS_SOUND.play(window.POS_SOUND.SOUND_TYPES.NEW_ORDER);
                    }
                    return { merged: false, orderId: newOrderId, isNewBatch: true };
                });
            }
        });
    }

    return {
        STATUS_FLOW: STATUS_FLOW, STATUS_LABELS: STATUS_LABELS, STATUS_COLORS: STATUS_COLORS,
        createOrder: createOrder, updateStatus: updateStatus, nextStatus: nextStatus,
        requestPayment: requestPayment, completeOrder: completeOrder, completeTableOrders: completeTableOrders,
        getTableOrder: getTableOrder, getTableOrders: getTableOrders,
        updateOrder: updateOrder, subscribeOrder: subscribeOrder,
        subscribeOrders: subscribeOrders,
        subscribeKitchenOrders: subscribeKitchenOrders, subscribeCashierOrders: subscribeCashierOrders,
        getStatusLabel: getStatusLabel, getStatusColor: getStatusColor, orderCache: orderCache,
        addOrderItem: addOrderItem, addServiceItemToOrder: addServiceItemToOrder,
        addItemsToOrder: addItemsToOrder, getActiveOrderAndMerge: getActiveOrderAndMerge,
    };
})();
