// Firebase Configuration and Initialization

// Firebase config - using CDN versions loaded in HTML
const firebaseConfig = {
    apiKey: "AIzaSyBUml_p-xzw5m8h4JTbocKgP_HjGIaFyDc",
    authDomain: "coffee-fully-system.firebaseapp.com",
    projectId: "coffee-fully-system",
    storageBucket: "coffee-fully-system.firebasestorage.app",
    messagingSenderId: "395922969040",
    appId: "1:395922969040:web:20567a736b876f0f66e9d5"
};

// Initialize Firebase (only if not already initialized)
try {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
        console.log('Firebase initialized successfully');
    } else {
        console.log('Firebase already initialized');
    }
} catch (error) {
    console.error('Firebase initialization error:', error);
}

// Initialize services (auth is optional — only used by admin pages)
const auth = (typeof firebase.auth === 'function') ? firebase.auth() : null;
const db = firebase.firestore();

// Firebase Storage is not used in this app; images are stored as public URL strings.
let storage = null;

// Set up persistence (only if auth is available)
try {
    if (auth) {
        auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
            .then(function() {
                console.log('Auth persistence set to LOCAL');
            })
            .catch(function(error) {
                console.error('Error setting auth persistence:', error);
            });
    }
} catch (error) {
    console.error('Auth persistence setup error:', error);
}

// Export for global use
window.firebase = firebase;
window.auth = auth;
window.db = db;
window.storage = storage;

console.log('Firebase Storage disabled; using direct image URLs only');

// Auth state observer (for debugging, only if auth is available)
if (auth) {
    auth.onAuthStateChanged(function(user) {
        if (user) {
            console.log('User is signed in:', user.email);
        } else {
            console.log('User is signed out');
        }
    });
}

// Firestore settings (v8 compat)
try {
    db.settings({ ignoreUndefinedProperties: true, merge: true });
    console.log('Firestore settings applied');
} catch (error) {
    console.log('Firestore settings error:', error.message);
}