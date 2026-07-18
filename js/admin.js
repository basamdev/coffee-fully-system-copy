// Admin.js — Sam Dev Admin Panel

const orderItems = [];
let activeItemModal = null;

// Offline-first database wrapper
function offlineDB(collection, operation, data) {
    return new Promise(function(resolve, reject) {
        var db = firebase.firestore();
        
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
                db.collection(collection).add(data).then(function(docRef) {
                    resolve(docRef.id);
                }).catch(reject);
            } else if (operation === 'update') {
                db.collection(collection).doc(data.id).update(data).then(resolve).catch(reject);
            } else if (operation === 'delete') {
                db.collection(collection).doc(data.id).delete().then(resolve).catch(reject);
            }
        }
    });
}

window.initAdminPanel = initAdminPanel;
window.loadAdminSection = loadAdminSection;
window.loadDashboard = loadDashboard;
window.editItem = editItem;
window.deleteItem = deleteItem;
window.saveItem = saveItem;
window.loadCashier = loadCashier;
window.loadSettings = loadSettings;
window.handleLogout = handleLogout;
window.viewCompletedOrder = viewCompletedOrder;
window.printCompletedOrder = printCompletedOrder;
window.loadReservations = loadReservations;
window.loadFeedback = loadFeedback;
window.loadInventory = loadInventory;
window.loadSettings = loadSettings;
window.loadStaff = loadStaff;

document.addEventListener('DOMContentLoaded', function () {
    const LOGO_HINTS = [
        'assets/ali-cafe-logo-circular.png',
        'images/ali-cafe-logo-circular.png',
    ];
    let logoTry = 0;
    window.fallbackLogo = function (img) {
        if (!img || !(img instanceof HTMLImageElement)) return;
        img.addEventListener('error', function () {
            img.style.display = 'none';
            var fallback = document.createElement('div');
            fallback.className = 'logo-fallback-initials';
            fallback.textContent = 'AC';
            fallback.style.cssText = 'width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:serif;font-size:1.25rem;font-weight:700;color:#D4AF37;background:#1a1a1a;flex-shrink:0;';
            if (img.parentNode) img.parentNode.insertBefore(fallback, img);
        });
    };
    document.querySelectorAll('img.sidebar-brand-icon, img.logo').forEach(window.fallbackLogo);

    initAdminPanel();
    wireAdminLangButtons();
    initSidebar();

    // Auth check — use POS_AUTH which handles timing properly
    if (window.POS_AUTH) {
        POS_AUTH.onAuthChange(function (user, userData) {
            if (!user) {
                window.location.href = 'login.html';
            }
        });
    } else {
        // Fallback if POS_AUTH not loaded yet
        setTimeout(function () {
            if (window.POS_AUTH && !POS_AUTH.isLoggedIn()) {
                window.location.href = 'login.html';
            }
        }, 3000);
    }
});

function applyAdminLanguage(lang) {
    localStorage.setItem('selectedLang', lang);
    document.documentElement.dir = (lang === 'ar' || lang === 'ku') ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.querySelectorAll('.admin-lang-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
    if (typeof setActiveLanguage === 'function') setActiveLanguage(lang);
    if (typeof applyLanguageUI === 'function') {
        applyLanguageUI(lang);
    }
}

function wireAdminLangButtons() {
    var lang = localStorage.getItem('selectedLang') || 'ku';
    document.documentElement.dir = (lang === 'ar' || lang === 'ku') ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.querySelectorAll('.admin-lang-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
        btn.style.pointerEvents = 'auto';
        btn.style.opacity = '1';
        if (btn.dataset.wired === '1') return;
        btn.dataset.wired = '1';
        btn.addEventListener('click', function () {
            applyAdminLanguage(this.getAttribute('data-lang'));
        });
    });
}

function initSidebar() {
    var sidebar = document.getElementById('adminSidebar');
    var hamburger = document.getElementById('sidebarHamburger');
    var closeBtn = document.getElementById('sidebarClose');
    var overlay = document.getElementById('sidebarOverlay');

    if (!sidebar) return;

    function openSidebar() {
        sidebar.classList.add('open');
        if (overlay) overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeSidebar() {
        sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (hamburger) {
        hamburger.addEventListener('click', function (e) {
            e.stopPropagation();
            openSidebar();
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', function () {
            closeSidebar();
        });
    }

    if (overlay) {
        overlay.addEventListener('click', function () {
            closeSidebar();
        });
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && sidebar.classList.contains('open')) {
            closeSidebar();
        }
    });
}

function initAdminPanel() {
    var navButtons = document.querySelectorAll('.admin-nav-btn');
    navButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            navButtons.forEach(function (b) { b.classList.remove('active'); });
            this.classList.add('active');
            var section = this.getAttribute('data-section');
            loadAdminSection(section);
            var headerTitle = document.querySelector('.admin-header h1');
            if (headerTitle) {
                var label = this.querySelector('span:last-child');
                headerTitle.textContent = label ? label.textContent.trim() : this.textContent.trim();
            }
            var sidebar = document.getElementById('adminSidebar');
            var overlay = document.getElementById('sidebarOverlay');
            if (sidebar && sidebar.classList.contains('open')) {
                sidebar.classList.remove('open');
                if (overlay) overlay.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    });

    var defaultBtn = document.querySelector('.admin-nav-btn.active');
    if (defaultBtn) {
        loadAdminSection(defaultBtn.getAttribute('data-section'));
    }
}

function loadAdminSection(section) {
    var lang = localStorage.getItem('selectedLang') || 'ku';
    var S = window.i18n ? window.i18n[lang] : null;
    
    if (!S) {
        var ku = {
            loading: 'بارکردن...', sectionNotFound: 'بەش نەدۆزرایەوە', errorLoadingSection: 'هەڵە لە بارکردنی بەش ', errorPrefix: 'هەڵە: ',
            manageItems: 'بەڕێوەبردنی ئایتمەکان', addNewItem: 'زیادکردنی ئایتمی نوێ', searchItems: 'گەڕان بۆ ئایتم...', allCategories: 'هەموو بەشەکان',
            manageCategories: 'بەڕێوەبردنی بەشەکان', addNewCategory: 'زیادکردنی بەشی نوێ',
            dashboard: 'داشبۆرد', tables: 'مێزەکان', orders: 'داواکارییەکان', cashier: 'کاشێر', users: 'بەکارهێنەرەکان', settings: 'ڕێکخستنەکان', logout: 'دەرچوون',
            todaySales: 'فرۆشتنی ئەمڕۆ', monthlySales: 'فرۆشتنی ئەم مانگە', totalOrders: 'کۆی هەموو داواکارییەکان', bestSelling: 'باشترین فرۆشراو',
            selectMonth: 'مانگ هەڵبژێرە', dailySales: 'فرۆشتنی ڕۆژانە', recentSales: 'نوێترین فرۆشتنەکان',
            time: 'کات', items: 'ئایتم', noSalesYet: 'هیچ فرۆشتنێک نییە تا ئێستا', noSalesData: 'هیچ داتای فرۆشتن نییە',
            tablesServed: 'مێزەکانی خزمەتگوزاری', avgOrder: 'نۆرمی داواکاری', pendingOrders: 'داواکاری چاوەڕوان', completedToday: 'تەواوکراوی ئەمڕۆ',
            coffee: 'قاوە', tea: 'چای', coldDrinks: 'خواردنەوەی سارد', dessert: 'شیرینی', shisha: 'نێرگیلە', specialDrinks: 'خواردنەوەی تایبەت',
            noItemsFound: 'هیچ ئایتمێک نەدۆزرایەوە', fillAll: 'تکایە هەموو خانەکان پڕبکەرەوە',
            edit: 'دەستکاری', delete: 'سڕینەوە', cancel: 'پاشگەزبوونەوە', saveItem: 'پاشەکەوتکردن', available: 'بەردەست',
            categoryName: 'ناوی بەش', categoryImageURL: 'بەستەری وێنەی بەش', addCategory: 'زیادکردنی بەش',
            editCategory: 'دەستکاری بەش', deleteCategoryConfirm: 'دڵنیایت لە سڕینەوەی ئەم بەشە؟', categorySaved: 'بەش پاشەکەوت کرا!',
            categoryDeleted: 'بەش سڕایەوە!', categoryNameRequired: 'تکایە ناوی بەش بنووسە', noCategoriesFound: 'هیچ بەشێک نەدۆزرایەوە',
            kurdishName: 'ناو بە کوردی', arabicName: 'ناو بە عەرەبی', englishName: 'ناو بە ئینگلیزی',
            kurdishDesc: 'وەسف بە کوردی', arabicDesc: 'وەسف بە عەرەبی', englishDesc: 'وەسف بە ئینگلیزی',
            imageURL: 'بەستەری وێنە', price: 'نرخ (IQD)', category: 'بەش', select: 'هەڵبژێرە',
            noItemsAdded: 'هیچ ئایتمی نوێ زیاد نەکراوە.', paymentSuccess: 'پارەدان سەرکەوتوو بوو! کۆی گشتی: ',
            total: 'کۆی گشتی', subTotal: 'کۆی میانی', discount: 'داشکاندن', paymentMethod: 'شێوازی پارەدان',
            cash: 'نەقد', card: 'کارت', transfer: 'ترانسفیر', confirm: 'دڵنیابوون', view: 'بینین', print: 'چاپکردن',
            currentOrder: 'داواکاریی ئێستا', clear: 'خاوێنکردنەوە', payNow: 'پارەدان', roleLabel: 'ڕۆڵ هەڵبژێرە',
            roleAdmin: 'بەڕێوەبەر', roleCaptain: 'کاپتن', roleKitchen: 'شێف', logoSub: 'دەرگای کارمەندان',
            emailLabel: 'ئیمەیڵ', passwordLabel: 'تێپەڕەوشە', rememberLabel: 'منت لەبیربێت', forgotLink: 'تێپەڕەوشەت لەبیرچووە؟',
            loginBtnText: 'چوونەژوورەوە', backToMenu: 'گەڕانەوە', createAccount: 'دروستکردنی حساب',
            errorFillFields: 'تکایە هەموو خانەکان پڕبکەرەوە.', errorWrongRoleEmail: 'ئەم ئیمەیڵە مۆڕەتی دەستگەیشتنی {role} نییە.',
            errorLoginFailed: 'چوونەژوورەوە سەرکەوتوو نەبوو.', errorUserNotFound: 'هەژمارێک بەم ئیمەیڵەوە نەدۆزرایەوە.',
            errorWrongPassword: 'تێپەڕەوشە هەڵەیە.', errorInvalidEmail: 'فۆرماتی ئیمەیڵ هەڵەیە.',
            errorTooManyRequests: 'زۆر هەوڵ داوە. دواتر هەوڵبدەرەوە.', errorNetwork: 'هەڵەی تۆڕ.',
            passwordResetSent: 'ئیمەیڵی ڕێستکردن نێردرا بۆ ', adminRequired: 'دەستگەیشتنی بەڕێوەبەر پێویستی بە بڕوانامەی بەڕێوەبەرە.',
            captainRequired: 'دەستگەیشتنی کاپتن پێویستی بە بڕوانامەی کاپتنە.', kitchenRequired: 'دەستگەیشتنی چێشتخانە پێویستی بە بڕوانامەی چێشتخانەیە.',
            manageTables: 'بەڕێوەبردنی مێزەکان', manageOrders: 'بەڕێوەبردنی داواکارییەکان', reservations: 'ڕێزەرڤەیشن', feedback: 'بۆچوون', inventory: 'کەللەسەر', schedule: 'خشتەی کار',
            addFirstItem: 'سەرەتا ئایتم زیاد بکە', newReservation: 'ڕێزەرڤەیشنی نوێ', customerName: 'ناوی کڕیار', customerPhone: 'تەلەفۆنی کڕیار',
            reservationDate: 'بەرواری ڕێزەرڤەیشن', reservationTime: 'کاتی ڕێزەرڤەیشن', guestsCount: 'ژمارەی میوانان',
            notes: 'تێبینیەکان', createReservation: 'دروستکردنی ڕێزەرڤەیشن', reservationCreated: 'ڕێزەرڤەیشن دروست کرا!',
            confirmReservation: 'پشتڕاستکردن', cancelReservation: 'ڕەتکردنەوە', completeReservation: 'تەواوکردن',
            deleteReservation: 'سڕینەوە', status: 'دۆخ', pending: 'چاوەڕوان', confirmed: 'پشتڕاستکراو', completed: 'تەواوکراو', cancelled: 'ڕەتکراو',
            averageRating: 'ڕێژەی مامناوەندی', ratingDistribution: 'بڵاودەبوونی ڕێژە', noFeedback: 'هیچ بۆچوونێک نییە',
            inventory: 'کەللەسەر', newItem: 'ئایتمی نوێ', itemName: 'ناوی ئایتم', category: 'بەش', quantity: 'بڕ', unit: 'یەکە',
            minQuantity: 'بڕی کەم', price: 'نرخ', supplier: 'دابینکەر', lowStock: 'بڕی کەم',
            schedule: 'خشتەی کار', newSchedule: 'خشتەی نوێ', employeeName: 'ناوی کارمەند', date: 'بەروار', shift: 'شێفت',
            startTime: 'کاتی دەستپێک', endTime: 'کاتی کۆتایی', role: 'ڕۆڵ'
        };
        var ar = {
            loading: 'جارٍ التحميل...', sectionNotFound: 'القسم غير موجود', errorLoadingSection: 'خطأ في تحميل القسم ', errorPrefix: 'خطأ: ',
            manageItems: 'إدارة العناصر', addNewItem: 'إضافة عنصر جديد', searchItems: 'بحث عن العناصر...', allCategories: 'جميع الفئات',
            manageCategories: 'إدارة الفئات', addNewCategory: 'إضافة فئة جديدة',
            dashboard: 'لوحة التحكم', tables: 'الطاولات', orders: 'الطلبات', cashier: 'الكاشير', users: 'المستخدمين', settings: 'الإعدادات', logout: 'تسجيل الخروج',
            todaySales: 'مبيعات اليوم', monthlySales: 'مبيعات الشهر', totalOrders: 'إجمالي الطلبات', bestSelling: 'الأكثر مبيعاً',
            selectMonth: 'اختر الشهر', dailySales: 'المبيعات اليومية', recentSales: 'المبيعات الأخيرة',
            time: 'الوقت', items: 'عناصر', noSalesYet: 'لا توجد مبيعات بعد', noSalesData: 'لا توجد بيانات مبيعات',
            tablesServed: 'الطاولات المخدمة', avgOrder: 'متوسط الطلب', pendingOrders: 'الطلبات المعلقة', completedToday: 'المكتمل اليوم',
            coffee: 'قهوة', tea: 'شاي', coldDrinks: 'مشروبات باردة', dessert: 'حلوى', shisha: 'نرگيلة', specialDrinks: 'مشروبات خاصة',
            noItemsFound: 'لم يتم العثور على عناصر', fillAll: 'يرجى ملء جميع الحقول المطلوبة',
            edit: 'تعديل', delete: 'حذف', cancel: 'إلغاء', saveItem: 'حفظ', available: 'متاح',
            categoryName: 'اسم الفئة', categoryImageURL: 'رابط صورة الفئة', addCategory: 'إضافة فئة',
            editCategory: 'تعديل الفئة', deleteCategoryConfirm: 'هل أنت متأكد من حذف هذه الفئة؟', categorySaved: 'تم حفظ الفئة!',
            categoryDeleted: 'تم حذف الفئة!', categoryNameRequired: 'يرجى إدخال اسم الفئة', noCategoriesFound: 'لم يتم العثور على فئات',
            kurdishName: 'الاسم بالكردية', arabicName: 'الاسم العربي', englishName: 'الاسم الإنجليزي',
            kurdishDesc: 'الوصف بالكردية', arabicDesc: 'الوصف العربي', englishDesc: 'الوصف الإنجليزي',
            imageURL: 'رابط الصورة', price: 'السعر (IQD)', category: 'الفئة', select: 'اختر',
            noItemsAdded: 'لم تتم إضافة أي عناصر بعد.', paymentSuccess: 'تم الدفع بنجاح! الإجمالي: ',
            total: 'إجمالي', subTotal: 'المجموع الفرعي', discount: 'خصم', paymentMethod: 'طريقة الدفع',
            cash: 'نقدي', card: 'بطاقة', transfer: 'تحويل', confirm: 'تأكيد', view: 'عرض', print: 'طباعة',
            currentOrder: 'الطلب الحالي', clear: 'مسح', payNow: 'الدفع الآن', roleLabel: 'اختر الدور',
            roleAdmin: 'مشرف', roleCaptain: 'كابتن', roleKitchen: 'طباخ', logoSub: 'دخول الموظفين',
            emailLabel: 'البريد الإلكتروني', passwordLabel: 'كلمة المرور', rememberLabel: 'تذكرني', forgotLink: 'نسيت كلمة المرور؟',
            loginBtnText: 'تسجيل الدخول', backToMenu: 'العودة', createAccount: 'إنشاء حساب',
            errorFillFields: 'يرجى ملء جميع الحقول.', errorWrongRoleEmail: 'هذا البريد الإلكتروني غير مخصص لدور {role}.',
            errorLoginFailed: 'فشل تسجيل الدخول.', errorUserNotFound: 'لم يتم العثور على حساب بهذا البريد الإلكتروني.',
            errorWrongPassword: 'كلمة المرور خاطئة.', errorInvalidEmail: 'تنسيق البريد الإلكتروني غير صالح.',
            errorTooManyRequests: 'الطلبات زائدة. حاول مرة أخرى لاحقًا.', errorNetwork: 'خطأ في الشبكة.',
            passwordResetSent: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى ', adminRequired: 'تتطلب صلاحية المشرف.',
            captainRequired: 'تتطلب صلاحية الكابتن.', kitchenRequired: 'تتطلب صلاحية المطبخ.',
            manageTables: 'إدارة الطاولات', manageOrders: 'إدارة الطلبات',
            addFirstItem: 'يرجى إضافة عناصر أولاً'
        };
        
        if (lang === 'ku') S = ku;
        else if (lang === 'ar') S = ar;
        else {
            S = {
                loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ', errorPrefix: 'Error: ',
                manageItems: 'Manage Items', addNewItem: 'Add New Item', searchItems: 'Search items...', allCategories: 'All Categories',
                manageCategories: 'Manage Categories', addNewCategory: 'Add New Category',
                dashboard: 'Dashboard', tables: 'Tables', orders: 'Orders', cashier: 'Cashier', users: 'Users', settings: 'Settings', logout: 'Logout',
                todaySales: 'Today Sales', monthlySales: 'Monthly Sales', totalOrders: 'Total Orders', bestSelling: 'Best Selling',
                selectMonth: 'Select Month', dailySales: 'Daily Sales', recentSales: 'Recent Sales',
                time: 'Time', items: 'Items', noSalesYet: 'No sales yet', noSalesData: 'No sales data',
                tablesServed: 'Tables Served', avgOrder: 'Avg Order', pendingOrders: 'Pending Orders', completedToday: 'Completed Today',
                coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks',
                noItemsFound: 'No items found', fillAll: 'Please fill in all required fields',
                edit: 'Edit', delete: 'Delete', cancel: 'Cancel', saveItem: 'Save', available: 'Available',
                categoryName: 'Category Name', categoryImageURL: 'Category Image URL', addCategory: 'Add Category',
                editCategory: 'Edit Category', deleteCategoryConfirm: 'Are you sure you want to delete this category?', categorySaved: 'Category saved!',
                categoryDeleted: 'Category deleted!', categoryNameRequired: 'Please enter a category name', noCategoriesFound: 'No categories found',
                kurdishName: 'Kurdish Name', arabicName: 'Arabic Name', englishName: 'English Name',
                kurdishDesc: 'Kurdish Description', arabicDesc: 'Arabic Description', englishDesc: 'English Description',
                imageURL: 'Image URL', price: 'Price (IQD)', category: 'Category', select: 'Select',
                noItemsAdded: 'No items added yet.', paymentSuccess: 'Payment successful! Total: ',
                total: 'Total', subTotal: 'Subtotal', discount: 'Discount', paymentMethod: 'Payment Method',
                cash: 'Cash', card: 'Card', transfer: 'Transfer', confirm: 'Confirm', view: 'View', print: 'Print',
                currentOrder: 'Current Order', clear: 'Clear', payNow: 'Pay Now', roleLabel: 'Select Role',
                roleAdmin: 'Admin', roleCaptain: 'Captain', roleKitchen: 'Chef', logoSub: 'Staff Portal',
                emailLabel: 'Email', passwordLabel: 'Password', rememberLabel: 'Remember me', forgotLink: 'Forgot password?',
                loginBtnText: 'Sign In', backToMenu: 'Back', createAccount: 'Create Account',
                errorFillFields: 'Please fill in all fields.', errorWrongRoleEmail: 'This email is not authorized for {role} access.',
                errorLoginFailed: 'Login failed.', errorUserNotFound: 'No account found with this email.',
                errorWrongPassword: 'Incorrect password.', errorInvalidEmail: 'Invalid email format.',
                errorTooManyRequests: 'Too many attempts. Try again later.', errorNetwork: 'Network error.',
                passwordResetSent: 'Password reset email sent to ', adminRequired: 'Admin access required.',
                captainRequired: 'Captain access required.', kitchenRequired: 'Kitchen access required.',
                manageTables: 'Manage Tables', manageOrders: 'Manage Orders',
                addFirstItem: 'Please add items first'
            };
        }
    }
    var adminContent = document.getElementById('adminContent');
    if (!adminContent) return;
    adminContent.innerHTML = '<div class="loading">' + S.loading + '</div>';

    try {
        if (section === 'dashboard') { loadDashboard(); }
        else if (section === 'items') { loadManageItems(); }
        else if (section === 'categories') { loadManageCategories(); }
        else if (section === 'cashier') { loadCashier(); }
        else if (section === 'expenses') { loadExpenses(); }
        else if (section === 'reservations') { loadReservations(); }
        else if (section === 'feedback') { loadFeedback(); }
        else if (section === 'inventory') { loadInventory(); }
        else if (section === 'staff') { loadStaff(); }
        else if (section === 'settings') { loadSettings(); }
        else if (section === 'logout') { handleLogout(); }
        else { adminContent.innerHTML = '<p>' + S.sectionNotFound + '</p>'; }
    } catch (error) {
        console.error(S.errorLoadingSection + section + ':', error);
        adminContent.innerHTML = '<p style="color:#C62828;padding:20px;">' + S.errorPrefix + error.message + '</p>';
    }
}

