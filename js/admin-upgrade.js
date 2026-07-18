// admin-upgrade.js — Upgrade admin.js with new POS sections
// Adds: Tables view, Orders monitor, Users management, Receipt printing
// Extends existing admin.js without breaking it

(function () {
    'use strict';

    // Store original loadAdminSection
    var originalLoadAdminSection = window.loadAdminSection;

    // Override loadAdminSection to add new sections
    window.loadAdminSection = function (section) {
        if (section === 'tables') { loadTableManagement(); return; }
        if (section === 'orders') { loadOrdersMonitor(); return; }
        if (section === 'users') { loadUserManagement(); return; }
        if (section === 'service') { loadServiceManagement(); return; }
        // Call original for dashboard, items, categories, cashier, settings, logout
        originalLoadAdminSection(section);
    };

    window.refreshTableDetail = function(tableNumber) {
        var table = POS_TABLES.getTable(tableNumber);
        if (!table) {
            setTimeout(function() { POS_TABLES.initTables().then(function() { window.openTableDetail(tableNumber); }); }, 500);
            return;
        }
        
        POS_ORDERS.getTableOrders(tableNumber, function(orders) {
            if (!orders || orders.length === 0) {
                window.openTableDetail(tableNumber);
                return;
            }
            
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
            if (!S) {
                S = {
                    tables: 'Tables', available: 'Available', occupied: 'Occupied', preparing: 'Preparing', ready: 'Ready', paymentPending: 'Payment Pending'
                };
            }
            if (!window.i18n && window.POS_TABLES) {
                S.available = POS_TABLES.getStatusConfig('available', lang).label;
                S.occupied = POS_TABLES.getStatusConfig('occupied', lang).label;
                S.preparing = POS_TABLES.getStatusConfig('preparing', lang).label;
                S.ready = POS_TABLES.getStatusConfig('ready', lang).label;
                S.paymentPending = POS_TABLES.getStatusConfig('payment_pending', lang).label;
            }
            
            var allItemsHtml = '';
            var allExtrasHtml = '';
            var total = 0;
            var extrasTotal = 0;
            var activeOrders = orders.filter(function(o) { return o.status !== 'completed'; });
            
            orders.forEach(function(order) {
                if (order.items && order.items.length > 0) {
                    order.items.forEach(function (item) {
                        var itemLang = localStorage.getItem('selectedLang') || 'ku';
                        allItemsHtml += '<tr><td>' + (item['name_' + itemLang] || item.name || '—') + '</td><td>' + (item.quantity || 1) + '</td><td>' + (item.price || 0).toLocaleString() + '</td><td>' + ((item.price || 0) * (item.quantity || 1)).toLocaleString() + '</td></tr>';
                    });
                    total += order.totalPrice || 0;
                }
                
                if (order.extras && order.extras.length > 0) {
                    order.extras.forEach(function(ex) {
                        extrasTotal += ex.price || 0;
                        allExtrasHtml += '<tr style="border-top:1px solid rgba(255,255,255,0.1);"><td colspan="2"><em>' + ex.name + '</em></td><td colspan="2" style="text-align:right;color:var(--gold);">+' + (ex.price || 0).toLocaleString() + ' IQD</td></tr>';
                    });
                }
            });
            
            var finalTotal = total + extrasTotal;
            var activeOrder = activeOrders[0];
            var orderId = activeOrder ? activeOrder.id : '';
            
            var html =
                '<div class="table-detail-header">' +
                    '<h3>Table ' + tableNumber + ' (' + activeOrders.length + ' orders)</h3>' +
                    '<span class="table-detail-status status-' + table.status + '">' + POS_TABLES.getStatusConfig(table.status, lang).label + '</span>' +
                '</div>' +
                '<div class="table-detail-body">' +
                    (allItemsHtml ? '<div class="table-detail-items"><h4>Current Order</h4><table class="admin-table"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead><tbody>' + allItemsHtml + allExtrasHtml + '</tbody></table></div>' : '<p style="color:#888">No active order</p>') +
                    '<div class="table-detail-total">Subtotal: <span style="color:var(--text-secondary);">' + total.toLocaleString() + ' IQD</span></div>' +
                    (extrasTotal > 0 ? '<div class="table-detail-total">Extras: <span style="color:var(--gold);">+' + extrasTotal.toLocaleString() + ' IQD</span></div>' : '') +
                    '<div class="table-detail-total">Grand Total: <strong>' + finalTotal.toLocaleString() + ' IQD</strong></div>' +
                '</div>' +
                '<div class="table-detail-actions">' +
                    '<button class="btn-primary" onclick="openExtrasModal(\'' + orderId + '\', ' + tableNumber + ')">➕ Add Extras</button>' +
                    '<button class="btn-primary" onclick="openServiceModalFromTable(\'' + orderId + '\', ' + tableNumber + ')">💰 Add Service</button>' +
                    '<button class="btn-primary" onclick="openReceipt(\'' + orderId + '\', ' + tableNumber + ')">🖨️ Print Receipt</button>' +
                '</div>' +
            '</div>';
            
            var container = document.getElementById('tablesVisualGrid');
            if (container) {
                container.innerHTML = '<div class="table-detail-panel">' + html + '<button class="btn-secondary" onclick="renderVisualTables(POS_TABLES.getTables())" style="margin-top:16px">← Back to Tables</button></div>';
            }
        });
    }

    /* ============ TABLE MANAGEMENT ============ */

    function loadTableManagement() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
        if (!S) {
            S = {
                tables: 'Tables', available: 'Available', occupied: 'Occupied', preparing: 'Preparing', ready: 'Ready', paymentPending: 'Payment Pending', billRequested: 'Bill Requested', billReady: 'Bill Ready'
            };
        }
        if (!window.i18n && window.POS_TABLES) {
            S.available = POS_TABLES.getStatusConfig('available', lang).label;
            S.occupied = POS_TABLES.getStatusConfig('occupied', lang).label;
            S.preparing = POS_TABLES.getStatusConfig('preparing', lang).label;
            S.ready = POS_TABLES.getStatusConfig('ready', lang).label;
            S.paymentPending = POS_TABLES.getStatusConfig('payment_pending', lang).label;
            S.billRequested = POS_TABLES.getStatusConfig('bill_requested', lang).label;
            S.billReady = POS_TABLES.getStatusConfig('bill_ready', lang).label;
        }
        var _tl = function (ku, ar, en) { return lang === 'ku' ? ku : (lang === 'ar' ? ar : en); };
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        adminContent.innerHTML =
            '<div class="card">' +
                '<h2>🪑 ' + _tl('بەڕێوەبردنی مێزەکان', 'إدارة الطاولات', 'Table Management') + '</h2>' +
                '<div class="table-stats-grid" id="tableStatsGrid">' +
                    '<div class="table-stat-card stat-available">' +
                        '<div class="stat-icon">🟢</div>' +
                        '<div class="stat-info">' +
                            '<div class="stat-label">' + _tl('بەردەست', 'متاح', 'Available') + '</div>' +
                            '<div class="stat-value" id="statAvailable">0</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="table-stat-card stat-occupied">' +
                        '<div class="stat-icon">🔴</div>' +
                        '<div class="stat-info">' +
                            '<div class="stat-label">' + _tl('گیراوە', 'مشغول', 'Occupied') + '</div>' +
                            '<div class="stat-value" id="statOccupied">0</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="table-stat-card stat-preparing">' +
                        '<div class="stat-icon">🟡</div>' +
                        '<div class="stat-info">' +
                            '<div class="stat-label">' + _tl('ئامادەکردن', 'يتم التحضير', 'Preparing') + '</div>' +
                            '<div class="stat-value" id="statPreparing">0</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="table-stat-card stat-ready">' +
                        '<div class="stat-icon">🔵</div>' +
                        '<div class="stat-info">' +
                            '<div class="stat-label">' + _tl('ئامادەیە', 'جاهز', 'Ready') + '</div>' +
                            '<div class="stat-value" id="statReady">0</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="table-stat-card stat-bill-requested">' +
                        '<div class="stat-icon">🟠</div>' +
                        '<div class="stat-info">' +
                            '<div class="stat-label">' + _tl('داواکردنی حساب', 'طلب الفاتورة', 'Bill Requested') + '</div>' +
                            '<div class="stat-value" id="statBillRequested">0</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="table-stat-card stat-bill-ready">' +
                        '<div class="stat-icon">🟤</div>' +
                        '<div class="stat-info">' +
                            '<div class="stat-label">' + _tl('حساب ئامادەیە', 'الفاتورة جاهزة', 'Bill Ready') + '</div>' +
                            '<div class="stat-value" id="statBillReady">0</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="tables-visual-grid" id="tablesVisualGrid">' +
                    '<div class="loading">Loading tables...</div>' +
                '</div>' +
            '</div>';
        POS_TABLES.subscribe(function (tables) {
            renderVisualTables(tables);
            updateTableStats(tables);
        });
    }

    function updateTableStats(tables) {
        var stats = {
            available: 0,
            occupied: 0,
            preparing: 0,
            ready: 0,
            bill_requested: 0,
            bill_ready: 0
        };

        tables.forEach(function(t) {
            if (stats[t.status] !== undefined) {
                stats[t.status]++;
            }
        });

        var statAvailable = document.getElementById('statAvailable');
        var statOccupied = document.getElementById('statOccupied');
        var statPreparing = document.getElementById('statPreparing');
        var statReady = document.getElementById('statReady');
        var statBillRequested = document.getElementById('statBillRequested');
        var statBillReady = document.getElementById('statBillReady');

        if (statAvailable) statAvailable.textContent = stats.available;
        if (statOccupied) statOccupied.textContent = stats.occupied;
        if (statPreparing) statPreparing.textContent = stats.preparing;
        if (statReady) statReady.textContent = stats.ready;
        if (statBillRequested) statBillRequested.textContent = stats.bill_requested;
        if (statBillReady) statBillReady.textContent = stats.bill_ready;
    }

    function renderVisualTables(tables) {
        var grid = document.getElementById('tablesVisualGrid');
        if (!grid) return;
        var html = '';
        var iconUrl = 'https://cdn-icons-png.flaticon.com/128/1663/1663945.png';
        tables.forEach(function (t) {
            var num = t.numberInt || parseInt(t.number) || t.number;
            var conf = POS_TABLES.getStatusConfig(t.status, localStorage.getItem('selectedLang') || 'ku');
            html += '<div class="visual-table status-' + t.status + '" data-table="' + num + '">' +
                '<div class="visual-table-top">' +
                    '<span class="visual-table-num">' + num + '</span>' +
                    '<span class="visual-table-status-dot" style="background:' + conf.color + '"></span>' +
                '</div>' +
                '<div class="visual-table-body">' +
                    '<img class="visual-table-icon" src="' + iconUrl + '" alt="table" style="width:32px;height:32px;object-fit:contain;opacity:0.8">' +
                '</div>' +
                '<div class="visual-table-info">' +
                    '<span class="visual-table-label" style="color:' + conf.color + '">' + conf.label + '</span>' +
                    '<span class="visual-table-time">' + POS_TABLES.getElapsedTime(t) + '</span>' +
                    '<span class="visual-table-total" style="color:#FFD700;">' + (t.currentOrderTotal ? t.currentOrderTotal.toLocaleString() + ' IQD' : '') + '</span>' +
                '</div>' +
            '</div>';
        });
        grid.innerHTML = html;

        // Make table cards clickable to open order modal
        grid.querySelectorAll('.visual-table').forEach(function (card) {
            card.addEventListener('click', function (e) {
                var num = parseInt(this.getAttribute('data-table'));
                if (window.viewTableOrders) {
                    viewTableOrders(num);
                } else {
                    alert('Order modal not loaded. Please refresh the page.');
                }
            });
            card.style.cursor = 'pointer';
        });
    }

function openTableDetail(tableNumber) {
        var table = POS_TABLES.getTable(tableNumber);
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
        if (!S) {
            S = {
                tables: 'Tables', available: 'Available', occupied: 'Occupied', preparing: 'Preparing', ready: 'Ready', paymentPending: 'Payment Pending'
            };
        }
        if (!window.i18n && window.POS_TABLES) {
            S.available = POS_TABLES.getStatusConfig('available', lang).label;
            S.occupied = POS_TABLES.getStatusConfig('occupied', lang).label;
            S.preparing = POS_TABLES.getStatusConfig('preparing', lang).label;
            S.ready = POS_TABLES.getStatusConfig('ready', lang).label;
            S.paymentPending = POS_TABLES.getStatusConfig('payment_pending', lang).label;
        }
        if (!table) return;

        var existingOrder = POS_ORDERS.getTableOrder(tableNumber);
        var itemsHtml = '';
        var extrasHtml = '';
        var total = table.currentOrderTotal || 0;
        var extrasTotal = 0;
        
        if (existingOrder && existingOrder.items) {
            existingOrder.items.forEach(function (item, idx) {
                var lang = localStorage.getItem('selectedLang') || 'ku';
                var itemName = (item['name_' + lang] || item.name || '—');
                var qty = (item.quantity || 1);
                var price = (item.price || 0);
                var subtotal = price * qty;
                itemsHtml += '<tr data-idx="' + idx + '">' +
                    '<td>' + itemName + '</td>' +
                    '<td>' + qty + '</td>' +
                    '<td>' + price.toLocaleString() + '</td>' +
                    '<td>' + subtotal.toLocaleString() + '</td>' +
                    '<td class="action-cell">' +
                        '<button class="icon-btn edit-btn" onclick="editOrderItem(\'' + orderId + '\', ' + idx + ', ' + tableNumber + ')" title="Edit">✏️</button>' +
                        '<button class="icon-btn delete-btn" onclick="deleteOrderItem(\'' + orderId + '\', ' + idx + ', ' + tableNumber + ')" title="Delete">🗑️</button>' +
                    '</td>' +
                '</tr>';
            });
            total = existingOrder.totalPrice || total;
        }
        
        if (existingOrder && existingOrder.extras) {
            extrasTotal = window.POS_EXTRAS ? window.POS_EXTRAS.calculateExtrasTotal(existingOrder.extras) : 0;
            if (existingOrder.extras.length > 0) {
                existingOrder.extras.forEach(function(ex, idx) {
                    extrasHtml += '<tr class="extra-row" data-extra-idx="' + idx + '">' +
                        '<td colspan="2"><em>' + ex.name + '</em></td>' +
                        '<td colspan="2" style="text-align:right;color:var(--gold);">+' + (ex.price || 0).toLocaleString() + ' IQD</td>' +
                        '<td class="action-cell">' +
                            '<button class="icon-btn delete-btn" onclick="deleteExtraItem(\'' + orderId + '\', ' + idx + ', ' + tableNumber + ')" title="Delete Extra">🗑️</button>' +
                        '</td>' +
                    '</tr>';
                });
            }
        }
        
        var finalTotal = total + extrasTotal;
        var orderId = existingOrder ? existingOrder.id : '';
        
        var html =
            '<div class="table-detail-header">' +
                '<h3>Table ' + tableNumber + '</h3>' +
                '<span class="table-detail-status status-' + table.status + '">' + POS_TABLES.getStatusConfig(table.status, localStorage.getItem('selectedLang') || 'ku').label + '</span>' +
            '</div>' +
            '<div class="table-detail-body">' +
                (itemsHtml ? '<div class="table-detail-items"><h4>Current Order</h4><table class="admin-table"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Subtotal</th><th>Actions</th></tr></thead><tbody>' + itemsHtml + extrasHtml + '</tbody></table></div>' : '<p style="color:#888">No active order</p>') +
                '<div class="table-detail-total">Subtotal: <span style="color:var(--text-secondary);">' + total.toLocaleString() + ' IQD</span></div>' +
                (extrasTotal > 0 ? '<div class="table-detail-total">Extras: <span style="color:var(--gold);">+' + extrasTotal.toLocaleString() + ' IQD</span></div>' : '') +
                '<div class="table-detail-total">Grand Total: <strong>' + finalTotal.toLocaleString() + ' IQD</strong></div>' +
            '</div>' +
            '<div class="table-detail-actions">' +
                '<button class="btn-primary" onclick="openExtrasModal(\'' + orderId + '\', ' + tableNumber + ')">➕ Add Extras</button>' +
                (orderId ? '<button class="btn-primary" onclick="openServiceModalFromTable(\'' + orderId + '\', ' + tableNumber + '">💰 Add Service</button>' : '') +
                (table.status !== 'empty' ? '<button class="btn-danger" onclick="POS_TABLES.closeTable(' + tableNumber + '); renderVisualTables(POS_TABLES.getTables());">Close Table</button>' : '') +
                (orderId ? '<button class="btn-primary" onclick="openReceipt(\'' + orderId + '\', ' + tableNumber + ')">🖨️ Print Receipt</button>' : '') +
            '</div>' +
        '</div>';

        var container = document.getElementById('tablesVisualGrid');
        if (container) {
            container.innerHTML = '<div class="table-detail-panel">' + html + '<button class="btn-secondary" onclick="renderVisualTables(POS_TABLES.getTables())" style="margin-top:16px">← Back to Tables</button></div>';
        }
    }

    /* ============ ORDERS MONITOR ============ */

    function loadOrdersMonitor() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
        if (!S) {
            S = {
                tables: 'Tables', available: 'Available', occupied: 'Occupied', preparing: 'Preparing', ready: 'Ready', paymentPending: 'Payment Pending',
                all: 'All', pending: 'Pending', served: 'Served', order: 'Order', items: 'Items', total: 'Total', time: 'Time', actions: 'Actions',
                liveOrders: 'Live Orders', orderHistory: 'Order History'
            };
        }
        if (!window.i18n && window.POS_TABLES) {
            S.available = POS_TABLES.getStatusConfig('available', lang).label;
            S.occupied = POS_TABLES.getStatusConfig('occupied', lang).label;
            S.preparing = POS_TABLES.getStatusConfig('preparing', lang).label;
            S.ready = POS_TABLES.getStatusConfig('ready', lang).label;
            S.paymentPending = POS_TABLES.getStatusConfig('payment_pending', lang).label;
        }
        if (!S.all) S.all = 'All';
        if (!S.pending) S.pending = 'Pending';
        if (!S.preparing) S.preparing = 'Preparing';
        if (!S.ready) S.ready = 'Ready';
        if (!S.served) S.served = 'Served';
        if (!S.items) S.items = 'items';
        if (!S.actions) S.actions = 'Actions';
        var _tl = function (ku, ar, en) { return lang === 'ku' ? ku : (lang === 'ar' ? ar : en); };
        S.liveOrders = _tl('داواکارییە زیندووەکان', 'الطلبات المباشرة', 'Live Orders');
        S.orderHistory = _tl('مێژووی داواکاری', 'سجل الطلبات', 'Order History');
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        adminContent.innerHTML =
            '<div class="card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">' +
                    '<h2 style="color:var(--primary-color,#D4AF37);">📋 ' + (S.liveOrders || 'Live Orders') + '</h2>' +
                    '<button id="toggleHistoryBtn" class="btn-primary" style="padding:8px 16px;background:var(--primary-gradient,linear-gradient(135deg,#D4AF37,#B8910C));color:#000;border:none;border-radius:6px;font-weight:700;cursor:pointer;">📜 ' + (S.orderHistory || 'Order History') + '</button>' +
                '</div>' +
                '<div id="liveOrdersSection">' +
                    '<div class="orders-filter-bar">' +
                        '<button class="orders-filter-btn active" data-filter="all">' + (S.all || 'All') + '</button>' +
                        '<button class="orders-filter-btn" data-filter="pending">' + (S.pending || 'Pending') + '</button>' +
                        '<button class="orders-filter-btn" data-filter="preparing">' + (S.preparing || 'Preparing') + '</button>' +
                        '<button class="orders-filter-btn" data-filter="ready">' + (S.ready || 'Ready') + '</button>' +
                        '<button class="orders-filter-btn" data-filter="completed">Served</button>' +
                    '</div>' +
                    '<div id="ordersMonitorList"><div class="loading">Loading orders...</div></div>' +
                '</div>' +
                '<div id="orderHistorySection" style="display:none;">' +
                    '<div style="margin-bottom:20px;padding:15px;background:var(--primary-light,rgba(212,175,55,0.08));border:1px solid var(--primary-border,rgba(212,175,55,0.2));border-radius:8px;">' +
                        '<h4 style="margin:0 0 10px 0;color:var(--primary-color,#D4AF37);">Search & Filter</h4>' +
                        '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
                            '<input type="text" id="searchTable" placeholder="Table Number" style="flex:1;min-width:120px;padding:8px;border:1px solid var(--primary-border,rgba(212,175,55,0.3));border-radius:6px;background:var(--bg-dark,rgba(0,0,0,0.3));color:var(--text-primary,#fff);">' +
                            '<input type="date" id="searchDate" style="flex:1;min-width:140px;padding:8px;border:1px solid var(--primary-border,rgba(212,175,55,0.3));border-radius:6px;background:var(--bg-dark,rgba(0,0,0,0.3));color:var(--text-primary,#fff);">' +
                            '<select id="searchMonth" style="flex:1;min-width:120px;padding:8px;border:1px solid var(--primary-border,rgba(212,175,55,0.3));border-radius:6px;background:var(--bg-dark,rgba(0,0,0,0.3));color:var(--text-primary,#fff);">' +
                            '<option value="">All Months</option>' +
                            '<option value="January">January</option>' +
                            '<option value="February">February</option>' +
                            '<option value="March">March</option>' +
                            '<option value="April">April</option>' +
                            '<option value="May">May</option>' +
                            '<option value="June">June</option>' +
                            '<option value="July">July</option>' +
                            '<option value="August">August</option>' +
                            '<option value="September">September</option>' +
                            '<option value="October">October</option>' +
                            '<option value="November">November</option>' +
                            '<option value="December">December</option>' +
                            '</select>' +
                            '<input type="number" id="searchYear" placeholder="Year" min="2020" max="2030" style="flex:1;min-width:100px;padding:8px;border:1px solid var(--primary-border,rgba(212,175,55,0.3));border-radius:6px;background:var(--bg-dark,rgba(0,0,0,0.3));color:var(--text-primary,#fff);">' +
                            '<button onclick="loadOrderHistory()" style="padding:8px 16px;background:var(--primary-gradient,linear-gradient(135deg,#D4AF37,#B8910C));color:#000;border:none;border-radius:6px;font-weight:700;cursor:pointer;">Search</button>' +
                            '<button onclick="clearHistoryFilters()" style="padding:8px 16px;background:rgba(255,255,255,0.1);color:var(--text-primary,#fff);border:1px solid var(--primary-border,rgba(212,175,55,0.3));border-radius:6px;font-weight:700;cursor:pointer;">Clear</button>' +
                        '</div>' +
                    '</div>' +
                    '<div id="orderHistoryTable"><div class="loading">Loading...</div></div>' +
                '</div>' +
            '</div>';
        loadAllOrders('all');
        document.querySelectorAll('.orders-filter-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('.orders-filter-btn').forEach(function (b) { b.classList.remove('active'); });
                this.classList.add('active');
                loadAllOrders(this.getAttribute('data-filter'));
            });
        });
        
        var toggleBtn = document.getElementById('toggleHistoryBtn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', function() {
                var liveSection = document.getElementById('liveOrdersSection');
                var historySection = document.getElementById('orderHistorySection');
                if (liveSection.style.display === 'none') {
                    liveSection.style.display = 'block';
                    historySection.style.display = 'none';
                    toggleBtn.textContent = '📜 ' + (S.orderHistory || 'Order History');
                } else {
                    liveSection.style.display = 'none';
                    historySection.style.display = 'block';
                    toggleBtn.textContent = '📋 ' + (S.liveOrders || 'Live Orders');
                    loadOrderHistory();
                }
            });
        }
    }

    function loadAllOrders(filter) {
        var container = document.getElementById('ordersMonitorList');
        if (!container) return;
        POS_ORDERS.subscribeOrders(function (orders, err) {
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
        orders.forEach(function (o) {
            var statusColor = POS_ORDERS.getStatusColor(o.status);
            var statusLabel = POS_ORDERS.getStatusLabel(o.status, lang);
            var itemsHtml = '';
            (o.items || []).forEach(function (item) {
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

    function loadOrderHistory() {
        var container = document.getElementById('orderHistoryTable');
        if (!container) return;
        container.innerHTML = '<div class="loading">Loading...</div>';
        
        var db = firebase.firestore();
        var searchTable = document.getElementById('searchTable').value.trim();
        var searchDate = document.getElementById('searchDate').value;
        var searchMonth = document.getElementById('searchMonth').value;
        var searchYear = document.getElementById('searchYear').value.trim();

        db.collection('completedOrders').orderBy('completedAt', 'desc').limit(100).get().then(function(snap) {
            if (snap.empty) {
                container.innerHTML = '<p style="color:var(--text-secondary,#888);padding:20px;">No completed orders yet.</p>';
                return;
            }

            var filteredOrders = [];
            snap.forEach(function(doc) {
                var order = doc.data();
                order.id = doc.id;
                
                var match = true;
                if (searchTable && order.tableNumber !== parseInt(searchTable)) {
                    match = false;
                }
                if (searchDate && order.completedDate !== searchDate) {
                    match = false;
                }
                if (searchMonth && order.completedMonth !== searchMonth) {
                    match = false;
                }
                if (searchYear && order.completedYear !== parseInt(searchYear)) {
                    match = false;
                }
                
                if (match) {
                    filteredOrders.push(order);
                }
            });

            if (filteredOrders.length === 0) {
                container.innerHTML = '<p style="color:var(--text-secondary,#888);padding:20px;">No orders match your search criteria.</p>';
                return;
            }

            var html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;">';
            
            filteredOrders.forEach(function(order) {
                var dateStr = order.completedDate || '—';
                var timeStr = order.completedTime || '—';
                var totalStr = (order.totalPrice || 0).toLocaleString() + ' IQD';
                var itemsCount = order.totalItems || 0;
                
                html += '<div class="order-monitor-card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));border-radius:12px;padding:16px;box-shadow:0 4px 12px var(--shadow-color,rgba(0,0,0,0.3));">' +
                    '<div class="order-monitor-top" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
                        '<span class="order-monitor-table" style="font-size:1.1rem;font-weight:700;color:var(--primary-color,#D4AF37);">Table ' + order.tableNumber + '</span>' +
                        '<span class="order-monitor-status" style="background:rgba(76,175,80,0.2);color:#4CAF50;padding:4px 10px;border-radius:12px;font-size:0.75rem;font-weight:600;">Completed</span>' +
                    '</div>' +
                    '<div style="margin-bottom:12px;color:var(--text-secondary,#888);font-size:0.85rem;">' +
                        '<div style="display:flex;gap:12px;margin-bottom:4px;">' +
                            '<span>📅 ' + dateStr + '</span>' +
                            '<span>🕐 ' + timeStr + '</span>' +
                        '</div>' +
                        '<span>📦 ' + itemsCount + ' items</span>' +
                    '</div>' +
                    '<div class="order-monitor-bottom" style="display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid var(--border-color,rgba(212,175,55,0.15));">' +
                        '<span class="order-monitor-total" style="font-size:1.2rem;font-weight:800;color:var(--text-primary,#fff);">' + totalStr + '</span>' +
                        '<div class="order-monitor-actions" style="display:flex;gap:8px;">' +
                            '<button class="btn-sm btn-primary" onclick="viewCompletedOrder(\'' + order.id + '\')" style="padding:6px 12px;background:var(--secondary-gradient,linear-gradient(135deg,#2196F3,#1976D2));color:#fff;border:none;border-radius:6px;font-weight:600;font-size:0.8rem;cursor:pointer;">View</button>' +
                            '<button class="btn-sm btn-success" onclick="printCompletedOrder(\'' + order.id + '\')" style="padding:6px 12px;background:var(--success-gradient,linear-gradient(135deg,#4CAF50,#388E3C));color:#fff;border:none;border-radius:6px;font-weight:600;font-size:0.8rem;cursor:pointer;">Print</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';
            });

            html += '</div>';
            html += '<p style="margin-top:20px;color:var(--text-secondary,#888);font-size:0.85rem;">Showing ' + filteredOrders.length + ' orders</p>';
            container.innerHTML = html;
        }).catch(function(err) {
            container.innerHTML = '<p style="color:var(--danger-color,#C62828);padding:20px;">Error loading completed orders: ' + err.message + '</p>';
        });
    }

    window.clearHistoryFilters = function() {
        document.getElementById('searchTable').value = '';
        document.getElementById('searchDate').value = '';
        document.getElementById('searchMonth').value = '';
        document.getElementById('searchYear').value = '';
        loadOrderHistory();
    };

    function formatTime(ts) {
        if (!ts) return '—';
        var d;
        if (ts.toDate) d = ts.toDate();
        else if (ts.seconds) d = new Date(ts.seconds * 1000);
        else d = new Date(ts);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    /* ============ USER MANAGEMENT ============ */

    function loadUserManagement() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
        if (!S) {
            S = {
                tables: 'Tables', available: 'Available', occupied: 'Occupied', preparing: 'Preparing', ready: 'Ready', paymentPending: 'Payment Pending'
            };
        }
        if (!window.i18n && window.POS_TABLES) {
            S.available = POS_TABLES.getStatusConfig('available', lang).label;
            S.occupied = POS_TABLES.getStatusConfig('occupied', lang).label;
            S.preparing = POS_TABLES.getStatusConfig('preparing', lang).label;
            S.ready = POS_TABLES.getStatusConfig('ready', lang).label;
            S.paymentPending = POS_TABLES.getStatusConfig('payment_pending', lang).label;
        }
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        adminContent.innerHTML =
            '<div class="card">' +
                '<h2>👥 User Management</h2>' +
                '<button class="btn-primary" id="addUserBtn" style="margin-bottom:16px;">+ Add User</button>' +
                '<div id="usersList"><div class="loading">Loading users...</div></div>' +
            '</div>' +
            '<div id="userModal" class="modal-overlay">' +
                '<div class="modal">' +
                    '<div class="modal-content">' +
                        '<span class="modal-close" id="userModalClose">&times;</span>' +
                        '<h2 id="userModalTitle">Add User</h2>' +
                        '<form id="userForm">' +
                            '<div class="form-group"><label>Email</label><input type="email" id="userEmail" required></div>' +
                            '<div class="form-group"><label>Password</label><input type="password" id="userPassword" required minlength="6"></div>' +
                            '<div class="form-group"><label>Display Name</label><input type="text" id="userName"></div>' +
                            '<div class="form-group"><label>Role</label><select id="userRole">' +
                                '<option value="captain">Captain</option>' +
                                '<option value="kitchen">Kitchen</option>' +
                                '<option value="admin">Admin</option>' +
                            '</select></div>' +
                            '<button type="submit" class="btn-primary">Save User</button>' +
                            '<button type="button" class="btn-secondary" id="cancelUserBtn" style="margin-left:8px;">Cancel</button>' +
                            '<input type="hidden" id="editUserId" value="">' +
                        '</form>' +
                    '</div>' +
                '</div>' +
            '</div>';
        loadUsersList();
        wireUserEvents();
    }

    function loadUsersList() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
        if (!S) {
            S = {
                tables: 'Tables', available: 'Available', occupied: 'Occupied', preparing: 'Preparing', ready: 'Ready', paymentPending: 'Payment Pending'
            };
        }
        if (!window.i18n && window.POS_TABLES) {
            S.available = POS_TABLES.getStatusConfig('available', lang).label;
            S.occupied = POS_TABLES.getStatusConfig('occupied', lang).label;
            S.preparing = POS_TABLES.getStatusConfig('preparing', lang).label;
            S.ready = POS_TABLES.getStatusConfig('ready', lang).label;
            S.paymentPending = POS_TABLES.getStatusConfig('payment_pending', lang).label;
        }
        var container = document.getElementById('usersList');
        if (!container) return;
        POS_AUTH.getAllUsers().then(function (users) {
            if (users.length === 0) { container.innerHTML = '<p style="color:#888">No users found</p>'; return; }
            var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>';
            users.forEach(function (u) {
                var roleColors = { admin: '#D4AF37', captain: '#0277BD', kitchen: '#2E7D32' };
                html += '<tr>' +
                    '<td>' + (u.displayName || '—') + '</td>' +
                    '<td>' + u.email + '</td>' +
                    '<td><span style="color:' + (roleColors[u.role] || '#888') + ';font-weight:700;">' + (u.role || '—') + '</span></td>' +
                    '<td>' + (u.active ? '<span style="color:#2E7D32">Active</span>' : '<span style="color:#C62828">Disabled</span>') + '</td>' +
                    '<td>' +
                        '<button class="btn-sm btn-primary edit-user" data-id="' + u.id + '">Edit</button> ' +
                        '<button class="btn-sm btn-danger delete-user" data-id="' + u.id + '">Delete</button>' +
                    '</td>' +
                '</tr>';
            });
            html += '</tbody></table></div>';
            container.innerHTML = html;
            container.querySelectorAll('.edit-user').forEach(function (btn) {
                btn.addEventListener('click', function () { editUser(this.getAttribute('data-id')); });
            });
            container.querySelectorAll('.delete-user').forEach(function (btn) {
                btn.addEventListener('click', function () { deleteUser(this.getAttribute('data-id')); });
            });
        }).catch(function (e) {
            container.innerHTML = '<p style="color:#C62828">Error: ' + e.message + '</p>';
        });
    }

    function wireUserEvents() {
        var addBtn = document.getElementById('addUserBtn');
        if (addBtn) {
            addBtn.addEventListener('click', function () {
                document.getElementById('userModalTitle').textContent = 'Add User';
                document.getElementById('userForm').reset();
                document.getElementById('editUserId').value = '';
                document.getElementById('userModal').classList.add('active');
            });
        }
        var closeBtn = document.getElementById('userModalClose');
        if (closeBtn) closeBtn.addEventListener('click', function () { document.getElementById('userModal').classList.remove('active'); });
        var cancelBtn = document.getElementById('cancelUserBtn');
        if (cancelBtn) cancelBtn.addEventListener('click', function () { document.getElementById('userModal').classList.remove('active'); });
        var form = document.getElementById('userForm');
        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var email = document.getElementById('userEmail').value.trim();
                var password = document.getElementById('userPassword').value;
                var name = document.getElementById('userName').value.trim();
                var role = document.getElementById('userRole').value;
                var editId = document.getElementById('editUserId').value;
                if (editId) {
                    // Update existing
                    POS_AUTH.updateUser(editId, { displayName: name, role: role }).then(function () {
                        document.getElementById('userModal').classList.remove('active');
                        loadUsersList();
                    }).catch(function (e) { alert('Error: ' + e.message); });
                } else {
                    // Create new
                    POS_AUTH.createUser(email, password, role, name).then(function () {
                        document.getElementById('userModal').classList.remove('active');
                        loadUsersList();
                    }).catch(function (e) { alert('Error: ' + e.message); });
                }
            });
        }
    }

    function editUser(uid) {
        db.collection('users').doc(uid).get().then(function (doc) {
            if (!doc.exists) return;
            var u = doc.data();
            document.getElementById('editUserId').value = uid;
            document.getElementById('userEmail').value = u.email;
            document.getElementById('userEmail').disabled = true;
            document.getElementById('userPassword').value = '******';
            document.getElementById('userPassword').disabled = true;
            document.getElementById('userName').value = u.displayName || '';
            document.getElementById('userRole').value = u.role || 'captain';
            document.getElementById('userModalTitle').textContent = 'Edit User';
            document.getElementById('userModal').classList.add('active');
        });
    }

    function deleteUser(uid) {
        if (!confirm('Delete this user?')) return;
        POS_AUTH.deleteUserRecord(uid).then(function () { loadUsersList(); });
    }

    /* ============ SERVICE MANAGEMENT ============ */

    function loadServiceManagement() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var S = window.i18n ? (window.i18n[lang] || window.i18n[lang === 'ku' ? 'ku' : lang === 'ar' ? 'ar' : 'en']) : null;
        if (!S) {
            S = {
                service: 'Service Items', addService: 'Add Service Item', editService: 'Edit Service Item',
                serviceName: 'Item Name', serviceNameKu: 'Kurdish Name', serviceNameAr: 'Arabic Name', serviceNameEn: 'English Name',
                servicePrice: 'Price (IQD)', serviceImage: 'Image URL', save: 'Save', cancel: 'Cancel',
                deleteConfirm: 'Delete this service item?', deleted: 'Service item deleted!', saved: 'Service item saved!',
                serviceRequired: 'Please enter item name and price'
            };
        }
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        
        adminContent.innerHTML =
            '<div class="card">' +
                '<h2>💰 Service Items Management</h2>' +
                '<button class="btn-primary" id="addServiceBtn" style="margin-bottom:16px;">+ Add Service Item</button>' +
                '<div id="serviceList"><div class="loading">Loading service items...</div></div>' +
            '</div>' +
            '<div id="serviceModal" class="modal-overlay">' +
                '<div class="modal">' +
                    '<div class="modal-content">' +
                        '<span class="modal-close" id="serviceModalClose">&times;</span>' +
                        '<h2 id="serviceModalTitle">' + S.addService + '</h2>' +
                        '<form id="serviceForm">' +
                            '<div class="form-group"><label>' + S.serviceName + ' (' + S.serviceNameKu + ')</label><input type="text" id="serviceName" required></div>' +
                            '<div class="form-group"><label>' + S.serviceName + ' (' + S.serviceNameAr + ')</label><input type="text" id="serviceNameAr" required></div>' +
                            '<div class="form-group"><label>' + S.serviceName + ' (' + S.serviceNameEn + ')</label><input type="text" id="serviceNameEn" required></div>' +
                            '<div class="form-group"><label>' + S.servicePrice + '</label><input type="number" id="servicePrice" min="0" required></div>' +
                            '<div class="form-group"><label>' + S.serviceImage + '</label><input type="text" id="serviceImage" placeholder="https://..."></div>' +
                            '<div class="form-group" id="serviceImagePreviewContainer" style="display:none;"><label>Image Preview</label><img id="serviceImagePreview" style="width:100px;height:100px;object-fit:cover;border-radius:8px;"></div>' +
                            '<button type="submit" class="btn-primary">' + S.save + '</button>' +
                            '<button type="button" class="btn-secondary" id="cancelServiceBtn" style="margin-left:8px;">' + S.cancel + '</button>' +
                            '<input type="hidden" id="serviceId" value="">' +
                        '</form>' +
                    '</div>' +
                '</div>' +
            '</div>';
        
        loadServiceList();
        wireServiceEvents();
    }

    function loadServiceList() {
        var adminContent = document.getElementById('serviceList');
        if (!adminContent) return;
        
        db.collection('serviceItems').orderBy('name_en').get().then(function(snap) {
            if (snap.empty) {
                adminContent.innerHTML = '<p style="color:#888">No service items found. Add your first one!</p>';
                return;
            }
            
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>Name</th><th>Price</th><th>Actions</th></tr></thead><tbody>';
            snap.forEach(function(doc) {
                var item = doc.data();
                var displayName = item['name_' + lang] || item.name_en || item.name || '—';
                html += '<tr>' +
                    '<td>' + displayName + '</td>' +
                    '<td>' + (item.price || 0).toLocaleString() + ' IQD</td>' +
                    '<td>' +
                        '<button class="btn-sm btn-primary edit-service" data-id="' + doc.id + '">Edit</button> ' +
                        '<button class="btn-sm btn-danger delete-service" data-id="' + doc.id + '">Delete</button>' +
                    '</td>' +
                '</tr>';
            });
            html += '</tbody></table></div>';
            adminContent.innerHTML = html;
            
            adminContent.querySelectorAll('.edit-service').forEach(function(btn) {
                btn.addEventListener('click', function() { editServiceItem(this.getAttribute('data-id')); });
            });
            adminContent.querySelectorAll('.delete-service').forEach(function(btn) {
                btn.addEventListener('click', function() { deleteServiceItem(this.getAttribute('data-id')); });
            });
        }).catch(function(e) {
            adminContent.innerHTML = '<p style="color:#C62828">Error: ' + e.message + '</p>';
        });
    }

    function wireServiceEvents() {
        var addBtn = document.getElementById('addServiceBtn');
        if (addBtn) {
            addBtn.addEventListener('click', function() {
                document.getElementById('serviceModalTitle').textContent = 'Add Service Item';
                document.getElementById('serviceForm').reset();
                document.getElementById('serviceId').value = '';
                document.getElementById('serviceImagePreviewContainer').style.display = 'none';
                document.getElementById('serviceModal').classList.add('active');
            });
        }
        
        var closeBtn = document.getElementById('serviceModalClose');
        if (closeBtn) closeBtn.addEventListener('click', function() { document.getElementById('serviceModal').classList.remove('active'); });
        
        var cancelBtn = document.getElementById('cancelServiceBtn');
        if (cancelBtn) cancelBtn.addEventListener('click', function() { document.getElementById('serviceModal').classList.remove('active'); });
        
        var imageInput = document.getElementById('serviceImage');
        if (imageInput) {
            imageInput.addEventListener('input', function() {
                var previewContainer = document.getElementById('serviceImagePreviewContainer');
                var preview = document.getElementById('serviceImagePreview');
                if (this.value.trim()) {
                    preview.src = this.value.trim();
                    previewContainer.style.display = 'block';
                } else {
                    previewContainer.style.display = 'none';
                }
            });
        }
        
        var form = document.getElementById('serviceForm');
        if (form) {
            form.addEventListener('submit', function(e) {
                e.preventDefault();
                var id = document.getElementById('serviceId').value;
                var name = document.getElementById('serviceName').value.trim();
                var nameAr = document.getElementById('serviceNameAr').value.trim();
                var nameEn = document.getElementById('serviceNameEn').value.trim();
                var price = parseFloat(document.getElementById('servicePrice').value) || 0;
                var image = document.getElementById('serviceImage').value.trim();
                
                if (!name || price <= 0) { alert('Please enter valid name and price'); return; }
                
                var data = { 
                    name: name,
                    name_ku: name,
                    name_ar: nameAr,
                    name_en: nameEn,
                    price: price, 
                    image: image || '',
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp() 
                };
                
                if (id) {
                    db.collection('serviceItems').doc(id).update(data).then(function() {
                        document.getElementById('serviceModal').classList.remove('active');
                        loadServiceList();
                    });
                } else {
                    db.collection('serviceItems').add(data).then(function() {
                        document.getElementById('serviceModal').classList.remove('active');
                        loadServiceList();
                    });
                }
            });
        }
    }

    function editServiceItem(id) {
        db.collection('serviceItems').doc(id).get().then(function(doc) {
            if (!doc.exists) return;
            var item = doc.data();
            document.getElementById('serviceId').value = id;
            document.getElementById('serviceName').value = item.name || '';
            document.getElementById('serviceNameAr').value = item.name_ar || '';
            document.getElementById('serviceNameEn').value = item.name_en || '';
            document.getElementById('servicePrice').value = item.price || '';
            document.getElementById('serviceImage').value = item.image || '';
            document.getElementById('serviceModalTitle').textContent = 'Edit Service Item';
            document.getElementById('serviceModal').classList.add('active');
        });
    }

    function deleteServiceItem(id) {
        if (!confirm('Delete this service item?')) return;
        db.collection('serviceItems').doc(id).delete().then(function() { loadServiceList(); });
    }

    /* ============ RECEIPT PRINTING ============ */

    window.openReceipt = function (orderId, tableNumber) {
        var order = POS_ORDERS.orderCache[orderId];
        if (!order) {
            db.collection('orders').doc(orderId).get().then(function (doc) {
                if (doc.exists) {
                    var d = doc.data();
                    d.id = doc.id;
                    POS_ORDERS.orderCache[doc.id] = d;
                    showReceiptWindow(d, tableNumber);
                }
            });
        } else {
            showReceiptWindow(order, tableNumber);
        }
    };

    function showReceiptWindow(order, tableNumber) {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var itemsHtml = '';
        var total = 0;
        (order.items || []).forEach(function (item) {
            var sub = (item.price || 0) * (item.quantity || 1);
            total += sub;
            var itemImage = item.image || '';
            var imgHtml = itemImage 
                ? '<img src="' + itemImage + '" alt="' + (item['name_' + lang] || item.name || '—') + '" style="width:30px;height:30px;object-fit:cover;border-radius:4px;margin-right:8px;vertical-align:middle;">'
                : '<span style="display:inline-block;width:30px;height:30px;background:linear-gradient(135deg,#666,#444);border-radius:4px;margin-right:8px;vertical-align:middle;font-size:10px;color:#fff;text-align:center;line-height:30px;">☕</span>';
            itemsHtml += '<tr><td style="vertical-align:middle;">' + imgHtml + (item['name_' + lang] || item.name || '—') + '</td><td style="text-align:center;">' + (item.quantity || 1) + '</td><td style="text-align:right;">' + (item.price || 0).toLocaleString() + '</td><td style="text-align:right;">' + sub.toLocaleString() + '</td></tr>';
        });
        
        var extrasTotal = 0;
        var extrasHtml = '';
        if (order.extras && order.extras.length > 0) {
            order.extras.forEach(function(ex) {
                extrasTotal += ex.price || 0;
                extrasHtml += '<tr style="border-top:1px dashed #e0e0e0;"><td colspan="2" style="font-style:italic;">' + ex.name + '</td><td colspan="2" style="text-align:right;color:#D4AF37;">+' + (ex.price || 0).toLocaleString() + ' IQD</td></tr>';
            });
        }
        
        var finalTotal = total + extrasTotal;
        var now = new Date();
        var receiptHtml =
            '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Receipt</title>' +
            '<style>@page { margin: 0; size: 80mm auto; }*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Segoe UI",Arial,sans-serif;background:#f5f5f5;color:#000;padding:20px;font-size:14px}.rec{max-width:85mm;margin:0 auto;background:#fff;padding:24px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1)}.rec-header{text-align:center;margin-bottom:20px}.rec-logo{width:50px;height:50px;border-radius:50%;margin:0 auto 12px;background:linear-gradient(135deg,#D4AF37,#B8910C);display:flex;align-items:center;justify-content:center;font-size:24px;}.rec h1{font-size:1.3rem;font-weight:800;margin-bottom:4px;color:#1a1a2e}.rec .subtitle{font-size:0.75rem;color:#666;margin-bottom:8px}.rec-divider{height:2px;background:linear-gradient(90deg,transparent,#D4AF37,transparent);margin:16px 0}.rec-info{display:flex;justify-content:space-between;font-size:0.75rem;color:#444;margin-bottom:8px}.rec-info span{font-weight:600;color:#1a1a2e}.rec-items{margin:16px 0;font-size:0.85rem}.rec-item{padding:8px 0;border-bottom:1px dashed #e0e0e0}.rec-total{display:flex;justify-content:space-between;padding:12px 0;border-top:2px solid #D4AF37;border-bottom:2px solid #D4AF37;font-weight:800;font-size:1.1rem;margin-top:16px;color:#1a1a2e}.rec-footer{text-align:center;margin-top:20px;font-size:0.7rem;color:#666}.rec-footer p{margin:4px 0}</style>' +
            '</head><body>' +
            '<div class="rec">' +
                '<div class="rec-header">' +
                    '<div class="rec-logo">☕</div>' +
                    '<h1>Sam Dev</h1>' +
                    '<p class="subtitle">Premium Coffee House</p>' +
                    '<p style="font-size:0.75rem;color:#666;">07506454656</p>' +
                '</div>' +
                '<div class="rec-divider"></div>' +
                '<div class="rec-info"><span>Table:</span><strong>' + tableNumber + '</strong></div>' +
                '<div class="rec-info"><span>Date:</span><span>' + now.toLocaleDateString() + '</span></div>' +
                '<div class="rec-info"><span>Time:</span><span>' + now.toLocaleTimeString() + '</span></div>' +
                '<div class="rec-info"><span>Order #:</span><span>' + (order.id ? order.id.substring(0, 8) : '—') + '</span></div>' +
                '<div class="rec-divider"></div>' +
                '<table class="receipt-items">' +
                    '<thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>' +
                    '<tbody>' + itemsHtml + extrasHtml + '</tbody>' +
                '</table>' +
                '<div class="rec-total"><span>Subtotal</span><strong>' + total.toLocaleString() + ' IQD</strong></div>' +
                (extrasTotal > 0 ? '<div class="rec-total" style="border-top:none;border-bottom:none;"><span>Extras</span><strong>+' + extrasTotal.toLocaleString() + ' IQD</strong></div>' : '') +
                '<div class="rec-total" style="border-top:2px solid #D4AF37;margin-top:0;"><span>TOTAL</span><strong>' + finalTotal.toLocaleString() + ' IQD</strong></div>' +
                '<div class="rec-footer">' +
                    '<p>Thank you for visiting!</p>' +
                    '<p style="font-size:0.7rem;color:#666;margin-top:4px;">Sam Dev — Premium Coffee House</p>' +
                '</div>' +
            '</div>' +
            '</body></html>';
        var w = window.open('', '_blank', 'width=400,height=700');
        w.document.write(receiptHtml);
        w.document.close();
        w.focus();
        w.print();
        setTimeout(function() { w.close(); }, 500);
    }

    // Make openTableDetail globally accessible (fallback)
    window.openTableDetail = function(tableNumber) {
        if (window.viewTableOrders) {
            viewTableOrders(tableNumber);
        } else {
            alert('Order modal not loaded. Please refresh the page.');
        }
    };

    // Delete order item
    window.deleteOrderItem = function(orderId, itemIdx, tableNumber) {
        if (!confirm('Are you sure you want to delete this item?')) return;
        
        POS_ORDERS.getTableOrder(tableNumber, function(order) {
            if (!order || !order.items) return;
            
            var item = order.items[itemIdx];
            if (!item) return;
            
            var newItems = order.items.filter(function(_, idx) { return idx !== itemIdx; });
            
            POS_ORDERS.updateOrder(orderId, { items: newItems }).then(function() {
                openTableDetail(tableNumber);
            }).catch(function(err) {
                alert('Error deleting item: ' + err.message);
            });
        });
    };

    // Edit order item
    window.editOrderItem = function(orderId, itemIdx, tableNumber) {
        POS_ORDERS.getTableOrder(tableNumber, function(order) {
            if (!order || !order.items) return;
            
            var item = order.items[itemIdx];
            if (!item) return;
            
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var itemName = item['name_' + lang] || item.name || '—';
            var qty = prompt('Edit quantity for: ' + itemName, item.quantity || 1);
            
            if (qty === null || qty === '') return;
            
            var newQty = parseInt(qty);
            if (isNaN(newQty) || newQty < 1) {
                alert('Please enter a valid quantity');
                return;
            }
            
            var newItems = order.items.slice();
            newItems[itemIdx] = Object.assign({}, item, { quantity: newQty });
            
            POS_ORDERS.updateOrder(orderId, { items: newItems }).then(function() {
                openTableDetail(tableNumber);
            }).catch(function(err) {
                alert('Error updating item: ' + err.message);
            });
        });
    };

    // Delete extra item
    window.deleteExtraItem = function(orderId, extraIdx, tableNumber) {
        if (!confirm('Are you sure you want to delete this extra?')) return;
        
        if (window.POS_EXTRAS) {
            window.POS_EXTRAS.removeExtraFromOrder(orderId, extraIdx).then(function() {
                openTableDetail(tableNumber);
            }).catch(function(err) {
                alert('Error deleting extra: ' + err.message);
            });
        }
    };
})();
