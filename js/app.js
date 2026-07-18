// App.js — Ali Coffee Premium Menu
// Handles: i18n, theme, category filtering, product detail modal, video player

window.openMenu = function (lang) {
    localStorage.setItem('selectedLang', 'ku');
    window.location.href = 'menu.html?lang=' + lang;
};

function initApp() {
     try {
         const savedLang = localStorage.getItem('selectedLang') || 'ku';
         localStorage.setItem('selectedLang', savedLang);
         setActiveLanguage(savedLang);
         applyLanguageUI(savedLang);
         setupThemeToggle();

         if (window.SyncManager && typeof window.SyncManager.init === 'function') {
             window.SyncManager.init();
         }

         if (window.location.pathname.includes('menu.html')) {
             loadMenuItems();
             setupLanguageButtons();
         }
     } catch (e) {
         console.error('Init error:', e);
     }
 }

 if (document.readyState === 'loading') {
     document.addEventListener('DOMContentLoaded', initApp);
 } else {
     setTimeout(initApp, 50);
 }

/* ========================================
   i18n
   ======================================== */

const i18n = {
ku: {
        menuTitle: 'مێنووی ئێمە',
        all: 'هەموو',
        loadingMenu: 'داگرتنی مێنوو...',
        noItems: 'هیچ شتێک نییە لە مێنوودا.',
        noCategoryItems: 'هیچ شتێک نییە لەم بەشەدا.',
        errorLoadingMenu: 'هەڵە لە داگرتنی مێنوودا.',
        noCategories: 'هیچ بەشێک نییە.',
        pageTitle: 'عەلی کافێ | مێنوو',
        dashboard: 'داشبۆرد',
        manageItems: 'بەڕێوەبردنی ئایتمەکان',
        manageCategories: 'بەڕێوەبردنی بەشەکان',
        reports: 'ڕاپۆرتەکان',
        cashier: 'کاشێر',
        settings: 'ڕێکخستنەکان',
        tables: 'مێزەکان',
        orders: 'داواکارییەکان',
        users: 'بەکارهێنەرەکان',
        logout: 'دەرچوون',
        admin: 'بەڕێوەبەر',
        setLang: 'گۆڕینی زمان',
        ku: 'کوردی',
        ar: 'عەرەبی',
        en: 'ئینگلیزی',
        coffee: 'قاوە',
        tea: 'چای',
        dessert: 'شیرینی',
        coldDrinks: 'خواردنەوەی سارد',
        shisha: 'نێرگیلە',
        specialDrinks: 'خواردنەوەی تایبەت',
        viewDetails: 'بینینی جزئیات',
        todaySales: 'فرۆشتنی ئەمڕۆ',
        monthlySales: 'فرۆشتنی ئەم مانگە',
        totalOrders: 'کۆی هەموو داواکارییەکان',
        bestSelling: 'باشترین فرۆشراو',
        selectMonth: 'مانگ هەڵبژێرە',
        dailySales: 'فرۆشتنی ڕۆژانە',
        noSalesData: 'هیچ داتای فرۆشتن نییە',
        tablesServed: 'مێزەکانی خزمەتگوزاری',
        avgOrder: 'نۆرمی داواکاری',
        pendingOrders: 'داواکاری چاوەڕوان',
        completedToday: 'تەواوکراوی ئەمڕۆ',
        january: 'کانوونی دووەم',
        february: 'شوبات',
        march: 'ئازار',
        april: 'نیسان',
        may: 'ئایار',
        june: 'حوزەیران',
        july: 'تەمووز',
        august: 'ئاب',
        september: 'ئەیلوول',
        october: 'تشرینی یەکەم',
        november: 'تشرینی دووەم',
        december: 'کانونی یەکەم',
        week: 'هەفتە',
        totalSales: 'کۆی گشتی فرۆشتن',
        recentSales: 'نوێترین فرۆشتنەکان',
        time: 'کات',
        items: 'ئایتم',
        noSalesYet: 'هیچ فرۆشتنێک نییە تا ئێستا',
        addFirst: 'تکایە سەرەتا ئایتم زیاد بکە',
        paymentSuccess: 'پارەدان سەرکەوتوو بوو! کۆی گشتی: ',
        noItemsAdded: 'هیچ ئایتمێک زیاد نەکراوە.\nکلیک لەسەر ئایتم بکە بۆ زیادکردن.',
        cafeName: 'ناوی کافێ',
        currency: 'دراو',
        saveSettings: 'پاشەکەوتکردن',
        settingsSaved: 'ڕێکخستنەکان پاشەکەوت کران!',
        yes: 'بەڵێ',
        no: 'نەخێر',
        sectionNotFound: 'بەش نەدۆزرایەوە',
        errorLoading: 'هەڵە لە بارکردن: ',
        loading: 'بارکردن...',
        errorLoadingSection: 'هەڵە لە بارکردنی بەش ',
        errorPrefix: 'هەڵە: ',
        unnamed: 'بێ ناو',
        editItem: 'دەستکاری ئایتم',
        sold: 'دانە',
        itemsCount: ' ئایتم',
        unknown: 'نەناسراو',
        categoryName: 'ناوی بەش',
        categoryImageURL: 'بەستەری وێنەی بەش',
        addCategory: 'زیادکردنی بەش',
        editCategory: 'دەستکاری بەش',
        deleteCategoryConfirm: 'دڵنیایت لە سڕینەوەی ئەم بەشە؟ هەموو ئایتمەکانی ئەم بەشە دەمێننەوە.',
        categorySaved: 'بەش پاشەکەوت کرا!',
        categoryDeleted: 'بەش سڕایەوە!',
        categoryNameRequired: 'تکایە ناوی بەش بنووسە',
        noCategoriesFound: 'هیچ بەشێک نەدۆزرایەوە',
        tablesServed: 'مێزەکانی خزمەتگوزاری',
        avgOrder: 'نۆرمی داواکاری',
        pendingOrders: 'داواکاری چاوەڕوان',
        completedToday: 'تەواوکراوی ئەمڕۆ',
        siteName: 'عەلی کافێ',
        tableAvailable: 'بەردەست',
        tableOccupied: 'گیرایە',
        tablePreparing: 'ئامادەکردن',
        tableReady: 'ئامادەیە',
        tablePaymentPending: 'چاوەڕوانی پارە',
        saveItem: 'پاشەکەوتکردن',
        cancel: 'پاشگەزبوونەوە',
        edit: 'دەستکاری',
        delete: 'سڕینەوە',
        deleteConfirm: 'دڵنیایت لە سڕینەوەی ئەم ئایتمە؟',
        fillAll: 'تکایە هەموو خانەکان پڕ بکەرەوە',
        itemSaved: 'ئایتم پاشەکەوت کرا!',
        itemError: 'هەڵە: ',
        categoriesList: 'بەشەکانی سیستەم:',
        noItemsFound: 'هیچ ئایتمێک نەدۆزرایەوە',
        searchItems: 'گەڕان بۆ ئایتم...',
        allCategories: 'هەموو بەشەکان',
        select: 'هەڵبژێرە',
        kurdishName: 'ناو بە کوردی',
        arabicName: 'ناو بە عەرەبی',
        englishName: 'ناو بە ئینگلیزی',
        kurdishDesc: 'وەسف بە کوردی',
        arabicDesc: 'وەسف بە عەرەبی',
        englishDesc: 'وەسف بە ئینگلیزی',
        imageURL: 'بەستەری وێنە',
        price: 'نرخ (IQD)',
        category: 'بەش',
        available: 'بەردەستە',
        favorites: 'بەرهەمەکان',
        addToFavorites: 'بەرهەم بە پەڕەدان',
        removeFromFavorites: 'لە بەرهەمەکان لەبردن',
        rated: 'بەرەتبەوە',
        stars: 'ستارەکان',
        itemAddedToCart: 'بەرهەم بە سەبادەکە زیاد کرا',
        viewCart: 'بینینی سەبادە',
        cart: 'سەبادە',
        cartEmpty: 'سەبادە خالییە',
        quantity: 'بەرهەم',
        checkout: 'کڕین',
        orderPlaced: 'داواکاری کرا!',
        orderError: 'هەڵە لە داواکردن: ',
        searchPlaceholder: 'گەڕان بۆ مێنوو...',
        noSearchResults: 'هیچ ئایتمێک نەدۆزرایەوە',
        weeklySales: 'فرۆشتنی ئەم هەفتەیە',
        recentSales: 'نوێترین فرۆشتنەکان',
addNewItem: '+ زیادکردنی ئایتمی نوێ',
        addNewCategory: '+ زیادکردنی بەشی نوێ',
        currentOrder: 'داواکاریی ئێستا',
        clear: 'خاوێنکردنەوە',
        payNow: '💳 پارەدان',
        notes: 'تێبینی:',
        start: 'دەستپێکردن',
        ready: 'دیارکردنی ئامادە',
        pending: 'چاوەڕوان',
        preparing: 'ئامادەکردن',
        roleLabel: 'ڕۆڵ هەڵبژێرە',
        roleAdmin: 'بەڕێوەبەر',
        roleCaptain: 'کاپتن',
        roleKitchen: 'شێف',
        logoSub: 'دەرگای کارمەندان',
        emailLabel: 'ئیمەیڵ',
        passwordLabel: 'تێپەڕەوشە',
        rememberLabel: 'منت لەبیربێت',
        forgotLink: 'تێپەڕەوشەت لەبیرچووە؟',
        loginBtnText: 'چوونەژوورەوە',
        backToMenu: 'گەڕانەوە',
        createAccount: 'دروستکردنی حساب',
        errorFillFields: 'تکایە هەموو خانەکان پڕبکەرەوە.',
        errorWrongRoleEmail: 'ئەم ئیمەیڵە مۆڕەتی دەستگەیشتنی {role} نییە.',
        errorLoginFailed: 'چوونەژوورەوە سەرکەوتوو نەبوو.',
        errorUserNotFound: 'هەژمارێک بەم ئیمەیڵەوە نەدۆزرایەوە.',
        errorWrongPassword: 'تێپەڕەوشە هەڵەیە.',
        errorInvalidEmail: 'فۆرماتی ئیمەیڵ هەڵەیە.',
        errorTooManyRequests: 'زۆر هەوڵ داوە. دواتر هەوڵبدەرەوە.',
        errorNetwork: 'هەڵەی تۆڕ.',
        passwordResetSent: 'ئیمەیڵی ڕێستکردن نێردرا بۆ ',
        adminRequired: 'دەستگەیشتنی بەڕێوەبەر پێویستی بە بڕوانامەی بەڕێوەبەرە.',
        captainRequired: 'دەستگەیشتنی کاپتن پێویستی بە بڕوانامەی کاپتنە.',
        kitchenRequired: 'دەستگەیشتنی چێشتخانە پێویستی بە بڕوانامەی چێشتخانەیە.',
        confirm: 'دڵنیابوون',
        view: 'بینین',
        print: 'چاپکردن',
        total: 'کۆی گشتی',
        subTotal: 'کۆی میانی',
        discount: 'داشکاندن',
        paymentMethod: 'شێوازی پارەدان',
        cash: 'نەقد',
        card: 'کارت',
        transfer: 'ترانسفیر',
transfer: 'ترانسفیر',
        sold: 'دانە',
        items: 'ئایتم',
        noItems: 'هیچ ئایتمی نییە',
        noItemsYet: 'هیچ ئایتمی نییە',
        noOrders: 'داواکاری نییە',
        noSalesYet: 'هیچ فرۆشتنێک نییە تا ئێستا',
        noSalesData: 'هیچ داتای فرۆشتن نییە',
        staffEmployees: 'کارمەندەکان',
        staffSchedule: 'شیڤێت',
        staffAttendance: 'حاضربوون',
        staffLeaves: 'پشوو',
        staffSalary: 'مەشخەرات',
        staffManagement: 'بەڕێوەبردنی کارمەندان',
        serviceItems: 'ئایتمی خزمەتگوزاری',
        expenses: 'خەرجیەکان',
        reservations: 'حێجزی مێزەکان',
        feedback: 'بۆچوون',
        statTotalEmployees: 'کۆی کارمەندەکان',
        statActive: 'چالاک',
        statOnLeave: 'لەسەر پشوو',
        statAbsentToday: 'نەحاضر ئەمڕۆ',
        statMonthlySalary: 'کۆی مەشخەرەتی مانگ',
        searchEmployees: 'گەڕان لە کارمەندان...',
        allPositions: 'هەموو پۆستەکان',
        posCaptain: 'کاپتان',
        posKitchen: 'چێشتخانە',
        posCashier: 'کاشێر',
        posManager: 'بەڕێوەبەر',
        posCleaner: 'پاککەرەوە',
        allStatus: 'هەموو دۆخەکان',
        statusActive: 'چالاک',
        statusOnLeave: 'لەسەر پشوو',
        statusResigned: 'دەستبردوو',
        statusPresent: 'حاضر',
        statusAbsent: 'نەحاضر',
        statusLate: 'دواکەوتوو',
        statusPending: 'چاوەڕوان',
        statusApproved: 'پەسەندکراو',
        statusRejected: 'ڕەتکراوە',
        statusLeave: 'پشوو',
        addEmployee: '+ زیادکردنی کارمەند',
        addShift: '+ زیادکردنی شیڤێت',
        markAttendance: '+ نیشاندانی حاضربوون',
        newLeaveRequest: '+ داواکاری پشووی نوێ',
        recordSalary: '+ تۆمارکردنی مەشخەرات',
        empNoResults: 'هیچ کارمەندێک نەدۆزرایەوە',
        schNoShifts: 'هیچ شیڤێک بۆ ئەم مانگە',
        attNoRecords: 'هیچ تۆمارێکی حاضربوون نییە',
        leaveNoRequests: 'هیچ داواکاری پشووێک نەدۆزرایەوە',
        salaryNoRecords: 'هیچ تۆماری مەشخەرات نییە',
        addEmployeeTitle: 'زیادکردنی کارمەند',
        editEmployee: 'دەستکاری کارمەند',
        addShiftTitle: 'زیادکردنی شیڤێت',
        editShift: 'دەستکاری شیڤێت',
        markAttendanceTitle: 'نیشاندانی حاضربوون',
        editAttendance: 'دەستکاری حاضربوون',
        leaveRequestTitle: 'داواکاری پشوو',
        editLeaveRequest: 'دەستکاری داواکاری پشوو',
        recordSalaryTitle: 'تۆمارکردنی مەشخەرات',
        editSalary: 'دەستکاری مەشخەرات',
        empDetailsTitle: 'زانیاری کارمەند',
        labelFullName: 'ناوی تەواو *',
        labelEmployeeId: 'ناسنامەی کارمەند',
        labelPosition: 'پۆست *',
        selectPosition: 'پۆست هەڵبژێرە',
        labelPhone: 'ژمارەی تەلەفۆن',
        labelMonthlySalary: 'مەشخەرەتی مانگ (IQD) *',
        labelHireDate: 'ڕۆژی دامەزراندن',
        labelStatus: 'دۆخ',
        labelPhotoUrl: 'بەستەری وێنەی پرۆفایل',
        labelNotes: 'تێبینیەکان',
        labelEmployee: 'کارمەند *',
        labelDate: 'ڕۆژ *',
        labelShiftType: 'جۆری شیڤێت *',
        labelStartTime: 'کاتی دەستپێکردن *',
        labelEndTime: 'کاتی کۆتایی *',
        labelWorkDays: 'ڕۆژەکانی کار',
        labelDaysOff: 'ڕۆژەکانی پشوو',
        labelCheckIn: 'داخراونەتەوە',
        labelCheckOut: 'دەرچوون',
        totalWorkedHours: 'کۆی کات',
        labelLeaveType: 'جۆری پشوو *',
        labelStartDate: 'ڕۆژی دەستپێکردن *',
        labelEndDate: 'ڕۆژی کۆتایی *',
        labelReason: 'هۆکار',
        labelMonth: 'مانگ *',
        labelBaseSalary: 'مەشخەرەتی بنەڕەتی (IQD) *',
        labelBonus: 'پاداشتی کار (IQD)',
        labelDeduction: 'داشکاندن (IQD)',
        labelAdvance: 'پێشەکی پارەدان (IQD)',
        labelFinalCost: 'کۆی گشتی تۆمار',
        cancel: 'پاشگەزبوونەوە',
        save: 'پاشەکەوتکردن',
        close: 'داخستن',
        edit: 'دەستکاری',
        saveEmployee: 'پاشەکەوتکردنی کارمەند',
        saveShift: 'پاشەکەوتکردنی شیڤێت',
        saveRequest: 'پاشەکەوتکردنی داواکاری',
        saveSalary: 'پاشەکەوتکردنی مەشخەرات',
        enterFullName: 'ناوی تەواو بنووسە',
        enterSalary: '٠',
        enterPhotoUrl: 'https://... (ئارەزۆرە)',
        enterNotes: 'هەر تێبینیەکی دیارکراو...',
        daysOffExample: 'نموونە: هەینی، شەممە',
        enterBaseSalary: '٠',
        enterBonus: '٠',
        enterDeduction: '٠',
        enterAdvance: '٠',
        searchLeaves: 'گەڕان لە پشووەکان...',
        fillRequiredFields: 'تکایە زانیاری پێویست پڕ بکە.',
        fillDateEmployee: 'تکایە ڕۆژ و کارمەند پڕ بکە.',
        fillAllRequired: 'تکایە هەموو زانیاری پێویستەکان پڕ بکە.',
        markAsResigned: 'دەتەوێت ئەم کارمەندە وەک دەستبردراو نیشان بدەیت؟',
        deleteRecord: 'دەتەوێت ئەم تۆمارە بسڕیتەوە؟',
        noSalaryRecords: 'هیچ تۆماری مەشخەرات نییە',
        selectEmployee: 'کارمەند هەڵبژێرە',
        allEmployees: 'هەموو کارمەندان',
        allShifts: 'هەموو شیڤێتەکان',
        shiftMorning: 'بەیانی (٠٨:٠٠ - ١٦:٠٠)',
        shiftEvening: 'ئێوارە (١٦:٠٠ - ٠٠:٠٠)',
        shiftNight: 'شەو (٠٠:٠٠ - ٠٨:٠٠)',
        shiftCustom: 'تایبەت',
        enterLeaveReason: 'هۆکاری پشوو...',
        fillLeaveFields: 'تکایە کارمەند، ڕۆژی دەستپێکردن و کۆتایی پشوو پڕ بکە.',
        deleteShiftConfirm: 'دەتەوێت ئەم شیڤە بسڕیتەوە؟',
        deleteAttendanceConfirm: 'دەتەوێت ئەم تۆماری حاضربوونە بسڕیتەوە؟',
        deleteLeaveConfirm: 'دەتەوێت ئەم داواکارییە بسڕیتەوە؟',
        deleteSalaryConfirm: 'دەتەوێت ئەم تۆماری مەشخەراتە بسڕیتەوە؟',
        resign: 'دەستبردوو',
        daySunday: 'یەکشەممە',
        dayMonday: 'دووشەممە',
        dayTuesday: 'سێشەممە',
        dayWednesday: 'چوارشەممە',
        dayThursday: 'پێنجشەممە',
        dayFriday: 'هەینی',
        daySaturday: 'شەممە',
        unknown: 'نەدیار',
        noReason: 'هۆکار نییە',
        hoursSuffix: 'کات',
        loadingStaff: 'بەڕێوەبردنی کارمەندان بار دەکرێت...',
        errorLoadingStaff: 'هەڵە لە بارکردنی بەشی کارمەندان',
        errorStaffContent: 'هەڵە: ناوەڕۆکی کارمەندان نەدۆزرایەوە',
        currencyIQD: 'IQD',
        timeAm: 'بەیانی',
        timePm: 'دوای نیوەڕۆ',
        dailyPrefix: 'ڕۆژانە',
    },
    ar: {
        menuTitle: 'قائمتنا',
        all: 'الكل',
        loadingMenu: 'جارٍ تحميل القائمة...',
        noItems: 'لا توجد عناصر في القائمة.',
        noCategoryItems: 'لا توجد عناصر في هذا القسم.',
        errorLoadingMenu: 'حدث خطأ أثناء تحميل القائمة.',
        noCategories: 'لا توجد أقسام.',
        pageTitle: 'علي كافيه | القائمة',
        dashboard: 'لوحة التحكم',
        manageItems: 'إدارة العناصر',
        manageCategories: 'إدارة الفئات',
        reports: 'التقارير',
        cashier: 'الصندوق',
        settings: 'الإعدادات',
        tables: 'الطاولات',
        orders: 'الطلبات',
        users: 'المستخدمين',
        logout: 'تسجيل الخروج',
        admin: 'المشرف',
        setLang: 'تغيير اللغة',
        ku: 'كوردي',
        ar: 'عربي',
        en: 'English',
        coffee: 'قهوة',
        tea: 'شاي',
        dessert: 'حلوى',
        coldDrinks: 'مشروبات باردة',
        shisha: 'نرگیلة',
        specialDrinks: 'مشروبات خاصة',
        viewDetails: 'عرض التفاصيل',
        todaySales: 'مبيعات اليوم',
        monthlySales: 'مبيعات الشهر',
        totalOrders: 'إجمالي الطلبات',
        bestSelling: 'الأكثر مبيعاً',
        selectMonth: 'اختر الشهر',
        dailySales: 'المبيعات اليومية',
        noSalesData: 'لا توجد بيانات مبيعات',
        tablesServed: 'الطاولات المخدمة',
        avgOrder: 'متوسط الطلب',
        pendingOrders: 'الطلبات المعلقة',
        completedToday: 'المكتمل اليوم',
        january: 'كانون الثاني',
        february: 'شباط',
        march: 'آذار',
        april: 'نيسان',
        may: 'آيار',
        june: 'حزيران',
        july: 'تموز',
        august: 'آب',
        september: 'أيلول',
        october: 'تشرين الأول',
        november: 'تشرين الثاني',
        december: 'كانون الأول',
        week: 'أسبوع',
        totalSales: 'إجمالي المبيعات',
        recentSales: 'المبيعات الأخيرة',
        time: 'الوقت',
        items: 'عناصر',
        noSalesYet: 'لا توجد مبيعات بعد',
        addFirst: 'يرجى إضافة عناصر أولاً',
        paymentSuccess: 'تم الدفع بنجاح! الإجمالي: ',
        noItemsAdded: 'لم تتم إضافة أي عناصر.\nاضغط على العناصر لإضافتها.',
        cafeName: 'اسم المقهى',
        currency: 'العملة',
        saveSettings: 'حفظ الإعدادات',
        settingsSaved: 'تم حفظ الإعدادات!',
        yes: 'نعم',
        no: 'لا',
        sectionNotFound: 'القسم غير موجود',
        errorLoading: 'خطأ في التحميل: ',
        loading: 'جارٍ التحميل...',
        errorLoadingSection: 'خطأ في تحميل القسم ',
        errorPrefix: 'خطأ: ',
        unnamed: 'بلا اسم',
        editItem: 'تعديل العنصر',
        sold: 'قطعة',
        itemsCount: ' عناصر',
        unknown: 'غير معروف',
        categoryName: 'اسم الفئة',
        categoryImageURL: 'رابط صورة الفئة',
        addCategory: 'إضافة فئة',
        editCategory: 'تعديل الفئة',
        deleteCategoryConfirm: 'هل أنت متأكد من حذف هذه الفئة؟ ستبقى العناصر في هذه الفئة.',
        categorySaved: 'تم حفظ الفئة!',
        categoryDeleted: 'تم حذف الفئة!',
        categoryNameRequired: 'يرجى إدخال اسم الفئة',
        noCategoriesFound: 'لم يتم العثور على فئات',
        tablesServed: 'الطاولات المخدمة',
        avgOrder: 'متوسط الطلب',
        pendingOrders: 'الطلبات المعلقة',
        completedToday: 'المكتمل اليوم',
        siteName: 'علي كافيه',
        tableAvailable: 'متاح',
        tableOccupied: 'مشغول',
        tablePreparing: 'يتم التحضير',
        tableReady: 'جاهز',
        tablePaymentPending: 'في انتظار الدفع',
        saveItem: 'حفظ',
        cancel: 'إلغاء',
        edit: 'تعديل',
        delete: 'حذف',
        deleteConfirm: 'هل أنت متأكد من حذف هذا العنصر؟',
        fillAll: 'يرجى ملء جميع الحقول المطلوبة',
        itemSaved: 'تم حفظ العنصر!',
        itemError: 'خطأ: ',
        noItems: 'لا توجد عناصر',
        noItemsYet: 'لا توجد عناصر بعد',
        noOrders: 'لا توجد طلبات',
        noSalesYet: 'لا توجد مبيعات بعد',
        noSalesData: 'لا توجد بيانات مبيعات',
        confirm: 'تأكيد',
        view: 'عرض',
        print: 'طباعة',
        total: 'إجمالي',
        subTotal: 'المجموع الفرعي',
        discount: 'خصم',
        paymentMethod: 'طريقة الدفع',
        cash: 'نقدي',
        card: 'بطاقة',
        transfer: 'تحويل',
        errorPrefix: 'خطأ: ',
        sold: 'قطعة',
        items: 'عناصر',
        roleLabel: 'اختر الدور',
        roleAdmin: 'مشرف',
        roleCaptain: 'كابتن',
        roleKitchen: 'طباخ',
        logoSub: 'دخول الموظفين',
        emailLabel: 'البريد الإلكتروني',
        passwordLabel: 'كلمة المرور',
        rememberLabel: 'تذكرني',
        forgotLink: 'نسيت كلمة المرور؟',
        loginBtnText: 'تسجيل الدخول',
        backToMenu: 'العودة',
        createAccount: 'إنشاء حساب',
        errorFillFields: 'يرجى ملء جميع الحقول.',
        errorWrongRoleEmail: 'هذا البريد الإلكتروني غير مخصص لدور {role}.',
        errorLoginFailed: 'فشل تسجيل الدخول.',
        errorUserNotFound: 'لم يتم العثور على حساب بهذا البريد الإلكتروني.',
        errorWrongPassword: 'كلمة المرور خاطئة.',
        errorInvalidEmail: 'تنسيق البريد الإلكتروني غير صالح.',
        errorTooManyRequests: 'الطلبات زائدة. حاول مرة أخرى لاحقًا.',
        errorNetwork: 'خطأ في الشبكة.',
        passwordResetSent: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى ',
        adminRequired: 'تتطلب صلاحية المشرف.',
        captainRequired: 'تتطلب صلاحية الكابتن.',
        kitchenRequired: 'تتطلب صلاحية المطبخ.',
        start: 'بدء التحضير',
        ready: 'وضع علامة كجاهز',
        pending: 'قيد الانتظار',
        preparing: 'يتم التحضير',
        notes: 'ملاحظات:',
        sendOrder: 'إرسال الطلب',
        bill: 'طلب فاتورة',
        noItemsAdded: 'لم تتم إضافة أي عناصر.\nانقر على العناصر لإضافتها.',
        currentOrder: 'الطلب الحالي',
        clear: 'مسح',
        payNow: '💳 الدفع الآن',
        updateOrder: 'تحديث الطلب',
        staffEmployees: 'الموظفون',
        staffSchedule: 'الجدول',
        staffAttendance: 'الحضور',
        staffLeaves: 'الإجازات',
        staffSalary: 'الرواتب',
        staffManagement: 'إدارة الموظفين',
        statTotalEmployees: 'إجمالي الموظفين',
        statActive: 'نشط',
        statOnLeave: 'في إجازة',
        statAbsentToday: 'غائب اليوم',
        statMonthlySalary: 'تكلفة الرواتب الشهرية',
        searchEmployees: 'البحث عن موظفين...',
        allPositions: 'جميع المناصب',
        posCaptain: 'كابتن',
        posKitchen: 'مطبخ',
        posCashier: 'صراف',
        posManager: 'مدير',
        posCleaner: 'عامل نظافة',
        allStatus: 'جميع الحالات',
        statusActive: 'نشط',
        statusOnLeave: 'في إجازة',
        statusResigned: 'استقال',
        statusPresent: 'حاضر',
        statusLate: 'متأخر',
        statusAbsent: 'غائب',
        statusLeave: 'إجازة',
        statusPending: 'قيد الانتظار',
        statusApproved: 'موافق عليه',
        statusRejected: 'مرفوض',
        addEmployee: '+ إضافة موظف',
        addShift: '+ إضافة نوبة',
        markAttendance: '+ تسجيل الحضور',
        newLeaveRequest: '+ طلب إجازة جديد',
        recordSalary: '+ تسجيل راتب',
        empNoResults: 'لم يتم العثور على موظفين',
        schNoShifts: 'لا توجد نوبات مجدولة لهذا الشهر',
        attNoRecords: 'لا توجد سجلات حضور لهذا التاريخ',
        leaveNoRequests: 'لم يتم العثور على طلبات إجازة',
        salaryNoRecords: 'لا توجد سجلات رواتب لهذا الشهر',
        addEmployeeTitle: 'إضافة موظف',
        editEmployee: 'تعديل موظف',
        addShiftTitle: 'إضافة نوبة',
        editShift: 'تعديل نوبة',
        markAttendanceTitle: 'تسجيل الحضور',
        editAttendance: 'تعديل الحضور',
        leaveRequestTitle: 'طلب إجازة',
        editLeaveRequest: 'تعديل طلب الإجازة',
        recordSalaryTitle: 'تسجيل الراتب',
        editSalary: 'تعديل الراتب',
        empDetailsTitle: 'تفاصيل الموظف',
        labelFullName: 'الاسم الكامل *',
        labelEmployeeId: 'رقم الموظف',
        labelPosition: 'المنصب *',
        selectPosition: 'اختر المنصب',
        labelPhone: 'رقم الهاتف',
        labelMonthlySalary: 'الراتب الشهري (IQD) *',
        labelHireDate: 'تاريخ التعيين',
        labelStatus: 'الحالة',
        labelPhotoUrl: 'رابط صورة الملف الشخصي',
        labelNotes: 'ملاحظات',
        labelEmployee: 'موظف *',
        labelDate: 'التاريخ *',
        labelShiftType: 'نوع النوبة *',
        labelStartTime: 'وقت البدء *',
        labelEndTime: 'وقت الانتهاء *',
        labelWorkDays: 'أيام العمل',
        labelDaysOff: 'أيام الإجازة',
        labelCheckIn: 'تسجيل دخول',
        labelCheckOut: 'تسجيل خروج',
        totalWorkedHours: 'إجمالي ساعات العمل',
        labelLeaveType: 'نوع الإجازة *',
        labelStartDate: 'تاريخ البدء *',
        labelEndDate: 'تاريخ الانتهاء *',
        labelReason: 'السبب',
        labelMonth: 'الشهر *',
        labelBaseSalary: 'الراتب الأساسي (IQD) *',
        labelBonus: 'مكافأة (IQD)',
        labelDeduction: 'خصم (IQD)',
        labelAdvance: 'سلفة (IQD)',
        labelFinalCost: 'التكلفة النهائية',
        labelSalary: 'الراتب',
        labelCreated: 'تاريخ الإنشاء',
        labelLeavingDate: 'تاريخ المغادرة',
        cancel: 'إلغاء',
        save: 'حفظ',
        close: 'إغلاق',
        edit: 'تعديل',
        saveEmployee: 'حفظ الموظف',
        saveShift: 'حفظ النوبة',
        saveRequest: 'حفظ الطلب',
        saveSalary: 'حفظ الراتب',
        enterFullName: 'أدخل الاسم الكامل',
        enterSalary: '٠',
        enterPhotoUrl: 'https://... (اختياري)',
        enterNotes: 'أي ملاحظات إضافية...',
        daysOffExample: 'مثال: الجمعة، السبت',
        enterBaseSalary: '٠',
        enterBonus: '٠',
        enterDeduction: '٠',
        enterAdvance: '٠',
        searchLeaves: 'البحث في الإجازات...',
        fillRequiredFields: 'يرجى ملء الحقول المطلوبة.',
        fillDateEmployee: 'يرجى ملء التاريخ والموظف.',
        fillAllRequired: 'يرجى ملء جميع الحقول المطلوبة.',
        markAsResigned: 'هل تريد تحديد هذا الموظف كمستقيل؟',
        deleteRecord: 'هل أنت متأكد من حذف هذا السجل؟',
        noSalaryRecords: 'لا توجد سجلات رواتب',
        selectEmployee: 'اختر موظف',
        allEmployees: 'جميع الموظفين',
        allShifts: 'جميع النوبات',
        shiftMorning: 'صباح (٠٨:٠٠ - ١٦:٠٠)',
        shiftEvening: 'مساء (١٦:٠٠ - ٠٠:٠٠)',
        shiftNight: 'ليلي (٠٠:٠٠ - ٠٨:٠٠)',
        shiftCustom: 'مخصص',
        enterLeaveReason: 'سبب الإجازة...',
        fillLeaveFields: 'يرجى ملء الموظف وتاريخ البدء والانتهاء.',
        deleteShiftConfirm: 'هل أنت متأكد من حذف هذه النوبة؟',
        deleteAttendanceConfirm: 'هل أنت متأكد من حذف سجل الحضور هذا؟',
        deleteLeaveConfirm: 'هل أنت متأكد من حذف طلب الإجازة هذا؟',
        deleteSalaryConfirm: 'هل أنت متأكد من حذف سجل الراتب هذا؟',
        resign: 'استقال',
        none: 'لا شيء',
        leaveVacation: 'إجازة سنوية',
        leaveSick: 'إجازة مرضية',
        leaveEmergency: 'إجازة طارئة',
        leaveWeeklyOff: 'راحة أسبوعية',
        autoGenerated: 'تلقائي',
        phonePlaceholder: '+964 ...',
        serviceItems: 'عناصر الخدمة',
        expenses: 'المصروفات',
        reservations: 'الحجوزات',
        feedback: 'التقييمات',
        inventory: 'المخزون',
        backToPOS: 'العودة لنقطة البيع',
        daySunday: 'الأحد',
        dayMonday: 'الاثنين',
        dayTuesday: 'الثلاثاء',
        dayWednesday: 'الأربعاء',
        dayThursday: 'الخميس',
        dayFriday: 'الجمعة',
        daySaturday: 'السبت',
        unknown: 'غير معروف',
        noReason: 'لا يوجد سبب',
        hoursSuffix: 'ساعة',
        loadingStaff: 'جارٍ تحميل إدارة الموظفين...',
        errorLoadingStaff: 'خطأ في تحميل قسم الموظفين',
        errorStaffContent: 'خطأ: لم يتم العثور على محتوى الموظفين',
        currencyIQD: 'IQD',
        timeAm: 'صباحاً',
        timePm: 'مساءً',
        dailyPrefix: 'يومياً',
    },
en: {
        menuTitle: 'Our Menu',
        all: 'All',
        loadingMenu: 'Loading menu items...',
        noItems: 'No menu items found.',
        noCategoryItems: 'No items in this category.',
        errorLoadingMenu: 'Error loading menu.',
        noCategories: 'No categories.',
        pageTitle: 'Ali Coffee | Menu',
        dashboard: 'Dashboard',
        manageItems: 'Manage Items',
        manageCategories: 'Manage Categories',
        reports: 'Reports',
        cashier: 'Cashier',
        settings: 'Settings',
        tables: 'Tables',
        orders: 'Orders',
        users: 'Users',
        logout: 'Logout',
        admin: 'Admin',
        setLang: 'Change Language',
        ku: 'Kurdish',
        ar: 'Arabic',
        en: 'English',
        coffee: 'Coffee',
        tea: 'Tea',
        dessert: 'Dessert',
        coldDrinks: 'Cold Drinks',
        shisha: 'Shisha',
        specialDrinks: 'Special Drinks',
        viewDetails: 'View Details',
        todaySales: 'Today Sales',
        monthlySales: 'Monthly Sales',
        totalOrders: 'Total Orders',
        bestSelling: 'Best Selling',
        selectMonth: 'Select Month',
        dailySales: 'Daily Sales',
        noSalesData: 'No sales data',
        tablesServed: 'Tables Served',
        avgOrder: 'Avg Order',
        pendingOrders: 'Pending Orders',
        completedToday: 'Completed Today',
        january: 'January',
        february: 'February',
        march: 'March',
        april: 'April',
        may: 'May',
        june: 'June',
        july: 'July',
        august: 'August',
        september: 'September',
        october: 'October',
        november: 'November',
        december: 'December',
        week: 'Week',
        totalSales: 'Total Sales',
        recentSales: 'Recent Sales',
        time: 'Time',
        items: 'Items',
        noSalesYet: 'No sales yet',
        addFirst: 'Please add items first',
        paymentSuccess: 'Payment successful! Total: ',
        noItemsAdded: 'No items added yet.\nTap items to add them.',
        cafeName: 'Cafe Name',
        currency: 'Currency',
        saveSettings: 'Save Settings',
        settingsSaved: 'Settings saved!',
        yes: 'Yes',
        no: 'No',
        sectionNotFound: 'Section not found',
        errorLoading: 'Error loading: ',
        loading: 'Loading...',
        errorLoadingSection: 'Error loading section ',
        errorPrefix: 'Error: ',
        unnamed: 'Unnamed',
        editItem: 'Edit Item',
        sold: 'sold',
        itemsCount: ' items',
        unknown: 'unknown',
        categoryName: 'Category Name',
        categoryImageURL: 'Category Image URL',
        addCategory: 'Add Category',
        editCategory: 'Edit Category',
        deleteCategoryConfirm: 'Are you sure you want to delete this category? Items in this category will remain.',
        categorySaved: 'Category saved!',
        categoryDeleted: 'Category deleted!',
        categoryNameRequired: 'Please enter a category name',
        noCategoriesFound: 'No categories found',
        tablesServed: 'Tables Served',
        avgOrder: 'Avg Order',
        pendingOrders: 'Pending Orders',
        completedToday: 'Completed Today',
        siteName: 'Ali Coffee',
        tableAvailable: 'Available',
        tableOccupied: 'Occupied',
        tablePreparing: 'Preparing',
        tableReady: 'Ready',
        tablePaymentPending: 'Payment Pending',
        saveItem: 'Save Item',
        cancel: 'Cancel',
        edit: 'Edit',
        delete: 'Delete',
        deleteConfirm: 'Are you sure you want to delete this item?',
        fillAll: 'Please fill in all required fields',
        itemSaved: 'Item saved!',
        itemError: 'Error: ',
        categoriesList: 'System categories:',
        noItemsFound: 'No items found',
        searchItems: 'Search items...',
        allCategories: 'All Categories',
        select: 'Select',
        kurdishName: 'Kurdish Name',
        arabicName: 'Arabic Name',
        englishName: 'English Name',
        kurdishDesc: 'Kurdish Description',
        arabicDesc: 'Arabic Description',
        englishDesc: 'English Description',
        imageURL: 'Image URL',
        price: 'Price (IQD)',
        category: 'Category',
        available: 'Available',
        favorites: 'Favorites',
        addToFavorites: 'Add to favorites',
        removeFromFavorites: 'Removed from favorites',
        rated: 'Rated',
        stars: 'stars',
        itemAddedToCart: 'Added to cart',
        viewCart: 'View Cart',
        cart: 'Cart',
        cartEmpty: 'Cart is empty',
        quantity: 'Qty',
        checkout: 'Checkout',
        orderPlaced: 'Order placed successfully! Total: ',
        orderError: 'Error placing order: ',
        searchPlaceholder: 'Search menu...',
        noSearchResults: 'No items found for',
        weeklySales: 'Weekly Sales',
        addNewItem: 'Add New Item',
        addNewCategory: 'Add New Category',
        noItems: 'No items',
        noOrders: 'No orders',
        noItemsYet: 'No items yet',
        noItemsAdded: 'No items added yet.\nTap items to add them.',
        transfer: 'Transfer',
        roleLabel: 'Select Role',
        roleAdmin: 'Admin',
        roleCaptain: 'Captain',
        roleKitchen: 'Kitchen',
        logoSub: 'Employee Login',
        emailLabel: 'Email',
        passwordLabel: 'Password',
        rememberLabel: 'Remember me',
        forgotLink: 'Forgot password?',
        loginBtnText: 'Login',
        backToMenu: 'Back to Menu',
        createAccount: 'Create Account',
        errorFillFields: 'Please fill in all fields.',
        errorWrongRoleEmail: 'This email is not authorized for role {role}.',
        errorLoginFailed: 'Login failed.',
        errorUserNotFound: 'No account found with this email.',
        errorWrongPassword: 'Incorrect password.',
        errorInvalidEmail: 'Invalid email format.',
        errorTooManyRequests: 'Too many requests. Try again later.',
        errorNetwork: 'Network error.',
        passwordResetSent: 'Password reset link sent to ',
        adminRequired: 'Admin access required.',
        captainRequired: 'Captain access required.',
        kitchenRequired: 'Kitchen access required.',
        confirm: 'Confirm',
        view: 'View',
        print: 'Print',
        total: 'Total',
        subTotal: 'Subtotal',
        discount: 'Discount',
        paymentMethod: 'Payment Method',
        cash: 'Cash',
        card: 'Card',
        saveSettings: 'Save Settings',
        settingsSaved: 'Settings saved!',
        currentOrder: 'Current Order',
        clear: 'Clear',
        payNow: 'Pay Now',
        notes: 'Notes:',
        start: 'Start Preparing',
        ready: 'Mark Ready',
        pending: 'Pending',
        preparing: 'Preparing',
        sendOrder: 'Send Order',
        updateOrder: 'Update Order',
        staffEmployees: 'Employees',
        staffSchedule: 'Schedule',
        staffAttendance: 'Attendance',
        staffLeaves: 'Leaves',
        staffSalary: 'Salary',
        staffManagement: 'Staff Management',
        statTotalEmployees: 'Total Employees',
        statActive: 'Active',
        statOnLeave: 'On Leave',
        statAbsentToday: 'Absent Today',
        statMonthlySalary: 'Monthly Salary Cost',
        searchEmployees: 'Search employees...',
        allPositions: 'All Positions',
        posCaptain: 'Captain',
        posKitchen: 'Kitchen',
        posCashier: 'Cashier',
        posManager: 'Manager',
        posCleaner: 'Cleaner',
        allStatus: 'All Status',
        statusActive: 'Active',
        statusOnLeave: 'On Leave',
        statusResigned: 'Resigned',
        statusPresent: 'Present',
        statusLate: 'Late',
        statusAbsent: 'Absent',
        statusLeave: 'Leave',
        statusPending: 'Pending',
        statusApproved: 'Approved',
        statusRejected: 'Rejected',
        addEmployee: '+ Add Employee',
        addShift: '+ Add Shift',
        markAttendance: '+ Mark Attendance',
        newLeaveRequest: '+ New Leave Request',
        recordSalary: '+ Record Salary',
        empNoResults: 'No employees found',
        schNoShifts: 'No shifts scheduled for this month',
        attNoRecords: 'No attendance records for this date',
        leaveNoRequests: 'No leave requests found',
        salaryNoRecords: 'No salary records for this month',
        addEmployeeTitle: 'Add Employee',
        editEmployee: 'Edit Employee',
        addShiftTitle: 'Add Shift',
        editShift: 'Edit Shift',
        markAttendanceTitle: 'Mark Attendance',
        editAttendance: 'Edit Attendance',
        leaveRequestTitle: 'Leave Request',
        editLeaveRequest: 'Edit Leave Request',
        recordSalaryTitle: 'Record Salary',
        editSalary: 'Edit Salary',
        empDetailsTitle: 'Employee Details',
        labelFullName: 'Full Name *',
        labelEmployeeId: 'Employee ID',
        labelPosition: 'Position *',
        selectPosition: 'Select Position',
        labelPhone: 'Phone Number',
        labelMonthlySalary: 'Monthly Salary (IQD) *',
        labelHireDate: 'Hire Date',
        labelStatus: 'Status',
        labelPhotoUrl: 'Profile Photo URL',
        labelNotes: 'Notes',
        labelEmployee: 'Employee *',
        labelDate: 'Date *',
        labelShiftType: 'Shift Type *',
        labelStartTime: 'Start Time *',
        labelEndTime: 'End Time *',
        labelWorkDays: 'Work Days',
        labelDaysOff: 'Days Off',
        labelCheckIn: 'Check In',
        labelCheckOut: 'Check Out',
        totalWorkedHours: 'Total Worked Hours',
        labelLeaveType: 'Leave Type *',
        labelStartDate: 'Start Date *',
        labelEndDate: 'End Date *',
        labelReason: 'Reason',
        labelMonth: 'Month *',
        labelBaseSalary: 'Base Salary (IQD) *',
        labelBonus: 'Bonus (IQD)',
        labelDeduction: 'Deduction (IQD)',
        labelAdvance: 'Advance Payment (IQD)',
        labelFinalCost: 'Final Cost',
        labelSalary: 'Salary',
        labelCreated: 'Created',
        labelLeavingDate: 'Leaving Date',
        cancel: 'Cancel',
        save: 'Save',
        close: 'Close',
        edit: 'Edit',
        saveEmployee: 'Save Employee',
        saveShift: 'Save Shift',
        saveRequest: 'Save Request',
        saveSalary: 'Save Salary',
        enterFullName: 'Enter full name',
        enterSalary: '0',
        enterPhotoUrl: 'https://... (optional)',
        enterNotes: 'Any additional notes...',
        daysOffExample: 'e.g. Friday, Saturday',
        enterBaseSalary: '0',
        enterBonus: '0',
        enterDeduction: '0',
        enterAdvance: '0',
        searchLeaves: 'Search leaves...',
        fillRequiredFields: 'Please fill required fields.',
        fillDateEmployee: 'Please fill date and employee.',
        fillAllRequired: 'Please fill all required fields.',
        markAsResigned: 'Do you want to mark this employee as resigned?',
        deleteRecord: 'Are you sure you want to delete this record?',
        noSalaryRecords: 'No salary records',
        selectEmployee: 'Select employee',
        allEmployees: 'All Employees',
        allShifts: 'All Shifts',
        shiftMorning: 'Morning (08:00 - 16:00)',
        shiftEvening: 'Evening (16:00 - 00:00)',
        shiftNight: 'Night (00:00 - 08:00)',
        shiftCustom: 'Custom',
        enterLeaveReason: 'Reason for leave...',
        fillLeaveFields: 'Please fill employee, start date and end date.',
        deleteShiftConfirm: 'Are you sure you want to delete this shift?',
        deleteAttendanceConfirm: 'Are you sure you want to delete this attendance record?',
        deleteLeaveConfirm: 'Are you sure you want to delete this leave request?',
        deleteSalaryConfirm: 'Are you sure you want to delete this salary record?',
        resign: 'Resign',
        none: 'None',
        leaveVacation: 'Vacation Leave',
        leaveSick: 'Sick Leave',
        leaveEmergency: 'Emergency Leave',
        leaveWeeklyOff: 'Weekly Off',
        autoGenerated: 'Auto-generated',
        phonePlaceholder: '+964 ...',
        serviceItems: 'Service Items',
        expenses: 'Expenses',
        reservations: 'Reservations',
        feedback: 'Feedback',
        inventory: 'Inventory',
        backToPOS: 'Back to POS',
        daySunday: 'Sunday',
        dayMonday: 'Monday',
        dayTuesday: 'Tuesday',
        dayWednesday: 'Wednesday',
        dayThursday: 'Thursday',
        dayFriday: 'Friday',
        daySaturday: 'Saturday',
        unknown: 'Unknown',
        noReason: 'No reason',
        hoursSuffix: 'hrs',
        loadingStaff: 'Loading Staff Management...',
        errorLoadingStaff: 'Error loading staff module',
        errorStaffContent: 'Error: staff content not found',
        currencyIQD: 'IQD',
        timeAm: 'AM',
        timePm: 'PM',
        dailyPrefix: 'Daily',
    }
};