function toDisplayTime(ts) {
    if (!ts) return '\u2014';
    if (typeof ts.toDate === 'function') return ts.toDate().toLocaleTimeString();
    if (ts.seconds != null) return new Date(ts.seconds * 1000).toLocaleTimeString();
    if (ts._seconds != null) return new Date(ts._seconds * 1000).toLocaleTimeString();
    return String(ts);
}

/* ============ DASHBOARD ============ */

function loadDashboard() {
    var S = window.i18n ? window.i18n[localStorage.getItem('selectedLang') || 'ku'] : null;
    if (!S) {
        S = {
            loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ', errorPrefix: 'Error: ',
            selectMonth: 'Select Month', todaySales: 'Today Sales', totalOrders: 'Total Orders', tablesServed: 'Tables Served',
            monthlySales: 'Monthly Sales', bestSelling: 'Best Selling', avgOrder: 'Avg Order', pendingOrders: 'Pending Orders', completedToday: 'Completed Today',
            dailySales: 'Daily Sales', recentSales: 'Recent Sales', time: 'Time', items: 'Items', sold: 'sold', itemsCount: ' items',
            january: 'January', february: 'February', march: 'March', april: 'April', may: 'May', june: 'June',
            july: 'July', august: 'August', september: 'September', october: 'October', november: 'November', december: 'December',
            noSalesYet: 'No sales yet', noSalesData: 'No sales data'
        };
    }
    var adminContent = document.getElementById('adminContent');
    var now = new Date();
    var currentMonth = now.getMonth();
    var monthsHtml = '';
    var mNames = ['january','february','march','april','may','june','july','august','september','october','november','december'];
    for (var m = 0; m < 12; m++) {
        monthsHtml += '<option value="' + m + '"' + (m === currentMonth ? ' selected' : '') + '>' + (m + 1) + ' — ' + S[mNames[m]] + ' ' + now.getFullYear() + '</option>';
    }
    var E = expensesT();
    adminContent.innerHTML =
        '<div class="month-selector"><label>' + S.selectMonth + '</label><select id="dashboardMonthSelect">' + monthsHtml + '</select></div>' +
        '<div class="admin-stats">' +
            '<div class="stat-card today-card"><div class="stat-icon">💰</div><h3>' + S.todaySales + '</h3><div class="stat-value" id="todaySales">0 IQD</div></div>' +
            '<div class="stat-card"><h3>' + S.totalOrders + '</h3><div class="stat-value" id="totalOrders">0</div></div>' +
            '<div class="stat-card"><h3>' + S.tablesServed + '</h3><div class="stat-value" id="tablesServed">0</div></div>' +
            '<div class="stat-card"><h3>' + S.monthlySales + '</h3><div class="stat-value" id="monthlySales">0 IQD</div></div>' +
        '</div>' +
        '<div class="admin-stats" style="margin-top:16px;">' +
            '<div class="stat-card"><h3>' + S.bestSelling + '</h3><div class="stat-value" id="bestSelling" style="font-size:1.1rem;">-</div></div>' +
            '<div class="stat-card"><h3>' + S.avgOrder + '</h3><div class="stat-value" id="avgOrder">0 IQD</div></div>' +
            '<div class="stat-card"><h3>' + S.pendingOrders + '</h3><div class="stat-value" id="pendingOrders">0</div></div>' +
            '<div class="stat-card"><h3>' + S.completedToday + '</h3><div class="stat-value" id="completedToday">0</div></div>' +
        '</div>' +
        '<div class="admin-stats" style="margin-top:16px;">' +
            '<div class="stat-card stat-card--expense" id="dashExpensesCard" style="cursor:pointer;" title="' + E.expenses + '"><h3>📉 ' + E.monthlyExpenses + '</h3><div class="stat-value" id="dashMonthlyExpenses">0 IQD</div></div>' +
            '<div class="stat-card stat-card--net"><h3>💵 ' + E.netProfit + '</h3><div class="stat-value" id="dashNetProfit">0 IQD</div></div>' +
        '</div>' +
        '<div class="card"><h2>' + S.dailySales + ' — <span id="dailySalesMonthLabel"></span></h2><div id="dailySalesContainer"><div class="loading">Loading...</div></div></div>' +
        '<div class="card" style="margin-top:20px;"><h2>' + S.recentSales + '</h2><div id="recentSalesContainer"><div class="loading">Loading...</div></div></div>';
    var monthSelect = document.getElementById('dashboardMonthSelect');
    if (monthSelect) monthSelect.addEventListener('change', function () { loadDashboardStats(parseInt(this.value, 10)); });
    var dashExpCard = document.getElementById('dashExpensesCard');
    if (dashExpCard) dashExpCard.addEventListener('click', function () {
        var btn = document.querySelector('.admin-nav-btn[data-section="expenses"]');
        if (btn) btn.click();
    });
    loadDashboardStats(currentMonth);
    loadRecentSales();
}

function loadDashboardStats(month) {
    if (month === undefined || month === null) month = new Date().getMonth();
    var year = new Date().getFullYear();
    var S = window.i18n ? window.i18n[localStorage.getItem('selectedLang') || 'ku'] : null;
    if (!S) {
        S = {
            selectMonth: 'Select Month', todaySales: 'Today Sales', totalOrders: 'Total Orders', tablesServed: 'Tables Served',
            monthlySales: 'Monthly Sales', bestSelling: 'Best Selling', avgOrder: 'Avg Order', pendingOrders: 'Pending Orders', completedToday: 'Completed Today',
            dailySales: 'Daily Sales', recentSales: 'Recent Sales', time: 'Time', items: 'Items', sold: 'sold', itemsCount: ' items',
            january: 'January', february: 'February', march: 'March', april: 'April', may: 'May', june: 'June',
            july: 'July', august: 'August', september: 'September', october: 'October', november: 'November', december: 'December',
            noSalesYet: 'No sales yet', noSalesData: 'No sales data', errorPrefix: 'Error: '
        };
    }
    var today = new Date(); today.setHours(0,0,0,0);
    var tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate()+1);
    var mStart = new Date(year, month, 1);
    var mEnd = new Date(year, month+1, 1);
    var weekStart = new Date(today); weekStart.setDate(today.getDate()-7);
    var todayStr = today.toISOString().split('T')[0];

    document.getElementById('dailySalesMonthLabel').textContent = (month+1)+' — '+(S[['january','february','march','april','may','june','july','august','september','october','november','december'][month]]||month+1)+' '+year;

    // Today's sales from completedOrders (single source of truth: cashier + table sales
    // are both recorded in completedOrders, so income is NOT added here to avoid double-counting).
    var todayTotal=0,todayCount=0,todayTables={};
    offlineDB('completedOrders', 'get').then(function(orders){
        orders.forEach(function(d){
            if (d.completedDate === todayStr) {
                todayTotal+=(d.totalPrice||0);
                todayCount++;
                if(d.tableNumber)todayTables[d.tableNumber]=true;
            }
        });
        var el=document.getElementById('todaySales');if(el)el.textContent=todayTotal.toLocaleString()+' IQD';
        var el2=document.getElementById('totalOrders');if(el2)el2.textContent=todayCount.toString();
        var el3=document.getElementById('tablesServed');if(el3)el3.textContent=Object.keys(todayTables).length.toString();
        var el4=document.getElementById('avgOrder');if(el4)el4.textContent=todayCount>0?Math.round(todayTotal/todayCount).toLocaleString()+' IQD':'0 IQD';
    }).catch(function(){});

    // Pending orders count (using offline-first wrapper)
    offlineDB('orders', 'get').then(function(orders){
        var pendingCount = orders.filter(function(o) {
            return o.status === 'pending' || o.status === 'preparing' || o.status === 'ready';
        }).length;
        var el=document.getElementById('pendingOrders');if(el)el.textContent=pendingCount.toString();
    }).catch(function(){});

    // Completed today (using offline-first wrapper)
    offlineDB('completedOrders', 'get').then(function(orders){
        var completedToday = orders.filter(function(o) {
            return o.completedDate === todayStr;
        }).length;
        var el=document.getElementById('completedToday');if(el)el.textContent=completedToday.toString();
    }).catch(function(){});

    // Monthly stats from completedOrders and income (using offline-first wrapper)
    var monthlyTotal=0,orderCount=0,dayTotals={},itemCounts={};
    offlineDB('completedOrders', 'get').then(function(orders){
        orders.forEach(function(d){
            if (d.completedYear === year && d.completedMonth === month) {
                monthlyTotal+=(d.totalPrice||0);orderCount++;
                var dayKey = parseInt(d.completedDate.split('-')[2]) || 1;
                dayTotals[dayKey]=(dayTotals[dayKey]||0)+(d.totalPrice||0);
                if(d.orders){d.orders.forEach(function(o){
                    if(o.items){o.items.forEach(function(it){
                        var itemName=it.name||it['name_'+(localStorage.getItem('selectedLang')||'ku')]||it.name_en||'—';
                        var qty=it.quantity||1;
                        if(!itemCounts[itemName])itemCounts[itemName]=0;
                        itemCounts[itemName]+=qty;
                    });}
                });}
            }
        });
        // completedOrders is the single source of truth (cashier + table sales are both
        // recorded there), so income is NOT summed here to avoid double-counting.
        var elM=document.getElementById('monthlySales');if(elM)elM.textContent=monthlyTotal.toLocaleString()+' IQD';
        if (typeof updateDashboardExpenses === 'function') updateDashboardExpenses(month, year, monthlyTotal);
        var bestName='-';var bestQty=0;
        Object.keys(itemCounts).forEach(function(name){if(itemCounts[name]>bestQty){bestQty=itemCounts[name];bestName=name;}});
        var elB=document.getElementById('bestSelling');
        if(elB){if(bestQty>0){elB.innerHTML='<span class="best-item-name">'+bestName+'</span> <span class="best-item-qty">('+bestQty+' '+S.sold+')</span>';}else{elB.textContent='-';}}
        var daysInM=new Date(year,month+1,0).getDate();
        var html='<table class="daily-sales-table"><thead><tr><th>Day</th><th>'+S.total+' (IQD)</th></tr></thead><tbody>';
        for(var d=1;d<=daysInM;d++){var dTotal=dayTotals[d]||0;var cls=dTotal>0?'day-sales':'day-sales zero';var isToday=(d===today.getDate()&&month===today.getMonth());html+='<tr'+(isToday?' style="background:rgba(212,175,55,0.06);"':'')+'><td>'+(isToday?'<strong style="color:var(--gold);">'+d+' ★</strong>':d)+'</td><td class="'+cls+'">'+dTotal.toLocaleString()+' IQD</td></tr>';}
        html+='</tbody></table>';
        var container=document.getElementById('dailySalesContainer');if(container)container.innerHTML=html;
    }).catch(function(){
        var elM=document.getElementById('monthlySales');if(elM)elM.textContent='0 IQD';
        var elO=document.getElementById('totalOrders');if(elM)elM.textContent='0';
        var elB=document.getElementById('bestSelling');if(elB)elB.textContent='-';
        var container=document.getElementById('dailySalesContainer');if(container)container.innerHTML='';
    });
}

function loadReservations() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        reservations: 'Reservations', newReservation: 'New Reservation', customerName: 'Customer Name', customerPhone: 'Customer Phone',
        reservationDate: 'Reservation Date', reservationTime: 'Reservation Time', guestsCount: 'Number of Guests',
        notes: 'Notes', createReservation: 'Create Reservation', reservationCreated: 'Reservation created!',
        confirmReservation: 'Confirm', cancelReservation: 'Cancel', completeReservation: 'Complete',
        deleteReservation: 'Delete', status: 'Status', pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled'
    };
    var adminContent = document.getElementById('adminContent');
    if (!adminContent) return;
    
    adminContent.innerHTML =
        '<div class="card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">' +
                '<h2 style="color:var(--primary-color,#D4AF37);">' + S.reservations + '</h2>' +
                '<button id="newReservationBtn" style="background:var(--primary-gradient,linear-gradient(135deg,#D4AF37,#B8910C));color:#000;border:none;padding:10px 20px;border-radius:8px;font-weight:700;cursor:pointer;">' + S.newReservation + '</button>' +
            '</div>' +
            '<div id="reservationsList"><div class="loading">Loading...</div></div>' +
        '</div>';
    
    // Initialize reservations module
    if (window.Reservations) {
        window.Reservations.init();
    } else {
        // Load reservations module if not loaded
        var script = document.createElement('script');
        script.src = 'js/modules/reservations.js?v=1';
        script.onload = function() {
            if (window.Reservations) window.Reservations.init();
        };
        document.head.appendChild(script);
    }
    
    var newBtn = document.getElementById('newReservationBtn');
    if (newBtn) {
        newBtn.addEventListener('click', function() {
            if (window.Reservations) {
                window.Reservations.show();
            }
        });
    }
}

function loadFeedback() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        feedback: 'Feedback', averageRating: 'Average Rating', ratingDistribution: 'Rating Distribution', noFeedback: 'No feedback yet'
    };
    var adminContent = document.getElementById('adminContent');
    if (!adminContent) return;
    
    adminContent.innerHTML =
        '<div class="card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));">' +
            '<h2 style="color:var(--primary-color,#D4AF37);">' + S.feedback + '</h2>' +
            '<div class="feedback-stats" id="feedbackStats" style="display:flex;gap:20px;margin:20px 0;padding:20px;background:var(--primary-light,rgba(212,175,55,0.08));border-radius:12px;">' +
                '<div class="stat-item"><div class="stat-label">' + S.averageRating + '</div><div class="stat-value" id="avgRating">0.0</div></div>' +
                '<div class="stat-item"><div class="stat-label">Total Reviews</div><div class="stat-value" id="totalReviews">0</div></div>' +
            '</div>' +
            '<div id="feedbackList"><div class="loading">Loading...</div></div>' +
        '</div>';
    
    // Initialize feedback module
    if (window.Feedback) {
        window.Feedback.init();
    } else {
        // Load feedback module if not loaded
        var script = document.createElement('script');
        script.src = 'js/modules/feedback.js?v=1';
        script.onload = function() {
            if (window.Feedback) {
                window.Feedback.init();
                updateFeedbackStats();
            }
        };
        document.head.appendChild(script);
    }
}

function updateFeedbackStats() {
    if (!window.Feedback) return;
    
    var avgRating = window.Feedback.getAverageRating();
    var distribution = window.Feedback.getRatingDistribution();
    var total = Object.values(distribution).reduce(function(a, b) { return a + b; }, 0);
    
    var avgEl = document.getElementById('avgRating');
    var totalEl = document.getElementById('totalReviews');
    
    if (avgEl) avgEl.textContent = avgRating + ' ⭐';
    if (totalEl) totalEl.textContent = total;
}

function loadInventory() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        inventory: 'Inventory', newItem: 'New Item', itemName: 'Item Name', category: 'Category', quantity: 'Quantity', unit: 'Unit',
        minQuantity: 'Min Quantity', price: 'Price', supplier: 'Supplier', lowStock: 'Low Stock'
    };
    var adminContent = document.getElementById('adminContent');
    if (!adminContent) return;
    
    adminContent.innerHTML =
        '<div class="card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">' +
                '<h2 style="color:var(--primary-color,#D4AF37);">' + S.inventory + '</h2>' +
                '<button id="newInventoryBtn" style="background:var(--primary-gradient,linear-gradient(135deg,#D4AF37,#B8910C));color:#000;border:none;padding:10px 20px;border-radius:8px;font-weight:700;cursor:pointer;">' + S.newItem + '</button>' +
            '</div>' +
            '<div id="inventoryList"><div class="loading">Loading...</div></div>' +
        '</div>';
    
    // Initialize inventory module
    if (window.Inventory) {
        window.Inventory.init();
    } else {
        // Load inventory module if not loaded
        var script = document.createElement('script');
        script.src = 'js/modules/inventory.js?v=1';
        script.onload = function() {
            if (window.Inventory) window.Inventory.init();
        };
        document.head.appendChild(script);
    }
    
    var newBtn = document.getElementById('newInventoryBtn');
    if (newBtn) {
        newBtn.addEventListener('click', function() {
            if (window.Inventory) {
                window.Inventory.show();
            }
        });
    }
}

    function loadStaff() {
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en || {}) : {};
        adminContent.innerHTML = '<div class="loading">' + (S.loadingStaff || 'Loading Staff Management...') + '</div>';
    if (window._staffLoaded) {
        renderStaffInline(adminContent);
        return;
    }
    var script = document.createElement('script');
    script.src = 'js/staff.js?v=5';
    script.onload = function() {
        window._staffLoaded = true;
        renderStaffInline(adminContent);
    };
    script.onerror = function() {
        var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en || {}) : {};
        adminContent.innerHTML = '<p style="color:#C62828;padding:20px;">' + (S.errorLoadingStaff || 'Error loading staff module') + '</p>';
    };
    document.head.appendChild(script);
}

