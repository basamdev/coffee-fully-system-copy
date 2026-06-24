// tables.js — Table Management System (25 tables)
// Status: available | occupied | preparing | ready | payment_pending

window.POS_TABLES = (function () {
    'use strict';

    var TABLE_COUNT = 25;
    var tablesCache = [];
    var unsubscribe = null;
    var listeners = [];
    var isInitialized = false;

    var STATUS = {
        available:      { label: 'Available',      label_ku: 'بەردەست',      label_ar: 'متاح',      color: '#2E7D32', bg: 'rgba(46,125,50,0.10)', emoji: '🟢' },
        occupied:       { label: 'Occupied',       label_ku: 'گیراوە',       label_ar: 'مشغول',      color: '#C62828', bg: 'rgba(198,40,40,0.10)',  emoji: '�' },
        preparing:      { label: 'Preparing',      label_ku: 'ئامادەکردنی خواردن',    label_ar: 'يتم التحضير', color: '#F9A825', bg: 'rgba(249,168,37,0.10)',  emoji: '�' },
        ready:          { label: 'Ready',          label_ku: 'خواردن ئامادەیە',      label_ar: 'جاهز',      color: '#1565C0', bg: 'rgba(21,101,192,0.10)',  emoji: '�' },
        payment_pending:{ label: 'Payment Pending', label_ku: 'چاوەڕوانی پارە', label_ar: 'في انتظار الدفع', color: '#9C27B0', bg: 'rgba(156,39,176,0.10)',   emoji: '�' },
        bill_requested: { label: 'Bill Requested', label_ku: 'داواکردنی حساب', label_ar: 'طلب الفاتورة', color: '#FF9800', bg: 'rgba(255,152,0,0.15)', emoji: '🟠' },
        bill_ready:     { label: 'Bill Ready',     label_ku: 'حساب ئامادەیە',   label_ar: 'الفاتورة جاهزة',   color: '#795548', bg: 'rgba(121,85,72,0.15)',  emoji: '🟤' },
    };

    function getStatusConfig(s, lang) {
        var status = STATUS[s] || STATUS.available;
        var lang = lang || localStorage.getItem('selectedLang') || 'en';
        var label = status['label_' + lang] || status.label;
        return { label: label, color: status.color, bg: status.bg, emoji: status.emoji };
    }

    function initTables() {
        return db.collection('tables').get().then(function (snap) {
            if (snap.empty) {
                var batch = db.batch();
                for (var i = 1; i <= TABLE_COUNT; i++) {
                    var ref = db.collection('tables').doc(String(i));
                    batch.set(ref, {
                        number: i, status: 'available', currentOrderId: null,
                        currentOrderTotal: 0, orderStartTime: null, occupiedAt: null,
                        lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                    });
                }
                return batch.commit();
            }
        }).catch(function(err) {
            console.warn('initTables Firestore error, using defaults:', err.message);
        });
    }

    function getTables() { return tablesCache; }

    function getTable(num) {
        for (var i = 0; i < tablesCache.length; i++) {
            if (String(tablesCache[i].number) === String(num)) return tablesCache[i];
        }
        return null;
    }

    function setTableStatus(tableNumber, status, extras) {
        extras = extras || {};
        var data = { status: status, lastUpdated: firebase.firestore.FieldValue.serverTimestamp() };
        if (status === 'available') {
            data.currentOrderId = null; data.currentOrderTotal = 0;
            data.orderStartTime = null; data.occupiedAt = null;
            data.billRequested = null;
        }
        if (status === 'occupied') {
            data.occupiedAt = firebase.firestore.FieldValue.serverTimestamp();
            data.orderStartTime = firebase.firestore.FieldValue.serverTimestamp();
            // Always set these when status is occupied to ensure clean state
            if (extras.orderId !== undefined) data.currentOrderId = extras.orderId;
            if (extras.total !== undefined) data.currentOrderTotal = extras.total;
            // If not provided, reset to ensure clean state
            if (extras.orderId === undefined) data.currentOrderId = null;
            if (extras.total === undefined) data.currentOrderTotal = 0;
        }
        if (extras.total !== undefined && status !== 'available') data.currentOrderTotal = extras.total;
        if (extras.orderId !== undefined && status !== 'available') data.currentOrderId = extras.orderId;
        return db.collection('tables').doc(String(tableNumber)).update(data);
    }

    function openTable(tableNumber, orderId, total) {
        return setTableStatus(tableNumber, 'occupied', { orderId: orderId, total: total || 0 });
    }

    function closeTable(tableNumber) {
        return db.collection('tables').doc(String(tableNumber)).update({
            status: 'available',
            currentOrderTotal: 0,
            currentOrderId: null,
            orderStartTime: null,
            occupiedAt: null,
            billRequested: null,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
    }

    function requestBill(tableNumber) {
        return setTableStatus(tableNumber, 'bill_requested');
    }

    function updateTableTotal(tableNumber, newTotal) {
        return db.collection('tables').doc(String(tableNumber)).update({
            currentOrderTotal: newTotal || 0,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
    }

    function subscribe(callback) {
        listeners.push(callback);
        if (!unsubscribe) {
            if (!isInitialized) {
                isInitialized = true;
                initTables().catch(function(err) {
                    console.warn('initTables error:', err.message);
                });
            }
            unsubscribe = db.collection('tables').orderBy('number').onSnapshot(
                function (snap) {
                    tablesCache = [];
                    snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; tablesCache.push(d); });
                    if (!tablesCache.length) {
                        for (var i = 1; i <= TABLE_COUNT; i++) {
                            tablesCache.push({ id: String(i), number: i, status: 'available', currentOrderId: null, currentOrderTotal: 0, orderStartTime: null });
                        }
                    }
                    notifyListeners();
                },
                function (err) { console.warn('Tables error:', err.message); notifyListeners(); }
            );
        }
        return function () {
            listeners = listeners.filter(function (l) { return l !== callback; });
            if (!listeners.length && unsubscribe) { unsubscribe(); unsubscribe = null; }
        };
    }

    function notifyListeners() {
        listeners.forEach(function (cb) { try { cb(tablesCache); } catch (e) { console.error(e); } });
    }

    function getElapsedTime(table) {
        if (!table.orderStartTime) return '—';
        var startTime;
        if (table.orderStartTime.toDate) startTime = table.orderStartTime.toDate();
        else if (table.orderStartTime.seconds) startTime = new Date(table.orderStartTime.seconds * 1000);
        else return '—';
        var diff = Math.floor((Date.now() - startTime.getTime()) / 1000);
        var mins = Math.floor(diff / 60);
        var hrs = Math.floor(mins / 60);
        if (hrs > 0) return hrs + 'h ' + (mins % 60) + 'm';
        return mins + 'm';
    }

    return {
        TABLE_COUNT: TABLE_COUNT, STATUS: STATUS,
        initTables: initTables, getTables: getTables, getTable: getTable,
        setTableStatus: setTableStatus, openTable: openTable, closeTable: closeTable,
        requestBill: requestBill,
        updateTableTotal: updateTableTotal,
        subscribe: subscribe, getElapsedTime: getElapsedTime, getStatusConfig: getStatusConfig,
    };
})();