/* ========================================
   State
   ======================================== */

let cachedMenuItems = [];
let _activeCategory = null;
let _renderSerial = 0;
let _currentDetailItem = null;

/* ========================================
   Menu Loading
   ======================================== */

async function loadMenuItems() {
    if (loadMenuItems._inProgress) return;
    loadMenuItems._inProgress = true;

    const container = document.getElementById('menuGrid');
    const lang = localStorage.getItem('selectedLang') || 'ku';
    const strings = i18n[lang] || i18n.en;
    if (!container) return;

    container.innerHTML = `<div class="loading-menu">${strings.loadingMenu}</div>`;

    try {
        let items = [];

        try {
            const localItems = await OfflineDB.getAll('menuItems');
            if (localItems && localItems.length > 0) {
                items = localItems.filter(i => i.category !== 'Water');
                console.log('[OfflineDB] Loaded from cache:', items.length, 'items');
            }
        } catch (e) {
            console.warn('[OfflineDB] Failed to read from IndexedDB:', e);
        }

        if (items.length > 0) {
            cachedMenuItems = items;
            renderCategories(items);
        }

        if (window.db) {
            try {
                const snapshot = await window.db.collection('menuItems').get();
                const firebaseItems = [];
                snapshot.forEach(doc => {
                    const data = { id: doc.id, ...doc.data(), _fromFirebase: true };
                    if (data.category !== 'Water') firebaseItems.push(data);
                });

                if (firebaseItems.length > 0) {
                    await OfflineDB.save('menuItems', firebaseItems);
                    cachedMenuItems = firebaseItems;
                    console.log('[Firebase] Synced', firebaseItems.length, 'items to IndexedDB');

                    renderCategories(firebaseItems);
                }
            } catch (firebaseError) {
                console.warn('[Firebase] Sync failed, using cached data:', firebaseError.message);
            }
        }

        if (cachedMenuItems.length === 0) {
            container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">☕</div><p>${strings.noItems}</p></div>`;
            renderCategories([]);
            return;
        }

        if (loadMenuItems._unsubscribe) loadMenuItems._unsubscribe();

        if (window.db) {
            loadMenuItems._unsubscribe = window.db.collection('menuItems').onSnapshot(
                liveSnap => {
                    console.log('[realtime] Menu items updated:', liveSnap.docChanges().length, 'changes');
                    const liveItems = [];
                    liveSnap.forEach(doc => {
                        const data = { id: doc.id, ...doc.data(), _fromFirebase: true };
                        if (data.category !== 'Water') liveItems.push(data);
                    });
                    OfflineDB.save('menuItems', liveItems);
                    cachedMenuItems = liveItems;
                    renderCategories(liveItems);
                    if (liveItems.length > 0 && _activeCategory === '__all__') {
                        renderMenuItems(liveItems);
                        renderMenuCardsWithFeatures();
                    } else if (liveItems.length > 0 && _activeCategory) {
                        var filtered = liveItems.filter(i => i.category === _activeCategory);
                        renderMenuItems(filtered);
                        renderMenuCardsWithFeatures();
                    } else if (liveItems.length > 0) {
                        const grid = document.getElementById('menuGrid');
                        if (grid) grid.innerHTML = '';
                    }
                    console.log('[realtime] Menu re-rendered with', liveItems.length, 'items');
                },
                err => console.warn('[realtime] error:', err.message)
            );
        }

    } catch (error) {
        console.error('Error loading menu:', error);
        container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>${strings.errorLoadingMenu}</p><p style="font-size:0.8rem;margin-top:8px">${error.message}</p></div>`;
        renderCategories([]);
    } finally {
        loadMenuItems._inProgress = false;
    }
}

window.addEventListener('unload', function () {
    if (loadMenuItems._unsubscribe) loadMenuItems._unsubscribe();
});

function renderCategories(items) {
      const scroll = document.getElementById('categoryScroll');
      if (!scroll) return;

      const lang = localStorage.getItem('selectedLang') || 'ku';
      const strings = i18n[lang] || i18n.en;

      const categoryIcons = {
          'Coffee': '<img class="cat-icon" src="https://cdn-icons-png.flaticon.com/128/924/924514.png" alt="Coffee">',
          'Tea': '<img class="cat-icon" src="https://cdn-icons-png.flaticon.com/128/1223/1223749.png" alt="Tea">',
          'Cold Drinks': '<img class="cat-icon" src="https://cdn-icons-png.flaticon.com/128/1113/1113278.png" alt="Cold Drinks">',
          'Dessert': '<img class="cat-icon" src="https://cdn-icons-png.flaticon.com/128/8346/8346809.png" alt="Dessert">',
          'Shisha': '<img class="cat-icon" src="https://cdn-icons-png.flaticon.com/128/10170/10170651.png" alt="Shisha">',
          'Special Drinks': '<img class="cat-icon" src="https://cdn-icons-png.flaticon.com/128/5473/5473500.png" alt="Special Drinks">',
      };

      var foundCategories = new Set();
      items.forEach(function (i) { if (i.category && i.category !== 'Water') foundCategories.add(i.category); });

      if (window.db) {
          if (renderCategories._catUnsub) renderCategories._catUnsub();
          renderCategories._catUnsub = db.collection('categories').orderBy('name').onSnapshot(function (snap) {
              console.log('[realtime] Categories updated:', snap.docChanges().length, 'changes');
              var catMap = {};
              var validCategories = new Set();
              snap.forEach(function (doc) {
                  var cat = doc.data();
                  var catName = cat.name_en || cat.name;
                  catMap[catName] = cat;
                  validCategories.add(catName);
              });
              var ordered = [];
              snap.forEach(function (doc) {
                  var cat = doc.data();
                  ordered.push(cat);
              });
              OfflineDB.save('categories', ordered);
              renderCategoryButtons(ordered, categoryIcons, strings, items, catMap);
              console.log('[realtime] Categories re-rendered with', ordered.length, 'categories');
          }, function (err) {
              console.warn('[realtime] Categories error:', err.message);
              OfflineDB.getAll('categories').then(function(localCats) {
                  if (localCats && localCats.length > 0) {
                      var catMap = {};
                      localCats.forEach(function(c) { catMap[c.name_en || c.name] = c; });
                      renderCategoryButtons(localCats, categoryIcons, strings, items, catMap);
                  } else {
                      renderCategoryButtons([], categoryIcons, strings, items, {});
                  }
              }).catch(function() {
                  renderCategoryButtons([], categoryIcons, strings, items, {});
              });
          });
      } else {
          OfflineDB.getAll('categories').then(function(localCats) {
              if (localCats && localCats.length > 0) {
                  var catMap = {};
                  localCats.forEach(function(c) { catMap[c.name_en || c.name] = c; });
                  renderCategoryButtons(localCats, categoryIcons, strings, items, catMap);
              } else {
                  renderCategoryButtons([], categoryIcons, strings, items, {});
              }
          }).catch(function() {
              renderCategoryButtons([], categoryIcons, strings, items, {});
          });
      }
  }

 function renderCategoryButtons(ordered, categoryIcons, strings, items, catMap) {
     var scroll = document.getElementById('categoryScroll');
     if (!scroll) return;
     var lang = localStorage.getItem('selectedLang') || 'ku';

     // Default to the "All" tab on first render
     if (!_activeCategory) _activeCategory = '__all__';

     var html = '';

     // "All" button (shown first -> rightmost in RTL), active by default
     var allActive = _activeCategory === '__all__';
     var allIcon = '<svg class="cat-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
     html += '<button class="category-btn' + (allActive ? ' active' : '') + '" data-category="__all__">' + allIcon + '<span class="cat-label">' + (strings.all || 'All') + '</span></button>';

     ordered.forEach(cat => {
         // cat is now a category object, not a string
         var catData = cat;
         var catName = catData['name_' + lang] || catData.name_en || catData.name || '—';
         var catKey = catData.name_en || catData.name;
         var key = catKey.replace(/\s+/g, '');
         key = key.charAt(0).toLowerCase() + key.slice(1);
         var label = strings[key] || catName;
         // Use category image if available, otherwise fallback to hardcoded icons or item images
         var icon = '';
         if (catData.image) {
             icon = '<img class="cat-icon" src="' + catData.image + '" alt="' + catKey + '">';
         } else if (categoryIcons[catKey]) {
             icon = categoryIcons[catKey];
         } else {
             var itemWithCat = items.find(function (i) { return i.category === catKey; });
             if (itemWithCat && itemWithCat.image) {
                 icon = '<img class="cat-icon" src="' + itemWithCat.image + '" alt="' + catKey + '">';
             } else {
                 icon = '<svg class="cat-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/></svg>';
             }
         }
         html += '<button class="category-btn' + (_activeCategory === catKey ? ' active' : '') + '" data-category="' + catKey + '">' + icon + '<span class="cat-label">' + label + '</span></button>';
     });
     scroll.innerHTML = html;
     scroll.querySelectorAll('.category-btn').forEach(btn => {
         btn.addEventListener('click', () => {
             const cat = btn.getAttribute('data-category');
             switchCategory(cat);
         });
     });

     // With "All" active, show every item by default
     if (_activeCategory === '__all__') {
         document.body.classList.add('category-selected');
         renderMenuItems(items);
         renderMenuCardsWithFeatures();
     }
 }

function switchCategory(category) {
    // "All" tab: always show every item (no toggle-off)
    if (category === '__all__') {
        _activeCategory = '__all__';
        document.body.classList.add('category-selected');

        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-category') === '__all__');
        });

        const grid = document.getElementById('menuGrid');
        if (!grid) return;

        grid.classList.add('category-switching');
        setTimeout(() => {
            renderMenuItems(cachedMenuItems);
            renderMenuCardsWithFeatures();
            grid.classList.remove('category-switching');
        }, 200);
        return;
    }

    // Toggle: if clicking the same category, hide all items
    if (_activeCategory === category) {
        _activeCategory = null;
        document.body.classList.remove('category-selected');
        
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        const grid = document.getElementById('menuGrid');
        if (!grid) return;

        grid.classList.add('category-switching');

        setTimeout(() => {
            renderMenuItems([], true); // Hide all items without empty state
            renderMenuCardsWithFeatures();
            grid.classList.remove('category-switching');
        }, 200);
        return;
    }

    _activeCategory = category;
    document.body.classList.add('category-selected');

    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-category') === category);
    });

    const grid = document.getElementById('menuGrid');
    if (!grid) return;

    grid.classList.add('category-switching');

    setTimeout(() => {
        const items = cachedMenuItems.filter(i => i.category === category);
        renderMenuItems(items);
        renderMenuCardsWithFeatures();
        grid.classList.remove('category-switching');
    }, 200);
}

/* ========================================
   Menu Items Rendering
   ======================================== */

function renderMenuItems(items, hideEmptyState = false) {
    const container = document.getElementById('menuGrid');
    if (!container) return;

    _renderSerial++;
    const serial = _renderSerial;
    const lang = localStorage.getItem('selectedLang') || 'ku';
    const strings = i18n[lang] || i18n.en;

    container.innerHTML = '';

    if (!items || items.length === 0) {
        if (!hideEmptyState) {
            container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">☕</div><p>${strings.noCategoryItems}</p></div>`;
        }
        return;
    }

    const availableItems = items.filter(item => item.available !== false);

    availableItems.forEach(item => {
        const name = item[`name_${lang}`] || item.name_en || item.name_ar || item.name_ku || 'Unnamed Item';
        const description = item[`description_${lang}`] || item.description_en || item.description_ar || item.description_ku || '';
        const fallbackImage = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27300%27%3E%3Crect fill=%231a1a1a width=%27400%27 height=%27300%27/%3E%3Ctext x=%2750%25%27 y=%2750%25%27 font-size=%2740%27 text-anchor=%27middle%27 dy=%27.3em%27 fill=%23D4AF37%27%3E%E2%98%95%3C/text%3E%3C/svg%3E';
        const imageUrl = normalizeImageUrl(item.image) || fallbackImage;

        const card = document.createElement('div');
        card.className = 'menu-card';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('data-item-id', item.id);
        card.innerHTML = `
            <div class="menu-card-img-wrapper">
                <img src="${imageUrl}" alt="${name}" class="menu-card-img" loading="lazy"
                     onerror="this.onerror=null;this.src='${fallbackImage}';">
                <div class="menu-card-badge">${strings[item.category.replace(/\s+/g, '').charAt(0).toLowerCase() + item.category.replace(/\s+/g, '').slice(1)] || item.category || ''}</div>

            </div>
            <div class="menu-card-body">
                <h2 class="menu-card-title">${name}</h2>
                ${description ? `<p class="menu-card-desc">${description}</p>` : '<p class="menu-card-desc" style="opacity:0">—</p>'}
                    <div class="menu-card-footer">
                        <div class="price-tag">
                        ${item.price ? item.price.toLocaleString() : '0'}
                        <span class="price-currency">IQD</span>
                    </div>
                    <span class="card-view-hint">→ ${strings.viewDetails}</span>
                </div>
            </div>
        `;

        // Open detail on click
        const openDetail = () => openProductDetail(item);
        card.addEventListener('click', openDetail);
        card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(); } });

        container.appendChild(card);
    });
}

function renderStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalf = rating % 1 >= 0.5;
    let stars = '';
    for (let i = 0; i < 5; i++) {
        if (i < fullStars) {
            stars += '⭐';
        } else if (i === fullStars && hasHalf) {
            stars += '⭐';
        } else {
            stars += '☆';
        }
    }
    return stars;
}



/* ========================================
   Product Detail Modal
   ======================================== */

function openProductDetail(item) {
    _currentDetailItem = item;
    const lang = localStorage.getItem('selectedLang') || 'ku';
    const name = item[`name_${lang}`] || item.name_en || item.name_ar || item.name_ku || 'Unnamed Item';
    const description = item[`description_${lang}`] || item.description_en || item.description_ar || item.description_ku || '';
    const fallbackImage = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27300%27%3E%3Crect fill=%231a1a1a width=%27400%27 height=%27300%27/%3E%3Ctext x=%2750%25%27 y=%2750%25%27 font-size=%2740%27 text-anchor=%27middle%27 dy=%27.3em%27 fill=%23D4AF37%27%3E%E2%98%95%3C/text%3E%3C/svg%3E';
    const imageUrl = normalizeImageUrl(item.image) || fallbackImage;

    // Populate detail panel
    const imgEl = document.getElementById('detailImage');
    if (imgEl) imgEl.src = imageUrl;

    const catEl = document.getElementById('detailCategory');
    if (catEl) catEl.textContent = item.category || '';

    const titleEl = document.getElementById('detailTitle');
    if (titleEl) titleEl.textContent = name;

    const descEl = document.getElementById('detailDesc');
    if (descEl) descEl.textContent = description;

    const priceEl = document.getElementById('detailPrice');
    if (priceEl) priceEl.textContent = item.price ? item.price.toLocaleString() : '0';

    // Video button
    const videoBtn = document.getElementById('videoPlayBtn');
    if (videoBtn) {
        if (item.video) {
            videoBtn.style.display = 'flex';
            videoBtn.onclick = () => openVideoModal(item.video);
        } else {
            videoBtn.style.display = 'none';
        }
    }

    // Show overlay
    const overlay = document.getElementById('detailOverlay');
    if (overlay) {
        overlay.classList.add('open');
        document.body.classList.add('detail-open');
    }
}