function renderStaffInline(container) {
    if (renderStaffInline._inProgress) return;
    renderStaffInline._inProgress = true;
    var xhr = new XMLHttpRequest();
    var cacheBust = '?_=' + Date.now();
    xhr.open('GET', 'staff.html' + cacheBust, true);
    xhr.onreadystatechange = function() {
        if (xhr.readyState === 4 && xhr.status === 200) {
            var parser = new DOMParser();
            var doc = parser.parseFromString(xhr.responseText, 'text/html');
            var content = doc.getElementById('staffContent');
            var tabs = doc.getElementById('staffTabs');
            if (content && tabs) {
                container.innerHTML = '';
                container.appendChild(tabs.cloneNode(true));
                container.appendChild(content.cloneNode(true));
                var modals = doc.querySelectorAll('.modal-overlay');
                modals.forEach(function(m) { container.appendChild(m.cloneNode(true)); });
                if (typeof switchStaffTab === 'function') switchStaffTab('employees');
                else if (typeof window.switchStaffTab === 'function') window.switchStaffTab('employees');
                if (window.i18n) {
                    var strings = window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en;
                    document.querySelectorAll('[data-i18n]').forEach(function (element) {
                        var key = element.getAttribute('data-i18n');
                        if (strings[key]) element.textContent = strings[key];
                    });
                    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (element) {
                        var key = element.getAttribute('data-i18n-placeholder');
                        if (strings[key]) element.placeholder = strings[key];
                    });
                }
                if (typeof window.loadAll === 'function') window.loadAll();
            } else {
                var S2 = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en || {}) : {};
                container.innerHTML = '<p style="color:#C62828;padding:20px;">' + (S2.errorStaffContent || 'Error: staff content not found') + '</p>';
            }
            renderStaffInline._inProgress = false;
        }
    };
    xhr.send();
}

function loadRecentSales() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        time: 'Time', items: 'Items', total: 'Total', noSalesYet: 'No sales yet', noSalesData: 'No sales data', errorPrefix: 'Error: '
    };
    var container = document.getElementById('recentSalesContainer');
    if (!container) return;

    db.collection('completedOrders').orderBy('completedAt', 'desc').limit(5).get().then(function (snap) {
        if (snap.empty) {
            container.innerHTML = '<p style="color:#888;padding:16px;">' + S.noSalesYet + '</p>';
            return;
        }
        var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>Table</th><th>Date</th><th>Time</th><th>Items</th><th>Total (IQD)</th></tr></thead><tbody>';
        snap.forEach(function (doc) {
            var sale = doc.data();
            var cnt = sale.totalItems || 0;
            html += '<tr><td>Table ' + sale.tableNumber + '</td><td>' + (sale.completedDate || '—') + '</td><td>' + (sale.completedTime || '—') + '</td><td>' + cnt + ' items</td><td>' + (sale.totalPrice || 0).toLocaleString() + ' IQD</td></tr>';
        });
        html += '</tbody></table></div>';
        container.innerHTML = html;
    }).catch(function () {
        container.innerHTML = '<p style="color:#888;padding:16px;">' + S.noSalesData + '</p>';
    });
}

/* ============ MANAGE ITEMS ============ */

function loadManageItems() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ', errorPrefix: 'Error: ',
        manageItems: 'Manage Items', addNewItem: 'Add New Item', searchItems: 'Search items...', allCategories: 'All Categories',
        kurdishName: 'Kurdish Name', arabicName: 'Arabic Name', englishName: 'English Name',
        kurdishDesc: 'Kurdish Description', arabicDesc: 'Arabic Description', englishDesc: 'English Description',
        imageURL: 'Image URL', price: 'Price (IQD)', category: 'Category', select: 'Select',
        available: 'Available', saveItem: 'Save', cancel: 'Cancel', editItem: 'Edit Item',
        noItemsFound: 'No items found', fillAll: 'Please fill in all required fields',
        coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks', unnamed: 'Unnamed'
    };
    var adminContent = document.getElementById('adminContent');
    adminContent.innerHTML =
        '<div class="card">' +
            '<h2>' + S.manageItems + '</h2>' +
            '<button class="btn-primary" id="addItemBtn" style="margin-bottom:16px;">' + S.addNewItem + '</button>' +
            '<div class="form-group"><input type="text" id="itemSearch" placeholder="' + S.searchItems + '"></div>' +
            '<div class="form-group"><select id="categoryFilter"><option value="all">' + S.allCategories + '</option></select></div>' +
            '<div id="itemsList"><div class="loading">Loading...</div></div>' +
        '</div>' +
        '<div id="itemModal" class="modal-overlay">' +
            '<div class="modal">' +
                '<div class="modal-content">' +
                    '<span class="modal-close" id="modalClose">&times;</span>' +
                    '<h2 id="modalTitle">' + S.addNewItem + '</h2>' +
                    '<form id="itemForm">' +
                        '<div class="form-group"><label>' + S.kurdishName + '</label><input type="text" id="itemNameKu" required></div>' +
                        '<div class="form-group"><label>' + S.arabicName + '</label><input type="text" id="itemNameAr" required></div>' +
                        '<div class="form-group"><label>' + S.englishName + '</label><input type="text" id="itemNameEn" required></div>' +
                        '<div class="form-group"><label>' + S.kurdishDesc + '</label><textarea id="itemDescKu" rows="2"></textarea></div>' +
                        '<div class="form-group"><label>' + S.arabicDesc + '</label><textarea id="itemDescAr" rows="2"></textarea></div>' +
                        '<div class="form-group"><label>' + S.englishDesc + '</label><textarea id="itemDescEn" rows="2"></textarea></div>' +
                        '<div class="form-group"><label>' + S.imageURL + '</label><input type="url" id="itemImageURL" placeholder="https://..."><img id="itemImagePreview" style="display:none;margin-top:8px;max-height:120px;border-radius:8px;"></div>' +
                        '<div class="form-group"><label>' + S.price + '</label><input type="number" id="itemPrice" min="0" required></div>' +
                        '<div class="form-group"><label>' + S.category + '</label><select id="itemCategory" required>' +
                            '<option value="">' + S.select + '</option>' +
                        '</select></div>' +
                        '<div class="form-group"><label><input type="checkbox" id="itemAvailable" checked> ' + S.available + '</label></div>' +
                        '<button type="submit" class="btn-primary">' + S.saveItem + '</button>' +
                        '<button type="button" class="btn-secondary" id="cancelItemBtn" style="margin-left:8px;">' + S.cancel + '</button>' +
                        '<input type="hidden" id="itemId" value="">' +
                    '</form>' +
                '</div>' +
            '</div>' +
        '</div>';
    loadItemsList();
    loadItemCategoriesDropdown();
    wireItemEvents();
}

function loadItemCategoriesDropdown() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { select: 'Select', coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks' };
    var lang = localStorage.getItem('selectedLang') || 'ku';
    var sel = document.getElementById('itemCategory');
    if (!sel) return;
    db.collection('categories').orderBy('name').get().then(function (snap) {
        sel.innerHTML = '<option value="">' + (S.select || 'Select') + '</option>';
        snap.forEach(function (doc) {
            var cat = doc.data();
            var catName = cat['name_' + lang] || cat.name_en || cat.name || '—';
            var catKey = cat.name_en || cat.name;
            sel.innerHTML += '<option value="' + catKey + '">' + catName + '</option>';
        });
    }).catch(function () {
        var defaults = ['Coffee','Tea','Cold Drinks','Dessert','Shisha','Special Drinks'];
        var defaultLabels = {
            'Coffee': S.coffee || 'Coffee',
            'Tea': S.tea || 'Tea',
            'Cold Drinks': S.coldDrinks || 'Cold Drinks',
            'Dessert': S.dessert || 'Dessert',
            'Shisha': S.shisha || 'Shisha',
            'Special Drinks': S.specialDrinks || 'Special Drinks'
        };
        sel.innerHTML = '<option value="">' + (S.select || 'Select') + '</option>';
        defaults.forEach(function (c) { sel.innerHTML += '<option value="' + c + '">' + (defaultLabels[c] || c) + '</option>'; });
    });
}

function loadItemsList() {
     var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
         allCategories: 'All Categories', coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', 
         dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks', select: 'Select',
         noItemsFound: 'No items found', errorPrefix: 'Error: '
     };
     var catMap = {
         'Coffee': S.coffee || 'Coffee',
         'Tea': S.tea || 'Tea',
         'Cold Drinks': S.coldDrinks || 'Cold Drinks',
         'Dessert': S.dessert || 'Dessert',
         'Shisha': S.shisha || 'Shisha',
         'Special Drinks': S.specialDrinks || 'Special Drinks'
     };
     db.collection('menuItems').get().then(function (snap) {
         var cats = new Set();
         var docs = [];
         snap.forEach(function (d) { var data = d.data(); if (data.category && data.category !== 'Water') { cats.add(data.category); docs.push(d); } });
         var cf = document.getElementById('categoryFilter');
         if (cf) {
             cf.innerHTML = '<option value="all">' + S.allCategories + '</option>';
             cats.forEach(function (c) { cf.innerHTML += '<option value="' + c + '">' + (catMap[c] || c) + '</option>'; });
         }
         renderItemsList(docs);
     }).catch(function (e) {
         var el = document.getElementById('itemsList');
          if (el) el.innerHTML = '<p style="color:#C62828;">' + S.errorPrefix + e.message + '</p>';
     });
}

function renderItemsList(items) {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        noItemsFound: 'No items found', unnamed: 'Unnamed', coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', 
        dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks',
        edit: 'Edit', delete: 'Delete', yes: 'Yes', no: 'No'
    };
    var list = document.getElementById('itemsList');
    if (!list) return;
    if (items.length === 0) { list.innerHTML = '<p>' + S.noItemsFound + '</p>'; return; }

    var lang = localStorage.getItem('selectedLang') || 'ku';
    var catMap = {
        'Coffee': S.coffee || 'Coffee',
        'Tea': S.tea || 'Tea',
        'Cold Drinks': S.coldDrinks || 'Cold Drinks',
        'Dessert': S.dessert || 'Dessert',
        'Shisha': S.shisha || 'Shisha',
        'Special Drinks': S.specialDrinks || 'Special Drinks'
    };
    var thImg = lang === 'ku' ? 'وێنە' : (lang === 'ar' ? 'صورة' : 'Image');
    var thName = lang === 'ku' ? 'ناو' : (lang === 'ar' ? 'الاسم' : 'Name');
    var thAct = lang === 'ku' ? 'کردارەکان' : (lang === 'ar' ? 'إجراءات' : 'Actions');
    var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>' + thImg + '</th><th>' + thName + '</th><th>' + (S.category || 'Category') + '</th><th>' + (S.price || 'Price') + '</th><th>' + (S.available || 'Available') + '</th><th>' + thAct + '</th></tr></thead><tbody>';
    items.forEach(function (doc) {
        var item = doc.data();
        var name = item['name_' + lang] || item.name_en || S.unnamed || '—';
        var img = item.image || 'https://placehold.co/50x50?text=No+Image';
        var avail = item.available ? '<span style="color:#2E7D32;">' + S.yes + '</span>' : '<span style="color:#C62828;">' + S.no + '</span>';
        var catName = catMap[item.category] || item.category || '-';
        html += '<tr>' +
            '<td><img src="' + img + '" alt="' + name + '" width="48" height="48"></td>' +
            '<td>' + name + '</td>' +
            '<td>' + catName + '</td>' +
            '<td>' + (item.price || 0) + ' IQD</td>' +
            '<td>' + avail + '</td>' +
            '<td><button class="btn-primary btn-sm edit-item" data-id="' + doc.id + '">' + S.edit + '</button> ' +
            '<button class="btn-danger btn-sm delete-item" data-id="' + doc.id + '">' + S.delete + '</button></td>' +
        '</tr>';
    });
    html += '</tbody></table></div>';
    list.innerHTML = html;

    list.querySelectorAll('.edit-item').forEach(function (btn) {
        btn.addEventListener('click', function () { editItem(this.getAttribute('data-id')); });
    });
    list.querySelectorAll('.delete-item').forEach(function (btn) {
        btn.addEventListener('click', function () { deleteItem(this.getAttribute('data-id')); });
    });
}

function wireItemEvents() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        addNewItem: 'Add New Item', editItem: 'Edit Item', saveItem: 'Save', cancel: 'Cancel',
        kurdishName: 'Kurdish Name', arabicName: 'Arabic Name', englishName: 'English Name',
        kurdishDesc: 'Kurdish Description', arabicDesc: 'Arabic Description', englishDesc: 'English Description',
        imageURL: 'Image URL', price: 'Price (IQD)', category: 'Category', select: 'Select',
        available: 'Available', noItemsAdded: 'No items added yet.'
    };
    var addBtn = document.getElementById('addItemBtn');
    if (addBtn) {
        addBtn.addEventListener('click', function () {
            document.getElementById('modalTitle').textContent = S.addNewItem;
            document.getElementById('itemForm').reset();
            document.getElementById('itemId').value = '';
            document.getElementById('itemAvailable').checked = true;
            var pr = document.getElementById('itemImagePreview');
            if (pr) pr.style.display = 'none';
            var modal = document.getElementById('itemModal');
            modal.classList.add('active');
            activeItemModal = modal;
        });
    }

    var closeBtn = document.getElementById('modalClose');
    if (closeBtn) {
        closeBtn.addEventListener('click', function () {
            document.getElementById('itemModal').classList.remove('active');
            activeItemModal = null;
        });
    }

    var cancelBtn = document.getElementById('cancelItemBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
            document.getElementById('itemModal').classList.remove('active');
            activeItemModal = null;
        });
    }

    var form = document.getElementById('itemForm');
    if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            saveItem();
        });
    }

    var imgInput = document.getElementById('itemImageURL');
    if (imgInput) {
        imgInput.addEventListener('input', function () {
            var pr = document.getElementById('itemImagePreview');
            if (!pr) return;
            var url = this.value.trim();
            if (url) { pr.src = url; pr.style.display = 'block'; }
            else { pr.style.display = 'none'; }
        });
    }

    var search = document.getElementById('itemSearch');
    var catFilter = document.getElementById('categoryFilter');
    if (search) {
        search.addEventListener('input', function () {
            applyItemFilter(search.value, catFilter ? catFilter.value : 'all');
        });
    }
    if (catFilter) {
        catFilter.addEventListener('change', function () {
            applyItemFilter(search ? search.value : '', catFilter.value);
        });
    }
}

function applyItemFilter(searchTerm, cat) {
    db.collection('menuItems').get().then(function (snap) {
        var docs = snap.docs;
        if (searchTerm) {
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var term = searchTerm.toLowerCase();
            docs = docs.filter(function (d) {
                var item = d.data();
                var name = (item['name_' + lang] || item.name_en || '').toLowerCase();
                return name.indexOf(term) !== -1;
            });
        }
        if (cat && cat !== 'all') {
            docs = docs.filter(function (d) { return d.data().category === cat; });
        }
        renderItemsList(docs);
    });
}

function saveItem() {
     var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
     var nameKu = document.getElementById('itemNameKu').value.trim();
    var nameAr = document.getElementById('itemNameAr').value.trim();
    var nameEn = document.getElementById('itemNameEn').value.trim();
    var price = document.getElementById('itemPrice').value.trim();
    var category = document.getElementById('itemCategory').value;

    if (!nameKu || !nameAr || !nameEn || !price || !category) {
        alert(S.fillAll);
        return;
    }

    var imgUrl = document.getElementById('itemImageURL').value.trim();
    var placeholderImg = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27300%27%3E%3Crect fill=%23e0e0e0 width=%27400%27 height=%27300%27/%3E%3Ctext x=%2750%25%27 y=%2750%25%27 font-size=%2724%27 text-anchor=%27middle%27 dy=%27.3em%27 fill=%23999%27%3ENo+Image%3C/text%3E%3C/svg%3E';
    var finalImg = imgUrl || placeholderImg;

    var itemId = document.getElementById('itemId').value;
    var itemData = {
        name_ku: nameKu, name_ar: nameAr, name_en: nameEn,
        description_ku: document.getElementById('itemDescKu').value.trim(),
        description_ar: document.getElementById('itemDescAr').value.trim(),
        description_en: document.getElementById('itemDescEn').value.trim(),
        price: parseFloat(price) || 0,
        category: category,
        image: finalImg,
        available: document.getElementById('itemAvailable').checked,
        updated_at: firebase.firestore.FieldValue.serverTimestamp()
    };

    var promise;
    if (itemId) {
        promise = db.collection('menuItems').doc(itemId).update(itemData);
    } else {
        itemData.created_at = firebase.firestore.FieldValue.serverTimestamp();
        promise = db.collection('menuItems').add(itemData);
    }

    promise.then(function () {
        document.getElementById('itemModal').classList.remove('active');
        activeItemModal = null;
        loadItemsList();
        alert(S.itemSaved);
    }).catch(function (e) {
        alert(S.itemError + e.message);
    });
}

function editItem(itemId) {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
    db.collection('menuItems').doc(itemId).get().then(function (doc) {
        if (!doc.exists) { alert(S.noItemsFound); return; }
        var item = doc.data();
        document.getElementById('itemId').value = itemId;
        document.getElementById('itemNameKu').value = item.name_ku || '';
        document.getElementById('itemNameAr').value = item.name_ar || '';
        document.getElementById('itemNameEn').value = item.name_en || '';
        document.getElementById('itemDescKu').value = item.description_ku || '';
        document.getElementById('itemDescAr').value = item.description_ar || '';
        document.getElementById('itemDescEn').value = item.description_en || '';
        document.getElementById('itemPrice').value = item.price || '';
        document.getElementById('itemCategory').value = item.category || '';
        document.getElementById('itemAvailable').checked = item.available !== false;
        if (item.image) {
            document.getElementById('itemImageURL').value = item.image;
            var pr = document.getElementById('itemImagePreview');
            if (pr) { pr.src = item.image; pr.style.display = 'block'; }
        }
        document.getElementById('modalTitle').textContent = S.editItem;
        var modal = document.getElementById('itemModal');
        modal.classList.add('active');
        activeItemModal = modal;
    }).catch(function (e) { alert(S.errorPrefix + e.message); });
}

function deleteItem(itemId) {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
    if (!confirm(S.deleteConfirm)) return;
    db.collection('menuItems').doc(itemId).delete().then(function () {
        loadItemsList();
    }).catch(function (e) { alert(S.errorPrefix + e.message); });
}

/* ============ CATEGORIES ============ */

