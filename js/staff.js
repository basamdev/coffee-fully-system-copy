// staff.js — Staff Management System
// Integrated with existing Firebase/OfflineDB pattern

(function () {
    'use strict';

    var currentTab = 'employees';
    var editingId = null;
    var employees = [];
    var schedules = [];
    var attendance = [];
    var leaves = [];
    var salaries = [];

    function getLang() {
        return 'ku';
    }

    function statusLabel(s) {
        var m = {
            'Active': t('statusActive'), 'On Leave': t('statusOnLeave'), 'Resigned': t('statusResigned'),
            'Present': t('statusPresent'), 'Late': t('statusLate'), 'Absent': t('statusAbsent'), 'Leave': t('statusLeave'),
            'Pending': t('statusPending'), 'Approved': t('statusApproved'), 'Rejected': t('statusRejected'),
            'Vacation Leave': t('leaveVacation'), 'Sick Leave': t('leaveSick'), 'Emergency Leave': t('leaveEmergency'), 'Weekly Off': t('leaveWeeklyOff'),
            'Morning': t('shiftMorning'), 'Evening': t('shiftEvening'), 'Night': t('shiftNight'), 'Custom': t('shiftCustom')
        };
        return m[s] || s;
    }

    function dayLabel(dayIndex) {
        var days = [t('daySunday'), t('dayMonday'), t('dayTuesday'), t('dayWednesday'), t('dayThursday'), t('dayFriday'), t('daySaturday')];
        return days[dayIndex] || '';
    }

    function t(key) {
        if (window.i18n && window.i18n.ku && window.i18n.ku[key]) {
            return window.i18n.ku[key];
        }
        return key;
    }

    // =============================================
    //  DATABASE — matches admin.js offlineDB pattern
    // =============================================
    function dbOp(collection, op, data) {
        return new Promise(function (resolve, reject) {
            if (window.OfflineDB && !window.OfflineDB.isOnline()) {
                if (op === 'get') {
                    window.OfflineDB.getAll(collection).then(function (r) { resolve(r || []); }).catch(reject);
                } else if (op === 'add') {
                    window.OfflineDB.add(collection, data).then(function (id) {
                        window.OfflineDB.addToSyncQueue({ collection: collection, type: 'add', data: data });
                        resolve(id);
                    }).catch(reject);
                } else if (op === 'update') {
                    window.OfflineDB.update(collection, data).then(function () {
                        window.OfflineDB.addToSyncQueue({ collection: collection, type: 'update', data: data });
                        resolve();
                    }).catch(reject);
                } else if (op === 'remove') {
                    window.OfflineDB.remove(collection, data.id).then(function () {
                        window.OfflineDB.addToSyncQueue({ collection: collection, type: 'delete', data: data });
                        resolve();
                    }).catch(reject);
                }
            } else {
                var ref = firebase.firestore().collection(collection);
                if (op === 'get') {
                    ref.get().then(function (snap) {
                        var r = [];
                        snap.forEach(function (d) { var x = d.data(); x.id = d.id; r.push(x); });
                        resolve(r);
                    }).catch(reject);
                } else if (op === 'add') {
                    ref.add(data).then(function (r) { resolve(r.id); }).catch(reject);
                } else if (op === 'update') {
                    ref.doc(data.id).update(data).then(function () { resolve(); }).catch(reject);
                } else if (op === 'remove') {
                    ref.doc(data.id).delete().then(function () { resolve(); }).catch(reject);
                }
            }
        });
    }

    // =============================================
    //  INIT
    // =============================================
    function init() {
        setDefaultDates();
        loadAll();
        switchStaffTab('employees');
        initSidebar();
        initTheme();
        if (typeof wireAdminLangButtons === 'function') {
            wireAdminLangButtons();
        }
        var lang = 'ku';
        if (typeof applyLanguageUI === 'function') {
            applyLanguageUI(lang);
        }
        window.refreshStaffUI = function () {
            if (typeof updateAdminPanelText === 'function') {
                updateAdminPanelText(window.i18n && window.i18n.ku ? window.i18n.ku : {});
            }
            if (currentTab === 'employees') renderEmployees();
            else if (currentTab === 'schedule') renderSchedule();
            else if (currentTab === 'attendance') renderAttendance();
            else if (currentTab === 'leaves') renderLeaves();
            else if (currentTab === 'salary') renderSalary();
        };
        window.addEventListener('langChanged', function () {
            if (window.refreshStaffUI) window.refreshStaffUI();
        });
    }

    function setDefaultDates() {
        var today = new Date().toISOString().split('T')[0];
        var el = document.getElementById('attendanceMonth');
        if (el) el.value = today;
        el = document.getElementById('scheduleMonth');
        if (el) el.value = today.substring(0, 7);
        el = document.getElementById('salaryMonth');
        if (el) el.value = today.substring(0, 7);
    }

    function loadAll() {
        loadEmployees();
        loadSchedules();
        loadAttendance();
        loadLeaves();
        loadSalaries();
    }

    // =============================================
    //  EMPLOYEES
    // =============================================
    function loadEmployees() {
        dbOp('staff_employees', 'get').then(function (data) {
            employees = data;
            renderEmployees();
            populateDropdowns();
        }).catch(function (err) { console.error('Load employees:', err); });
    }

    function generateId() {
        return 'EMP' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 5).toUpperCase();
    }

    function openEmployeeModal(id) {
        editingId = id || null;
        var title = document.getElementById('empModalTitle');
        if (title) title.textContent = id ? t('editEmployee') : t('addEmployeeTitle');
        if (id) {
            var emp = employees.find(function (e) { return e.id === id; });
            if (!emp) return;
            document.getElementById('empName').value = emp.name || '';
            document.getElementById('empId').value = emp.employeeId || '';
            document.getElementById('empPosition').value = emp.position || '';
            document.getElementById('empPhone').value = emp.phone || '';
            document.getElementById('empSalary').value = emp.salary || '';
            document.getElementById('empHireDate').value = emp.hireDate || '';
            document.getElementById('empStatus').value = emp.status || 'Active';
            document.getElementById('empPhoto').value = emp.photo || '';
            document.getElementById('empNotes').value = emp.notes || '';
        } else {
            document.getElementById('empId').value = generateId();
            document.getElementById('empName').value = '';
            document.getElementById('empPosition').value = '';
            document.getElementById('empPhone').value = '';
            document.getElementById('empSalary').value = '';
            document.getElementById('empHireDate').value = new Date().toISOString().split('T')[0];
            document.getElementById('empStatus').value = 'Active';
            document.getElementById('empPhoto').value = '';
            document.getElementById('empNotes').value = '';
        }
        document.getElementById('empModal').classList.add('active');
    }

    function closeEmployeeModal() {
        document.getElementById('empModal').classList.remove('active');
        editingId = null;
    }

    function saveEmployee() {
        var name = document.getElementById('empName').value.trim();
        var employeeId = document.getElementById('empId').value.trim();
        var position = document.getElementById('empPosition').value;
        var phone = document.getElementById('empPhone').value.trim();
        var salary = parseInt(document.getElementById('empSalary').value) || 0;
        var hireDate = document.getElementById('empHireDate').value;
        var status = document.getElementById('empStatus').value;
        var photo = document.getElementById('empPhoto').value.trim();
        var notes = document.getElementById('empNotes').value.trim();

        if (!name || !position || !salary) {
            alert(t('fillRequiredFields'));
            return;
        }

        var data = { name: name, employeeId: employeeId, position: position, phone: phone, salary: salary, hireDate: hireDate, status: status, photo: photo, notes: notes };

        if (editingId) {
            data.id = editingId;
            data.updatedAt = new Date().toISOString();
            if (status === 'Resigned') data.leavingDate = new Date().toISOString().split('T')[0];
            dbOp('staff_employees', 'update', data).then(function () { loadAll(); closeEmployeeModal(); }).catch(function (err) { alert(err.message); });
        } else {
            data.createdAt = new Date().toISOString();
            dbOp('staff_employees', 'add', data).then(function () { loadAll(); closeEmployeeModal(); }).catch(function (err) { alert(err.message); });
        }
    }

    function resignEmployee(id) {
        if (!confirm(t('markAsResigned'))) return;
        var emp = employees.find(function (e) { return e.id === id; });
        if (!emp) return;
        emp.status = 'Resigned';
        emp.leavingDate = new Date().toISOString().split('T')[0];
        emp.updatedAt = new Date().toISOString();
        dbOp('staff_employees', 'update', emp).then(function () { loadAll(); }).catch(function (err) { alert(err.message); });
    }

    function renderEmployees() {
        var container = document.getElementById('employeeCards');
        var emptyEl = document.getElementById('empEmpty');
        var search = (document.getElementById('empSearch').value || '').toLowerCase();
        var filterPos = document.getElementById('empFilter').value;
        var filterStatus = document.getElementById('empStatusFilter').value;

        var filtered = employees.filter(function (e) {
            var ms = !search || (e.name || '').toLowerCase().indexOf(search) !== -1 || (e.employeeId || '').toLowerCase().indexOf(search) !== -1;
            var mp = !filterPos || e.position === filterPos;
            var mst = !filterStatus || e.status === filterStatus;
            return ms && mp && mst;
        });

        if (filtered.length === 0) {
            container.innerHTML = '';
            emptyEl.style.display = 'block';
        } else {
            emptyEl.style.display = 'none';
            container.innerHTML = filtered.map(function (e) {
                var initial = (e.name || '?').charAt(0).toUpperCase();
                var photoHtml = e.photo
                    ? '<img src="' + e.photo + '" class="emp-photo" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
                      '<div class="emp-photo-fallback" style="display:none;">' + initial + '</div>'
                    : '<div class="emp-photo emp-photo-fallback">' + initial + '</div>';
                var sc = e.status === 'Active' ? '#4CAF50' : e.status === 'On Leave' ? '#FF9800' : e.status === 'Resigned' ? '#888' : '#F44336';
                return '<div class="emp-card" onclick="viewEmployee(\'' + e.id + '\')">' +
                    '<div class="emp-card-header">' +
                        '<div class="emp-photo-wrap">' + photoHtml + '</div>' +
                        '<div class="emp-card-title-area">' +
                            '<div class="emp-card-name">' + escapeHtml(e.name) + '</div>' +
                            '<div class="emp-card-id">' + escapeHtml(e.employeeId || '') + '</div>' +
                        '</div>' +
                        '<span class="emp-status-badge" style="background:' + sc + '20;color:' + sc + ';border:1px solid ' + sc + '40;">' + statusLabel(e.status) + '</span>' +
                    '</div>' +
                    '<div class="emp-card-body">' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💼</span><span>' + escapeHtml(e.position || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">📞</span><span>' + escapeHtml(e.phone || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💰</span><span>' + (e.salary || 0).toLocaleString() + ' ' + t('currencyIQD') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">📅</span><span>' + (e.hireDate || '—') + '</span></div>' +
                    '</div>' +
                    '<div class="emp-card-actions">' +
                        '<button class="btn-edit-sm" onclick="event.stopPropagation();openEmployeeModal(\'' + e.id + '\')">✏️ ' + t('edit') + '</button>' +
                        (e.status !== 'Resigned' ? '<button class="btn-resign-sm" onclick="event.stopPropagation();resignEmployee(\'' + e.id + '\')">🚪 ' + t('resign') + '</button>' : '') +
                    '</div>' +
                '</div>';
            }).join('');
        }
        updateStats();
    }

    function updateStats() {
        var total = employees.length;
        var active = employees.filter(function (e) { return e.status === 'Active'; }).length;
        var onLeave = employees.filter(function (e) { return e.status === 'On Leave'; }).length;
        var today = new Date().toISOString().split('T')[0];
        var absentToday = attendance.filter(function (a) { return a.date === today && a.status === 'Absent'; }).length;
        var monthlyCost = employees.filter(function (e) { return e.status === 'Active'; }).reduce(function (s, e) { return s + (e.salary || 0); }, 0);
        document.getElementById('statTotal').textContent = total;
        document.getElementById('statActive').textContent = active;
        document.getElementById('statLeave').textContent = onLeave;
        document.getElementById('statAbsent').textContent = absentToday;
        document.getElementById('statSalary').textContent = monthlyCost.toLocaleString() + ' ' + t('currencyIQD');
    }

    function viewEmployee(id) {
        var emp = employees.find(function (e) { return e.id === id; });
        if (!emp) return;
        var initial = (emp.name || '?').charAt(0).toUpperCase();
        var photoHtml = emp.photo
            ? '<img src="' + emp.photo + '" style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:2px solid rgba(212,175,55,0.3);">'
            : '<div style="width:80px;height:80px;border-radius:50%;background:linear-gradient(135deg,#D4AF37,#C8A02A);color:#000;font-size:1.8rem;font-weight:700;display:flex;align-items:center;justify-content:center;">' + initial + '</div>';
        document.getElementById('empDetailBody').innerHTML =
            '<div style="text-align:center;margin-bottom:16px;">' + photoHtml + '</div>' +
            buildDetailRow(t('labelFullName'), escapeHtml(emp.name)) +
            buildDetailRow(t('labelEmployeeId'), escapeHtml(emp.employeeId || '—')) +
            buildDetailRow(t('labelPosition'), escapeHtml(emp.position || '—')) +
            buildDetailRow(t('labelPhone'), escapeHtml(emp.phone || '—')) +
            buildDetailRow(t('labelSalary'), (emp.salary || 0).toLocaleString() + ' ' + t('currencyIQD')) +
            buildDetailRow(t('labelHireDate'), emp.hireDate || '—') +
            buildDetailRow(t('labelStatus'), emp.status || '—') +
            buildDetailRow(t('labelNotes'), escapeHtml(emp.notes || 'None')) +
            buildDetailRow(t('labelLeavingDate'), emp.leavingDate || '—') +
            buildDetailRow(t('labelCreated'), emp.createdAt ? new Date(emp.createdAt).toLocaleDateString() : '—');
        document.getElementById('empDetailEditBtn').onclick = function () { closeEmpDetailModal(); openEmployeeModal(id); };
        document.getElementById('empDetailModal').classList.add('active');
    }

    function buildDetailRow(label, value) {
        return '<div class="detail-row"><span class="detail-label">' + label + '</span><span class="detail-value">' + value + '</span></div>';
    }

    function closeEmpDetailModal() {
        document.getElementById('empDetailModal').classList.remove('active');
    }

    function populateDropdowns() {
        var activeEmps = employees.filter(function (e) { return e.status === 'Active'; });
        var opts = activeEmps.map(function (e) { return '<option value="' + e.id + '">' + escapeHtml(e.name) + ' (' + e.position + ')</option>'; }).join('');
        ['schEmployee', 'attEmployee', 'leaveEmployee', 'salEmployee'].forEach(function (id) {
            var sel = document.getElementById(id);
            if (sel) { sel.innerHTML = '<option value="">' + t('selectEmployee') + '</option>' + opts; }
        });
        var allOpts = employees.map(function (e) { return '<option value="' + e.id + '">' + escapeHtml(e.name) + '</option>'; }).join('');
        var sf = document.getElementById('schEmpFilter');
        if (sf) sf.innerHTML = '<option value="">' + t('allEmployees') + '</option>' + allOpts;
        var s2f = document.getElementById('salEmpFilter');
        if (s2f) s2f.innerHTML = '<option value="">' + t('allEmployees') + '</option>' + allOpts;
    }

    // =============================================
    //  SCHEDULE
    // =============================================
    function loadSchedules() {
        dbOp('staff_schedules', 'get').then(function (data) { schedules = data; renderSchedule(); }).catch(function (err) { console.error(err); });
    }

    function openScheduleModal(id) {
        editingId = id || null;
        populateDropdowns();
        var el = document.getElementById('schModalTitle');
        if (el) el.textContent = id ? t('editShift') : t('addShiftTitle');
        if (id) {
            var s = schedules.find(function (x) { return x.id === id; });
            if (!s) return;
            document.getElementById('schEmployee').value = s.employeeId || '';
            document.getElementById('schDate').value = s.date || '';
            document.getElementById('schShift').value = s.shift || 'Morning';
            document.getElementById('schStart').value = s.startTime || '08:00';
            document.getElementById('schEnd').value = s.endTime || '16:00';
            document.getElementById('schDaysOff').value = (s.daysOff || []).join(', ');
            document.getElementById('schNotes').value = s.notes || '';
        } else {
            document.getElementById('schEmployee').value = '';
            document.getElementById('schDate').value = new Date().toISOString().split('T')[0];
            document.getElementById('schShift').value = 'Morning';
            document.getElementById('schStart').value = '08:00';
            document.getElementById('schEnd').value = '16:00';
            document.getElementById('schDaysOff').value = '';
            document.getElementById('schNotes').value = '';
        }
        document.getElementById('schModal').classList.add('active');
    }

    function closeScheduleModal() {
        document.getElementById('schModal').classList.remove('active');
        editingId = null;
    }

    function updateShiftTimes() {
        var map = { Morning: ['08:00', '16:00'], Evening: ['16:00', '00:00'], Night: ['00:00', '08:00'], Custom: ['', ''] };
        var t = map[document.getElementById('schShift').value] || ['', ''];
        document.getElementById('schStart').value = t[0];
        document.getElementById('schEnd').value = t[1];
    }

    function saveSchedule() {
        var empId = document.getElementById('schEmployee').value;
        var date = document.getElementById('schDate').value;
        var shift = document.getElementById('schShift').value;
        var start = document.getElementById('schStart').value;
        var end = document.getElementById('schEnd').value;
        var notes = document.getElementById('schNotes').value.trim();
        var daysOff = document.getElementById('schDaysOff').value.split(',').map(function (d) { return d.trim(); }).filter(Boolean);
        if (!empId || !date || !shift || !start || !end) { alert(t('fillRequiredFields')); return; }
        var emp = employees.find(function (e) { return e.id === empId; });
        var data = { employeeId: empId, employeeName: emp ? emp.name : t('unknown'), position: emp ? emp.position : '', date: date, shift: shift, startTime: start, endTime: end, notes: notes, daysOff: daysOff };
        if (editingId) { data.id = editingId; data.updatedAt = new Date().toISOString(); dbOp('staff_schedules', 'update', data).then(function () { loadAll(); closeScheduleModal(); }).catch(function (e) { alert(e.message); }); }
        else { data.createdAt = new Date().toISOString(); dbOp('staff_schedules', 'add', data).then(function () { loadAll(); closeScheduleModal(); }).catch(function (e) { alert(e.message); }); }
    }

    function deleteSchedule(id) {
        if (!confirm(t('deleteShiftConfirm'))) return;
        dbOp('staff_schedules', 'remove', { id: id }).then(function () { loadAll(); }).catch(function (e) { alert(e.message); });
    }

    function renderSchedule() {
        var container = document.getElementById('scheduleCards');
        var emptyEl = document.getElementById('schEmpty');
        var monthVal = document.getElementById('scheduleMonth').value;
        var empF = document.getElementById('schEmpFilter').value;
        var shiftF = document.getElementById('schShiftFilter').value;
        var filtered = schedules.filter(function (s) {
            return (!monthVal || (s.date || '').substring(0, 7) === monthVal) && (!empF || s.employeeId === empF) && (!shiftF || s.shift === shiftF);
        }).sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });
        if (filtered.length === 0) { container.innerHTML = ''; emptyEl.style.display = 'block'; }
        else {
            emptyEl.style.display = 'none';
            var days = [t('daySunday'), t('dayMonday'), t('dayTuesday'), t('dayWednesday'), t('dayThursday'), t('dayFriday'), t('daySaturday')];
            container.innerHTML = filtered.map(function (s) {
                var d = new Date(s.date + 'T00:00:00');
                var dayName = days[d.getDay()] || '';
                return '<div class="emp-card">' +
                    '<div class="emp-card-header"><div class="emp-card-title-area"><div class="emp-card-name">' + escapeHtml(s.employeeName) + '</div><div class="emp-card-id">' + s.date + ' (' + dayName + ')</div></div>' +
                    '<span class="shift-badge shift-' + (s.shift || '').toLowerCase() + '">' + statusLabel(s.shift) + '</span></div>' +
                    '<div class="emp-card-body">' +
                        '<div class="emp-info-row"><span class="emp-info-icon">⏰</span><span>' + (s.startTime || '—') + ' - ' + (s.endTime || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💼</span><span>' + escapeHtml(s.position || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">🏖️</span><span>' + ((s.daysOff && s.daysOff.length) ? (s.daysOff.join(', ')) : t('none')) + '</span></div>' +
                    '</div>' +
                    '<div class="emp-card-actions"><button class="btn-edit-sm" onclick="openScheduleModal(\'' + s.id + '\')">✏️ ' + t('edit') + '</button><button class="btn-resign-sm" onclick="deleteSchedule(\'' + s.id + '\')">🗑</button></div>' +
                '</div>';
            }).join('');
        }
    }

    // =============================================
    //  ATTENDANCE
    // =============================================
    function loadAttendance() {
        dbOp('staff_attendance', 'get').then(function (data) { attendance = data; renderAttendance(); }).catch(function (err) { console.error(err); });
    }

    function openAttendanceModal(id) {
        editingId = id || null;
        populateDropdowns();
        var el = document.getElementById('attModalTitle');
        if (el) el.textContent = id ? t('editAttendance') : t('markAttendanceTitle');
        if (id) {
            var a = attendance.find(function (x) { return x.id === id; });
            if (!a) return;
            document.getElementById('attDate').value = a.date || '';
            document.getElementById('attEmployee').value = a.employeeId || '';
            document.getElementById('attCheckIn').value = a.checkIn || '';
            document.getElementById('attCheckOut').value = a.checkOut || '';
            document.getElementById('attStatus').value = a.status || 'Present';
            document.getElementById('attNotes').value = a.notes || '';
        } else {
            document.getElementById('attDate').value = new Date().toISOString().split('T')[0];
            document.getElementById('attEmployee').value = '';
            document.getElementById('attCheckIn').value = '';
            document.getElementById('attCheckOut').value = '';
            document.getElementById('attStatus').value = 'Present';
            document.getElementById('attNotes').value = '';
        }
        document.getElementById('attModal').classList.add('active');
    }

    function closeAttendanceModal() {
        document.getElementById('attModal').classList.remove('active');
        editingId = null;
    }

    function calcHours(start, end) {
        if (!start || !end) return 0;
        var p = function (t) { var p2 = t.split(':'); return parseInt(p2[0]) * 60 + parseInt(p2[1]); };
        var diff = p(end) - p(start);
        if (diff < 0) diff += 1440;
        return Math.max(0, diff / 60);
    }

    function saveAttendance() {
        var date = document.getElementById('attDate').value;
        var empId = document.getElementById('attEmployee').value;
        var checkIn = document.getElementById('attCheckIn').value;
        var checkOut = document.getElementById('attCheckOut').value;
        var status = document.getElementById('attStatus').value;
        var notes = document.getElementById('attNotes').value.trim();
        if (!date || !empId) { alert(t('fillDateEmployee')); return; }
        var emp = employees.find(function (e) { return e.id === empId; });
        var data = { date: date, employeeId: empId, employeeName: emp ? emp.name : t('unknown'), position: emp ? emp.position : '', checkIn: checkIn, checkOut: checkOut, totalHours: calcHours(checkIn, checkOut), status: status, notes: notes };
        if (editingId) { data.id = editingId; data.updatedAt = new Date().toISOString(); dbOp('staff_attendance', 'update', data).then(function () { loadAll(); closeAttendanceModal(); }).catch(function (e) { alert(e.message); }); }
        else { data.createdAt = new Date().toISOString(); dbOp('staff_attendance', 'add', data).then(function () { loadAll(); closeAttendanceModal(); }).catch(function (e) { alert(e.message); }); }
    }

    function deleteAttendance(id) {
        if (!confirm(t('deleteAttendanceConfirm'))) return;
        dbOp('staff_attendance', 'remove', { id: id }).then(function () { loadAll(); }).catch(function (e) { alert(e.message); });
    }

    function renderAttendance() {
        var container = document.getElementById('attendanceCards');
        var emptyEl = document.getElementById('attEmpty');
        var monthVal = document.getElementById('attendanceMonth').value;
        var statusF = document.getElementById('attStatusFilter').value;
        var filtered = attendance.filter(function (a) {
            return (!monthVal || (a.date || '').substring(0, 7) === monthVal) && (!statusF || a.status === statusF);
        });
        var monthRecords = attendance.filter(function (a) {
            return !monthVal || (a.date || '').substring(0, 7) === monthVal;
        });
        var presentCount = monthRecords.filter(function (a) { return a.status === 'Present'; }).length;
        var lateCount = monthRecords.filter(function (a) { return a.status === 'Late'; }).length;
        var absentCount = monthRecords.filter(function (a) { return a.status === 'Absent'; }).length;
        var leaveCount = monthRecords.filter(function (a) { return a.status === 'Leave'; }).length;
        var totalHours = monthRecords.reduce(function (s, a) { return s + (parseFloat(a.totalHours) || 0); }, 0);
        var summaryEl = document.getElementById('attendanceSummary');
        if (summaryEl) {
            summaryEl.innerHTML = '<div class="att-sum-card att-present"><div class="att-sum-label">' + t('statusPresent') + '</div><div class="att-sum-value">' + presentCount + '</div></div>' +
                '<div class="att-sum-card att-late"><div class="att-sum-label">' + t('statusLate') + '</div><div class="att-sum-value">' + lateCount + '</div></div>' +
                '<div class="att-sum-card att-absent"><div class="att-sum-label">' + t('statusAbsent') + '</div><div class="att-sum-value">' + absentCount + '</div></div>' +
                '<div class="att-sum-card att-leave"><div class="att-sum-label">' + t('statusLeave') + '</div><div class="att-sum-value">' + leaveCount + '</div></div>' +
                '<div class="att-sum-card att-hours"><div class="att-sum-label">' + t('totalWorkedHours') + '</div><div class="att-sum-value">' + totalHours.toFixed(1) + '</div></div>';
        }
        if (filtered.length === 0) { container.innerHTML = ''; emptyEl.style.display = 'block'; }
        else {
            emptyEl.style.display = 'none';
            var sc = { Present: '#4CAF50', Late: '#FF9800', Absent: '#F44336', Leave: '#2196F3' };
            container.innerHTML = filtered.map(function (a) {
                var c = sc[a.status] || '#888';
                return '<div class="emp-card">' +
                    '<div class="emp-card-header"><div class="emp-card-title-area"><div class="emp-card-name">' + escapeHtml(a.employeeName) + '</div><div class="emp-card-id">' + a.date + '</div></div>' +
                    '<span class="emp-status-badge" style="background:' + c + '20;color:' + c + ';border:1px solid ' + c + '40;">' + statusLabel(a.status) + '</span></div>' +
                    '<div class="emp-card-body">' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💼</span><span>' + escapeHtml(a.position || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">🕐 ' + t('labelCheckIn') + '</span><span>' + (a.checkIn || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">🕐 ' + t('labelCheckOut') + '</span><span>' + (a.checkOut || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">⏱</span><span>' + (a.totalHours || 0).toFixed(1) + ' ' + t('hoursSuffix') + '</span></div>' +
                    '</div>' +
                    '<div class="emp-card-actions"><button class="btn-edit-sm" onclick="openAttendanceModal(\'' + a.id + '\')">✏️</button><button class="btn-resign-sm" onclick="deleteAttendance(\'' + a.id + '\')">🗑</button></div>' +
                '</div>';
            }).join('');
        }
        updateStats();
    }

    // =============================================
    //  LEAVES
    // =============================================
    function loadLeaves() {
        dbOp('staff_leaves', 'get').then(function (data) { leaves = data; renderLeaves(); }).catch(function (err) { console.error(err); });
    }

    function openLeaveModal(id) {
        editingId = id || null;
        populateDropdowns();
        var el = document.getElementById('leaveModalTitle');
        if (el) el.textContent = id ? t('editLeaveRequest') : t('leaveRequestTitle');
        if (id) {
            var lv = leaves.find(function (l) { return l.id === id; });
            if (!lv) return;
            document.getElementById('leaveEmployee').value = lv.employeeId || '';
            document.getElementById('leaveType').value = lv.leaveType || 'Vacation Leave';
            document.getElementById('leaveStart').value = lv.startDate || '';
            document.getElementById('leaveEnd').value = lv.endDate || '';
            document.getElementById('leaveReason').value = lv.reason || '';
            document.getElementById('leaveStatus').value = lv.status || 'Pending';
            document.getElementById('leaveStatusGroup').style.display = 'block';
        } else {
            document.getElementById('leaveEmployee').value = '';
            document.getElementById('leaveType').value = 'Vacation Leave';
            document.getElementById('leaveStart').value = '';
            document.getElementById('leaveEnd').value = '';
            document.getElementById('leaveReason').value = '';
            document.getElementById('leaveStatus').value = 'Pending';
            document.getElementById('leaveStatusGroup').style.display = 'none';
        }
        document.getElementById('leaveModal').classList.add('active');
    }

    function closeLeaveModal() {
        document.getElementById('leaveModal').classList.remove('active');
        editingId = null;
    }

    function saveLeave() {
        var empId = document.getElementById('leaveEmployee').value;
        var leaveType = document.getElementById('leaveType').value;
        var startDate = document.getElementById('leaveStart').value;
        var endDate = document.getElementById('leaveEnd').value;
        var reason = document.getElementById('leaveReason').value.trim();
        var status = document.getElementById('leaveStatus').value;
        if (!empId || !startDate || !endDate) { alert(t('fillLeaveFields')); return; }
        var emp = employees.find(function (e) { return e.id === empId; });
        var data = { employeeId: empId, employeeName: emp ? emp.name : t('unknown'), position: emp ? emp.position : '', leaveType: leaveType, startDate: startDate, endDate: endDate, reason: reason, status: status };
        if (editingId) { data.id = editingId; data.updatedAt = new Date().toISOString(); dbOp('staff_leaves', 'update', data).then(function () { syncLeaveStatus(empId, status); loadAll(); closeLeaveModal(); }).catch(function (e) { alert(e.message); }); }
        else { data.createdAt = new Date().toISOString(); dbOp('staff_leaves', 'add', data).then(function () { loadAll(); closeLeaveModal(); }).catch(function (e) { alert(e.message); }); }
    }

    function syncLeaveStatus(empId, status) {
        var emp = employees.find(function (e) { return e.id === empId; });
        if (emp && emp.status !== 'Resigned') {
            emp.status = (status === 'Approved') ? 'On Leave' : 'Active';
            dbOp('staff_employees', 'update', emp).catch(function () {});
        }
    }

    function approveLeave(id) {
        var lv = leaves.find(function (l) { return l.id === id; });
        if (!lv) return;
        lv.status = 'Approved'; lv.updatedAt = new Date().toISOString();
        dbOp('staff_leaves', 'update', lv).then(function () { syncLeaveStatus(lv.employeeId, 'Approved'); loadAll(); }).catch(function (e) { alert(e.message); });
    }

    function rejectLeave(id) {
        var lv = leaves.find(function (l) { return l.id === id; });
        if (!lv) return;
        lv.status = 'Rejected'; lv.updatedAt = new Date().toISOString();
        dbOp('staff_leaves', 'update', lv).then(function () { syncLeaveStatus(lv.employeeId, 'Rejected'); loadAll(); }).catch(function (e) { alert(e.message); });
    }

    function deleteLeave(id) {
        if (!confirm(t('deleteLeaveConfirm'))) return;
        dbOp('staff_leaves', 'remove', { id: id }).then(function () { loadAll(); }).catch(function (e) { alert(e.message); });
    }

    function renderLeaves() {
        var container = document.getElementById('leaveCards');
        var emptyEl = document.getElementById('leaveEmpty');
        var search = (document.getElementById('leaveSearch').value || '').toLowerCase();
        var statusF = document.getElementById('leaveStatusFilter').value;
        var filtered = leaves.filter(function (l) {
            return (!search || (l.employeeName || '').toLowerCase().indexOf(search) !== -1) && (!statusF || l.status === statusF);
        }).sort(function (a, b) { return (b.createdAt || '').localeCompare(a.createdAt || ''); });
        if (filtered.length === 0) { container.innerHTML = ''; emptyEl.style.display = 'block'; }
        else {
            emptyEl.style.display = 'none';
            var icons = { 'Vacation Leave': '🏖️', 'Sick Leave': '🤒', 'Emergency Leave': '🚨', 'Weekly Off': '📅' };
            var sc = { Approved: '#4CAF50', Rejected: '#F44336', Pending: '#FF9800' };
            container.innerHTML = filtered.map(function (l) {
                var c = sc[l.status] || '#888';
                return '<div class="emp-card">' +
                    '<div class="emp-card-header"><div class="emp-card-title-area"><div class="emp-card-name">' + (icons[l.leaveType] || '📋') + ' ' + escapeHtml(l.employeeName) + '</div><div class="emp-card-id">' + statusLabel(l.leaveType) + ' | ' + l.startDate + ' → ' + l.endDate + '</div></div>' +
                    '<span class="emp-status-badge" style="background:' + c + '20;color:' + c + ';border:1px solid ' + c + '40;">' + statusLabel(l.status) + '</span></div>' +
                    '<div class="emp-card-body">' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💼</span><span>' + escapeHtml(l.position || '—') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">📝</span><span>' + escapeHtml(l.reason || t('noReason')) + '</span></div>' +
                    '</div>' +
                    '<div class="emp-card-actions">' +
                        (l.status === 'Pending' ? '<button class="btn-edit-sm" style="background:#4CAF50;color:#fff;border-color:#4CAF50;" onclick="event.stopPropagation();approveLeave(\'' + l.id + '\')">✅</button><button class="btn-resign-sm" onclick="event.stopPropagation();rejectLeave(\'' + l.id + '\')">❌</button>' : '') +
                        '<button class="btn-edit-sm" onclick="event.stopPropagation();openLeaveModal(\'' + l.id + '\')">✏️</button><button class="btn-resign-sm" onclick="event.stopPropagation();deleteLeave(\'' + l.id + '\')">🗑</button>' +
                    '</div>' +
                '</div>';
            }).join('');
        }
    }

    // =============================================
    //  SALARY
    // =============================================
    function loadSalaries() {
        dbOp('staff_salaries', 'get').then(function (data) { salaries = data; renderSalary(); }).catch(function (err) { console.error(err); });
    }

    function openSalaryModal(id) {
        editingId = id || null;
        populateDropdowns();
        var el = document.getElementById('salModalTitle');
        if (el) el.textContent = id ? t('editSalary') : t('recordSalaryTitle');
        var now = new Date();
        var monthVal = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
        if (id) {
            var s = salaries.find(function (x) { return x.id === id; });
            if (!s) return;
            document.getElementById('salEmployee').value = s.employeeId || '';
            document.getElementById('salMonth').value = s.month || monthVal;
            document.getElementById('salBase').value = s.baseSalary || '';
            document.getElementById('salBonus').value = s.bonus || 0;
            document.getElementById('salDeduction').value = s.deduction || 0;
            document.getElementById('salAdvance').value = s.advance || 0;
            document.getElementById('salNotes').value = s.notes || '';
        } else {
            document.getElementById('salEmployee').value = '';
            document.getElementById('salMonth').value = monthVal;
            document.getElementById('salBase').value = '';
            document.getElementById('salBonus').value = 0;
            document.getElementById('salDeduction').value = 0;
            document.getElementById('salAdvance').value = 0;
            document.getElementById('salNotes').value = '';
        }
        document.getElementById('salModal').classList.add('active');
    }

    function closeSalaryModal() {
        document.getElementById('salModal').classList.remove('active');
        editingId = null;
    }

    function saveSalary() {
        var empId = document.getElementById('salEmployee').value;
        var month = document.getElementById('salMonth').value;
        var base = parseInt(document.getElementById('salBase').value) || 0;
        var bonus = parseInt(document.getElementById('salBonus').value) || 0;
        var deduction = parseInt(document.getElementById('salDeduction').value) || 0;
        var advance = parseInt(document.getElementById('salAdvance').value) || 0;
        var notes = document.getElementById('salNotes').value.trim();
        if (!empId || !month || !base) { alert(t('fillAllRequired')); return; }
        var emp = employees.find(function (e) { return e.id === empId; });
        var data = { employeeId: empId, employeeName: emp ? emp.name : t('unknown'), position: emp ? emp.position : '', month: month, baseSalary: base, bonus: bonus, deduction: deduction, advance: advance, finalSalary: base + bonus - deduction - advance, notes: notes };
        if (editingId) { data.id = editingId; data.updatedAt = new Date().toISOString(); dbOp('staff_salaries', 'update', data).then(function () { loadAll(); closeSalaryModal(); }).catch(function (e) { alert(e.message); }); }
        else { data.createdAt = new Date().toISOString(); dbOp('staff_salaries', 'add', data).then(function () { loadAll(); closeSalaryModal(); }).catch(function (e) { alert(e.message); }); }
    }

    function deleteSalary(id) {
        if (!confirm(t('deleteRecord'))) return;
        dbOp('staff_salaries', 'remove', { id: id }).then(function () { loadAll(); }).catch(function (e) { alert(e.message); });
    }

    function renderSalary() {
        var container = document.getElementById('salaryCards');
        var emptyEl = document.getElementById('salEmpty');
        var summaryEl = document.getElementById('salarySummary');
        var monthVal = document.getElementById('salaryMonth').value;
        var empF = document.getElementById('salEmpFilter').value;
        var filtered = salaries.filter(function (s) {
            return (!monthVal || (s.month || '').substring(0, 7) === monthVal) && (!empF || s.employeeId === empF);
        });
        var tb = filtered.reduce(function (s, x) { return s + (x.baseSalary || 0); }, 0);
        var tbon = filtered.reduce(function (s, x) { return s + (x.bonus || 0); }, 0);
        var tded = filtered.reduce(function (s, x) { return s + (x.deduction || 0); }, 0);
        var tadv = filtered.reduce(function (s, x) { return s + (x.advance || 0); }, 0);
        var tf = filtered.reduce(function (s, x) { return s + (x.finalSalary || 0); }, 0);
        summaryEl.innerHTML = '<div class="salary-summary-grid"><div class="sal-sum-card"><div class="sal-sum-label">' + t('labelBaseSalary') + '</div><div class="sal-sum-value">' + tb.toLocaleString() + '</div></div><div class="sal-sum-card sal-bonus"><div class="sal-sum-label">' + t('labelBonus') + '</div><div class="sal-sum-value">+' + tbon.toLocaleString() + '</div></div><div class="sal-sum-card sal-deduct"><div class="sal-sum-label">' + t('labelDeduction') + '</div><div class="sal-sum-value">-' + tded.toLocaleString() + '</div></div><div class="sal-sum-card sal-advance"><div class="sal-sum-label">' + t('labelAdvance') + '</div><div class="sal-sum-value">-' + tadv.toLocaleString() + '</div></div><div class="sal-sum-card sal-final"><div class="sal-sum-label">' + t('labelFinalCost') + '</div><div class="sal-sum-value">' + tf.toLocaleString() + ' ' + t('currencyIQD') + '</div></div></div>';
        if (filtered.length === 0) { container.innerHTML = ''; emptyEl.style.display = 'block'; }
        else {
            emptyEl.style.display = 'none';
            container.innerHTML = filtered.map(function (s) {
                return '<div class="emp-card">' +
                    '<div class="emp-card-header"><div class="emp-card-title-area"><div class="emp-card-name">' + escapeHtml(s.employeeName) + '</div><div class="emp-card-id">' + (s.month || '') + ' · ' + escapeHtml(s.position || '') + '</div></div>' +
                    '<span class="shift-badge shift-morning">💰</span></div>' +
                    '<div class="emp-card-body">' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💰</span><span>' + t('labelBaseSalary') + ': ' + (s.baseSalary || 0).toLocaleString() + ' ' + t('currencyIQD') + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">➕</span><span>' + t('labelBonus') + ': +' + (s.bonus || 0).toLocaleString() + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">➖</span><span>' + t('labelDeduction') + ': -' + (s.deduction || 0).toLocaleString() + '</span></div>' +
                        '<div class="emp-info-row"><span class="emp-info-icon">💳</span><span>' + t('labelAdvance') + ': -' + (s.advance || 0).toLocaleString() + '</span></div>' +
                        '<div class="emp-info-row" style="border-top:1px solid rgba(212,175,55,0.15);padding-top:6px;margin-top:4px;"><span class="emp-info-icon">💵</span><strong>' + t('labelFinalCost') + ': ' + (s.finalSalary || 0).toLocaleString() + ' ' + t('currencyIQD') + '</strong></div>' +
                    '</div>' +
                    '<div class="emp-card-actions"><button class="btn-edit-sm" onclick="openSalaryModal(\'' + s.id + '\')">✏️</button><button class="btn-resign-sm" onclick="deleteSalary(\'' + s.id + '\')">🗑</button></div>' +
                '</div>';
            }).join('');
        }
        updateStats();
    }

    // =============================================
    //  TAB SWITCHING
    // =============================================
    window.switchStaffTab = function (tab) {
        currentTab = tab;
        document.querySelectorAll('.staff-tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === tab); });
        document.querySelectorAll('.staff-section').forEach(function (s) { s.classList.toggle('active', s.id === 'section-' + tab); });
        var titles = { employees: t('staffManagement'), schedule: t('staffSchedule'), attendance: t('staffAttendance'), leaves: t('staffLeaves'), salary: t('staffSalary') };
        var pageTitle = document.getElementById('pageTitle');
        if (pageTitle) pageTitle.textContent = titles[tab] || t('staffManagement');
        if (tab === 'employees') renderEmployees();
        if (tab === 'schedule') renderSchedule();
        if (tab === 'attendance') renderAttendance();
        if (tab === 'leaves') renderLeaves();
        if (tab === 'salary') renderSalary();
    };

    // =============================================
    //  GLOBAL EXPORTS
    // =============================================
    window.loadAll = loadAll;
    window.renderEmployees = renderEmployees;
    window.renderSchedule = renderSchedule;
    window.renderAttendance = renderAttendance;
    window.renderLeaves = renderLeaves;
    window.renderSalary = renderSalary;

    window.openEmployeeModal = openEmployeeModal;
    window.closeEmployeeModal = closeEmployeeModal;
    window.saveEmployee = saveEmployee;
    window.resignEmployee = resignEmployee;
    window.viewEmployee = viewEmployee;
    window.closeEmpDetailModal = closeEmpDetailModal;
    window.openScheduleModal = openScheduleModal;
    window.closeScheduleModal = closeScheduleModal;
    window.saveSchedule = saveSchedule;
    window.deleteSchedule = deleteSchedule;
    window.updateShiftTimes = updateShiftTimes;
    window.openAttendanceModal = openAttendanceModal;
    window.closeAttendanceModal = closeAttendanceModal;
    window.saveAttendance = saveAttendance;
    window.deleteAttendance = deleteAttendance;
    window.openLeaveModal = openLeaveModal;
    window.closeLeaveModal = closeLeaveModal;
    window.saveLeave = saveLeave;
    window.deleteLeave = deleteLeave;
    window.approveLeave = approveLeave;
    window.rejectLeave = rejectLeave;
    window.openSalaryModal = openSalaryModal;
    window.closeSalaryModal = closeSalaryModal;
    window.saveSalary = saveSalary;
    window.deleteSalary = deleteSalary;

    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // Reuse admin sidebar logic
    function initSidebar() {
        var sidebar = document.getElementById('adminSidebar');
        var hamburger = document.getElementById('sidebarHamburger');
        var closeBtn = document.getElementById('sidebarClose');
        var overlay = document.getElementById('sidebarOverlay');
        if (!sidebar) return;
        function open() { sidebar.classList.add('open'); if (overlay) overlay.classList.add('active'); }
        function close() { sidebar.classList.remove('open'); if (overlay) overlay.classList.remove('active'); }
        if (hamburger) hamburger.addEventListener('click', function (e) { e.stopPropagation(); open(); });
        if (closeBtn) closeBtn.addEventListener('click', close);
        if (overlay) overlay.addEventListener('click', close);
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sidebar.classList.contains('open')) close(); });
    }

    function initTheme() {
        var btn = document.getElementById('adminThemeToggle');
        if (!btn) return;
        btn.addEventListener('click', function () {
            document.body.classList.toggle('light-mode');
            btn.textContent = document.body.classList.contains('light-mode') ? '☀️' : '🌙';
            localStorage.setItem('adminTheme', document.body.classList.contains('light-mode') ? 'light' : 'dark');
        });
        if (localStorage.getItem('adminTheme') === 'light') { document.body.classList.add('light-mode'); btn.textContent = '☀️'; }
    }

    function wireLangButtons() {
        var lang = localStorage.getItem('selectedLang') || 'ku';
        document.querySelectorAll('.admin-lang-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
        });
        document.querySelectorAll('.admin-lang-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var l = this.getAttribute('data-lang');
                localStorage.setItem('selectedLang', l);
                document.querySelectorAll('.admin-lang-btn').forEach(function (b) { b.classList.remove('active'); });
                this.classList.add('active');
                document.documentElement.dir = (l === 'ar' || l === 'ku') ? 'rtl' : 'ltr';
                document.documentElement.lang = l;
                if (typeof applyLanguageUI === 'function') applyLanguageUI(l);
            });
        });
    }

    document.addEventListener('DOMContentLoaded', function() {
        init();
        initSidebar();
        initTheme();
        wireLangButtons();
    });

    // Called by admin.js when staff is loaded inside admin panel
    window.StaffApp = {
        init: function(container) {
            window._staffEmbedded = true;
            // Inject staff HTML into the admin content area
            if (container && !document.getElementById('staffTabs')) {
                fetch('staff.html')
                    .then(function(r) { return r.text(); })
                    .then(function(html) {
                        var parser = new DOMParser();
                        var doc = parser.parseFromString(html, 'text/html');
                        var content = doc.getElementById('staffContent');
                        if (content) {
                            container.innerHTML = '';
                            container.appendChild(content.cloneNode(true));
                        } else {
                            container.innerHTML = '<p style="color:#C62828;padding:20px;">Error loading staff module</p>';
                            return;
                        }
                        init();
                    })
                    .catch(function(err) {
                        container.innerHTML = '<p style="color:#C62828;padding:20px;">Error: ' + err.message + '</p>';
                    });
            } else if (container && document.getElementById('staffTabs')) {
                init();
            }
        }
    };
})();