function closeProductDetail() {
    const overlay = document.getElementById('detailOverlay');
    if (overlay) {
        overlay.classList.remove('open');
        document.body.classList.remove('detail-open');
    }
    _currentDetailItem = null;
}

/* ========================================
   Video Modal
   ======================================== */

function openVideoModal(videoUrl) {
    const overlay = document.getElementById('videoOverlay');
    const videoEl = document.getElementById('detailVideo');
    if (!overlay || !videoEl) return;

    videoEl.src = videoEl.src = videoUrl;
    videoEl.play().catch(() => {});
    overlay.classList.add('open');
}

function closeVideoModal() {
    const overlay = document.getElementById('videoOverlay');
    const videoEl = document.getElementById('detailVideo');
    if (overlay) overlay.classList.remove('open');
    if (videoEl) {
        videoEl.pause();
        videoEl.src = '';
    }
}

/* ========================================
   Event Wiring (menu page)
   ======================================== */

function setupEventListeners() {
     // Detail close
     const detailBackdrop = document.getElementById('detailBackdrop');
     const detailClose = document.getElementById('detailClose');
     if (detailBackdrop) detailBackdrop.addEventListener('click', closeProductDetail);
     if (detailClose) detailClose.addEventListener('click', closeProductDetail);

     // Video close
     const videoOverlay = document.getElementById('videoOverlay');
     const videoClose = document.getElementById('videoClose');
     if (videoOverlay) videoOverlay.addEventListener('click', function (e) { if (e.target === this) closeVideoModal(); });
     if (videoClose) videoClose.addEventListener('click', closeVideoModal);

     // Escape key
     document.addEventListener('keydown', function (e) {
         if (e.key === 'Escape') {
             const videoOverlay = document.getElementById('videoOverlay');
             if (videoOverlay && videoOverlay.classList.contains('open')) {
                 closeVideoModal();
             } else {
                 closeProductDetail();
             }
         }
     });

     registerServiceWorker();
 }

 if (document.readyState === 'loading') {
     document.addEventListener('DOMContentLoaded', setupEventListeners);
 } else {
     setupEventListeners();
 }