function loadManageCategories() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ', errorPrefix: 'Error: ',
        manageCategories: 'Manage Categories', addNewCategory: 'Add New Category',
        categoryName: 'Category Name', categoryImageURL: 'Category Image URL', addCategory: 'Add Category',
        saveItem: 'Save', cancel: 'Cancel', kurdishName: 'Kurdish Name', arabicName: 'Arabic Name', englishName: 'English Name',
        noCategoriesFound: 'No categories found', deleteCategoryConfirm: 'Are you sure you want to delete this category?',
        categorySaved: 'Category saved!', categoryDeleted: 'Category deleted!', categoryNameRequired: 'Please enter a category name'
    };
    var adminContent = document.getElementById('adminContent');
    adminContent.innerHTML =
        '<div class="card">' +
            '<h2>' + S.manageCategories + '</h2>' +
            '<button class="btn-primary" id="addCatBtn" style="margin-bottom:16px;">' + S.addNewCategory + '</button>' +
            '<div id="categoriesList"><div class="loading">Loading...</div></div>' +
        '</div>' +
        '<div id="categoryModal" class="modal-overlay">' +
            '<div class="modal">' +
                '<div class="modal-content">' +
                    '<span class="modal-close" id="catModalClose">&times;</span>' +
                    '<h2 id="catModalTitle">' + S.addCategory + '</h2>' +
                    '<form id="categoryForm">' +
                        '<div class="form-group"><label id="catKurdishNameLabel">' + S.kurdishName + '</label><input type="text" id="catNameKu" required placeholder="e.g. قاوێ"></div>' +
                        '<div class="form-group"><label id="catArabicNameLabel">' + S.arabicName + '</label><input type="text" id="catNameAr" required placeholder="e.g. قهوة"></div>' +
                        '<div class="form-group"><label id="catEnglishNameLabel">' + S.englishName + '</label><input type="text" id="catNameEn" required placeholder="e.g. Coffee"></div>' +
                        '<div class="form-group"><label id="catImageURLLabel">' + S.categoryImageURL + '</label><input type="url" id="catImageURL" placeholder="https://..."><img id="catImagePreview" style="display:none;margin-top:8px;max-height:120px;border-radius:8px;"></div>' +
                        '<button type="submit" class="btn-primary" id="saveCatBtn">' + S.saveItem + '</button>' +
                        '<button type="button" class="btn-secondary" id="cancelCatBtn" style="margin-left:8px;">' + S.cancel + '</button>' +
                        '<input type="hidden" id="catId" value="">' +
                    '</form>' +
                '</div>' +
            '</div>' +
        '</div>';
    loadCategoriesList();
    wireCategoryEvents();
}

function loadCategoriesList() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        noCategoriesFound: 'No categories found', categoryName: 'Category Name', categoryImageURL: 'Category Image URL',
        edit: 'Edit', delete: 'Delete', saveItem: 'Save', cancel: 'Cancel', addCategory: 'Add Category',
        errorPrefix: 'Error: ', kurdishName: 'Kurdish Name', arabicName: 'Arabic Name', englishName: 'English Name'
    };
    var list = document.getElementById('categoriesList');
    if (!list) return;
    db.collection('categories').orderBy('name').get().then(function (snap) {
        if (snap.empty) {
            list.innerHTML = '<p style="color:var(--text-muted);padding:16px;">' + S.noCategoriesFound + '</p>';
            return;
        }
        var _cl = localStorage.getItem('selectedLang') || 'ku';
        var _thAct = _cl === 'ku' ? 'کردارەکان' : (_cl === 'ar' ? 'إجراءات' : 'Actions');
        var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>' + S.categoryName + '</th><th>' + S.categoryImageURL + '</th><th>' + _thAct + '</th></tr></thead><tbody>';
        snap.forEach(function (doc) {
            var cat = doc.data();
            var imgHtml = cat.image ? '<img src="' + cat.image + '" alt="' + cat.name + '" width="48" height="48" style="border-radius:8px;object-fit:cover;">' : '<span style="color:var(--text-muted);">—</span>';
            var lang = localStorage.getItem('selectedLang') || 'ku';
            var catName = cat['name_' + lang] || cat.name_en || cat.name || '—';
            html += '<tr>' +
                '<td><strong>' + catName + '</strong></td>' +
                '<td>' + imgHtml + '</td>' +
                '<td><button class="btn-primary btn-sm edit-cat" data-id="' + doc.id + '">' + S.edit + '</button> ' +
                '<button class="btn-danger btn-sm delete-cat" data-id="' + doc.id + '">' + S.delete + '</button></td>' +
            '</tr>';
        });
        html += '</tbody></table></div>';
        list.innerHTML = html;
        list.querySelectorAll('.edit-cat').forEach(function (btn) {
            btn.addEventListener('click', function () { editCategory(this.getAttribute('data-id')); });
        });
        list.querySelectorAll('.delete-cat').forEach(function (btn) {
            btn.addEventListener('click', function () { deleteCategory(this.getAttribute('data-id')); });
        });
    }).catch(function (e) {
        list.innerHTML = '<p style="color:#C62828;">' + S.errorPrefix + e.message + '</p>';
    });
}

function wireCategoryEvents() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        addCategory: 'Add Category', editCategory: 'Edit Category', saveItem: 'Save', cancel: 'Cancel',
        categoryName: 'Category Name', categoryImageURL: 'Category Image URL', errorPrefix: 'Error: ',
        categoryNameRequired: 'Please enter a category name',
        categorySaved: 'Category saved!', itemError: 'Error: ', noCategoriesFound: 'No categories found',
        kurdishName: 'Kurdish Name', arabicName: 'Arabic Name', englishName: 'English Name'
    };
    var addBtn = document.getElementById('addCatBtn');
    if (addBtn) {
        addBtn.addEventListener('click', function () {
            document.getElementById('catModalTitle').textContent = S.addCategory;
            document.getElementById('categoryForm').reset();
            document.getElementById('catId').value = '';
            var pr = document.getElementById('catImagePreview');
            if (pr) pr.style.display = 'none';
            var modal = document.getElementById('categoryModal');
            modal.classList.add('active');
            activeItemModal = modal;
        });
    }
    var closeBtn = document.getElementById('catModalClose');
    if (closeBtn) {
        closeBtn.addEventListener('click', function () {
            document.getElementById('categoryModal').classList.remove('active');
            activeItemModal = null;
        });
    }
    var cancelBtn = document.getElementById('cancelCatBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
            document.getElementById('categoryModal').classList.remove('active');
            activeItemModal = null;
        });
    }
    var form = document.getElementById('categoryForm');
    if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            saveCategory();
        });
    }
    var imgInput = document.getElementById('catImageURL');
    if (imgInput) {
        imgInput.addEventListener('input', function () {
            var pr = document.getElementById('catImagePreview');
            if (!pr) return;
            var url = this.value.trim();
            if (url) { pr.src = url; pr.style.display = 'block'; }
            else { pr.style.display = 'none'; }
        });
    }
}

function saveCategory() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        categoryNameRequired: 'Please enter a category name', editCategory: 'Edit Category', 
        categorySaved: 'Category saved!', itemError: 'Error: ', kurdishName: 'Kurdish Name',
        arabicName: 'Arabic Name', englishName: 'English Name', categoryImageURL: 'Category Image URL'
    };
    var name = document.getElementById('catNameKu').value.trim();
    if (!name) { alert(S.categoryNameRequired); return; }
    var catId = document.getElementById('catId').value;
    var catData = {
        name: document.getElementById('catNameEn').value.trim(), // Legacy field for ordering
        name_ku: document.getElementById('catNameKu').value.trim(),
        name_ar: document.getElementById('catNameAr').value.trim(),
        name_en: document.getElementById('catNameEn').value.trim(),
        image: document.getElementById('catImageURL').value.trim(),
        updated_at: firebase.firestore.FieldValue.serverTimestamp()
    };
    var promise;
    if (catId) {
        promise = db.collection('categories').doc(catId).update(catData);
    } else {
        catData.created_at = firebase.firestore.FieldValue.serverTimestamp();
        promise = db.collection('categories').add(catData);
    }
    promise.then(function () {
        document.getElementById('categoryModal').classList.remove('active');
        activeItemModal = null;
        loadCategoriesList();
        alert(S.categorySaved);
    }).catch(function (e) {
        alert(S.itemError + e.message);
    });
}

function editCategory(catId) {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        noCategoriesFound: 'No categories found', editCategory: 'Edit Category', errorPrefix: 'Error: ', kurdishName: 'Kurdish Name',
        arabicName: 'Arabic Name', englishName: 'English Name'
    };
    db.collection('categories').doc(catId).get().then(function (doc) {
        if (!doc.exists) { alert(S.noCategoriesFound); return; }
        var cat = doc.data();
        document.getElementById('catId').value = catId;
        document.getElementById('catNameKu').value = cat.name_ku || '';
        document.getElementById('catNameAr').value = cat.name_ar || '';
        document.getElementById('catNameEn').value = cat.name_en || '';
        document.getElementById('catImageURL').value = cat.image || '';
        if (cat.image) {
            var pr = document.getElementById('catImagePreview');
            if (pr) { pr.src = cat.image; pr.style.display = 'block'; }
        } else {
            var pr2 = document.getElementById('catImagePreview');
            if (pr2) pr2.style.display = 'none';
        }
        document.getElementById('catModalTitle').textContent = S.editCategory;
        var modal = document.getElementById('categoryModal');
        modal.classList.add('active');
        activeItemModal = modal;
    }).catch(function (e) { alert(S.errorPrefix + e.message); });
}

function deleteCategory(catId) {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        deleteCategoryConfirm: 'Are you sure you want to delete this category? Items in this category will remain.',
        categoryDeleted: 'Category deleted!', errorPrefix: 'Error: '
    };
    if (!confirm(S.deleteCategoryConfirm)) return;
    db.collection('categories').doc(catId).delete().then(function () {
        loadCategoriesList();
        alert(S.categoryDeleted);
    }).catch(function (e) { alert(S.errorPrefix + e.message); });
}

/* ============ REPORTS ============ */

function loadSalesReports() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        selectMonth: 'Select Month', todaySales: 'Today Sales', weeklySales: 'Weekly Sales', monthlySales: 'Monthly Sales',
        totalSales: 'Total Sales', bestSelling: 'Best Selling', totalOrders: 'Total Orders', dailySales: 'Daily Sales',
        january: 'January', february: 'February', march: 'March', april: 'April', may: 'May', june: 'June',
        july: 'July', august: 'August', september: 'September', october: 'October', november: 'November', december: 'December',
        sold: 'sold', noSalesYet: 'No sales yet', noSalesData: 'No sales data', errorPrefix: 'Error: '
    };
    var adminContent = document.getElementById('adminContent');
    var now = new Date();
    var currentMonth = now.getMonth();
    var monthsHtml = '';
    var mNames = ['january','february','march','april','may','june','july','august','september','october','november','december'];
    for (var m = 0; m < 12; m++) {
        monthsHtml += '<option value="' + m + '"' + (m === currentMonth ? ' selected' : '') + '>' + (m + 1) + ' — ' + S[mNames[m]] + ' ' + now.getFullYear() + '</option>';
    }
    adminContent.innerHTML =
        '<div class="month-selector">' +
            '<label>' + S.selectMonth + '</label>' +
            '<select id="reportsMonthSelect">' + monthsHtml + '</select>' +
        '</div>' +
        '<div class="admin-stats">' +
            '<div class="stat-card"><h3>' + S.todaySales + '</h3><div class="stat-value" id="rToday">0 IQD</div></div>' +
            '<div class="stat-card"><h3>' + S.weeklySales + '</h3><div class="stat-value" id="rWeek">0 IQD</div></div>' +
            '<div class="stat-card"><h3>' + S.monthlySales + '</h3><div class="stat-value" id="rMonth">0 IQD</div></div>' +
            '<div class="stat-card"><h3>' + S.totalSales + '</h3><div class="stat-value" id="rTotal">0 IQD</div></div>' +
        '</div>' +
        '<div class="admin-stats" style="margin-top:16px;">' +
            '<div class="stat-card"><h3>' + S.bestSelling + '</h3><div class="stat-value" id="rBest" style="font-size:1.1rem;">-</div></div>' +
            '<div class="stat-card"><h3>' + S.totalOrders + '</h3><div class="stat-value" id="rOrders">0</div></div>' +
            '<div class="stat-card"><h3>' + S.dailySales + '</h3><div class="stat-value" id="rAvgDay">0 IQD</div></div>' +
            '<div class="stat-card"><h3>' + S.totalOrders + '/' + S.week + '</h3><div class="stat-value" id="rWeekOrders">0</div></div>' +
        '</div>' +
        '<div class="card" style="margin-top:20px;">' +
            '<h2>' + S.dailySales + ' — <span id="rDailyLabel"></span></h2>' +
            '<div id="rDailyContainer"><div class="loading">Loading...</div></div>' +
        '</div>';
    var monthSelect = document.getElementById('reportsMonthSelect');
    if (monthSelect) {
        monthSelect.addEventListener('change', function () {
            loadReportsStats(parseInt(this.value, 10));
        });
    }
    loadReportsStats(currentMonth);
}

function loadReportsStats(month) {
    if (month === undefined || month === null) month = new Date().getMonth();
    var year = new Date().getFullYear();
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        selectMonth: 'Select Month', todaySales: 'Today Sales', weeklySales: 'Weekly Sales', monthlySales: 'Monthly Sales',
        totalSales: 'Total Sales', bestSelling: 'Best Selling', totalOrders: 'Total Orders', dailySales: 'Daily Sales',
        january: 'January', february: 'February', march: 'March', april: 'April', may: 'May', june: 'June',
        july: 'July', august: 'August', september: 'September', october: 'October', november: 'November', december: 'December',
        sold: 'sold', total: 'Total', errorPrefix: 'Error: ', noSalesData: 'No sales data'
    };

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    var todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');

    var mStart = new Date(year, month, 1);
    var mEnd = new Date(year, month + 1, 1);

    document.getElementById('rDailyLabel').textContent = getMonthName(month, S);

    // Query by date field for today's sales
    db.collection('sales').where('date', '==', todayStr).get().then(function (s) {
        var t = 0; s.forEach(function (d) { t += d.data().total || 0; });
        var el = document.getElementById('rToday'); if (el) el.textContent = t.toLocaleString() + ' IQD';
    }).catch(function () {});

    var wStart = new Date(today); wStart.setDate(today.getDate() - 6);
    var weekOrders = 0;
    db.collection('sales').where('timestamp', '>=', wStart).where('timestamp', '<', tomorrow).get().then(function (s) {
        var t = 0; s.forEach(function (d) { t += d.data().total || 0; weekOrders++; });
        var el = document.getElementById('rWeek'); if (el) el.textContent = t.toLocaleString() + ' IQD';
        var elWO = document.getElementById('rWeekOrders'); if (elWO) elWO.textContent = weekOrders.toString();
    }).catch(function () {});

    var monthlyTotal = 0;
    var monthOrderCount = 0;
    var allTimeTotal = 0;
    var dayTotals = {};
    var itemCounts = {};

    db.collection('sales').where('timestamp', '>=', mStart).where('timestamp', '<', mEnd).get().then(function (snap) {
        snap.forEach(function (d) {
            var sale = d.data();
            monthlyTotal += (sale.total || 0);
            monthOrderCount++;
            var ts = sale.timestamp;
            var saleDate;
            if (ts && typeof ts.toDate === 'function') saleDate = ts.toDate();
            else if (ts && ts.seconds) saleDate = new Date(ts.seconds * 1000);
            else saleDate = new Date(ts);
            var dayKey = saleDate.getDate();
            dayTotals[dayKey] = (dayTotals[dayKey] || 0) + (sale.total || 0);
            if (sale.items) {
                sale.items.forEach(function (it) {
                    var itemName = it.name || it['name_' + (localStorage.getItem('selectedLang') || 'ku')] || it.name_en || '—';
                    var qty = it.quantity || 1;
                    if (!itemCounts[itemName]) itemCounts[itemName] = 0;
                    itemCounts[itemName] += qty;
                });
            }
        });
        var elM = document.getElementById('rMonth');
        if (elM) elM.textContent = monthlyTotal.toLocaleString() + ' IQD';
        var elO = document.getElementById('rOrders');
        if (elO) elO.textContent = monthOrderCount.toString();

        var daysWithSales = Object.keys(dayTotals).length;
        var avgDay = daysWithSales > 0 ? Math.round(monthlyTotal / daysWithSales) : 0;
        var elAvg = document.getElementById('rAvgDay');
        if (elAvg) elAvg.textContent = avgDay.toLocaleString() + ' IQD';

        var bestName = '-';
        var bestQty = 0;
        Object.keys(itemCounts).forEach(function (name) {
            if (itemCounts[name] > bestQty) { bestQty = itemCounts[name]; bestName = name; }
        });
        var elB = document.getElementById('rBest');
        if (elB) {
            if (bestQty > 0) {
                elB.innerHTML = '<span class="best-item-name">' + bestName + '</span> <span class="best-item-qty">(' + bestQty + ' ' + S.sold + ')</span>';
            } else {
                elB.textContent = '-';
            }
        }

        var daysInM = new Date(year, month + 1, 0).getDate();
        var _dl = localStorage.getItem('selectedLang') || 'ku';
        var _thDay = _dl === 'ku' ? 'ڕۆژ' : (_dl === 'ar' ? 'اليوم' : 'Day');
        var html = '<table class="daily-sales-table"><thead><tr><th>' + _thDay + '</th><th>' + S.total + ' (IQD)</th></tr></thead><tbody>';
        for (var d = 1; d <= daysInM; d++) {
            var dTotal = dayTotals[d] || 0;
            var cls = dTotal > 0 ? 'day-sales' : 'day-sales zero';
            var isToday = (d === today.getDate() && month === today.getMonth());
            html += '<tr' + (isToday ? ' style="background:rgba(212,175,55,0.06);"' : '') + '><td>' + (isToday ? '<strong style="color:var(--gold);">' + d + ' ★</strong>' : d) + '</td><td class="' + cls + '">' + dTotal.toLocaleString() + ' IQD</td></tr>';
        }
        html += '</tbody></table>';
        var container = document.getElementById('rDailyContainer');
        if (container) container.innerHTML = html;
    }).catch(function () {
        var elM = document.getElementById('rMonth'); if (elM) elM.textContent = '0 IQD';
        var elO = document.getElementById('rOrders'); if (elO) elO.textContent = '0';
        var elB = document.getElementById('rBest'); if (elB) elB.textContent = '-';
        var container = document.getElementById('rDailyContainer'); if (container) container.innerHTML = '';
    });

    db.collection('sales').get().then(function (s) {
        var t = 0; s.forEach(function (d) { t += d.data().total || 0; });
        var el = document.getElementById('rTotal'); if (el) el.textContent = t.toLocaleString() + ' IQD';
    }).catch(function () {});
}

/* ============ CASHIER ============ */

