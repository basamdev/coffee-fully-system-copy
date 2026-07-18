// auth.js — Role-Based Authentication System
// Roles: admin, captain, kitchen

window.POS_AUTH = (function () {
    'use strict';

    var currentUser = null;
    var currentUserData = null;
    var authListeners = [];

    var PERMISSIONS = {
        admin:   { fullAccess: true, manageUsers: true, manageCategories: true, manageProducts: true, manageTables: true, viewDashboard: true, viewReports: true, accessCashier: true, printReceipts: true, manageSettings: true, viewAllOrders: true, modifyOrders: true },
        captain: { fullAccess: false, manageUsers: false, manageCategories: false, manageProducts: false, manageTables: true, viewDashboard: false, viewReports: false, accessCashier: true, printReceipts: true, manageSettings: false, viewAllOrders: true, modifyOrders: true },
        kitchen: { fullAccess: false, manageUsers: false, manageCategories: false, manageProducts: false, manageTables: false, viewDashboard: false, viewReports: false, accessCashier: false, printReceipts: false, manageSettings: false, viewAllOrders: true, modifyOrders: true },
    };

    function hasPermission(permission) {
        if (!currentUserData || !currentUserData.role) return false;
        var p = PERMISSIONS[currentUserData.role];
        return p ? !!p[permission] : false;
    }

    // ── Offline session support ──
    // Set by login.js when a staff member logs in while the internet is down, using a
    // credential hash cached on this device from a previous successful online login.
    function getOfflineSession() {
        try { return JSON.parse(localStorage.getItem('posOfflineSession') || 'null'); } catch (e) { return null; }
    }
    function clearOfflineSession() { localStorage.removeItem('posOfflineSession'); }
    function applyOfflineSessionIfNeeded() {
        if (currentUser) return false;
        var s = getOfflineSession();
        if (s && s.uid) {
            currentUser = { uid: s.uid, email: s.email || '', offline: true };
            currentUserData = { uid: s.uid, email: s.email || '', role: s.role || 'admin', displayName: s.displayName || '', active: true, offline: true };
            return true;
        }
        return false;
    }

    function getRole() { if (!currentUserData) applyOfflineSessionIfNeeded(); return currentUserData ? currentUserData.role : null; }
    function isLoggedIn() { return currentUser !== null || getOfflineSession() !== null; }
    function getUser() { if (!currentUser) applyOfflineSessionIfNeeded(); return currentUser; }
    function getUserData() { if (!currentUserData) applyOfflineSessionIfNeeded(); return currentUserData; }

    // Fetch user doc from Firestore
    function fetchUserData(uid) {
        return db.collection('users').doc(uid).get().then(function (doc) {
            if (doc.exists) {
                currentUserData = doc.data();
                currentUserData.uid = uid;
                return currentUserData;
            }
            return null;
        }).catch(function () { return null; });
    }

    // Login: Firebase Auth only. User data loaded separately.
    function login(email, password) {
        return auth.signInWithEmailAndPassword(email, password);
    }

    // Create user
    function createUser(email, password, role, displayName) {
        return auth.createUserWithEmailAndPassword(email, password).then(function (cred) {
            return db.collection('users').doc(cred.user.uid).set({
                email: email, role: role || 'captain', displayName: displayName || '',
                active: true, createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                createdBy: currentUser ? currentUser.uid : null,
            });
        });
    }

    function getAllUsers() {
        return db.collection('users').orderBy('createdAt', 'desc').get().then(function (snap) {
            var users = [];
            snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; users.push(d); });
            return users;
        });
    }

    function updateUser(uid, data) { return db.collection('users').doc(uid).update(data); }
    function deleteUserRecord(uid) { return db.collection('users').doc(uid).delete(); }

    function logout() {
        clearOfflineSession();
        return auth.signOut().then(function () {
            currentUser = null;
            currentUserData = null;
            notifyListeners();
        });
    }

    function onAuthChange(callback) { authListeners.push(callback); }

    function notifyListeners() {
        authListeners.forEach(function (cb) {
            try { cb(currentUser, currentUserData); } catch (e) { console.error(e); }
        });
    }

    // Init: listen to auth state changes
    function init() {
        auth.onAuthStateChanged(function (user) {
            currentUser = user;
            if (user) {
                // Try to load user data from Firestore
                fetchUserData(user.uid).then(function (ud) {
                    if (ud) {
                        currentUserData = ud;
                    } else {
                        // No Firestore doc — create default admin profile
                        currentUserData = {
                            email: user.email,
                            role: 'admin',
                            displayName: user.email ? user.email.split('@')[0] : 'Admin',
                            active: true,
                            uid: user.uid,
                        };
                        // Save to Firestore (best effort)
                        db.collection('users').doc(user.uid).set({
                            email: user.email, role: 'admin',
                            displayName: currentUserData.displayName,
                            active: true,
                            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                        }).catch(function () {});
                    }
                    notifyListeners();
                });
            } else {
                currentUserData = null;
                notifyListeners();
            }
        });
    }

    // Require auth — waits for user data before checking role
    function requireAuth(allowedRoles, loginPage) {
        loginPage = loginPage || 'login.html';
        // Already have everything
        if (currentUser && currentUserData) {
            var role = currentUserData.role || '';
            if (allowedRoles && allowedRoles.indexOf(role) === -1) {
                window.location.href = loginPage;
                return false;
            }
            return true;
        }
        // Have user but no data yet — wait
        if (currentUser && !currentUserData) {
            var done = false;
            var unsub = onAuthChange(function (user, userData) {
                if (done) return;
                if (user && userData) {
                    done = true;
                    unsub();
                    var r = userData.role || '';
                    if (allowedRoles && allowedRoles.indexOf(r) === -1) {
                        window.location.href = loginPage;
                    }
                }
            });
            return false;
        }
        // No Firebase user — try an offline session (first-login-while-offline case).
        if (applyOfflineSessionIfNeeded()) {
            var offRole = currentUserData.role || '';
            if (allowedRoles && allowedRoles.indexOf(offRole) === -1) {
                window.location.href = loginPage;
                return false;
            }
            notifyListeners();
            return true;
        }
        // No user at all
        window.location.href = loginPage;
        return false;
    }

    init();

    return {
        login: login, logout: logout,
        createUser: createUser, getAllUsers: getAllUsers,
        updateUser: updateUser, deleteUserRecord: deleteUserRecord,
        getUser: getUser, getUserData: getUserData,
        getRole: getRole, isLoggedIn: isLoggedIn,
        hasPermission: hasPermission, onAuthChange: onAuthChange,
        requireAuth: requireAuth,
        getOfflineSession: getOfflineSession, clearOfflineSession: clearOfflineSession,
    };
})();