/* ========================================
   Language
   ======================================== */

function setActiveLanguage(lang) {
    localStorage.setItem('selectedLang', lang);

    if (window.location.pathname.includes('menu.html')) {
        const url = new URL(window.location);
        url.searchParams.set('lang', lang);
        window.history.pushState({ path: url.href }, '', url.href);
    }

    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });

    document.documentElement.dir = (lang === 'ar' || lang === 'ku') ? 'rtl' : 'ltr';
}

function applyLanguageUI(lang) {
    var strings = i18n[lang] || i18n.en;
    document.title = strings.pageTitle;

    document.querySelectorAll('[data-i18n]').forEach(function (element) {
        var key = element.getAttribute('data-i18n');
        if (strings[key]) element.textContent = strings[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (element) {
        var key = element.getAttribute('data-i18n-placeholder');
        if (strings[key]) element.placeholder = strings[key];
    });

    if (window.location.pathname.includes('admin.html')) {
        updateAdminPanelText(strings);
        var activeSection = document.querySelector('.admin-nav-btn.active');
        if (activeSection) {
            var section = activeSection.getAttribute('data-section');
            loadAdminSection(section);
        }
    }

    if (cachedMenuItems.length > 0) {
        renderCategories(cachedMenuItems);
        if (_activeCategory === '__all__') {
            renderMenuItems(cachedMenuItems);
            renderMenuCardsWithFeatures();
        } else if (_activeCategory && _activeCategory !== null) {
            renderMenuItems(cachedMenuItems.filter(function (i) { return i.category === _activeCategory; }));
            renderMenuCardsWithFeatures();
        }
    }

    if (_currentDetailItem) {
        openProductDetail(_currentDetailItem);
    }

    if (window.refreshStaffUI) refreshStaffUI();
}

function updateAdminPanelText(strings) {
    var navMap = {
        dashboard: strings.dashboard,
        items: strings.manageItems,
        categories: strings.manageCategories,
        reports: strings.reports,
        cashier: strings.cashier,
        settings: strings.settings,
        logout: strings.logout
    };
    var activeBtn = document.querySelector('.admin-nav-btn.active');
    var adminHeader = document.querySelector('.admin-header h1');
    if (adminHeader && activeBtn) {
        var activeSection = activeBtn.getAttribute('data-section');
        if (navMap[activeSection]) adminHeader.textContent = navMap[activeSection];
    }
    document.querySelectorAll('.admin-nav-btn').forEach(function (item) {
        var section = item.getAttribute('data-section');
        if (navMap[section]) {
            var label = item.querySelector('span:last-child');
            if (label) label.textContent = navMap[section];
        }
    });
}

function setupLanguageButtons() {
    document.querySelectorAll('.lang-btn').forEach(button => {
        button.addEventListener('click', () => {
            const lang = button.getAttribute('data-lang');
            setActiveLanguage(lang);
            applyLanguageUI(lang);
        });
    });
}

/* ========================================
   Theme
   ======================================== */

function setupThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    const adminThemeToggle = document.getElementById('adminThemeToggle');

    const savedTheme = localStorage.getItem('theme') || 'dark';

    if (savedTheme === 'light') {
        document.body.classList.add('light-mode');
    } else {
        document.body.classList.remove('light-mode');
    }

    const handleToggle = () => {
        const isLight = document.body.classList.toggle('light-mode');
        const newTheme = isLight ? 'light' : 'dark';
        localStorage.setItem('theme', newTheme);
    };

    if (themeToggle) themeToggle.addEventListener('click', handleToggle);
    if (adminThemeToggle) adminThemeToggle.addEventListener('click', handleToggle);
}

/* ========================================
    Menu Features: Favorites & Ratings
    ======================================== */

var MENU_FEATURES = {
    getFavorites() {
        try { return JSON.parse(localStorage.getItem('menu_favorites') || '[]'); } catch(e) { return []; }
    },

    toggleFav(id) {
        var favs = this.getFavorites();
        var idx = favs.indexOf(id);
        if (idx > -1) { favs.splice(idx, 1); } else { favs.push(id); }
        localStorage.setItem('menu_favorites', JSON.stringify(favs));
        return idx === -1;
    },

    isFav(id) { return this.getFavorites().indexOf(id) > -1; },

    getRating(itemId) {
        try { var r = JSON.parse(localStorage.getItem('menu_ratings') || '{}'); return r[itemId] || 0; } catch(e) { return 0; }
    },

    setRating(itemId, stars) {
        try { var r = JSON.parse(localStorage.getItem('menu_ratings') || '{}'); r[itemId] = stars; localStorage.setItem('menu_ratings', JSON.stringify(r)); } catch(e) {}
    }
};

function renderMenuCardsWithFeatures() {
    var cards = document.querySelectorAll('.menu-card');
    cards.forEach(function(card) {
        var imgWrapper = card.querySelector('.menu-card-img-wrapper');
        if (!imgWrapper || card.querySelector('.menu-card-actions')) return;

        var actions = document.createElement('div');
        actions.className = 'menu-card-actions';

        var itemId = card.getAttribute('data-item-id') || '';

        var favBtn = document.createElement('button');
        favBtn.className = 'menu-fav-btn';
        favBtn.innerHTML = '<svg class="fav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
        if (itemId && MENU_FEATURES.isFav(itemId)) {
            favBtn.innerHTML = '<svg class="fav-icon fav-filled" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
            favBtn.classList.add('active');
        }
        favBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            if (itemId) {
                var added = MENU_FEATURES.toggleFav(itemId);
                if (added) {
                    this.innerHTML = '<svg class="fav-icon fav-filled" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
                } else {
                    this.innerHTML = '<svg class="fav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
                }
                this.classList.toggle('active', added);
            }
        });

        var rating = itemId ? MENU_FEATURES.getRating(itemId) : 0;
        var ratingHtml = '<div class="menu-rating" data-item-id="' + itemId + '">';
        for (var s = 1; s <= 5; s++) {
            ratingHtml += '<span class="star' + (s <= rating ? ' active' : '') + '" data-stars="' + s + '">★</span>';
        }
        ratingHtml += '</div>';

        actions.innerHTML = ratingHtml;
        actions.insertBefore(favBtn, actions.firstChild);
        imgWrapper.appendChild(actions);

        var starContainer = actions.querySelector('.menu-rating');
        if (starContainer) {
            starContainer.querySelectorAll('.star').forEach(function(star) {
                star.addEventListener('click', function(e) {
                    e.stopPropagation();
                    var sid = starContainer.getAttribute('data-item-id');
                    var stars = parseInt(star.getAttribute('data-stars'));
                    if (sid) {
                        MENU_FEATURES.setRating(sid, stars);
                        starContainer.querySelectorAll('.star').forEach(function(st, idx) {
                            st.classList.toggle('active', idx < stars);
                        });
                    }
                });
            });
        }
    });
}