function loadCashier() {
    orderItems.length = 0;
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { 
        currentOrder: 'Current Order', noItemsAdded: 'No items added yet.', total: 'Total', payNow: 'Pay Now', clear: 'Clear', print: 'Print',
        coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks',
        noCategoryItems: 'No items', unnamed: 'Unnamed', addFirst: 'Please add items first',
        paymentSuccess: 'Payment successful! Total: ', itemError: 'Error: ', yes: 'Yes', no: 'No', available: 'Available'
    };
    var adminContent = document.getElementById('adminContent');
    var orderCountBadge = '<span class="cashier-order-count" id="cashierOrderCount">0</span>';
    adminContent.innerHTML =
        '<div class="cashier-layout">' +
            '<aside class="cashier-order" id="cashierOrderPanel">' +
                '<div class="cashier-order-header">' +
                    '<h3>' + S.currentOrder + orderCountBadge + '</h3>' +
                    '<div class="cashier-order-header-actions">' +
                        '<button class="btn-clear-order" id="clearOrderBtn">' + S.clear + '</button>' +
                        '<button class="cashier-order-toggle" id="cashierOrderToggle" aria-label="Toggle order">▲</button>' +
                    '</div>' +
                '</div>' +
                '<div class="cashier-order-items" id="cashierOrderItems">' +
                    '<div class="cashier-empty">' + S.noItemsAdded + '</div>' +
                '</div>' +
                '<div class="cashier-order-footer">' +
                    '<div class="cashier-total-row"><span>' + S.total + '</span><span class="cashier-total-amount" id="cashierTotal">0 IQD</span></div>' +
                    '<div class="cashier-actions">' +
                        '<button class="btn-print" id="printBtn">🖨️ ' + (S.printReceipt || S.print || 'Print') + '</button>' +
                        '<button class="btn-pay" id="payBtn">' + S.payNow + '</button>' +
                    '</div>' +
                '</div>' +
            '</aside>' +
            '<section class="cashier-products">' +
                '<div class="cashier-categories" id="cashierCatBar"></div>' +
                '<div class="cashier-grid" id="cashierGrid"><div class="loading">Loading...</div></div>' +
            '</section>' +
        '</div>';

    loadCashierItems();
    wireCashierEvents();
    wireCashierOrderToggle();
}

function wireCashierOrderToggle() {
    var toggle = document.getElementById('cashierOrderToggle');
    var panel = document.getElementById('cashierOrderPanel');
    if (!toggle || !panel) return;
    var collapsed = false;
    toggle.addEventListener('click', function () {
        collapsed = !collapsed;
        panel.classList.toggle('collapsed', collapsed);
        toggle.textContent = collapsed ? '▼' : '▲';
    });
}

function loadCashierItems() {
     db.collection('menuItems').where('available', '==', true).get().then(function (snap) {
         var items = [];
         snap.forEach(function (d) { var data = d.data(); if (data.category !== 'Water') items.push({ id: d.id, v: data }); });

         var grid = document.getElementById('cashierGrid');
         var catBar = document.getElementById('cashierCatBar');
         if (!grid || !catBar) return;

         var lang = localStorage.getItem('selectedLang') || 'ku';
         var grouped = {};
         items.forEach(function (it) {
             var c = it.v.category || 'Other';
             if (!grouped[c]) grouped[c] = [];
             grouped[c].push(it);
         });

         function buildCashierCategories(catDocs) {
             var firestoreOrder = [];
             var firestoreImages = {};
             if (catDocs) {
                 catDocs.forEach(function (doc) {
                     var cdata = doc.data();
                     if (grouped[cdata.name]) firestoreOrder.push(cdata.name);
                     firestoreImages[cdata.name] = cdata.image || '';
                 });
             }
             var ordered = firestoreOrder.filter(function (c) { return grouped[c]; });
             Object.keys(grouped).forEach(function (c) { if (ordered.indexOf(c) === -1) ordered.push(c); });

var defaultIcons = {
                  'Coffee': 'https://cdn-icons-png.flaticon.com/128/924/924514.png',
                  'Tea': 'https://cdn-icons-png.flaticon.com/128/1223/1223749.png',
                  'Cold Drinks': 'https://cdn-icons-png.flaticon.com/128/1113/1113278.png',
                  'Dessert': 'https://cdn-icons-png.flaticon.com/128/8346/8346809.png',
                  'Shisha': 'https://cdn-icons-png.flaticon.com/128/10170/10170651.png',
                  'Special Drinks': 'https://cdn-icons-png.flaticon.com/128/5473/5473500.png',
              };
              var S2 = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { coffee: 'Coffee', tea: 'Tea', coldDrinks: 'Cold Drinks', dessert: 'Dessert', shisha: 'Shisha', specialDrinks: 'Special Drinks', allCategories: 'All Categories', noCategoryItems: 'No items' };
              var catMap2 = {
                  'Coffee': S2.coffee || 'Coffee',
                  'Tea': S2.tea || 'Tea',
                  'Cold Drinks': S2.coldDrinks || 'Cold Drinks',
                  'Dessert': S2.dessert || 'Dessert',
                  'Shisha': S2.shisha || 'Shisha',
                  'Special Drinks': S2.specialDrinks || 'Special Drinks'
              };
             var catHtml = '<button class="cashier-cat-btn active" data-cat="all"><span class="cashier-cat-label">' + S2.allCategories + '</span></button>';
             ordered.forEach(function (c) {
                 var imgSrc = firestoreImages[c] || defaultIcons[c] || '';
                 var icon = imgSrc ? '<img class="cashier-cat-icon" src="' + imgSrc + '" alt="' + c + '">' : '';
                 var label = catMap2[c] || c;
                 catHtml += '<button class="cashier-cat-btn" data-cat="' + c + '">' + icon + '<span class="cashier-cat-label">' + label + '</span></button>';
             });
             catBar.innerHTML = catHtml;

             function renderGrid(filterCat) {
                 var filtered = filterCat === 'all' ? items : items.filter(function (it) { return it.v.category === filterCat; });
                 if (filtered.length === 0) { grid.innerHTML = '<div class="cashier-empty">' + S2.noCategoryItems + '</div>'; return; }
                 var html = '';
                 filtered.forEach(function (it) {
                      var name = it.v['name_' + lang] || it.v.name_en || S2.unnamed;
                     var price = it.v.price || 0;
                     var img = it.v.image || '';
                     html += '<div class="cashier-item-card" data-id="' + it.id + '" data-name="' + name + '" data-price="' + price + '">' +
                         '<div class="cashier-item-img-wrap">' + (img ? '<img src="' + img + '" alt="' + name + '" loading="lazy" onerror="this.parentElement.innerHTML=\'<div class=cashier-item-noimg>☕</div>\'">' : '<div class="cashier-item-noimg">☕</div>') + '</div>' +
                         '<div class="cashier-item-info"><div class="cashier-item-name">' + name + '</div><div class="cashier-item-price">' + price.toLocaleString() + ' <span>IQD</span></div></div>' +
                         '<div class="cashier-item-add">+</div>' +
                     '</div>';
                 });
                 grid.innerHTML = html;
                 grid.querySelectorAll('.cashier-item-card').forEach(function (card) {
                     card.addEventListener('click', function () {
                         addToOrder(this.getAttribute('data-id'), this.getAttribute('data-name'), parseFloat(this.getAttribute('data-price')));
                     });
                 });
             }

             renderGrid('all');

             catBar.querySelectorAll('.cashier-cat-btn').forEach(function (btn) {
                 btn.addEventListener('click', function () {
                     catBar.querySelectorAll('.cashier-cat-btn').forEach(function (b) { b.classList.remove('active'); });
                     this.classList.add('active');
                     renderGrid(this.getAttribute('data-cat'));
                 });
             });
         }

         db.collection('categories').orderBy('name').get().then(function (catSnap) {
             buildCashierCategories(catSnap);
         }).catch(function () {
             buildCashierCategories(null);
         });
     }).catch(function (e) {
         var grid = document.getElementById('cashierGrid');
          if (grid) grid.innerHTML = '<div class="cashier-empty">' + S.errorPrefix + e.message + '</div>';
     });
}

function wireCashierEvents() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
    var payBtn = document.getElementById('payBtn');
    if (payBtn) {
        payBtn.addEventListener('click', function () {
            if (orderItems.length === 0) { alert(S.addFirst); return; }
            var total = orderItems.reduce(function (s, i) { return s + i.price * i.quantity; }, 0);
            
            var now = new Date();
            var completedOrderData = {
                tableNumber: 0,
                orderId: null,
                orders: [{
                    id: 'cashier-' + Date.now(),
                    items: orderItems.map(function (i) { return { name: i.name, price: i.price, quantity: i.quantity }; }),
                    extras: [],
                    status: 'completed',
                    createdAt: now.toISOString(),
                    notes: 'Cashier sale'
                }],
                totalPrice: total,
                totalItems: orderItems.reduce(function (s, i) { return s + i.quantity; }, 0),
                completedAt: firebase.firestore.FieldValue.serverTimestamp(),
                completedDate: now.toISOString().split('T')[0],
                completedTime: now.toLocaleTimeString(),
                completedMonth: now.getMonth(),
                completedYear: now.getFullYear(),
                paymentCompletionTime: now.toISOString()
            };

            // Save to completedOrders using offlineDB wrapper for consistency
            offlineDB('completedOrders', 'add', completedOrderData).then(function() {
                // Also save to income collection for dashboard stats
                var incomeData = {
                    tableNumber: 'cashier',
                    amount: total,
                    items: orderItems.map(function (i) { return { name: i.name, price: i.price, quantity: i.quantity }; }),
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    createdBy: (window.auth && auth.currentUser) ? auth.currentUser.email : 'admin'
                };
                return offlineDB('income', 'add', incomeData);
            }).then(function () {
                alert(S.paymentSuccess + total.toLocaleString() + ' IQD');
                orderItems.length = 0;
                updateOrderDisplay();
            }).catch(function (e) { alert(S.itemError + e.message); });
        });
    }

    var printBtn = document.getElementById('printBtn');
    if (printBtn) {
        printBtn.addEventListener('click', function () {
            if (orderItems.length === 0) { alert(S.addFirst); return; }
            printCashierReceipt();
        });
    }

    var clearBtn = document.getElementById('clearOrderBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', function () {
            if (orderItems.length === 0) return;
            orderItems.length = 0;
            updateOrderDisplay();
        });
    }

    // Add Ctrl+P keyboard shortcut for printing
    document.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 'p') {
            e.preventDefault();
            if (orderItems.length > 0) {
                printCashierReceipt();
            } else {
                alert(S.addFirst);
            }
        }
    });
}

function printCashierReceipt() {
    var total = orderItems.reduce(function (s, i) { return s + i.price * i.quantity; }, 0);
    var lang = localStorage.getItem('selectedLang') || 'ku';
    var S = window.i18n ? (window.i18n[lang] || window.i18n.en) : { print: 'Print', total: 'Total', cash: 'Cash', card: 'Card', transfer: 'Transfer' };
    
    var itemsHtml = '';
    orderItems.forEach(function (i) {
        var subtotal = i.price * i.quantity;
        itemsHtml += '<tr><td style="vertical-align:middle;padding:8px 0;">' + i.quantity + 'x ' + i.name + '</td><td style="text-align:right;padding:8px 0;border-bottom:1px dashed #e0e0e0;">' + subtotal.toLocaleString() + ' IQD</td></tr>';
    });

    var now = new Date();
    var dateStr = now.toLocaleDateString();
    var timeStr = now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

    var printContent = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Receipt</title>' +
        '<style>@page { margin: 0; size: 80mm auto; }*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Segoe UI",Arial,sans-serif;background:#f5f5f5;color:#000;padding:20px;font-size:14px}.rec{max-width:85mm;margin:0 auto;background:#fff;padding:24px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1)}.rec-header{text-align:center;margin-bottom:20px}.rec-logo{width:50px;height:50px;border-radius:50%;margin:0 auto 12px;background:linear-gradient(135deg,#D4AF37,#B8910C);display:flex;align-items:center;justify-content:center;font-size:24px;}.rec h1{font-size:1.3rem;font-weight:800;margin-bottom:4px;color:#1a1a2e}.rec .subtitle{font-size:0.75rem;color:#666;margin-bottom:8px}.rec-divider{height:2px;background:linear-gradient(90deg,transparent,#D4AF37,transparent);margin:16px 0}.rec-info{display:flex;justify-content:space-between;font-size:0.75rem;color:#444;margin-bottom:8px}.rec-info span{font-weight:600;color:#1a1a2e}.rec-items{margin:16px 0;font-size:0.85rem}.rec-item{padding:6px 0;border-bottom:1px dashed #e0e0e0}.rec-total{display:flex;justify-content:space-between;padding:12px 0;border-top:2px solid #D4AF37;border-bottom:2px solid #D4AF37;font-weight:800;font-size:1.1rem;margin-top:16px;color:#1a1a2e}.rec-footer{text-align:center;margin-top:20px;font-size:0.7rem;color:#666}.rec-footer p{margin:4px 0}</style></head><body>' +
        '<div class="rec">' +
        '<div class="rec-header"><div class="rec-logo">☕</div><h1>Sam Dev</h1><p class="subtitle">Premium Coffee House</p><p style="font-size:0.75rem;color:#666;">07506454656</p></div>' +
        '<div class="rec-divider"></div>' +
        '<div class="rec-info"><span>Type:</span><strong>Cashier</strong></div>' +
        '<div class="rec-info"><span>Date:</span><span>' + dateStr + '</span></div>' +
        '<div class="rec-info"><span>Time:</span><span>' + timeStr + '</span></div>' +
        '<div class="rec-divider"></div>' +
        '<table style="width:100%;border-collapse:collapse;"><tbody>' + itemsHtml + '</tbody></table>' +
        '<div class="rec-total"><span>TOTAL</span><span>' + total.toLocaleString() + ' IQD</span></div>' +
        '<div class="rec-footer">' +
        '<p>Thank you for choosing us!</p>' +
        '<p>We hope to see you again soon.</p>' +
        '</div></div></body></html>';

    var printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
}

function addToOrder(id, name, price) {
    var existing = orderItems.find(function (i) { return i.id === id; });
    if (existing) { existing.quantity += 1; }
    else { orderItems.push({ id: id, name: name, price: price, quantity: 1 }); }
    updateOrderDisplay();
}

function updateOrderDisplay() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
    var container = document.getElementById('cashierOrderItems');
    var totalEl = document.getElementById('cashierTotal');
    var countEl = document.getElementById('cashierOrderCount');
    if (!container) return;

    var totalQty = 0;
    if (countEl) {
        orderItems.forEach(function (i) { totalQty += i.quantity; });
        countEl.textContent = totalQty;
        countEl.style.display = totalQty > 0 ? '' : 'none';
    }

    if (orderItems.length === 0) {
        container.innerHTML = '<div class="cashier-empty">' + S.noItemsAdded + '</div>';
        if (totalEl) totalEl.textContent = '0 IQD';
        return;
    }

    var html = '';
    var total = 0;
    orderItems.forEach(function (item, idx) {
        var sub = item.price * item.quantity;
        total += sub;
        html += '<div class="cashier-order-item">' +
            '<div class="cashier-order-item-name">' + item.name + '</div>' +
            '<div class="cashier-order-item-price">' + item.price.toLocaleString() + ' IQD</div>' +
            '<div class="cashier-qty-control">' +
                '<button class="cashier-qty-btn minus" data-idx="' + idx + '">\u2212</button>' +
                '<span class="cashier-qty-val">' + item.quantity + '</span>' +
                '<button class="cashier-qty-btn plus" data-idx="' + idx + '">+</button>' +
            '</div>' +
            '<div class="cashier-order-item-subtotal">' + sub.toLocaleString() + '</div>' +
            '<button class="cashier-remove-btn" data-idx="' + idx + '">\u2715</button>' +
        '</div>';
    });
    container.innerHTML = html;
    if (totalEl) totalEl.textContent = total.toLocaleString() + ' IQD';

    container.querySelectorAll('.cashier-qty-btn.minus').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var i = parseInt(this.getAttribute('data-idx'));
            orderItems[i].quantity--;
            if (orderItems[i].quantity <= 0) orderItems.splice(i, 1);
            updateOrderDisplay();
        });
    });
    container.querySelectorAll('.cashier-qty-btn.plus').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var i = parseInt(this.getAttribute('data-idx'));
            orderItems[i].quantity++;
            updateOrderDisplay();
        });
    });
    container.querySelectorAll('.cashier-remove-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            orderItems.splice(parseInt(this.getAttribute('data-idx')), 1);
            updateOrderDisplay();
        });
    });
}

/* ============ EXPENSES ============ */

var _expensesCache = [];

function expensesT() {
    var lang = localStorage.getItem('selectedLang') || 'ku';
    var D = {
        ku: {
            expenses: 'خەرجیەکان', addExpense: 'زیادکردنی خەرجی', editExpense: 'دەستکاری خەرجی',
            todayExpenses: 'خەرجی ئەمڕۆ', monthlyExpenses: 'خەرجی ئەم مانگە', total: 'کۆی گشتی',
            totalExpenses: 'کۆی خەرجی', expenseName: 'ناوی خەرجی', expensePrice: 'نرخ (IQD)',
            expenseDate: 'بەروار', expenseTime: 'کات', save: 'پاشەکەوتکردن', cancel: 'پاشگەزبوونەوە',
            noExpenses: 'هیچ خەرجیەک نییە', fillAll: 'تکایە هەموو خانەکان پڕبکەرەوە',
            deleteConfirm: 'دڵنیایت لە سڕینەوەی ئەم خەرجیە؟', saved: 'خەرجی پاشەکەوت کرا!',
            deleted: 'خەرجی سڕایەوە!', edit: 'دەستکاری', netProfit: 'قازانجی ڕوت', errorPrefix: 'هەڵە: ',
            water: 'ئاو', milk: 'شیر', coffee: 'قاوە', electric: 'کارەبا', gas: 'غاز',
            rent: 'کرێ', salary: 'مووچە', other: 'هیتر',
            months: ['کانوونی دووەم','شوبات','ئازار','نیسان','ئایار','حوزەیران','تەمووز','ئاب','ئەیلوول','تشرینی یەکەم','تشرینی دووەم','کانوونی یەکەم']
        },
        ar: {
            expenses: 'المصروفات', addExpense: 'إضافة مصروف', editExpense: 'تعديل المصروف',
            todayExpenses: 'مصروف اليوم', monthlyExpenses: 'مصروف الشهر', total: 'الإجمالي',
            totalExpenses: 'إجمالي المصروفات', expenseName: 'اسم المصروف', expensePrice: 'السعر (IQD)',
            expenseDate: 'التاريخ', expenseTime: 'الوقت', save: 'حفظ', cancel: 'إلغاء',
            noExpenses: 'لا توجد مصروفات', fillAll: 'يرجى ملء جميع الحقول',
            deleteConfirm: 'هل أنت متأكد من حذف هذا المصروف؟', saved: 'تم حفظ المصروف!',
            deleted: 'تم حذف المصروف!', edit: 'تعديل', netProfit: 'صافي الربح', errorPrefix: 'خطأ: ',
            water: 'ماء', milk: 'حليب', coffee: 'قهوة', electric: 'كهرباء', gas: 'غاز',
            rent: 'إيجار', salary: 'راتب', other: 'أخرى',
            months: ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
        },
        en: {
            expenses: 'Expenses', addExpense: 'Add Expense', editExpense: 'Edit Expense',
            todayExpenses: 'Today Expenses', monthlyExpenses: 'Monthly Expenses', total: 'Total',
            totalExpenses: 'Total Expenses', expenseName: 'Expense Name', expensePrice: 'Price (IQD)',
            expenseDate: 'Date', expenseTime: 'Time', save: 'Save', cancel: 'Cancel',
            noExpenses: 'No expenses yet', fillAll: 'Please fill in all fields',
            deleteConfirm: 'Are you sure you want to delete this expense?', saved: 'Expense saved!',
            deleted: 'Expense deleted!', edit: 'Edit', netProfit: 'Net Profit', errorPrefix: 'Error: ',
            water: 'Water', milk: 'Milk', coffee: 'Coffee', electric: 'Electricity', gas: 'Gas',
            rent: 'Rent', salary: 'Salary', other: 'Other',
            months: ['January','February','March','April','May','June','July','August','September','October','November','December']
        }
    };
    return D[lang] || D.en;
}

