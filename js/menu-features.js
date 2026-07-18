// menu-features.js — Customer-facing menu features
// Search, Reservations, Evaluation, Info, and Favorites

(function () {
    'use strict';

    // Language translations
    var i18n = {
        ku: {
            searchPlaceholder: 'گەڕان لە مێنۆدا...',
            search: 'گەڕان',
            reservationBtn: 'حێجز',
            evaluation: 'هەڵسەنگاندن',
            info: 'زانیاری',
            getTable: 'مێز حێجز بکە',
            reservationSubtitle: 'ئێمە دڵنیاین هەموو شتێک ئامادەیە بۆ ئێوە',
            yourName: 'ناوی ئێوە',
            yourPhone: 'تەلەفۆنی ئێوە',
            howMany: 'چەند کەس؟',
            date: 'بەروار',
            time: 'کات',
            specialRequest: 'داواکاریی تایبەت',
            cancel: 'پاشگەزبوونەوە',
            bookTable: 'ناردن',
            evaluationTitle: 'هەڵسەنگاندنی ئێوە گرنگە',
            evaluationSubtitle: 'یارمەتیمان بدە بۆ باشترکردن ئەزموونەکەمان',
            generalEvaluation: 'هەڵسەنگاندنی گشتی',
            foodRating: 'خواردن',
            serviceRating: 'خزمەتگوزاری',
            atmosphereRating: 'جەوی کافتریا (Atmosphere)',
            priceRating: 'نرخ',
            comment: 'لێدوان (ئارەزوومەندانە)',
            commentAbout: 'لێدوان دەربارەی',
            food: 'خواردن',
            service: 'خزمەتگوزاری',
            atmosphere: 'جەوی کافتریا',
            price: 'نرخ',
            other: 'هەر شتێکی تر',
            submitEvaluation: 'ناردنی هەڵسەنگاندن',
            aliCoffee: 'عالی کافی',
            openNow: 'ئێستا کراوەیە',
            cafeInfo: 'زانیاری کافتریا',
            parking: 'شوێنی پارکینگ هەیە',
            smokingArea: 'شوێنی جگەرەکێش',
            specialCoffee: 'قاوەی تایبەت',
            contact: 'پەیوەندی',
            location: 'شوێن',
            openingHours: 'کاتی کردنەوە',
            dailyHours: 'ڕۆژانە: 8:00 بەیانی - 2:00 شەو',
            generalRating: 'هەڵسەنگاندنی گشتی',
            shareMenu: 'هاوبەشکردنی مێنۆ'
        },
        ar: {
            searchPlaceholder: 'البحث في القائمة...',
            search: 'بحث',
            reservationBtn: 'حجز',
            evaluation: 'تقييم',
            info: 'معلومات',
            getTable: 'احجز طاولة',
            reservationSubtitle: 'نحن متأكدون أن كل شيء جاهز لكم',
            yourName: 'اسمك',
            yourPhone: 'رقم هاتفك',
            howMany: 'كم شخص؟',
            date: 'التاريخ',
            time: 'الوقت',
            specialRequest: 'طلب خاص',
            cancel: 'إلغاء',
            bookTable: 'حجز الطاولة',
            evaluationTitle: 'تقييمك مهم',
            evaluationSubtitle: 'ساعدنا في تحسين تجربتنا',
            generalEvaluation: 'التقييم العام',
            foodRating: 'الطعام',
            serviceRating: 'الخدمة',
            atmosphereRating: 'جو القهوة (Atmosphere)',
            priceRating: 'السعر',
            comment: 'تعليق (اختياري)',
            commentAbout: 'التعليق عن',
            food: 'الطعام',
            service: 'الخدمة',
            atmosphere: 'جو القهوة',
            price: 'السعر',
            other: 'أخرى',
            submitEvaluation: 'إرسال التقييم',
            aliCoffee: 'عالي كافيه',
            openNow: 'مفتوح الآن',
            cafeInfo: 'معلومات الكافيه',
            parking: 'متوفر موقف سيارات',
            smokingArea: 'منطقة تدخين',
            specialCoffee: 'قهوة مميزة',
            contact: 'اتصال',
            location: 'الموقع',
            openingHours: 'ساعات العمل',
            dailyHours: 'يومياً: 8:00 صباحاً - 2:00 ليلاً',
            generalRating: 'التقييم العام',
            shareMenu: 'مشاركة القائمة'
        },
        en: {
            searchPlaceholder: 'Search menu...',
            search: 'Search',
            reservationBtn: 'حێجز',
            evaluation: 'Evaluation',
            info: 'Info',
            getTable: 'Get Table',
            reservationSubtitle: 'We are sure everything is ready for you',
            yourName: 'Your Name',
            yourPhone: 'Your Phone',
            howMany: 'How many?',
            date: 'Date',
            time: 'Time',
            specialRequest: 'Special Request',
            cancel: 'Cancel',
            bookTable: 'Book Table',
            evaluationTitle: 'Your Evaluation is Important',
            evaluationSubtitle: 'Help us improve our experience',
            generalEvaluation: 'General Evaluation',
            foodRating: 'Food',
            serviceRating: 'Service',
            atmosphereRating: 'جەوی کافتریا (Coffee Atmosphere)',
            priceRating: 'Price',
            comment: 'Comment (Optional)',
            commentAbout: 'Comment About',
            food: 'Food',
            service: 'Service',
            atmosphere: 'Atmosphere',
            price: 'Price',
            other: 'Other',
            submitEvaluation: 'Submit Evaluation',
            aliCoffee: 'Ali Coffee',
            openNow: 'Open Now',
            cafeInfo: 'Cafe Info',
            parking: 'Parking Available',
            smokingArea: 'Smoking Area',
            specialCoffee: 'Special Coffee',
            contact: 'Contact',
            location: 'Location',
            openingHours: 'Opening Hours',
            dailyHours: 'Daily: 8:00 AM - 2:00 AM',
            generalRating: 'General Rating',
            shareMenu: 'Share Menu'
        }
    };

    // Latest cafe settings pulled from Firestore (settings/cafe)
    var _cafeSettings = {};

    // Initialize when DOM is ready
    function init() {
        setupNavigationButtons();
        setupSearch();
        setupReservationModal();
        setupEvaluationModal();
        setupInfoModal();
        updateLanguage();
        setupOnlineIndicator();
        setupCafeSettingsSync();
    }

    // Live-sync cafe contact/hours/socials from Firestore -> info panel
    function setupCafeSettingsSync() {
        if (window.OfflineDB && OfflineDB.get) {
            OfflineDB.get('settings', 'cafe').then(function (cached) {
                if (cached) applyCafeSettings(cached);
            }).catch(function () {});
        }

        if (typeof firebase === 'undefined' || !firebase.firestore) return;
        var db = firebase.firestore();
        try {
            db.collection('settings').doc('cafe').onSnapshot(function (doc) {
                if (!doc.exists) return;
                var data = doc.data() || {};
                applyCafeSettings(data);
                if (window.OfflineDB) {
                    var toCache = { id: 'cafe' };
                    (window.CAFE_SETTING_KEYS || []).forEach(function (k) { toCache[k] = data[k]; });
                    OfflineDB.save('settings', toCache);
                }
            }, function (err) {
                console.warn('[cafe settings] sync error:', err && err.message);
            });
        } catch (e) {
            console.warn('[cafe settings] listener failed:', e && e.message);
        }
    }

    function setBtnLink(id, url) {
        var el = document.getElementById(id);
        if (!el) return;
        if (url) {
            el.href = url;
            el.style.display = '';
        } else {
            el.style.display = 'none';
        }
    }

    function applyCafeSettings(data) {
        data = data || {};
        _cafeSettings = data;
        var lang = getCurrentLang();

        if (data.cafeName) {
            var nameEl = document.getElementById('cafeNameDisplay');
            if (nameEl) nameEl.textContent = data.cafeName;
        }

        var phone = window.normalizeWhatsAppPhone ? window.normalizeWhatsAppPhone(data.whatsappPhone) : (data.whatsappPhone || '');
        if (phone) {
            var callEl = document.getElementById('cafeCallBtn');
            if (callEl) callEl.href = 'tel:+' + phone;
            var waEl = document.getElementById('cafeWhatsappBtn');
            if (waEl) waEl.href = 'https://wa.me/' + phone;
            var phoneRow = document.getElementById('cafePhoneRow');
            var phoneDisp = document.getElementById('cafePhoneDisplay');
            if (phoneDisp) phoneDisp.textContent = '+' + phone;
            if (phoneRow) phoneRow.style.display = '';
        }

        if (data.cafeLocationUrl) {
            var locEl = document.getElementById('cafeLocationBtn');
            if (locEl) locEl.href = data.cafeLocationUrl;
        }
        if (data.cafeLocationLabel) {
            var locLabel = document.getElementById('cafeLocationLabel');
            if (locLabel) locLabel.textContent = data.cafeLocationLabel;
        }

        if ((data.cafeOpenTime || data.cafeCloseTime) && window.formatCafeHoursRange) {
            var hoursEl = document.getElementById('cafeHoursText');
            if (hoursEl) hoursEl.textContent = window.formatCafeHoursRange(data.cafeOpenTime, data.cafeCloseTime, lang);
        }

        setBtnLink('cafeInstagramBtn', data.cafeInstagram);
        setBtnLink('cafeTiktokBtn', data.cafeTiktok);
        setBtnLink('cafeSnapchatBtn', data.cafeSnapchat);
    }

    function setupOnlineIndicator() {
        if (window.SyncManager && typeof window.SyncManager.init === 'function') {
            window.SyncManager.init();
        }
        var indicator = document.getElementById('offlineIndicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'offlineIndicator';
            indicator.className = 'offline-indicator';
            indicator.innerHTML = '<span class="offline-dot"></span><span class="offline-text">Offline</span>';
            document.body.appendChild(indicator);
        }
        document.addEventListener('online-status', function(e) {
            if (e.detail.online) {
                indicator.classList.remove('offline');
                indicator.classList.add('online');
                indicator.querySelector('.offline-text').textContent = 'Online';
                setTimeout(function() {
                    indicator.classList.remove('online');
                }, 3000);
            } else {
                indicator.classList.add('offline');
                indicator.classList.remove('online');
                indicator.querySelector('.offline-text').textContent = 'Offline';
            }
        });
        if (!navigator.onLine) {
            indicator.classList.add('offline');
        }
    }

    // Setup navigation buttons
    function setupNavigationButtons() {
        var searchBtn = document.getElementById('searchBtn');
        var reservationBtn = document.getElementById('reservationBtn');
        var evaluationBtn = document.getElementById('evaluationBtn');
        var infoBtn = document.getElementById('infoBtn');
        var langDropdownBtn = document.getElementById('langDropdownBtn');

        if (searchBtn) {
            searchBtn.addEventListener('click', toggleSearch);
        }

        if (reservationBtn) {
            reservationBtn.addEventListener('click', openReservationModal);
        }

        if (evaluationBtn) {
            evaluationBtn.addEventListener('click', openEvaluationModal);
        }

        if (infoBtn) {
            infoBtn.addEventListener('click', openInfoModal);
        }

        if (langDropdownBtn) {
            langDropdownBtn.addEventListener('click', toggleLangDropdown);
        }

        // Load cafe status from Firebase and update info button
        loadCafeStatus();

        // Setup language options
        var langOptions = document.querySelectorAll('.lang-option');
        langOptions.forEach(function(option) {
            option.addEventListener('click', function() {
                var lang = this.getAttribute('data-lang');
                changeLanguage(lang);
            });
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', function(e) {
            if (!e.target.closest('.lang-dropdown')) {
                closeLangDropdown();
            }
        });
    }

     function loadCafeStatus() {
         if (typeof firebase === 'undefined' || !firebase.firestore) {
             console.log('Firebase not available, defaulting to open');
             updateInfoButtonStatus(true);
             return;
         }
         
         var db = firebase.firestore();
         db.collection('settings').doc('cafeStatus').get().then(function(doc) {
             var infoBtn = document.getElementById('infoBtn');
             if (doc.exists && infoBtn) {
                 var isOpen = doc.data().isOpen !== false;
                 console.log('Cafe status loaded:', isOpen);
                 updateInfoButtonStatus(isOpen);
                 var statusData = { id: 'cafeStatus', isOpen: isOpen, updatedAt: new Date().toISOString() };
                 if (window.OfflineDB) {
                     OfflineDB.save('settings', statusData);
                 }
             } else if (infoBtn) {
                 console.log('No cafe status found, defaulting to open');
                 updateInfoButtonStatus(true);
             }
         }).catch(function(err) {
             console.error('Error loading cafe status:', err);
             if (window.OfflineDB) {
                 OfflineDB.get('settings', 'cafeStatus').then(function(cached) {
                     if (cached) {
                         updateInfoButtonStatus(cached.isOpen !== false);
                     } else {
                         updateInfoButtonStatus(true);
                     }
                 }).catch(function() {
                     updateInfoButtonStatus(true);
                 });
             } else {
                 updateInfoButtonStatus(true);
             }
         });
     }

    function updateInfoButtonStatus(isOpen) {
        var infoBtn = document.getElementById('infoBtn');
        if (!infoBtn) return;
        
        console.log('Updating info button status:', isOpen);
        if (isOpen) {
            infoBtn.style.color = '#2196F3'; // Blue for open
            infoBtn.style.borderColor = '#2196F3';
        } else {
            infoBtn.style.color = '#F44336'; // Red for closed
            infoBtn.style.borderColor = '#F44336';
        }
    }

    function toggleLangDropdown() {
        var btn = document.getElementById('langDropdownBtn');
        var menu = document.getElementById('langDropdownMenu');
        if (btn && menu) {
            btn.classList.toggle('active');
            menu.classList.toggle('active');
        }
    }

    function closeLangDropdown() {
        var btn = document.getElementById('langDropdownBtn');
        var menu = document.getElementById('langDropdownMenu');
        if (btn && menu) {
            btn.classList.remove('active');
            menu.classList.remove('active');
        }
    }

    function changeLanguage(lang) {
        localStorage.setItem('selectedLang', lang);
        
        // Update current lang display
        var currentLangSpan = document.querySelector('.current-lang');
        if (currentLangSpan) {
            currentLangSpan.textContent = lang.toUpperCase();
        }

        // Update active state
        var langOptions = document.querySelectorAll('.lang-option');
        langOptions.forEach(function(option) {
            option.classList.remove('active');
            if (option.getAttribute('data-lang') === lang) {
                option.classList.add('active');
            }
        });

        // Update all button/text translations via app.js
        if (typeof applyLanguageUI === 'function') {
            applyLanguageUI(lang);
        }

        // Update placeholders
        var translations = i18n[lang] || i18n.en;
        document.querySelectorAll('[data-i18n-placeholder]').forEach(function(el) {
            var key = el.getAttribute('data-i18n-placeholder');
            if (translations[key]) {
                el.placeholder = translations[key];
            }
        });

        applyCafeSettings(_cafeSettings);
        closeLangDropdown();
    }

    // Search functionality
    function setupSearch() {
        var searchInput = document.getElementById('searchInput');
        var searchClose = document.getElementById('searchClose');

        if (searchInput) {
            searchInput.addEventListener('input', function(e) {
                filterMenuItems(e.target.value);
            });
        }

        if (searchClose) {
            searchClose.addEventListener('click', toggleSearch);
        }
    }

    function toggleSearch() {
        var searchBar = document.getElementById('searchBar');
        if (searchBar) {
            var isActive = !searchBar.classList.contains('active');
            searchBar.classList.toggle('active');
            document.body.classList.toggle('search-open', isActive);
            if (isActive) {
                document.getElementById('searchInput').focus();
            } else {
                document.getElementById('searchInput').value = '';
                filterMenuItems('');
            }
        }
    }

    function filterMenuItems(query) {
        var menuItems = document.querySelectorAll('.menu-card');
        var lowerQuery = query.toLowerCase();

        menuItems.forEach(function(item) {
            var title = item.querySelector('.menu-card-title');
            var desc = item.querySelector('.menu-card-desc');
            var text = '';
            
            if (title) text += title.textContent.toLowerCase();
            if (desc) text += ' ' + desc.textContent.toLowerCase();

            if (text.includes(lowerQuery)) {
                item.style.display = '';
            } else {
                item.style.display = 'none';
            }
        });
    }

    // Reservation Modal
    function setupReservationModal() {
        var modal = document.getElementById('reservationModal');
        var closeBtn = document.getElementById('reservationClose');
        var cancelBtn = document.getElementById('reservationCancel');
        var submitBtn = document.getElementById('reservationSubmit');
        var nameCheck = document.getElementById('resNameCheck');
        var phoneCheck = document.getElementById('resPhoneCheck');
        var nameInput = document.getElementById('resName');
        var phoneInput = document.getElementById('resPhone');

        if (closeBtn) {
            closeBtn.addEventListener('click', closeReservationModal);
        }

        if (cancelBtn) {
            cancelBtn.addEventListener('click', closeReservationModal);
        }

        if (submitBtn) {
            submitBtn.addEventListener('click', submitReservation);
        }

        if (nameCheck) {
            nameCheck.addEventListener('change', function() {
                nameInput.disabled = !this.checked;
                if (this.checked) nameInput.focus();
            });
        }

        if (phoneCheck) {
            phoneCheck.addEventListener('change', function() {
                phoneInput.disabled = !this.checked;
                if (this.checked) phoneInput.focus();
            });
        }

        // Set minimum date to today
        var dateInput = document.getElementById('resDate');
        if (dateInput) {
            var today = new Date().toISOString().split('T')[0];
            dateInput.setAttribute('min', today);
            dateInput.value = today;
        }

        // Set default time
        var timeInput = document.getElementById('resTime');
        if (timeInput) {
            var now = new Date();
            var hours = now.getHours().toString().padStart(2, '0');
            var minutes = now.getMinutes().toString().padStart(2, '0');
            timeInput.value = hours + ':' + minutes;
        }

        // Close on backdrop click
        if (modal) {
            modal.addEventListener('click', function(e) {
                if (e.target === modal) closeReservationModal();
            });
        }
    }

    function openReservationModal() {
        var modal = document.getElementById('reservationModal');
        if (modal) modal.classList.add('active');
    }

    function closeReservationModal() {
        var modal = document.getElementById('reservationModal');
        if (modal) modal.classList.remove('active');
    }

    function submitReservation() {
        var nameCheck = document.getElementById('resNameCheck');
        var phoneCheck = document.getElementById('resPhoneCheck');
        var nameInput = document.getElementById('resName');
        var phoneInput = document.getElementById('resPhone');
        var guests = document.getElementById('resGuests');
        var date = document.getElementById('resDate');
        var time = document.getElementById('resTime');
        var notes = document.getElementById('resNotes');

        console.log('Submit reservation called');
        console.log('Guests:', guests ? guests.value : 'not found');
        console.log('Date:', date ? date.value : 'not found');
        console.log('Time:', time ? time.value : 'not found');
        console.log('Name check:', nameCheck ? nameCheck.checked : 'not found');
        console.log('Phone check:', phoneCheck ? phoneCheck.checked : 'not found');

        // Check if elements exist
        if (!guests || !date || !time) {
            alert('Form elements not found. Please refresh the page.');
            return;
        }

        var reservationData = {
            customerName: nameCheck && nameCheck.checked ? nameInput.value.trim() : '',
            customerPhone: phoneCheck && phoneCheck.checked ? phoneInput.value.trim() : '',
            guestsCount: parseInt(guests.value),
            reservationDate: date.value,
            reservationTime: time.value,
            notes: notes ? notes.value.trim() : '',
            status: 'pending',
            tableNumber: 'TBD', // To be assigned by admin
            createdAt: new Date().toISOString()
        };

        console.log('Reservation data:', reservationData);

        // Validation for required fields
        if (!reservationData.guestsCount || isNaN(reservationData.guestsCount) || reservationData.guestsCount < 1) {
            alert('Please select number of guests');
            return;
        }

        if (!reservationData.reservationDate) {
            alert('Please select reservation date');
            return;
        }

        if (!reservationData.reservationTime) {
            alert('Please select reservation time');
            return;
        }

        // Validation for optional fields when checkboxes are checked
        if (nameCheck && nameCheck.checked && !reservationData.customerName) {
            alert('Please enter your name');
            return;
        }

        if (phoneCheck && phoneCheck.checked && !reservationData.customerPhone) {
            alert('Please enter your phone number');
            return;
        }

        console.log('Validation passed, submitting...');

         // Save to Firebase or queue for sync
         if (typeof firebase !== 'undefined' && firebase.firestore) {
             var db = firebase.firestore();
             db.collection('reservations').add(reservationData)
                 .then(function() {
                     var currentLang = localStorage.getItem('selectedLang') || 'ku';
                     if (currentLang === 'ku') {
                         alert('حجزکردن بە سەرکەوتوویی پێشکەش کرا! بۆ پشتڕاستکردنەوەی پەیوەندیتان پێوە دەکەین.');
                     } else {
                         alert('Reservation submitted successfully! We will contact you to confirm.');
                     }
                     closeReservationModal();
                     // Reset form
                     nameInput.value = '';
                     phoneInput.value = '';
                     notes.value = '';
                     nameCheck.checked = false;
                     phoneCheck.checked = false;
                     nameInput.disabled = true;
                     phoneInput.disabled = true;
                 })
                 .catch(function(err) {
                     alert('Error submitting reservation: ' + err.message);
                 });
         } else if (window.OfflineDB) {
             reservationData.id = 'res_' + Date.now();
             reservationData._pending = true;
             OfflineDB.save('reservations', reservationData).then(function() {
                 OfflineDB.addSyncQueue('add', 'reservations', reservationData);
                 var currentLang = localStorage.getItem('selectedLang') || 'ku';
                 if (currentLang === 'ku') {
                     alert('حجزکردن پاشەکەوت کرا! کاتێک ئینتەرنێت هەبێت دەنێردرێت.');
                 } else {
                     alert('Reservation saved offline! It will be sent when you\'re online.');
                 }
                 closeReservationModal();
                 nameInput.value = '';
                 phoneInput.value = '';
                 notes.value = '';
                 nameCheck.checked = false;
                 phoneCheck.checked = false;
                 nameInput.disabled = true;
                 phoneInput.disabled = true;
             });
         } else {
             var currentLang = localStorage.getItem('selectedLang') || 'ku';
             if (currentLang === 'ku') {
                 alert('حجزکردن بە سەرکەوتوویی پێشکەش کرا! بۆ پشتڕاستکردنەوەی پەیوەندیتان پێوە دەکەین.');
             } else {
                 alert('Reservation submitted!');
             }
             closeReservationModal();
         }
    }

    // Evaluation Modal
    function setupEvaluationModal() {
        var modal = document.getElementById('evaluationModal');
        var closeBtn = document.getElementById('evaluationClose');
        var cancelBtn = document.getElementById('evaluationCancel');
        var submitBtn = document.getElementById('evaluationSubmit');

        if (closeBtn) {
            closeBtn.addEventListener('click', closeEvaluationModal);
        }

        if (cancelBtn) {
            cancelBtn.addEventListener('click', closeEvaluationModal);
        }

        if (submitBtn) {
            submitBtn.addEventListener('click', submitEvaluation);
        }

        // Setup rating stars
        setupRatingStars('generalRating', 'generalRatingValue');
        setupRatingStars('foodRating', 'foodRatingValue');
        setupRatingStars('serviceRating', 'serviceRatingValue');
        setupRatingStars('atmosphereRating', 'atmosphereRatingValue');
        setupRatingStars('priceRating', 'priceRatingValue');

        // Close on backdrop click
        if (modal) {
            modal.addEventListener('click', function(e) {
                if (e.target === modal) closeEvaluationModal();
            });
        }
    }

    function setupRatingStars(containerId, inputId) {
        var container = document.getElementById(containerId);
        var input = document.getElementById(inputId);

        if (!container || !input) return;

        var stars = container.querySelectorAll('.star');
        stars.forEach(function(star) {
            star.addEventListener('click', function() {
                var rating = parseInt(this.getAttribute('data-rating'));
                input.value = rating;
                updateStars(container, rating);
            });

            star.addEventListener('mouseenter', function() {
                var rating = parseInt(this.getAttribute('data-rating'));
                updateStars(container, rating, true);
            });

            star.addEventListener('mouseleave', function() {
                var currentRating = parseInt(input.value);
                updateStars(container, currentRating);
            });
        });
    }

    function updateStars(container, rating, isHover) {
        var stars = container.querySelectorAll('.star');
        stars.forEach(function(star, index) {
            if (index < rating) {
                star.textContent = '⭐';
                star.classList.add('active');
            } else {
                star.textContent = '☆';
                star.classList.remove('active');
            }
        });
    }

    function openEvaluationModal() {
        var modal = document.getElementById('evaluationModal');
        if (modal) modal.classList.add('active');
    }

    function closeEvaluationModal() {
        var modal = document.getElementById('evaluationModal');
        if (modal) modal.classList.remove('active');
    }

    function submitEvaluation() {
        var name = document.getElementById('evalName').value.trim();
        var phone = document.getElementById('evalPhone').value.trim();
        var generalRating = parseInt(document.getElementById('generalRatingValue').value);
        var foodRating = parseInt(document.getElementById('foodRatingValue').value);
        var serviceRating = parseInt(document.getElementById('serviceRatingValue').value);
        var atmosphereRating = parseInt(document.getElementById('atmosphereRatingValue').value);
        var priceRating = parseInt(document.getElementById('priceRatingValue').value);
        var comment = document.getElementById('evalComment').value.trim();

        // Only submit if at least one rating is provided
        if (generalRating === 0 && foodRating === 0 && serviceRating === 0 && atmosphereRating === 0 && priceRating === 0) {
            alert('Please provide at least one rating');
            return;
        }

        var evaluationData = {
            customerName: name,
            customerPhone: phone,
            generalRating: generalRating,
            foodRating: foodRating,
            serviceRating: serviceRating,
            atmosphereRating: atmosphereRating,
            priceRating: priceRating,
            comment: comment,
            createdAt: new Date().toISOString()
        };

         // Save to Firebase or queue for sync
         if (typeof firebase !== 'undefined' && firebase.firestore) {
             var db = firebase.firestore();
             db.collection('evaluations').add(evaluationData)
                 .then(function() {
                     alert('Thank you for your evaluation!');
                     closeEvaluationModal();
                     // Reset form
                     document.getElementById('evalName').value = '';
                     document.getElementById('evalPhone').value = '';
                     document.getElementById('evalComment').value = '';
                     // Reset ratings
                     ['generalRating', 'foodRating', 'serviceRating', 'atmosphereRating', 'priceRating'].forEach(function(id) {
                         document.getElementById(id + 'Value').value = 0;
                         updateStars(document.getElementById(id), 0);
                     });
                 })
                 .catch(function(err) {
                     alert('Error submitting evaluation: ' + err.message);
                 });
         } else if (window.OfflineDB) {
             evaluationData.id = 'eval_' + Date.now();
             evaluationData._pending = true;
             OfflineDB.save('evaluations', evaluationData).then(function() {
                 OfflineDB.addSyncQueue('add', 'evaluations', evaluationData);
                 alert('Evaluation saved offline! It will be sent when you\'re online.');
                 closeEvaluationModal();
                 document.getElementById('evalName').value = '';
                 document.getElementById('evalPhone').value = '';
                 document.getElementById('evalComment').value = '';
                 ['generalRating', 'foodRating', 'serviceRating', 'atmosphereRating', 'priceRating'].forEach(function(id) {
                     document.getElementById(id + 'Value').value = 0;
                     updateStars(document.getElementById(id), 0);
                 });
             });
         } else {
             alert('Evaluation submitted!');
             closeEvaluationModal();
         }
    }

    // Info Modal
    function setupInfoModal() {
        var modal = document.getElementById('infoModal');
        var closeBtn = document.getElementById('infoClose');
        var shareBtn = document.getElementById('shareBtn');

        if (closeBtn) {
            closeBtn.addEventListener('click', closeInfoModal);
        }

        if (shareBtn) {
            shareBtn.addEventListener('click', shareMenu);
        }

        // Close on backdrop click
        if (modal) {
            modal.addEventListener('click', function(e) {
                if (e.target === modal) closeInfoModal();
            });
        }

        // Update cafe status
        updateCafeStatus();
    }

    function openInfoModal() {
        var modal = document.getElementById('infoModal');
        if (modal) modal.classList.add('active');
    }

    function closeInfoModal() {
        var modal = document.getElementById('infoModal');
        if (modal) modal.classList.remove('active');
    }

    function updateCafeStatus() {
        var statusBadge = document.getElementById('cafeStatus');
        if (!statusBadge) return;

        var now = new Date();
        var hours = now.getHours();
        var isOpen = hours >= 8 || hours < 2; // 8 AM to 2 AM

        if (isOpen) {
            statusBadge.querySelector('.status-dot').style.background = '#4CAF50';
            statusBadge.querySelector('span:last-child').textContent = i18n[getCurrentLang()].openNow;
        } else {
            statusBadge.querySelector('.status-dot').style.background = '#F44336';
            statusBadge.querySelector('span:last-child').textContent = 'Closed';
        }
    }

    function shareMenu() {
        if (navigator.share) {
            navigator.share({
                title: 'Ali Coffee Menu',
                text: 'Check out our amazing coffee menu!',
                url: window.location.href
            }).catch(function(err) {
                console.log('Share failed:', err);
            });
        } else {
            // Fallback: copy to clipboard
            navigator.clipboard.writeText(window.location.href)
                .then(function() {
                    alert('Menu link copied to clipboard!');
                })
                .catch(function() {
                    alert('Could not share menu. Please copy the URL manually.');
                });
        }
    }


    function updateLanguage() {
        var lang = getCurrentLang();
        var translations = i18n[lang] || i18n.en;

        // Update current lang display
        var currentLangSpan = document.querySelector('.current-lang');
        if (currentLangSpan) {
            currentLangSpan.textContent = lang.toUpperCase();
        }

        // Update active state
        var langOptions = document.querySelectorAll('.lang-option');
        langOptions.forEach(function(option) {
            option.classList.remove('active');
            if (option.getAttribute('data-lang') === lang) {
                option.classList.add('active');
            }
        });

        // Update all elements with data-i18n attribute
        document.querySelectorAll('[data-i18n]').forEach(function(el) {
            var key = el.getAttribute('data-i18n');
            if (translations[key]) {
                el.textContent = translations[key];
            }
        });

        // Update placeholders
        document.querySelectorAll('[data-i18n-placeholder]').forEach(function(el) {
            var key = el.getAttribute('data-i18n-placeholder');
            if (translations[key]) {
                el.placeholder = translations[key];
            }
        });

        applyCafeSettings(_cafeSettings);
    }

    function getCurrentLang() {
        return localStorage.getItem('selectedLang') || 'ku';
    }

    // Initialize on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