/* ========================================
   PWA Service Worker Registration
   ======================================== */

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').then(function(registration) {
            registration.update();
            if (registration.waiting) {
                registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
        }).catch(function() {});
    }
}

/* ========================================
   Utilities
   ======================================== */

function normalizeImageUrl(url) {
    if (!url) return null;
    try {
        new URL(url);
        return url;
    } catch (e) {
        return null;
    }
}

/* ========================================
   Cafe Settings (shared: menu + admin)
   ======================================== */

// Keys stored under Firestore doc: settings/cafe
var CAFE_SETTING_KEYS = [
    'cafeName',
    'whatsappPhone',
    'cafeLocationUrl',
    'cafeLocationLabel',
    'cafeOpenTime',
    'cafeCloseTime',
    'cafeInstagram',
    'cafeTiktok',
    'cafeSnapchat'
];

// Convert Latin digits to Kurdish/Arabic digits for display
function toLocaleDigits(value, lang) {
    var str = String(value == null ? '' : value);
    if (lang === 'ku' || lang === 'ar') {
        var arabicDigits = '٠١٢٣٤٥٦٧٨٩';
        return str.replace(/[0-9]/g, function (d) { return arabicDigits.charAt(+d); });
    }
    return str;
}

// Interpret an AM/PM period marker in any supported language.
// Returns true (PM), false (AM), or null (unknown)
function parseCafePeriodToPm(text) {
    if (text == null) return null;
    var t = String(text).toLowerCase().replace(/[\u200e\u200f]/g, '').trim();
    if (!t) return null;
    var pmMarkers = ['دوای نیوەڕۆ', 'نیوەڕۆ', 'ئێوارە', 'شەو', 'مساءً', 'مساء', 'عصراً', 'عصرا', 'pm', 'p.m', 'p', 'م'];
    var amMarkers = ['بەیانی', 'بەیانى', 'صباحاً', 'صباحا', 'صباح', 'am', 'a.m', 'a', 'ص'];
    for (var i = 0; i < pmMarkers.length; i++) { if (t.indexOf(pmMarkers[i]) !== -1) return true; }
    for (var j = 0; j < amMarkers.length; j++) { if (t.indexOf(amMarkers[j]) !== -1) return false; }
    return null;
}