function _expDateKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function expenseMs(e) {
    if (!e) return 0;
    if (e.timestamp && typeof e.timestamp.toDate === 'function') return e.timestamp.toDate().getTime();
    if (e.timestampSeconds) return e.timestampSeconds * 1000;
    if (e.date) { var t = new Date(e.date + 'T' + (e.time || '00:00')); if (!isNaN(t.getTime())) return t.getTime(); }
    return 0;
}

function fetchExpenses(cb) {
    if (!window.db) { cb(_expensesCache); return; }
    db.collection('expenses').get().then(function (snap) {
        _expensesCache = [];
        snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; _expensesCache.push(d); });
        cb(_expensesCache);
    }).catch(function (err) { console.error('Expenses fetch error:', err); cb(_expensesCache); });
}

function loadExpenses() {
    var E = expensesT();
    var adminContent = document.getElementById('adminContent');
    if (!adminContent) return;
    var now = new Date();
    var currentMonth = now.getMonth();
    var monthsHtml = '';
    for (var m = 0; m < 12; m++) {
        monthsHtml += '<option value="' + m + '"' + (m === currentMonth ? ' selected' : '') + '>' + (m + 1) + ' — ' + E.months[m] + ' ' + now.getFullYear() + '</option>';
    }
    adminContent.innerHTML =
        '<div class="expenses-page">' +
            '<div class="expenses-header">' +
                '<div class="expenses-header-title"><h2>📉 ' + E.expenses + '</h2></div>' +
                '<div class="expenses-header-actions">' +
                    '<div class="month-selector"><select id="expensesMonthSelect">' + monthsHtml + '</select></div>' +
                    '<button class="btn-primary" id="addExpenseBtn">+ ' + E.addExpense + '</button>' +
                '</div>' +
            '</div>' +
            '<div class="expenses-stats">' +
                '<div class="expense-stat-card expense-stat--today"><div class="expense-stat-icon">📅</div><div class="expense-stat-info"><span class="expense-stat-label">' + E.todayExpenses + '</span><span class="expense-stat-value" id="expTodayTotal">0 IQD</span></div></div>' +
                '<div class="expense-stat-card expense-stat--month"><div class="expense-stat-icon">📊</div><div class="expense-stat-info"><span class="expense-stat-label">' + E.monthlyExpenses + '</span><span class="expense-stat-value" id="expMonthTotal">0 IQD</span></div></div>' +
                '<div class="expense-stat-card expense-stat--count"><div class="expense-stat-icon">📋</div><div class="expense-stat-info"><span class="expense-stat-label">' + E.total + '</span><span class="expense-stat-value" id="expCount">0</span></div></div>' +
            '</div>' +
            '<div class="expenses-table-container"><div id="expensesList"></div></div>' +
        '</div>' +
        '<div id="expenseModal" class="modal-overlay">' +
            '<div class="modal expense-modal">' +
                '<div class="modal-content">' +
                    '<span class="modal-close" id="expenseModalClose">&times;</span>' +
                    '<h2 id="expenseModalTitle">' + E.addExpense + '</h2>' +
                    '<form id="expenseForm" novalidate>' +
                        '<div class="form-group">' +
                            '<label>' + E.expenseName + '</label>' +
                            '<input type="text" id="expenseName" list="expenseSuggestions" autocomplete="off">' +
                            '<datalist id="expenseSuggestions">' +
                                '<option value="' + E.water + '"><option value="' + E.milk + '"><option value="' + E.coffee + '"><option value="' + E.electric + '"><option value="' + E.gas + '"><option value="' + E.rent + '"><option value="' + E.salary + '"><option value="' + E.other + '">' +
                            '</datalist>' +
                        '</div>' +
                        '<div class="form-row">' +
                            '<div class="form-group"><label>' + E.expensePrice + '</label><input type="text" inputmode="decimal" id="expensePrice" min="0" autocomplete="off"></div>' +
                            '<div class="form-group"><label>' + E.expenseDate + '</label><input type="date" id="expenseDate"></div>' +
                        '</div>' +
                        '<div class="form-group"><label>' + E.expenseTime + '</label><input type="time" id="expenseTime"></div>' +
                        '<button type="button" class="btn-primary" id="saveExpenseBtn">' + E.save + '</button>' +
                        '<button type="button" class="btn-secondary" id="cancelExpenseBtn" style="margin-left:8px;">' + E.cancel + '</button>' +
                        '<input type="hidden" id="expenseId" value="">' +
                    '</form>' +
                '</div>' +
            '</div>' +
        '</div>';

    var monthSelect = document.getElementById('expensesMonthSelect');
    if (monthSelect) monthSelect.addEventListener('change', function () { renderExpensesUI(parseInt(this.value, 10)); });

    var addBtn = document.getElementById('addExpenseBtn');
    if (addBtn) addBtn.addEventListener('click', function () {
        document.getElementById('expenseModalTitle').textContent = E.addExpense;
        document.getElementById('expenseForm').reset();
        document.getElementById('expenseId').value = '';
        document.getElementById('expenseDate').value = _expDateKey(new Date());
        document.getElementById('expenseTime').value = new Date().toTimeString().slice(0, 5);
        document.getElementById('expenseModal').classList.add('active');
    });

    var closeBtn = document.getElementById('expenseModalClose');
    if (closeBtn) closeBtn.addEventListener('click', function () { document.getElementById('expenseModal').classList.remove('active'); });
    var cancelBtn = document.getElementById('cancelExpenseBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { document.getElementById('expenseModal').classList.remove('active'); });

    function triggerSaveExpense() {
        try { saveExpense(); } catch (err) { console.error('saveExpense error:', err); alert(E.errorPrefix + (err && err.message ? err.message : '')); }
    }
    var form = document.getElementById('expenseForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); triggerSaveExpense(); });
    var saveExpenseBtn = document.getElementById('saveExpenseBtn');
    if (saveExpenseBtn) saveExpenseBtn.addEventListener('click', function (e) { e.preventDefault(); triggerSaveExpense(); });

    fetchExpenses(function () { renderExpensesUI(currentMonth); });
}

function renderExpensesUI(month) {
    if (month === undefined || month === null) month = new Date().getMonth();
    var year = new Date().getFullYear();
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var tomorrowMs = today.getTime() + 86400000;
    var todayTotal = 0, monthTotal = 0, monthItems = [];
    _expensesCache.forEach(function (e) {
        var ms = expenseMs(e); if (!ms) return;
        var d = new Date(ms);
        if (ms >= today.getTime() && ms < tomorrowMs) todayTotal += e.price || 0;
        if (d.getMonth() === month && d.getFullYear() === year) { monthTotal += e.price || 0; monthItems.push(e); }
    });
    var el = document.getElementById('expTodayTotal'); if (el) el.textContent = todayTotal.toLocaleString() + ' IQD';
    var elM = document.getElementById('expMonthTotal'); if (elM) elM.textContent = monthTotal.toLocaleString() + ' IQD';
    var elC = document.getElementById('expCount'); if (elC) elC.textContent = monthItems.length.toString();
    monthItems.sort(function (a, b) { return expenseMs(b) - expenseMs(a); });
    renderExpensesList(month, monthItems);
}

function renderExpensesList(month, items) {
    var list = document.getElementById('expensesList');
    if (!list) return;
    var E = expensesT();
    if (!items || items.length === 0) {
        list.innerHTML = '<div class="expenses-empty"><div class="expenses-empty-icon">📭</div><p>' + E.noExpenses + '</p></div>';
        return;
    }
    var now = new Date();
    var isCurrentMonth = month === now.getMonth() && now.getFullYear() === new Date().getFullYear();
    var todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    var todayStartMs = todayStart.getTime();
    var tomorrowMs = todayStartMs + 86400000;
    var todayItems = isCurrentMonth ? items.filter(function (e) { var ms = expenseMs(e); return ms >= todayStartMs && ms < tomorrowMs; }) : [];
    var todayIds = {};
    todayItems.forEach(function (e) { todayIds[e.id] = true; });
    var monthRest = isCurrentMonth ? items.filter(function (e) { return !todayIds[e.id]; }) : items;

    function buildRows(listItems) {
        var total = 0, rows = '';
        listItems.forEach(function (item) {
            total += (item.price || 0);
            var ms = expenseMs(item);
            var dateObj = ms ? new Date(ms) : null;
            var dateStr = dateObj ? dateObj.toLocaleDateString() : (item.date || '—');
            var timeStr = dateObj ? dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (item.time || '');
            rows += '<tr class="expense-row">' +
                '<td class="expense-cell expense-cell--name"><span class="expense-name">' + (item.name || '—') + '</span></td>' +
                '<td class="expense-cell expense-cell--price"><span class="expense-price">' + (item.price || 0).toLocaleString() + ' IQD</span></td>' +
                '<td class="expense-cell expense-cell--date"><span class="expense-date">' + dateStr + '</span><span class="expense-time">' + timeStr + '</span></td>' +
                '<td class="expense-cell expense-cell--actions">' +
                    '<button type="button" class="btn-primary btn-sm edit-expense" data-id="' + item.id + '" title="' + E.edit + '">✎</button> ' +
                    '<button type="button" class="btn-danger btn-sm delete-expense" data-id="' + item.id + '">✕</button>' +
                '</td>' +
            '</tr>';
        });
        return { rows: rows, total: total };
    }
    function buildTable(title, listItems) {
        if (!listItems.length) return '';
        var built = buildRows(listItems);
        return (title ? '<h3 class="expenses-day-heading">' + title + '</h3>' : '') +
            '<div class="expenses-table-wrapper"><table class="expenses-table">' +
                '<thead><tr><th>' + E.expenseName + '</th><th>' + E.expensePrice + '</th><th>' + E.expenseDate + '</th><th></th></tr></thead>' +
                '<tbody>' + built.rows + '</tbody>' +
                '<tfoot><tr><td colspan="4" class="expense-total-cell"><span class="expense-total-label">' + E.totalExpenses + ':</span><span class="expense-total-value">' + built.total.toLocaleString() + ' IQD</span></td></tr></tfoot>' +
            '</table></div>';
    }
    var html = '';
    if (todayItems.length) html += buildTable(E.todayExpenses, todayItems);
    if (monthRest.length) html += buildTable(todayItems.length ? E.monthlyExpenses : '', monthRest);
    if (!html) {
        list.innerHTML = '<div class="expenses-empty"><div class="expenses-empty-icon">📭</div><p>' + E.noExpenses + '</p></div>';
        return;
    }
    list.innerHTML = html;
    list.querySelectorAll('.edit-expense').forEach(function (btn) { btn.addEventListener('click', function () { editExpense(this.getAttribute('data-id')); }); });
    list.querySelectorAll('.delete-expense').forEach(function (btn) { btn.addEventListener('click', function () { deleteExpense(this.getAttribute('data-id')); }); });
}

function saveExpense() {
    var E = expensesT();
    var name = document.getElementById('expenseName').value.trim();
    var price = document.getElementById('expensePrice').value.trim();
    var date = document.getElementById('expenseDate').value;
    var time = document.getElementById('expenseTime').value;
    if (!name || !price || !date || !time) { alert(E.fillAll); return; }
    var dateTime = new Date(date + 'T' + time);
    if (isNaN(dateTime.getTime())) { alert(E.fillAll); return; }
    var expenseId = document.getElementById('expenseId').value;
    var expenseMonth = dateTime.getMonth();
    var monthSelect = document.getElementById('expensesMonthSelect');
    if (monthSelect) monthSelect.value = String(expenseMonth);
    var base = { name: name, price: parseFloat(price) || 0, date: date, time: time, timestampSeconds: Math.floor(dateTime.getTime() / 1000) };
    var modal = document.getElementById('expenseModal');

    if (!window.db) {
        if (expenseId) {
            for (var i = 0; i < _expensesCache.length; i++) { if (_expensesCache[i].id === expenseId) { _expensesCache[i] = Object.assign({}, _expensesCache[i], base); } }
        } else { _expensesCache.push(Object.assign({ id: 'local-' + Date.now() }, base)); }
        if (modal) modal.classList.remove('active');
        renderExpensesUI(expenseMonth);
        refreshDashboardExpenses();
        alert(E.saved);
        return;
    }

    var fsData = Object.assign({}, base, {
        timestamp: firebase.firestore.Timestamp.fromDate(dateTime),
        updated_at: firebase.firestore.FieldValue.serverTimestamp()
    });
    var isServerUpdate = expenseId && String(expenseId).indexOf('local-') !== 0;
    var promise;
    if (isServerUpdate) { promise = db.collection('expenses').doc(expenseId).update(fsData); }
    else { fsData.created_at = firebase.firestore.FieldValue.serverTimestamp(); promise = db.collection('expenses').add(fsData); }
    promise.then(function () {
        if (modal) modal.classList.remove('active');
        alert(E.saved);
        fetchExpenses(function () { renderExpensesUI(expenseMonth); refreshDashboardExpenses(); });
    }).catch(function (err) { console.error('Expense save error:', err); alert(E.errorPrefix + err.message); });
}

function editExpense(expenseId) {
    var E = expensesT();
    var expense = null;
    for (var i = 0; i < _expensesCache.length; i++) { if (_expensesCache[i].id === expenseId) { expense = _expensesCache[i]; break; } }
    if (!expense) return;
    document.getElementById('expenseModalTitle').textContent = E.editExpense;
    document.getElementById('expenseId').value = expense.id;
    document.getElementById('expenseName').value = expense.name || '';
    document.getElementById('expensePrice').value = expense.price != null ? expense.price : '';
    var dateVal = expense.date || '', timeVal = expense.time || '';
    if (!dateVal || !timeVal) {
        var ms = expenseMs(expense);
        if (ms) { var d = new Date(ms); dateVal = _expDateKey(d); timeVal = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    }
    document.getElementById('expenseDate').value = dateVal;
    document.getElementById('expenseTime').value = timeVal;
    document.getElementById('expenseModal').classList.add('active');
}

function deleteExpense(expenseId) {
    var E = expensesT();
    if (!confirm(E.deleteConfirm)) return;
    var monthSelect = document.getElementById('expensesMonthSelect');
    var month = monthSelect ? parseInt(monthSelect.value, 10) : new Date().getMonth();
    if (!window.db || String(expenseId).indexOf('local-') === 0) {
        _expensesCache = _expensesCache.filter(function (e) { return e.id !== expenseId; });
        renderExpensesUI(month); refreshDashboardExpenses(); alert(E.deleted); return;
    }
    db.collection('expenses').doc(expenseId).delete().then(function () {
        _expensesCache = _expensesCache.filter(function (e) { return e.id !== expenseId; });
        renderExpensesUI(month); refreshDashboardExpenses(); alert(E.deleted);
    }).catch(function (err) { console.error('Expense delete error:', err); alert(E.errorPrefix + err.message); });
}

function updateDashboardExpenses(month, year, monthlySales) {
    var expEl = document.getElementById('dashMonthlyExpenses');
    var netEl = document.getElementById('dashNetProfit');
    if (!expEl && !netEl) return;
    window._dashMonthlySales = monthlySales || 0;
    var apply = function (list) {
        var totalExp = 0;
        list.forEach(function (e) { var ms = expenseMs(e); if (!ms) return; var d = new Date(ms); if (d.getMonth() === month && d.getFullYear() === year) totalExp += e.price || 0; });
        if (expEl) expEl.textContent = totalExp.toLocaleString() + ' IQD';
        if (netEl) netEl.textContent = ((window._dashMonthlySales || 0) - totalExp).toLocaleString() + ' IQD';
    };
    if (_expensesCache.length) apply(_expensesCache);
    fetchExpenses(apply);
}

function refreshDashboardExpenses() {
    if (!document.getElementById('dashMonthlyExpenses')) return;
    var sel = document.getElementById('dashboardMonthSelect');
    var month = sel ? parseInt(sel.value, 10) : new Date().getMonth();
    updateDashboardExpenses(month, new Date().getFullYear(), window._dashMonthlySales || 0);
}

/* ============ SETTINGS ============ */

// Current in-progress cafe hours (canonical 24h "HH:MM")
var _cafeTimeValues = { cafeOpenTime: '08:00', cafeCloseTime: '02:00' };
var _cafeSaveTimer = null;

function adminLang() {
    return localStorage.getItem('selectedLang') || 'ku';
}

function buildCafeTimePickerHtml(key) {
    return '' +
    '<div class="cafe-time-field" data-time-key="' + key + '" style="position:relative;">' +
        '<button type="button" id="' + key + 'Btn" class="cafe-time-btn" style="width:100%;text-align:start;background:var(--bg-dark,#1e1e1e);border:1px solid var(--border-color,rgba(212,175,55,0.2));color:var(--text-primary,#fff);padding:10px 12px;border-radius:8px;cursor:pointer;font-size:1rem;">--:-- --</button>' +
        '<div id="' + key + 'Dropdown" class="cafe-time-dropdown" style="display:none;position:absolute;top:calc(100% + 6px);left:0;right:0;z-index:60;background:#1e1e1e;border:1px solid rgba(212,175,55,0.35);border-radius:10px;padding:12px;box-shadow:0 12px 32px rgba(0,0,0,0.55);">' +
            '<div style="display:flex;gap:8px;">' +
                '<select id="' + key + 'Hour" style="flex:1;background:#2a2a2a;color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;"></select>' +
                '<select id="' + key + 'Minute" style="flex:1;background:#2a2a2a;color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;"></select>' +
                '<select id="' + key + 'Period" style="flex:1;background:#2a2a2a;color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;"></select>' +
            '</div>' +
            '<button type="button" id="' + key + 'Apply" style="margin-top:10px;width:100%;background:linear-gradient(135deg,#D4AF37,#B8910C);color:#000;border:none;padding:8px;border-radius:6px;font-weight:700;cursor:pointer;">جێبەجێکردن</button>' +
        '</div>' +
    '</div>';
}

function populateCafeTimeSelects(key) {
    var lang = adminLang();
    var S = (window.i18n && window.i18n[lang]) ? window.i18n[lang] : (window.i18n ? window.i18n.en : { timeAm: 'AM', timePm: 'PM' });
    var toDigits = window.toLocaleDigits || function (v) { return String(v); };

    var hourSel = document.getElementById(key + 'Hour');
    var minSel = document.getElementById(key + 'Minute');
    var perSel = document.getElementById(key + 'Period');
    if (!hourSel || !minSel || !perSel) return;

    var hourHtml = '';
    for (var h = 1; h <= 12; h++) {
        hourHtml += '<option value="' + h + '">' + toDigits(h, lang) + '</option>';
    }
    hourSel.innerHTML = hourHtml;

    var minHtml = '';
    for (var m = 0; m < 60; m += 5) {
        var mm = String(m).padStart(2, '0');
        minHtml += '<option value="' + mm + '">' + toDigits(mm, lang) + '</option>';
    }
    minSel.innerHTML = minHtml;

    perSel.innerHTML =
        '<option value="am">' + (S.timeAm || 'AM') + '</option>' +
        '<option value="pm">' + (S.timePm || 'PM') + '</option>';
}

function syncCafeTimeSelects(key) {
    var normalized = window.normalizeCafeTimeValue ? window.normalizeCafeTimeValue(_cafeTimeValues[key], '08:00') : _cafeTimeValues[key];
    var parts = normalized.split(':');
    var hour24 = parseInt(parts[0], 10);
    var minute = parseInt(parts[1], 10);
    var isPm = hour24 >= 12;
    var hour12 = hour24 % 12 || 12;
    var roundedMin = String(Math.round(minute / 5) * 5 % 60).padStart(2, '0');

    var hourSel = document.getElementById(key + 'Hour');
    var minSel = document.getElementById(key + 'Minute');
    var perSel = document.getElementById(key + 'Period');
    if (hourSel) hourSel.value = String(hour12);
    if (minSel) minSel.value = roundedMin;
    if (perSel) perSel.value = isPm ? 'pm' : 'am';
}

function renderCafeTimeButton(key) {
    var btn = document.getElementById(key + 'Btn');
    if (!btn) return;
    var lang = adminLang();
    btn.textContent = window.formatCafeTimeForDisplay ? window.formatCafeTimeForDisplay(_cafeTimeValues[key], lang) : _cafeTimeValues[key];
}

function wireCafeTimePicker(key) {
    var btn = document.getElementById(key + 'Btn');
    var dropdown = document.getElementById(key + 'Dropdown');
    var applyBtn = document.getElementById(key + 'Apply');
    if (!btn || !dropdown || !applyBtn) return;

    btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var isOpen = dropdown.style.display !== 'none';
        document.querySelectorAll('.cafe-time-dropdown').forEach(function (d) { d.style.display = 'none'; });
        if (!isOpen) {
            syncCafeTimeSelects(key);
            dropdown.style.display = 'block';
        }
    });

    dropdown.addEventListener('click', function (e) { e.stopPropagation(); });

    applyBtn.addEventListener('click', function () {
        var hour12 = parseInt(document.getElementById(key + 'Hour').value, 10);
        var minute = parseInt(document.getElementById(key + 'Minute').value, 10);
        var period = document.getElementById(key + 'Period').value;
        var hour24 = hour12 % 12;
        if (period === 'pm') hour24 += 12;
        _cafeTimeValues[key] = String(hour24).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
        renderCafeTimeButton(key);
        dropdown.style.display = 'none';
        queueCafeSettingsSave();
    });
}

function closeAllCafeTimeDropdowns() {
    document.querySelectorAll('.cafe-time-dropdown').forEach(function (d) { d.style.display = 'none'; });
}

function initCafeSettingsForm() {
    var db = firebase.firestore();
    _cafeTimeValues = { cafeOpenTime: '08:00', cafeCloseTime: '02:00' };

    ['cafeOpenTime', 'cafeCloseTime'].forEach(function (key) {
        populateCafeTimeSelects(key);
        wireCafeTimePicker(key);
        renderCafeTimeButton(key);
    });

    if (!initCafeSettingsForm._outsideHandler) {
        initCafeSettingsForm._outsideHandler = true;
        document.addEventListener('click', closeAllCafeTimeDropdowns);
    }

    db.collection('settings').doc('cafe').get().then(function (doc) {
        var data = doc.exists ? (doc.data() || {}) : {};
        setCafeInput('cafeName', data.cafeName);
        setCafeInput('cafeWhatsappInput', data.whatsappPhone);
        setCafeInput('cafeLocationUrlInput', data.cafeLocationUrl);
        setCafeInput('cafeLocationLabelInput', data.cafeLocationLabel);
        setCafeInput('cafeInstagramInput', data.cafeInstagram);
        setCafeInput('cafeTiktokInput', data.cafeTiktok);
        setCafeInput('cafeSnapchatInput', data.cafeSnapchat);
        if (data.cafeOpenTime) _cafeTimeValues.cafeOpenTime = window.normalizeCafeTimeValue(data.cafeOpenTime, '08:00');
        if (data.cafeCloseTime) _cafeTimeValues.cafeCloseTime = window.normalizeCafeTimeValue(data.cafeCloseTime, '02:00');
        renderCafeTimeButton('cafeOpenTime');
        renderCafeTimeButton('cafeCloseTime');
    }).catch(function (err) {
        console.warn('Error loading cafe settings:', err && err.message);
    });

    ['cafeName', 'cafeWhatsappInput', 'cafeLocationUrlInput', 'cafeLocationLabelInput', 'cafeInstagramInput', 'cafeTiktokInput', 'cafeSnapchatInput'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener('input', queueCafeSettingsSave);
    });
}

