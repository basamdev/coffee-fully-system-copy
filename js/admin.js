// Admin.js — Sam Dev Admin Panel

const orderItems = [];
let activeItemModal = null;

// Offline-first database wrapper
function offlineDB(collection, operation, data) {
    return new Promise(function(resolve, reject) {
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
            var db = firebase.firestore();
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
                db.collection(collection).add(data).then(resolve).catch(reject);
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

function wireAdminLangButtons() {
    var lang = localStorage.getItem('selectedLang') || 'ku';
    document.documentElement.dir = (lang === 'ar' || lang === 'ku') ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.querySelectorAll('.admin-lang-btn').forEach(function (btn) {
        btn.classList.add('disabled');
        btn.classList.remove('active');
    });
    var kuBtn = document.querySelector('.admin-lang-btn[data-lang="ku"]');
    if (kuBtn) kuBtn.classList.add('active');
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'ku';
    document.querySelectorAll('.admin-lang-btn').forEach(function (btn) {
        btn.style.pointerEvents = 'none';
        btn.style.opacity = '0.6';
    });
    if (kuBtn) {
        kuBtn.style.pointerEvents = 'auto';
        kuBtn.style.opacity = '1';
    }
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
        '<div class="card"><h2>' + S.dailySales + ' — <span id="dailySalesMonthLabel"></span></h2><div id="dailySalesContainer"><div class="loading">Loading...</div></div></div>' +
        '<div class="card" style="margin-top:20px;"><h2>' + S.recentSales + '</h2><div id="recentSalesContainer"><div class="loading">Loading...</div></div></div>';
    var monthSelect = document.getElementById('dashboardMonthSelect');
    if (monthSelect) monthSelect.addEventListener('change', function () { loadDashboardStats(parseInt(this.value, 10)); });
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

    // Today's sales from completedOrders and income (using offline-first wrapper)
    var todayTotal=0,todayCount=0,todayTables={};
    offlineDB('completedOrders', 'get').then(function(orders){
        orders.forEach(function(d){
            if (d.completedDate === todayStr) {
                todayTotal+=(d.totalPrice||0);
                todayCount++;
                if(d.tableNumber)todayTables[d.tableNumber]=true;
            }
        });
        return offlineDB('income', 'get');
    }).then(function(incomeRecords){
        incomeRecords.forEach(function(d){
            var date = d.createdAt ? new Date(d.createdAt) : new Date();
            if (date >= today && date < tomorrow) {
                todayTotal+=(d.amount||0);
                todayCount++;
            }
        });
        var el=document.getElementById('todaySales');if(el)el.textContent=todayTotal.toLocaleString()+' IQD';
        var el2=document.getElementById('totalOrders');if(el2)el2.textContent=todayCount.toString();
        var el3=document.getElementById('tablesServed');if(el3)el3.textContent=Object.keys(tables).length.toString();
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
        var monthName = S[['january','february','march','april','may','june','july','august','september','october','november','december'][month]]||month+1;
        orders.forEach(function(d){
            if (d.completedYear === year && d.completedMonth === monthName) {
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
        // Also query income collection for cashier sales
        return offlineDB('income', 'get');
    }).then(function(incomeRecords){
        incomeRecords.forEach(function(d){
            var date = d.createdAt ? new Date(d.createdAt) : new Date();
            if (date >= mStart && date < mEnd) {
                monthlyTotal+=(d.amount||0);orderCount++;
                var dayKey = date.getDate() || 1;
                dayTotals[dayKey]=(dayTotals[dayKey]||0)+(d.amount||0);
                if(d.items){d.items.forEach(function(it){
                    var itemName=it.name||it['name_'+(localStorage.getItem('selectedLang')||'ku')]||it.name_en||'—';
                    var qty=it.quantity||1;
                    if(!itemCounts[itemName])itemCounts[itemName]=0;
                    itemCounts[itemName]+=qty;
                });}
            }
        });
        var elM=document.getElementById('monthlySales');if(elM)elM.textContent=monthlyTotal.toLocaleString()+' IQD';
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
        var S = window.i18n ? (window.i18n.ku || window.i18n.en || {}) : {};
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
        var S = window.i18n ? (window.i18n.ku || window.i18n.en || {}) : {};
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
                if (window.i18n && window.i18n.ku) {
                    var strings = window.i18n.ku;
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
                var S2 = window.i18n ? (window.i18n.ku || window.i18n.en || {}) : {};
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
    var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>Image</th><th>Name</th><th>' + S.category + '</th><th>' + S.price + '</th><th>' + S.available + '</th><th>Actions</th></tr></thead><tbody>';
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
        var html = '<div class="table-responsive"><table class="admin-table"><thead><tr><th>' + S.categoryName + '</th><th>' + S.categoryImageURL + '</th><th>Actions</th></tr></thead><tbody>';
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
        var html = '<table class="daily-sales-table"><thead><tr><th>Day</th><th>' + S.total + ' (IQD)</th></tr></thead><tbody>';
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
            '<div class="cashier-products">' +
                '<div class="cashier-category-bar" id="cashierCatBar"></div>' +
                '<div class="cashier-grid" id="cashierGrid"><div class="loading">Loading...</div></div>' +
            '</div>' +
            '<div class="cashier-order" id="cashierOrderPanel">' +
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
                    '<div class="cashier-buttons">' +
                        '<button class="btn-print" id="printCashierBtn">' + S.print + '</button>' +
                        '<button class="btn-pay" id="payBtn">' + S.payNow + '</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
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
    if (window.innerWidth <= 768) {
        collapsed = true;
        panel.classList.add('collapsed');
        toggle.textContent = '▼';
    }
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
            
            // Save to income collection for dashboard stats
            db.collection('income').add({
                tableNumber: 'cashier',
                amount: total,
                items: orderItems.map(function (i) { return { name: i.name, price: i.price, quantity: i.quantity }; }),
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                createdBy: (window.auth && auth.currentUser) ? auth.currentUser.email : 'admin'
            }).then(function() {
                // Also save to completedOrders for order history
                var now = new Date();
                return db.collection('completedOrders').add({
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
                    completedDate: new Date().toISOString().split('T')[0],
                    completedTime: new Date().toLocaleTimeString(),
                    completedMonth: new Date().toLocaleString('default', { month: 'long' }),
                    completedYear: new Date().getFullYear(),
                    paymentCompletionTime: new Date().toISOString()
                });
            }).then(function () {
                alert(S.paymentSuccess + total.toLocaleString() + ' IQD');
                orderItems.length = 0;
                updateOrderDisplay();
            }).catch(function (e) { alert(S.itemError + e.message); });
        });
    }

    var printBtn = document.getElementById('printCashierBtn');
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

/* ============ SETTINGS ============ */

function loadSettings() {
    var S = window.i18n ? (window.i18n[localStorage.getItem('selectedLang') || 'ku'] || window.i18n.en) : { loading: 'Loading', sectionNotFound: 'Section not found', errorLoadingSection: 'Error loading section: ' };
    var adminContent = document.getElementById('adminContent');
    
    var currentTheme = localStorage.getItem('adminTheme') || 'gold';
    
    var themes = [
        { id: 'gold', name: 'Gold Luxury', primary: '#D4AF37', secondary: '#B8910C', bg: '#1e1e1e' },
        { id: 'blue', name: 'Ocean Blue', primary: '#2196F3', secondary: '#1976D2', bg: '#0d1b2a' },
        { id: 'purple', name: 'Royal Purple', primary: '#9C27B0', secondary: '#7B1FA2', bg: '#1a0b2e' },
        { id: 'green', name: 'Emerald Green', primary: '#4CAF50', secondary: '#388E3C', bg: '#0b1f0f' },
        { id: 'red', name: 'Ruby Red', primary: '#F44336', secondary: '#D32F2F', bg: '#1f0b0b' },
        { id: 'orange', name: 'Sunset Orange', primary: '#FF9800', secondary: '#F57C00', bg: '#1f150b' },
        { id: 'pink', name: 'Rose Pink', primary: '#E91E63', secondary: '#C2185B', bg: '#1f0b14' },
        { id: 'teal', name: 'Teal Ocean', primary: '#009688', secondary: '#00796B', bg: '#0b1f1a' },
        { id: 'cyan', name: 'Cyber Cyan', primary: '#00BCD4', secondary: '#0097A7', bg: '#0b1f1f' },
        { id: 'indigo', name: 'Deep Indigo', primary: '#3F51B5', secondary: '#303F9F', bg: '#0b0b1f' }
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
    
    adminContent.innerHTML =
        '<div class="card" style="background:var(--bg-card,linear-gradient(180deg,#1e1e1e 0%,#151515 100%));border:1px solid var(--border-color,rgba(212,175,55,0.2));">' +
            '<h2 style="color:var(--primary-color,#D4AF37);">⚙️ Settings</h2>' +
            '<div class="form-group"><label style="color:var(--text-secondary,#888);">Cafe Name</label><input type="text" id="cafeName" value="Sam Dev" style="background:var(--bg-dark,#1e1e1e);border:1px solid var(--border-color,rgba(212,175,55,0.2));color:var(--text-primary,#fff);"></div>' +
            '<div class="form-group"><label style="color:var(--text-secondary,#888);">Currency</label><input type="text" value="IQD" readonly style="background:var(--bg-dark,#1e1e1e);border:1px solid var(--border-color,rgba(212,175,55,0.2));color:var(--text-primary,#fff);"></div>' +
            '<div class="form-group" style="margin-top:24px;padding:20px;background:rgba(76,175,80,0.1);border:1px solid rgba(76,175,80,0.3);border-radius:12px;">' +
                '<label style="font-size:1.1rem;font-weight:700;color:#4CAF50;margin-bottom:16px;display:block;">🟢 Cafe Status</label>' +
                '<p style="color:var(--text-secondary,#888);margin-bottom:16px;font-size:0.9rem;">Toggle cafe open/closed status. This will update the info button in menu.html.</p>' +
                '<button class="btn-status" id="cafeStatusBtn" style="background:linear-gradient(135deg,#4CAF50,#388E3C);color:#fff;border:none;padding:12px 24px;border-radius:8px;font-weight:700;cursor:pointer;transition:all 0.3s ease;">Cafe is Open</button>' +
            '</div>' +
            '<div class="form-group" style="margin-top:24px;padding:20px;background:var(--primary-light,rgba(212,175,55,0.08));border:1px solid var(--primary-border,rgba(212,175,55,0.2));border-radius:12px;">' +
                '<label style="font-size:1.1rem;font-weight:700;color:var(--primary-color,#D4AF37);margin-bottom:16px;display:block;">🎨 Theme Color</label>' +
                '<p style="color:var(--text-secondary,#888);margin-bottom:16px;font-size:0.9rem;">Choose a theme to customize the entire admin panel appearance</p>' +
                themesHtml +
            '</div>' +
            '<div class="form-group" style="margin-top:24px;padding:20px;background:rgba(244,67,54,0.1);border:1px solid rgba(244,67,54,0.3);border-radius:12px;">' +
                '<label style="font-size:1.1rem;font-weight:700;color:#F44336;margin-bottom:16px;display:block;">⚠️ Reset System</label>' +
                '<p style="color:var(--text-secondary,#888);margin-bottom:16px;font-size:0.9rem;">Clear all orders, income, and sales data to start fresh. Items and categories will be kept.</p>' +
                '<button class="btn-danger" id="resetSystemBtn" style="background:linear-gradient(135deg,#F44336,#D32F2F);color:#fff;border:none;padding:12px 24px;border-radius:8px;font-weight:700;cursor:pointer;transition:all 0.3s ease;">Reset All Data</button>' +
            '</div>' +
            '<button class="btn-primary" id="saveSettingsBtn" style="margin-top:24px;background:var(--primary-gradient,linear-gradient(135deg,#D4AF37,#B8910C));color:#000;">Save Settings</button>' +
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
            var currentText = this.textContent;
            var isOpen = currentText.includes('Open');
            var newStatus = !isOpen;
            
            // Update Firebase
            db.collection('settings').doc('cafeStatus').set({
                isOpen: newStatus,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function() {
                updateCafeStatusButton(newStatus);
                alert('Cafe status updated successfully! This will reflect in menu.html.');
            }).catch(function(err) {
                console.error('Error updating cafe status:', err);
                alert('Error updating cafe status: ' + err.message);
            });
        });
    }

    function updateCafeStatusButton(isOpen) {
        var statusBtn = document.getElementById('cafeStatusBtn');
        if (statusBtn) {
            if (isOpen) {
                statusBtn.textContent = 'Cafe is Open';
                statusBtn.style.background = 'linear-gradient(135deg,#4CAF50,#388E3C)';
            } else {
                statusBtn.textContent = 'Cafe is Closed';
                statusBtn.style.background = 'linear-gradient(135deg,#F44336,#D32F2F)';
            }
        }
    }

    var saveBtn = document.getElementById('saveSettingsBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', function () { 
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

function applyTheme(themeId) {
    var themes = {
        gold: { primary: '#D4AF37', secondary: '#B8910C', bg: '#1e1e1e' },
        blue: { primary: '#2196F3', secondary: '#1976D2', bg: '#0d1b2a' },
        purple: { primary: '#9C27B0', secondary: '#7B1FA2', bg: '#1a0b2e' },
        green: { primary: '#4CAF50', secondary: '#388E3C', bg: '#0b1f0f' },
        red: { primary: '#F44336', secondary: '#D32F2F', bg: '#1f0b0b' },
        orange: { primary: '#FF9800', secondary: '#F57C00', bg: '#1f150b' },
        pink: { primary: '#E91E63', secondary: '#C2185B', bg: '#1f0b14' },
        teal: { primary: '#009688', secondary: '#00796B', bg: '#0b1f1a' },
        cyan: { primary: '#00BCD4', secondary: '#0097A7', bg: '#0b1f1f' },
        indigo: { primary: '#3F51B5', secondary: '#303F9F', bg: '#0b0b1f' }
    };
    
    var theme = themes[themeId] || themes.gold;
    var root = document.documentElement;
    
    root.style.setProperty('--primary-color', theme.primary);
    root.style.setProperty('--primary-gradient', 'linear-gradient(135deg, ' + theme.primary + ', ' + theme.secondary + ')');
    root.style.setProperty('--primary-light', theme.primary + '20');
    root.style.setProperty('--primary-border', theme.primary + '4D');
    root.style.setProperty('--bg-dark', theme.bg);
    root.style.setProperty('--bg-darker', adjustBrightness(theme.bg, -20));
    root.style.setProperty('--bg-card', 'linear-gradient(180deg, ' + theme.bg + ' 0%, ' + adjustBrightness(theme.bg, -20) + ' 100%)');
    root.style.setProperty('--border-color', theme.primary + '33');
    
    // Update meta theme color
    document.querySelector('meta[name="theme-color"]').setAttribute('content', theme.primary);
}

function adjustBrightness(hex, percent) {
    var num = parseInt(hex.replace('#', ''), 16);
    var amt = Math.round(2.55 * percent);
    var R = (num >> 16) + amt;
    var G = (num >> 8 & 0x00FF) + amt;
    var B = (num & 0x0000FF) + amt;
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
}

// Apply saved theme on load
document.addEventListener('DOMContentLoaded', function() {
    var savedTheme = localStorage.getItem('adminTheme');
    if (savedTheme) {
        applyTheme(savedTheme);
    }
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

