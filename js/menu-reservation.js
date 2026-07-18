// menu-reservation.js — Reservation button + modal for the emenu menu page
// Self-contained; saves to Firestore 'reservations' with the same shape the admin reads.

(function () {
    'use strict';

    var i18n = {
        ku: {
            title: 'مێز حیجز بکە',
            subtitle: 'ئێمە دڵنیاین هەموو شتێک ئامادەیە بۆ ئێوە',
            name: 'ناوی ئێوە',
            phone: 'تەلەفۆنی ئێوە',
            guests: 'چەند کەس؟',
            choose: 'هەڵبژێرە',
            date: 'بەروار',
            time: 'کات',
            notes: 'داواکاریی تایبەت',
            book: 'ناردن',
            sending: 'ناردن...',
            needGuests: 'تکایە ژمارەی کەسەکان هەڵبژێرە',
            needDate: 'تکایە بەروار هەڵبژێرە',
            needTime: 'تکایە کات هەڵبژێرە',
            success: 'حیجزەکەت بە سەرکەوتوویی نێردرا! بۆ پشتڕاستکردنەوە پەیوەندیت پێوە دەکەین.',
            error: 'هەڵە لە ناردنی حیجز: '
        },
        ar: {
            title: 'احجز طاولة',
            subtitle: 'نحن متأكدون أن كل شيء جاهز لكم',
            name: 'اسمك',
            phone: 'رقم هاتفك',
            guests: 'كم شخص؟',
            choose: 'اختر',
            date: 'التاريخ',
            time: 'الوقت',
            notes: 'طلب خاص',
            book: 'إرسال',
            sending: 'جارٍ الإرسال...',
            needGuests: 'يرجى اختيار عدد الأشخاص',
            needDate: 'يرجى اختيار التاريخ',
            needTime: 'يرجى اختيار الوقت',
            success: 'تم إرسال الحجز بنجاح! سنتواصل معك للتأكيد.',
            error: 'خطأ في إرسال الحجز: '
        },
        en: {
            title: 'Get a Table',
            subtitle: 'We are sure everything is ready for you',
            name: 'Your Name',
            phone: 'Your Phone',
            guests: 'How many?',
            choose: 'Select',
            date: 'Date',
            time: 'Time',
            notes: 'Special Request',
            book: 'Send',
            sending: 'Sending...',
            needGuests: 'Please select number of guests',
            needDate: 'Please select a date',
            needTime: 'Please select a time',
            success: 'Reservation submitted successfully! We will contact you to confirm.',
            error: 'Error submitting reservation: '
        }
    };

    function lang() {
        return localStorage.getItem('selectedLang') || 'ku';
    }
    function S() {
        return i18n[lang()] || i18n.en;
    }

    function localize() {
        var s = S();
        var overlay = document.getElementById('reservationOverlay');
        if (!overlay) return;
        overlay.querySelectorAll('[data-res-i18n]').forEach(function (el) {
            var key = el.getAttribute('data-res-i18n');
            if (s[key]) el.textContent = s[key];
        });
    }

    function openModal() {
        var overlay = document.getElementById('reservationOverlay');
        if (!overlay) return;
        localize();

        var dateInput = document.getElementById('resDate');
        if (dateInput) {
            var today = new Date().toISOString().split('T')[0];
            dateInput.min = today;
            if (!dateInput.value) dateInput.value = today;
        }
        var timeInput = document.getElementById('resTime');
        if (timeInput && !timeInput.value) {
            var now = new Date();
            timeInput.value = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        }

        overlay.classList.add('open');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function closeModal() {
        var overlay = document.getElementById('reservationOverlay');
        if (!overlay) return;
        overlay.classList.remove('open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
    }

    function warn(msg) {
        var el = document.getElementById('resWarning');
        if (el) el.textContent = msg || '';
    }

    function submit() {
        var s = S();
        warn('');

        var name = (document.getElementById('resName') || {}).value || '';
        var phone = (document.getElementById('resPhone') || {}).value || '';
        var guests = (document.getElementById('resGuests') || {}).value || '';
        var date = (document.getElementById('resDate') || {}).value || '';
        var time = (document.getElementById('resTime') || {}).value || '';
        var notes = (document.getElementById('resNotes') || {}).value || '';

        if (!guests) { warn(s.needGuests); return; }
        if (!date) { warn(s.needDate); return; }
        if (!time) { warn(s.needTime); return; }

        var data = {
            customerName: name.trim(),
            customerPhone: phone.trim(),
            guestsCount: parseInt(guests, 10),
            reservationDate: date,
            reservationTime: time,
            notes: notes.trim(),
            status: 'pending',
            tableNumber: 'TBD',
            createdAt: new Date().toISOString()
        };

        var btn = document.getElementById('reservationSubmit');
        if (btn) { btn.disabled = true; btn.textContent = s.sending; }

        function done() {
            if (btn) { btn.disabled = false; btn.textContent = s.book; }
        }
        function reset() {
            ['resName', 'resPhone', 'resNotes'].forEach(function (id) {
                var el = document.getElementById(id); if (el) el.value = '';
            });
            var g = document.getElementById('resGuests'); if (g) g.value = '';
        }

        if (window.db && window.db.collection) {
            window.db.collection('reservations').add(data).then(function () {
                alert(s.success);
                done(); reset(); closeModal();
            }).catch(function (err) {
                done();
                warn(s.error + (err && err.message ? err.message : ''));
            });
        } else {
            alert(s.success);
            done(); reset(); closeModal();
        }
    }

    function init() {
        var openBtn = document.getElementById('reservationBtn');
        var closeBtn = document.getElementById('reservationClose');
        var submitBtn = document.getElementById('reservationSubmit');
        var overlay = document.getElementById('reservationOverlay');

        if (openBtn) openBtn.addEventListener('click', openModal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (submitBtn) submitBtn.addEventListener('click', submit);
        if (overlay) {
            overlay.querySelectorAll('[data-res-close]').forEach(function (el) {
                el.addEventListener('click', closeModal);
            });
        }
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') closeModal();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