function setCafeInput(id, val) {
    var el = document.getElementById(id);
    if (el && val != null) el.value = val;
}

function getCafeInputVal(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : '';
}

function queueCafeSettingsSave() {
    var statusEl = document.getElementById('cafeSettingsSaveStatus');
    if (statusEl) { statusEl.style.color = '#888'; statusEl.textContent = '…'; }
    if (_cafeSaveTimer) clearTimeout(_cafeSaveTimer);
    _cafeSaveTimer = setTimeout(saveCafeSettings, 500);
}

function saveCafeSettings() {
    var db = firebase.firestore();
    var payload = {
        cafeName: getCafeInputVal('cafeName'),
        whatsappPhone: getCafeInputVal('cafeWhatsappInput'),
        cafeLocationUrl: getCafeInputVal('cafeLocationUrlInput'),
        cafeLocationLabel: getCafeInputVal('cafeLocationLabelInput'),
        cafeOpenTime: _cafeTimeValues.cafeOpenTime,
        cafeCloseTime: _cafeTimeValues.cafeCloseTime,
        cafeInstagram: getCafeInputVal('cafeInstagramInput'),
        cafeTiktok: getCafeInputVal('cafeTiktokInput'),
        cafeSnapchat: getCafeInputVal('cafeSnapchatInput'),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    var statusEl = document.getElementById('cafeSettingsSaveStatus');
    db.collection('settings').doc('cafe').set(payload, { merge: true }).then(function () {
        if (statusEl) { statusEl.style.color = '#4CAF50'; statusEl.textContent = '✓ Saved'; }
    }).catch(function (err) {
        if (statusEl) { statusEl.style.color = '#F44336'; statusEl.textContent = '✕ ' + (err && err.message ? err.message : 'Save failed'); }
    });
}

function loadSettings() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
    var adminContent = document.getElementById('adminContent');
    var _sLang = localStorage.getItem('selectedLang') || 'ku';
    var _settingsT = {
        ku: {
            settings: 'ڕێکخستنەکان', cafeName: 'ناوی کافێ', contactNumber: 'ژمارەی پەیوەندی / واتساپ',
            locationUrl: 'لینکی شوێن (گووگڵ ماپس)', locationLabel: 'ناونیشانی شوێن', currency: 'دراو',
            hours: 'کاتەکانی کردنەوە و داخستن', openTime: 'کردنەوە', closeTime: 'داخستن',
            socialLinks: 'لینکی سۆشیاڵ میدیا', socialHint: 'تەنها ئەگەر لینک دابنرێت لە مێنوو دەردەکەوێت.',
            instagram: 'لینکی ئینستاگرام', tiktok: 'لینکی تیک تۆک', snapchat: 'لینکی سنابچات',
            cafeStatus: 'دۆخی کافێ', cafeStatusHint: 'کردنەوە/داخستنی کافێ بگۆڕە. ئەمە دوگمەی زانیاری لە مێنوو نوێ دەکاتەوە.',
            cafeIsOpen: 'کافێ کراوەیە', cafeIsClosed: 'کافێ داخراوە', statusUpdated: 'دۆخی کافێ نوێکرایەوە! لە مێنوو دەردەکەوێت.', statusError: 'هەڵە لە نوێکردنەوەی دۆخ: ', themeColor: 'ڕەنگی ڕووکار', themeHint: 'ڕەنگێک هەڵبژێرە بۆ گۆڕینی ڕووکاری داشبۆرد',
            resetSystem: 'ڕێستکردنەوەی سیستەم', resetHint: 'هەموو داواکاری و داهات و فرۆشتنەکان بسڕەوە بۆ دەستپێکردنەوە. ئایتم و بەشەکان دەمێننەوە.',
            resetAllData: 'سڕینەوەی هەموو داتاکان', saveSettings: 'پاشەکەوتکردن'
        },
        ar: {
            settings: 'الإعدادات', cafeName: 'اسم المقهى', contactNumber: 'رقم الاتصال / واتساب',
            locationUrl: 'رابط الموقع (خرائط جوجل)', locationLabel: 'عنوان الموقع', currency: 'العملة',
            hours: 'ساعات الفتح والإغلاق', openTime: 'الفتح', closeTime: 'الإغلاق',
            socialLinks: 'روابط التواصل الاجتماعي', socialHint: 'تظهر في المنيو فقط عند إضافة رابط.',
            instagram: 'رابط انستغرام', tiktok: 'رابط تيك توك', snapchat: 'رابط سناب شات',
            cafeStatus: 'حالة المقهى', cafeStatusHint: 'تبديل حالة فتح/إغلاق المقهى. سيحدّث زر المعلومات في المنيو.',
            cafeIsOpen: 'المقهى مفتوح', cafeIsClosed: 'المقهى مغلق', statusUpdated: 'تم تحديث حالة المقهى! ستظهر في المنيو.', statusError: 'خطأ في تحديث الحالة: ', themeColor: 'لون الواجهة', themeHint: 'اختر لوناً لتغيير مظهر لوحة التحكم بالكامل',
            resetSystem: 'إعادة تعيين النظام', resetHint: 'امسح كل الطلبات والدخل والمبيعات للبدء من جديد. تبقى العناصر والفئات.',
            resetAllData: 'حذف كل البيانات', saveSettings: 'حفظ الإعدادات'
        },
        en: {
            settings: 'Settings', cafeName: 'Cafe Name', contactNumber: 'Call / WhatsApp Number',
            locationUrl: 'Location (Google Maps URL)', locationLabel: 'Location Label', currency: 'Currency',
            hours: 'Opening & Closing Hours', openTime: 'Open', closeTime: 'Close',
            socialLinks: 'Social Links', socialHint: 'Shown on the menu info panel only when a link is set.',
            instagram: 'Instagram URL', tiktok: 'TikTok URL', snapchat: 'Snapchat URL',
            cafeStatus: 'Cafe Status', cafeStatusHint: 'Toggle cafe open/closed status. This updates the info button in the menu.',
            cafeIsOpen: 'Cafe is Open', cafeIsClosed: 'Cafe is Closed', statusUpdated: 'Cafe status updated successfully! This will reflect in the menu.', statusError: 'Error updating cafe status: ', themeColor: 'Theme Color', themeHint: 'Choose a theme to customize the entire admin panel appearance',
            resetSystem: 'Reset System', resetHint: 'Clear all orders, income, and sales data to start fresh. Items and categories will be kept.',
            resetAllData: 'Reset All Data', saveSettings: 'Save Settings'
        }
    };
    var ST = _settingsT[_sLang] || _settingsT.en;
    
    var currentTheme = localStorage.getItem('adminTheme') || 'indigo';
    
    var themes = [
        { id: 'indigo', name: 'Deep Indigo', primary: '#5C6BC0', secondary: '#3949AB', bg: '#0e1030' },
        { id: 'gold', name: 'Gold Luxury', primary: '#D4AF37', secondary: '#B8910C', bg: '#1a1712' },
        { id: 'blue', name: 'Ocean Blue', primary: '#2196F3', secondary: '#1976D2', bg: '#0d1b2a' },
        { id: 'purple', name: 'Royal Purple', primary: '#9C27B0', secondary: '#7B1FA2', bg: '#160a26' },
        { id: 'green', name: 'Emerald Green', primary: '#4CAF50', secondary: '#388E3C', bg: '#0b1f0f' },
        { id: 'red', name: 'Ruby Red', primary: '#F44336', secondary: '#D32F2F', bg: '#1f0b0b' },
        { id: 'orange', name: 'Sunset Orange', primary: '#FF9800', secondary: '#F57C00', bg: '#1f150b' },
        { id: 'pink', name: 'Rose Pink', primary: '#E91E63', secondary: '#C2185B', bg: '#1f0b14' },
        { id: 'teal', name: 'Teal Ocean', primary: '#009688', secondary: '#00796B', bg: '#0b1f1a' },
        { id: 'cyan', name: 'Cyber Cyan', primary: '#00BCD4', secondary: '#0097A7', bg: '#0b1f1f' }
    ];
    
    var themesHtml = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px;margin-top:16px;">';
    themes.forEach(function(theme) {
        var isActive = theme.id === currentTheme;
        themesHtml += '<div class="theme-card" data-theme="' + theme.id + '" style="background:linear-gradient(135deg,' + theme.bg + ' 0%,rgba(0,0,0,0.5) 100%);border:2px solid ' + (isActive ? theme.primary : 'rgba(255,255,255,0.1)') + ';border-radius:12px;padding:16px;cursor:pointer;transition:all 0.3s ease;position:relative;overflow:hidden;">' +
            '<div style="position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,' + theme.primary + ',' + theme.secondary + ');"></div>' +
            '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">' +
                '<div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,' + theme.primary + ',' + theme.secondary + ');box-shadow:0 4px 12px rgba(0,0,0,0.3);"></div>' +
                '<span style="font-weight:700;color:#fff;font-size:1rem;">' + theme.name + '</span>' +
            '</div>' +
            '<div style="display:flex;gap:8px;">' +
                '<div style="flex:1;height:8px;border-radius:4px;background:' + theme.primary + ';"></div>' +
                '<div style="flex:1;height:8px;border-radius:4px;background:' + theme.secondary + ';"></div>' +
            '</div>' +
            (isActive ? '<div style="position:absolute;top:8px;right:8px;background:' + theme.primary + ';color:#fff;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;">✓</div>' : '') +
            '</div>';
    });
    themesHtml += '</div>';
    
    var settingsDesignStyle =
        '<style>' +
        '.settings-field{display:flex;align-items:flex-start;gap:12px;margin-bottom:14px;}' +
        '.settings-badge{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:1.2rem;color:#fff;flex-shrink:0;margin-top:24px;box-shadow:0 4px 12px rgba(0,0,0,0.25);}' +
        '.settings-badge--cafe{background:linear-gradient(135deg,#6F4E37,#9B6135);}' +
        '.settings-badge--contact{background:linear-gradient(135deg,#128c7e,#25d366);}' +
        '.settings-badge--maps{background:linear-gradient(135deg,#4285f4,#34a853);}' +
        '.settings-badge--pin{background:linear-gradient(135deg,#ea4335,#fbbc04);}' +
        '.settings-badge--currency{background:linear-gradient(135deg,#1b5e20,#43a047);}' +
        '.settings-badge--hours{background:linear-gradient(135deg,#5c6bc0,#3949ab);}' +
        '.settings-badge--instagram{background:linear-gradient(135deg,#833ab4,#fd1d1d,#fcb045);}' +
        '.settings-badge--tiktok{background:linear-gradient(135deg,#010101,#25f4ee,#fe2c55);}' +
        '.settings-badge--snapchat{background:#fffc00;color:#000;}' +
        '.settings-field-body{flex:1;min-width:0;}' +
        '.settings-field-body>label{display:block;margin-bottom:6px;font-size:0.85rem;font-weight:600;color:var(--text-secondary,#888);}' +
        '.settings-input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid var(--border-color,rgba(212,175,55,0.25));background:var(--bg-dark,#1e1e1e);color:var(--text-primary,#fff);font-size:0.92rem;font-family:inherit;outline:none;transition:border-color .2s ease,box-shadow .2s ease;}' +
        '.settings-input:focus{border-color:var(--primary-color,#D4AF37);box-shadow:0 0 0 3px rgba(212,175,55,0.18);}' +
        '.settings-section-label{display:flex;align-items:center;gap:8px;font-size:1.05rem;font-weight:800;color:var(--primary-color,#D4AF37);margin:24px 0 4px;}' +
        '.settings-section-hint{font-size:0.82rem;color:var(--text-secondary,#888);margin-bottom:14px;}' +
        '.settings-hours-row{display:grid;grid-template-columns:1fr 1fr;gap:14px;}' +
        '@media(max-width:640px){.settings-hours-row{grid-template-columns:1fr;}}' +
        '</style>';

    function sField(badgeClass, iconHtml, labelText, inputHtml) {
        return '<div class="settings-field">' +
            '<span class="settings-badge ' + badgeClass + '">' + iconHtml + '</span>' +
            '<div class="settings-field-body"><label>' + labelText + '</label>' + inputHtml + '</div>' +
        '</div>';
    }

    var subLabelStyle = 'display:block;margin-bottom:6px;font-size:0.78rem;color:var(--text-secondary,#888);';

    var cafeContactFields =
        sField('settings-badge--cafe', '☕', ST.cafeName, '<input type="text" id="cafeName" class="settings-input" placeholder="Ali Coffee">') +
        sField('settings-badge--contact', '📞', ST.contactNumber, '<input type="tel" id="cafeWhatsappInput" class="settings-input" dir="ltr" placeholder="0750 XXX XXXX">') +
        sField('settings-badge--maps', '🗺️', ST.locationUrl, '<input type="url" id="cafeLocationUrlInput" class="settings-input" dir="ltr" placeholder="https://maps.google.com/...">') +
        sField('settings-badge--pin', '📍', ST.locationLabel, '<input type="text" id="cafeLocationLabelInput" class="settings-input" placeholder="baharka-erbil | شارع 150">') +
        sField('settings-badge--currency', '<img src="assets/currency-icon.png" alt="" width="24" height="24" style="object-fit:contain;display:block;" onerror="this.replaceWith(document.createTextNode(\'💵\'))">', ST.currency, '<input type="text" class="settings-input" value="IQD" readonly>') +
        sField('settings-badge--hours', '🕐', ST.hours,
            '<div class="settings-hours-row">' +
                '<div><label style="' + subLabelStyle + '">' + ST.openTime + '</label>' + buildCafeTimePickerHtml('cafeOpenTime') + '</div>' +
                '<div><label style="' + subLabelStyle + '">' + ST.closeTime + '</label>' + buildCafeTimePickerHtml('cafeCloseTime') + '</div>' +
            '</div>');

    var cafeSocialFields =
        '<div class="settings-section-label">🔗 ' + ST.socialLinks + '</div>' +
        '<div class="settings-section-hint">' + ST.socialHint + '</div>' +
        sField('settings-badge--instagram', '📷', ST.instagram, '<input type="url" id="cafeInstagramInput" class="settings-input" dir="ltr" placeholder="https://instagram.com/...">') +
        sField('settings-badge--tiktok', '🎵', ST.tiktok, '<input type="url" id="cafeTiktokInput" class="settings-input" dir="ltr" placeholder="https://tiktok.com/@...">') +
        sField('settings-badge--snapchat', '👻', ST.snapchat, '<input type="url" id="cafeSnapchatInput" class="settings-input" dir="ltr" placeholder="https://snapchat.com/add/...">') +
        '<div id="cafeSettingsSaveStatus" style="margin-top:8px;font-size:0.85rem;color:#4CAF50;min-height:18px;"></div>';

    adminContent.innerHTML =
        settingsDesignStyle +
        '<div class="card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));">' +
            '<h2 style="color:var(--primary-color,#D4AF37);">⚙️ ' + ST.settings + '</h2>' +
            cafeContactFields +
            cafeSocialFields +
            '<div class="form-group" style="margin-top:24px;padding:20px;background:rgba(76,175,80,0.1);border:1px solid rgba(76,175,80,0.3);border-radius:12px;">' +
                '<label style="font-size:1.1rem;font-weight:700;color:#4CAF50;margin-bottom:16px;display:block;">🟢 ' + ST.cafeStatus + '</label>' +
                '<p style="color:var(--text-secondary,#888);margin-bottom:16px;font-size:0.9rem;">' + ST.cafeStatusHint + '</p>' +
                '<button class="btn-status" id="cafeStatusBtn" style="background:linear-gradient(135deg,#4CAF50,#388E3C);color:#fff;border:none;padding:12px 24px;border-radius:8px;font-weight:700;cursor:pointer;transition:all 0.3s ease;">' + ST.cafeIsOpen + '</button>' +
            '</div>' +
            '<div class="form-group" style="margin-top:24px;padding:20px;background:var(--primary-light,rgba(212,175,55,0.08));border:1px solid var(--primary-border,rgba(212,175,55,0.2));border-radius:12px;">' +
                '<label style="font-size:1.1rem;font-weight:700;color:var(--primary-color,#D4AF37);margin-bottom:16px;display:block;">🎨 ' + ST.themeColor + '</label>' +
                '<p style="color:var(--text-secondary,#888);margin-bottom:16px;font-size:0.9rem;">' + ST.themeHint + '</p>' +
                themesHtml +
            '</div>' +
            '<div class="form-group" style="margin-top:24px;padding:20px;background:rgba(244,67,54,0.1);border:1px solid rgba(244,67,54,0.3);border-radius:12px;">' +
                '<label style="font-size:1.1rem;font-weight:700;color:#F44336;margin-bottom:16px;display:block;">⚠️ ' + ST.resetSystem + '</label>' +
                '<p style="color:var(--text-secondary,#888);margin-bottom:16px;font-size:0.9rem;">' + ST.resetHint + '</p>' +
                '<button class="btn-danger" id="resetSystemBtn" style="background:linear-gradient(135deg,#F44336,#D32F2F);color:#fff;border:none;padding:12px 24px;border-radius:8px;font-weight:700;cursor:pointer;transition:all 0.3s ease;">' + ST.resetAllData + '</button>' +
            '</div>' +
            '<button class="btn-primary" id="saveSettingsBtn" style="margin-top:24px;background:var(--primary-gradient,linear-gradient(135deg,#D4AF37,#B8910C));color:#000;">' + ST.saveSettings + '</button>' +
        '</div>';
    
    // Theme card click handlers
    document.querySelectorAll('.theme-card').forEach(function(card) {
        card.addEventListener('click', function() {
            var themeId = this.getAttribute('data-theme');
            applyTheme(themeId);
            localStorage.setItem('adminTheme', themeId);
            
            // Update active state
            document.querySelectorAll('.theme-card').forEach(function(c) {
                c.style.borderColor = 'rgba(255,255,255,0.1)';
                var checkmark = c.querySelector('div[style*="position:absolute;top:8px;right:8px"]');
                if (checkmark) checkmark.remove();
            });
            this.style.borderColor = themes.find(t => t.id === themeId).primary;
            var checkmark = document.createElement('div');
            checkmark.style.cssText = 'position:absolute;top:8px;right:8px;background:' + themes.find(t => t.id === themeId).primary + ';color:#fff;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;';
            checkmark.textContent = '✓';
            this.appendChild(checkmark);
        });
    });

    // Wire cafe contact/hours/social fields (load + auto-save + time pickers)
    initCafeSettingsForm();

    // Load current cafe status from Firebase
    var db = firebase.firestore();
    db.collection('settings').doc('cafeStatus').get().then(function(doc) {
        var statusBtn = document.getElementById('cafeStatusBtn');
        if (doc.exists && statusBtn) {
            var isOpen = doc.data().isOpen !== false;
            updateCafeStatusButton(isOpen);
        } else if (statusBtn) {
            // Default to open if no status exists
            updateCafeStatusButton(true);
        }
    }).catch(function(err) {
        console.error('Error loading cafe status:', err);
        var statusBtn = document.getElementById('cafeStatusBtn');
        if (statusBtn) {
            updateCafeStatusButton(true);
        }
    });

    // Cafe status toggle
    var statusBtn = document.getElementById('cafeStatusBtn');
    if (statusBtn) {
        statusBtn.addEventListener('click', function() {
            var isOpen = this.getAttribute('data-open') === '1';
            var newStatus = !isOpen;
            
            // Update Firebase
            db.collection('settings').doc('cafeStatus').set({
                isOpen: newStatus,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function() {
                updateCafeStatusButton(newStatus);
                alert(ST.statusUpdated);
            }).catch(function(err) {
                console.error('Error updating cafe status:', err);
                alert(ST.statusError + err.message);
            });
        });
    }

    function updateCafeStatusButton(isOpen) {
        var statusBtn = document.getElementById('cafeStatusBtn');
        if (statusBtn) {
            statusBtn.setAttribute('data-open', isOpen ? '1' : '0');
            if (isOpen) {
                statusBtn.textContent = ST.cafeIsOpen;
                statusBtn.style.background = 'linear-gradient(135deg,#4CAF50,#388E3C)';
            } else {
                statusBtn.textContent = ST.cafeIsClosed;
                statusBtn.style.background = 'linear-gradient(135deg,#F44336,#D32F2F)';
            }
        }
    }

    var saveBtn = document.getElementById('saveSettingsBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', function () {
            saveCafeSettings();
            alert('Settings saved successfully!');
        });
    }

    var resetBtn = document.getElementById('resetSystemBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', function () {
            if (!confirm('⚠️ WARNING: This will permanently delete ALL orders, income, sales, and completed orders data.\n\nItems, categories, and settings will be kept.\n\nAre you sure you want to reset the system?')) return;
            if (!confirm('🚨 FINAL WARNING: This action cannot be undone!\n\nAll transaction data will be deleted.\n\nProceed with reset?')) return;
            
            resetSystemData();
        });
    }
}

