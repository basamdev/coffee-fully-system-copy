// backend-router.js — Decides whether a staff page uses the CLOUD (Firebase) or the
// LOCAL (PHP+MySQL, LAN, offline) backend, and swaps window.db accordingly.
//
// Mode is stored in localStorage['posBackendMode'] and shared across all pages on
// the same origin. Default is 'cloud' so nothing changes until you explicitly enable
// offline mode from offline-setup.html.
//
// Load order on staff pages: firebase.js  →  local-firestore.js  →  backend-router.js
// Do NOT load this on menu.html (customers connect over the internet to the cloud).

(function () {
    'use strict';

    var API_URL = window.POS_LOCAL_API_URL || 'server/api.php';
    var MODE = localStorage.getItem('posBackendMode') || 'cloud';

    // Collections that should be synced between cloud and local for the customer menu.
    var CONTENT_COLLECTIONS = ['menuItems', 'categories', 'serviceItems', 'settings'];
    // Everything the staff floor touches; imported so the app has data offline.
    var ALL_SYNC_COLLECTIONS = CONTENT_COLLECTIONS.concat([
        'orders', 'tables', 'sales', 'completedOrders', 'notifications',
        'income', 'expenses', 'users', 'reservations', 'evaluations'
    ]);

    var cloudDb = window.db || null;
    var cloudFirebase = window.firebase || null;

    window.POSBackend = {
        mode: MODE,
        apiUrl: API_URL,
        cloudDb: cloudDb,
        isLocal: MODE === 'local',
        CONTENT_COLLECTIONS: CONTENT_COLLECTIONS,
        ALL_SYNC_COLLECTIONS: ALL_SYNC_COLLECTIONS
    };

    if (MODE === 'local') {
        if (!window.LocalFirestore) {
            console.error('[POS] local-firestore.js not loaded — cannot enable offline mode.');
        } else {
            var localDb = window.LocalFirestore.createDb(API_URL);
            window.__cloudDb = cloudDb;
            window.db = localDb;
            window.POSBackend.localDb = localDb;

            // Install timestamp shims the local adapter understands so existing calls to
            // firebase.firestore.FieldValue.serverTimestamp() / Timestamp.fromDate() keep working.
            // Preserve the ORIGINAL cloud Timestamp first, so background sync can still write
            // real Firestore timestamps up to the cloud.
            try {
                if (window.firebase && window.firebase.firestore) {
                    window.__origFirebaseTimestamp = window.firebase.firestore.Timestamp;
                    window.firebase.firestore.FieldValue = window.firebase.firestore.FieldValue || {};
                    window.firebase.firestore.FieldValue.serverTimestamp = function () { return window.LocalFirestore.serverTimestamp(); };
                    window.firebase.firestore.Timestamp = {
                        fromDate: function (d) { return window.LocalFirestore.timestampFromDate(d); },
                        fromMillis: function (ms) { return window.LocalFirestore.timestampFromMillis(ms); },
                        now: function () { return window.LocalFirestore.timestampFromDate(new Date()); }
                    };
                }
            } catch (e) { console.warn('[POS] timestamp shim install failed:', e); }

            console.log('[POS] Offline LOCAL backend active →', API_URL);
        }
    } else {
        console.log('[POS] CLOUD backend active (offline mode disabled).');
    }

    // ── Sync helpers (used by offline-setup.html) ────────────────────────────────
    // These require internet (they talk to the cloud). Use them while online to seed
    // the local DB and to push menu changes back up so the customer menu stays current.

    function normalizeCloudValue(v) {
        if (v == null) return v;
        if (Array.isArray(v)) return v.map(normalizeCloudValue);
        if (typeof v === 'object') {
            // Firestore Timestamp → local wire timestamp
            if (typeof v.toMillis === 'function' && typeof v.seconds === 'number') {
                return window.LocalFirestore.timestampFromMillis(v.toMillis());
            }
            if (typeof v.seconds === 'number' && typeof v.nanoseconds === 'number') {
                return window.LocalFirestore.timestampFromMillis(v.seconds * 1000);
            }
            var o = {};
            for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = normalizeCloudValue(v[k]); }
            return o;
        }
        return v;
    }

    function importCollectionFromCloud(name) {
        var cloud = window.__cloudDb || cloudDb;
        var local = window.POSBackend.localDb || (window.LocalFirestore && window.LocalFirestore.createDb(API_URL));
        if (!cloud || !local) return Promise.reject(new Error('cloud/local db unavailable'));
        return cloud.collection(name).get().then(function (snap) {
            var ops = [];
            snap.forEach(function (doc) {
                ops.push({ id: doc.id, data: normalizeCloudValue(doc.data()) });
            });
            var chain = Promise.resolve();
            ops.forEach(function (op) {
                chain = chain.then(function () { return local.collection(name).doc(op.id).set(op.data); });
            });
            return chain.then(function () { return ops.length; });
        });
    }

    function importFromCloud(collections, onProgress) {
        collections = collections || ALL_SYNC_COLLECTIONS;
        var results = {};
        var chain = Promise.resolve();
        collections.forEach(function (name) {
            chain = chain.then(function () {
                return importCollectionFromCloud(name).then(function (count) {
                    results[name] = count;
                    if (onProgress) onProgress(name, count);
                }).catch(function (err) {
                    results[name] = 'error: ' + err.message;
                    if (onProgress) onProgress(name, results[name]);
                });
            });
        });
        return chain.then(function () { return results; });
    }

    function pushCollectionToCloud(name) {
        var cloud = window.__cloudDb || cloudDb;
        var local = window.POSBackend.localDb || (window.LocalFirestore && window.LocalFirestore.createDb(API_URL));
        if (!cloud || !local) return Promise.reject(new Error('cloud/local db unavailable'));
        return local.collection(name).get().then(function (snap) {
            var chain = Promise.resolve();
            var count = 0;
            snap.forEach(function (doc) {
                var data = doc.data();
                chain = chain.then(function () {
                    return cloud.collection(name).doc(doc.id).set(data, { merge: true }).then(function () { count++; });
                });
            });
            return chain.then(function () { return count; });
        });
    }

    function pushMenuToCloud(onProgress) {
        var results = {};
        var chain = Promise.resolve();
        CONTENT_COLLECTIONS.forEach(function (name) {
            chain = chain.then(function () {
                return pushCollectionToCloud(name).then(function (count) {
                    results[name] = count;
                    if (onProgress) onProgress(name, count);
                }).catch(function (err) {
                    results[name] = 'error: ' + err.message;
                    if (onProgress) onProgress(name, results[name]);
                });
            });
        });
        return chain.then(function () { return results; });
    }

    window.POSBackendSync = {
        importFromCloud: importFromCloud,
        importCollectionFromCloud: importCollectionFromCloud,
        pushMenuToCloud: pushMenuToCloud,
        pushCollectionToCloud: pushCollectionToCloud
    };

    // ── Automatic background hybrid sync ─────────────────────────────────────────
    // When running LOCAL and internet is available, this quietly keeps things in sync
    // with the cloud with no buttons to press:
    //   • pull menu content (menuItems/categories/settings/serviceItems) cloud → local
    //     so menu edits from anywhere reach the floor
    //   • push only changed operational docs (orders/sales/expenses/…) local → cloud
    //     for owner-from-home dashboards and off-site backups
    // If the internet is down it simply skips; the floor keeps working on local data.

    var POST = function (body) {
        return fetch(API_URL, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    };

    function localValueToCloud(v) {
        if (v == null) return v;
        if (Array.isArray(v)) return v.map(localValueToCloud);
        if (typeof v === 'object') {
            if (typeof v.__ts__ === 'number') {
                var TS = window.__origFirebaseTimestamp;
                return (TS && TS.fromMillis) ? TS.fromMillis(v.__ts__) : new Date(v.__ts__);
            }
            var o = {};
            for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = localValueToCloud(v[k]); }
            return o;
        }
        return v;
    }

    function startAutoSync() {
        if (MODE !== 'local') return;
        var OPS = ['orders', 'tables', 'sales', 'completedOrders', 'notifications', 'income', 'expenses'];
        var SYNC_MS = 45000;

        function lastPush() { return parseInt(localStorage.getItem('posLastPushMs') || '0', 10); }
        function setLastPush(ms) { localStorage.setItem('posLastPushMs', String(ms)); }

        function tick() {
            var cloud = window.__cloudDb;
            if (!cloud || !navigator.onLine) return;

            // Pull content down (small collections, full refresh).
            CONTENT_COLLECTIONS.forEach(function (name) {
                importCollectionFromCloud(name).catch(function () {});
            });

            // Push changed operational docs up.
            var since = lastPush();
            var now = Date.now();
            var pending = OPS.length;
            OPS.forEach(function (name) {
                POST({ action: 'changed', collection: name, since: since }).then(function (res) {
                    (res.docs || []).forEach(function (d) {
                        var data = localValueToCloud(d.data);
                        cloud.collection(name).doc(d.id).set(data, { merge: true }).catch(function () {});
                    });
                }).catch(function () {}).then(function () {
                    pending--;
                    if (pending === 0) setLastPush(now);
                });
            });
        }

        window.addEventListener('online', function () { setTimeout(tick, 2000); });
        setInterval(tick, SYNC_MS);
        setTimeout(tick, 6000);
        console.log('[POS] Auto background sync started (every ' + (SYNC_MS / 1000) + 's when online).');
    }

    if (MODE === 'local') {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            setTimeout(startAutoSync, 0);
        } else {
            document.addEventListener('DOMContentLoaded', startAutoSync);
        }
    }
    window.POSBackendSync.startAutoSync = startAutoSync;
})();