// Normalize any time input to canonical 24h "HH:MM"
function normalizeCafeTimeValue(value, fallback) {
    fallback = fallback || '14:00';
    var raw = (value == null ? '' : String(value)).trim();
    if (!raw) return fallback;
    var normalizedRaw = raw
        .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
        .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
        .replace(/[\u200e\u200f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    var matchPeriod = normalizedRaw.match(/^(\d{1,2})(?::(\d{2}))?\s*(.+)$/);
    if (matchPeriod) {
        var hourPart = parseInt(matchPeriod[1], 10);
        var minutePart = parseInt(matchPeriod[2] || '0', 10);
        var isPm = parseCafePeriodToPm(matchPeriod[3]);
        if (isPm !== null && !isNaN(hourPart) && hourPart >= 1 && hourPart <= 12 && !isNaN(minutePart) && minutePart >= 0 && minutePart <= 59) {
            var hour24Period = hourPart % 12;
            if (isPm) hour24Period += 12;
            return String(hour24Period).padStart(2, '0') + ':' + String(minutePart).padStart(2, '0');
        }
    }

    var match12 = normalizedRaw.match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp](?:[Mm])?|[صم])$/);
    if (match12) {
        var hour12 = parseInt(match12[1], 10);
        var minute12 = parseInt(match12[2] || '0', 10);
        var marker = String(match12[3] || '').toLowerCase();
        var isPmMarker = marker.indexOf('p') === 0 || marker === 'م';
        if (!isNaN(hour12) && hour12 >= 1 && hour12 <= 12 && !isNaN(minute12) && minute12 >= 0 && minute12 <= 59) {
            var hour24 = hour12 % 12;
            if (isPmMarker) hour24 += 12;
            return String(hour24).padStart(2, '0') + ':' + String(minute12).padStart(2, '0');
        }
    }

    var match = normalizedRaw.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) {
        var hourOnly = parseInt(normalizedRaw, 10);
        if (!isNaN(hourOnly) && hourOnly >= 0 && hourOnly <= 23) {
            return String(hourOnly).padStart(2, '0') + ':00';
        }
        return fallback;
    }

    var hour = parseInt(match[1], 10);
    var minute = parseInt(match[2], 10);
    if (isNaN(hour) || hour < 0 || hour > 23 || isNaN(minute) || minute < 0 || minute > 59) {
        return fallback;
    }
    return String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
}