function resetSystemData() {
    var db = firebase.firestore();
    alert('Resetting system data... This may take a moment.');
    
    // Clear all orders
    db.collection('orders').get().then(function(snap) {
        var batch = db.batch();
        snap.forEach(function(doc) {
            batch.delete(doc.ref);
        });
        return batch.commit();
    }).then(function() {
        // Clear all income
        return db.collection('income').get().then(function(snap) {
            var batch = db.batch();
            snap.forEach(function(doc) {
                batch.delete(doc.ref);
            });
            return batch.commit();
        });
    }).then(function() {
        // Clear all completed orders
        return db.collection('completedOrders').get().then(function(snap) {
            var batch = db.batch();
            snap.forEach(function(doc) {
                batch.delete(doc.ref);
            });
            return batch.commit();
        });
    }).then(function() {
        // Reset all tables to available
        return db.collection('tables').get().then(function(snap) {
            var batch = db.batch();
            snap.forEach(function(doc) {
                batch.update(doc.ref, {
                    status: 'available',
                    currentOrderId: null,
                    currentOrderTotal: 0,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
            return batch.commit();
        });
    }).then(function() {
        alert('✅ System reset successfully!\n\nAll transaction data has been cleared.\nItems, categories, and settings are preserved.');
        loadDashboard();
    }).catch(function(error) {
        alert('❌ Error resetting system: ' + error.message);
        console.error('Reset error:', error);
    });
}

function hexToRgba(hex, alpha) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    var num = parseInt(h, 16);
    var r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function applyTheme(themeId) {
    var themes = {
        gold: { primary: '#D4AF37', secondary: '#B8910C', bg: '#1a1712' },
        blue: { primary: '#2196F3', secondary: '#1976D2', bg: '#0d1b2a' },
        purple: { primary: '#9C27B0', secondary: '#7B1FA2', bg: '#160a26' },
        green: { primary: '#4CAF50', secondary: '#388E3C', bg: '#0b1f0f' },
        red: { primary: '#F44336', secondary: '#D32F2F', bg: '#1f0b0b' },
        orange: { primary: '#FF9800', secondary: '#F57C00', bg: '#1f150b' },
        pink: { primary: '#E91E63', secondary: '#C2185B', bg: '#1f0b14' },
        teal: { primary: '#009688', secondary: '#00796B', bg: '#0b1f1a' },
        cyan: { primary: '#00BCD4', secondary: '#0097A7', bg: '#0b1f1f' },
        indigo: { primary: '#5C6BC0', secondary: '#3949AB', bg: '#0e1030' }
    };

    var theme = themes[themeId] || themes.indigo;
    var root = document.documentElement;
    var p = theme.primary, s = theme.secondary, bg = theme.bg;
    var pLight = adjustBrightness(p, 20);
    var pDark = adjustBrightness(p, -16);
    var bgDarker = adjustBrightness(bg, -5);
    var bgCard = adjustBrightness(bg, 8);
    var bgCardHi = adjustBrightness(bg, 14);
    var bgSidebar = adjustBrightness(bg, -2);

    // Base theme vars (admin.css reads these through its var() fallbacks)
    root.style.setProperty('--primary-color', p);
    root.style.setProperty('--secondary-color', s);
    root.style.setProperty('--primary-gradient', 'linear-gradient(135deg, ' + p + ' 0%, ' + pDark + ' 100%)');
    root.style.setProperty('--primary-light', hexToRgba(p, 0.14));
    root.style.setProperty('--primary-border', hexToRgba(p, 0.30));
    root.style.setProperty('--border-color', hexToRgba(p, 0.18));
    root.style.setProperty('--bg-dark', bg);
    root.style.setProperty('--bg-darker', bgDarker);
    root.style.setProperty('--bg-card', 'linear-gradient(180deg, ' + bgCard + ' 0%, ' + bg + ' 100%)');

    // Semantic vars — real light/dark accent shades for premium depth
    root.style.setProperty('--gold', p);
    root.style.setProperty('--gold-light', pLight);
    root.style.setProperty('--gold-dark', pDark);
    root.style.setProperty('--gold-glow', hexToRgba(p, 0.16));
    root.style.setProperty('--gold-glow-strong', hexToRgba(p, 0.32));
    root.style.setProperty('--border', hexToRgba(p, 0.14));
    root.style.setProperty('--border-strong', hexToRgba(p, 0.28));
    root.style.setProperty('--bg-primary', bgDarker);
    root.style.setProperty('--bg-secondary', bg);
    root.style.setProperty('--bg-card-hover', bgCardHi);
    root.style.setProperty('--bg-sidebar', bgSidebar);

    injectAdminThemeOverride(p, s, pLight, pDark, bgDarker);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', p);
}

function injectAdminThemeOverride(p, s, pLight, pDark, bgDarker) {
    var arrow = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='" + encodeURIComponent(p) + "' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")";
    var css =
        'body:not(.light-mode){background:' +
            'radial-gradient(ellipse 80% 55% at 50% -8%, ' + hexToRgba(p, 0.12) + ' 0%, transparent 55%),' +
            'radial-gradient(ellipse 70% 60% at 100% 100%, ' + hexToRgba(s, 0.12) + ' 0%, transparent 55%),' +
            bgDarker + ';}' +
        '.btn-primary{background:linear-gradient(135deg,' + p + ' 0%,' + pDark + ' 100%)!important;color:#fff!important;}' +
        '.btn-primary:hover{box-shadow:0 8px 22px ' + hexToRgba(p, 0.45) + '!important;}' +
        '.btn-secondary{border-color:' + hexToRgba(p, 0.3) + '!important;}' +
        '.btn-secondary:hover{border-color:' + hexToRgba(p, 0.55) + '!important;}' +
        '.modal-container{border-color:' + hexToRgba(p, 0.3) + '!important;}' +
        '.modal-header{border-bottom-color:' + hexToRgba(p, 0.2) + '!important;}' +
        '.modal-header h2{color:' + p + '!important;}' +
        '.modal-footer{border-top-color:' + hexToRgba(p, 0.2) + '!important;}' +
        '.form-group{border-color:' + hexToRgba(p, 0.15) + '!important;}' +
        '.form-group label svg{stroke:' + p + '!important;}' +
        '.form-input,.form-select,.form-textarea{border-color:' + hexToRgba(p, 0.3) + '!important;}' +
        '.form-input:focus,.form-select:focus,.form-textarea:focus{border-color:' + p + '!important;box-shadow:0 0 0 4px ' + hexToRgba(p, 0.14) + '!important;}' +
        '.form-select{background-image:' + arrow + '!important;}' +
        '.checkmark{border-color:' + hexToRgba(p, 0.4) + '!important;}' +
        '.checkbox-label input[type="checkbox"]:checked + .checkmark{background:' + p + '!important;border-color:' + p + '!important;}' +
        '.checkbox-label input[type="checkbox"]:checked + .checkmark::after{color:#fff!important;}';
    var styleEl = document.getElementById('adminThemeOverride');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'adminThemeOverride';
        document.head.appendChild(styleEl);
    }
    styleEl.textContent = css;
}

function adjustBrightness(hex, percent) {
    var num = parseInt(hex.replace('#', ''), 16);
    var amt = Math.round(2.55 * percent);
    var R = (num >> 16) + amt;
    var G = (num >> 8 & 0x00FF) + amt;
    var B = (num & 0x0000FF) + amt;
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
}

// Apply saved theme on load (defaults to premium Deep Indigo)
document.addEventListener('DOMContentLoaded', function() {
    applyTheme(localStorage.getItem('adminTheme') || 'indigo');
});

function viewCompletedOrder(orderId) {
    var db = firebase.firestore();
    db.collection('completedOrders').doc(orderId).get().then(function(doc) {
        if (!doc.exists) {
            alert('Order not found');
            return;
        }
        
        var order = doc.data();
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var allItems = {};
        var grandTotal = 0;

        // Consolidate all items from all orders
        (order.orders || []).forEach(function(o) {
            (o.items || []).forEach(function(item) {
                var name = item['name_' + lang] || item['name_ku'] || item['name_ar'] || item['name_en'] || item.name || '—';
                var price = item.price || 0;
                var qty = item.quantity || 1;
                if (!allItems[name]) {
                    allItems[name] = { name: name, price: price, qty: 0 };
                }
                allItems[name].qty += qty;
            });
            (o.extras || []).forEach(function(ex) {
                var name = ex['name_' + lang] || ex['name_ku'] || ex['name_ar'] || ex['name_en'] || ex.name || 'Extra';
                if (!allItems[name]) {
                    allItems[name] = { name: name, price: ex.price || 0, qty: 0 };
                }
                allItems[name].qty += (ex.quantity || 1);
            });
        });

        // Calculate total
        Object.keys(allItems).forEach(function(key) {
            var item = allItems[key];
            grandTotal += (item.price * item.qty);
        });

        // Build modal HTML
        var itemsHtml = '';
        Object.keys(allItems).forEach(function(key) {
            var item = allItems[key];
            var subtotal = item.price * item.qty;
            itemsHtml += '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(212,175,55,0.1);">' +
                '<span>' + item.qty + 'x ' + item.name + '</span>' +
                '<span>' + subtotal.toLocaleString() + ' IQD</span>' +
                '</div>';
        });

        var modalHtml = '<div class="modal-overlay active" id="completedOrderModal" style="position:fixed;inset:0;background:rgba(0,0,0,0.5);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;">' +
            '<div class="modal" style="background:linear-gradient(180deg,#1e1e1e 0%,#151515 100%);border:2px solid rgba(212,175,55,0.3);border-radius:16px;max-width:500px;width:100%;max-height:85vh;overflow:hidden;position:relative;box-shadow:0 25px 70px rgba(0,0,0,0.5);">' +
                '<div class="modal-content" style="padding:20px;display:flex;flex-direction:column;height:100%;">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">' +
                        '<h3 style="margin:0;color:#fff;font-size:1.2rem;">Table ' + order.tableNumber + ' - Completed Order</h3>' +
                        '<button onclick="document.getElementById(\'completedOrderModal\').remove()" style="background:rgba(198,40,40,0.8);border:none;color:#fff;font-size:1.1rem;cursor:pointer;padding:6px;border-radius:6px;">✕</button>' +
                    '</div>' +
                    '<div style="margin-bottom:15px;color:#888;font-size:0.85rem;">' +
                        '<p>Date: ' + (order.completedDate || '—') + '</p>' +
                        '<p>Time: ' + (order.completedTime || '—') + '</p>' +
                        '<p>Month: ' + (order.completedMonth || '—') + '</p>' +
                        '<p>Year: ' + (order.completedYear || '—') + '</p>' +
                    '</div>' +
                    '<div style="flex:1;overflow-y:auto;padding-right:5px;">' +
                        itemsHtml +
                    '</div>' +
                    '<div style="margin-top:20px;padding-top:15px;border-top:2px solid rgba(212,175,55,0.3);">' +
                        '<div style="display:flex;justify-content:space-between;font-size:1.2rem;font-weight:800;color:#D4AF37;">' +
                            '<span>Total</span>' +
                            '<span>' + grandTotal.toLocaleString() + ' IQD</span>' +
                        '</div>' +
                    '</div>' +
                    '<div style="margin-top:20px;display:flex;gap:10px;">' +
                        '<button onclick="printCompletedOrder(\'' + orderId + '\')" style="flex:1;padding:12px;background:linear-gradient(135deg,#D4AF37,#B8910C);color:#000;border:none;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Print</button>' +
                        '<button onclick="document.getElementById(\'completedOrderModal\').remove()" style="flex:1;padding:12px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(212,175,55,0.3);border-radius:8px;font-weight:700;cursor:pointer;">Close</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '</div>';

        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }).catch(function(err) {
        alert('Error loading order: ' + err.message);
    });
}

function printCompletedOrder(orderId) {
    var db = firebase.firestore();
    db.collection('completedOrders').doc(orderId).get().then(function(doc) {
        if (!doc.exists) {
            alert('Order not found');
            return;
        }
        
        var order = doc.data();
        var lang = localStorage.getItem('selectedLang') || 'ku';
        var allItems = {};
        var grandTotal = 0;

        // Consolidate all items from all orders
        (order.orders || []).forEach(function(o) {
            (o.items || []).forEach(function(item) {
                var name = item['name_' + lang] || item['name_ku'] || item['name_ar'] || item['name_en'] || item.name || '—';
                var price = item.price || 0;
                var qty = item.quantity || 1;
                if (!allItems[name]) {
                    allItems[name] = { name: name, price: price, qty: 0 };
                }
                allItems[name].qty += qty;
            });
            (o.extras || []).forEach(function(ex) {
                var name = ex['name_' + lang] || ex['name_ku'] || ex['name_ar'] || ex['name_en'] || ex.name || 'Extra';
                if (!allItems[name]) {
                    allItems[name] = { name: name, price: ex.price || 0, qty: 0 };
                }
                allItems[name].qty += (ex.quantity || 1);
            });
        });

        // Calculate total
        Object.keys(allItems).forEach(function(key) {
            var item = allItems[key];
            grandTotal += (item.price * item.qty);
        });

        var now = new Date();
        var dateStr = order.completedDate || now.toLocaleDateString();
        var timeStr = order.completedTime || now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

        // Generate print content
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
            '<div class="rec-info"><span>Table:</span><strong>' + order.tableNumber + '</strong></div>' +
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
    }).catch(function(err) {
        alert('Error printing order: ' + err.message);
    });
}

/* ============ LOGOUT ============ */

function handleLogout() {
    if (window.auth) {
        auth.signOut().then(function () {
            window.location.href = 'login.html';
        }).catch(function () {
            window.location.href = 'login.html';
        });
    } else {
        window.location.href = 'login.html';
    }
}

