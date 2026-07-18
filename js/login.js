// Login.js - Handles authentication with an offline fallback.
// On a successful ONLINE login we cache a salted hash of the credentials on this device.
// If the internet is later down, staff can still sign in on the same device, and a local
// session is created so the app (which reads POS_AUTH.getUserData()) treats them as logged in.

function _sha256Hex(str) {
    var enc = new TextEncoder().encode(str);
    return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
            return ('0' + b.toString(16)).slice(-2);
        }).join('');
    });
}

function _credKey(email) { return 'offlineCred:' + String(email).trim().toLowerCase(); }

function _destForRole(role) {
    if (role === 'captain') return 'captain.html';
    if (role === 'kitchen') return 'kitchen.html';
    return 'admin.html';
}

function _cacheCredential(email, password, uid, role, displayName) {
    return _sha256Hex(email.trim().toLowerCase() + ':' + password).then(function (h) {
        localStorage.setItem(_credKey(email), JSON.stringify({
            h: h, uid: uid, email: email.trim().toLowerCase(), role: role || 'admin', displayName: displayName || ''
        }));
    }).catch(function () {});
}

function _tryOfflineLogin(email, password) {
    var rec;
    try { rec = JSON.parse(localStorage.getItem(_credKey(email)) || 'null'); } catch (e) { rec = null; }
    if (!rec) return Promise.resolve(false);
    return _sha256Hex(email.trim().toLowerCase() + ':' + password).then(function (h) {
        if (h === rec.h) {
            localStorage.setItem('posOfflineSession', JSON.stringify({
                uid: rec.uid, email: rec.email, role: rec.role, displayName: rec.displayName
            }));
            window.location.href = _destForRole(rec.role);
            return true;
        }
        return false;
    });
}

document.addEventListener('DOMContentLoaded', function () {
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');

    if (loginForm) {
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();

            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            if (!email || !password) {
                loginError.textContent = 'Please fill in all fields';
                loginError.style.display = 'block';
                return;
            }

            auth.signInWithEmailAndPassword(email, password)
                .then((userCredential) => {
                    loginError.style.display = 'none';
                    var user = userCredential.user;
                    var finish = function (role, displayName) {
                        _cacheCredential(email, password, user.uid, role, displayName).then(function () {
                            window.location.href = _destForRole(role);
                        });
                    };
                    // Look up the role so we cache it and can route offline next time.
                    if (window.db && user && user.uid) {
                        db.collection('users').doc(user.uid).get().then(function (doc) {
                            var d = (doc && doc.exists) ? doc.data() : {};
                            finish(d.role || 'admin', d.displayName || '');
                        }).catch(function () { finish('admin', ''); });
                    } else {
                        finish('admin', '');
                    }
                })
                .catch((error) => {
                    const errorCode = error.code;

                    // If we're offline, try the cached-credential fallback.
                    if (errorCode === 'auth/network-request-failed' || !navigator.onLine) {
                        _tryOfflineLogin(email, password).then(function (ok) {
                            if (!ok) {
                                loginError.textContent = 'Offline: no cached login for this account on this device. Connect to the internet once to enable offline sign-in.';
                                loginError.style.display = 'block';
                            }
                        });
                        return;
                    }

                    let errorMessage = 'Authentication failed';
                    if (errorCode === 'auth/user-not-found') {
                        errorMessage = 'No user found with this email';
                    } else if (errorCode === 'auth/wrong-password') {
                        errorMessage = 'Invalid password';
                    }
                    loginError.textContent = errorMessage;
                    loginError.style.display = 'block';
                });
        });
    }

    // Already logged in (persisted Firebase session, works offline) → go in.
    auth.onAuthStateChanged((user) => {
        if (user) {
            window.location.href = 'admin.html';
        }
    });
});