// Format a stored 24h time into 12-hour AM/PM with localized digits + labels
function formatCafeTimeForDisplay(timeStr, lang) {
    var normalized = normalizeCafeTimeValue(timeStr, '14:00');
    var parts = normalized.split(':');
    var hour24 = parseInt(parts[0], 10);
    var minute = parseInt(parts[1], 10);
    var strings = i18n[lang] || i18n.en;
    var hour12 = hour24 % 12 || 12;
    var minuteStr = String(minute).padStart(2, '0');
    var isPm = hour24 >= 12;

    if (lang === 'ku' || lang === 'ar') {
        var clock = toLocaleDigits(hour12, lang) + ':' + toLocaleDigits(minuteStr, lang);
        var period = isPm ? (strings.timePm || 'PM') : (strings.timeAm || 'AM');
        return clock + ' ' + period;
    }

    return hour12 + ':' + minuteStr + ' ' + (isPm ? 'PM' : 'AM');
}

// Build a full "Daily: open — close" string for the menu info panel
function formatCafeHoursRange(openTime, closeTime, lang) {
    var strings = i18n[lang] || i18n.en;
    var prefix = strings.dailyPrefix || 'Daily';
    var open = formatCafeTimeForDisplay(openTime, lang);
    var close = formatCafeTimeForDisplay(closeTime, lang);
    return prefix + ': ' + open + ' — ' + close;
}

// Clean any phone input to WhatsApp/tel "964..." digits
function normalizeWhatsAppPhone(phone) {
    var raw = String(phone == null ? '' : phone);
    raw = raw
        .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
        .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
    var digits = raw.replace(/[^\d]/g, '');
    if (!digits) return '';
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.indexOf('964') === 0) {
        return digits;
    }
    if (digits.charAt(0) === '0') {
        return '964' + digits.slice(1);
    }
    if (digits.length >= 9 && digits.length <= 10) {
        return '964' + digits;
    }
    return digits;
}

// Expose helpers globally so menu-features.js and admin.js can reuse them
window.i18n = i18n;
window.CAFE_SETTING_KEYS = CAFE_SETTING_KEYS;
window.toLocaleDigits = toLocaleDigits;
window.parseCafePeriodToPm = parseCafePeriodToPm;
window.normalizeCafeTimeValue = normalizeCafeTimeValue;
window.formatCafeTimeForDisplay = formatCafeTimeForDisplay;
window.formatCafeHoursRange = formatCafeHoursRange;
window.normalizeWhatsAppPhone = normalizeWhatsAppPhone;
