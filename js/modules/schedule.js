// schedule.js — Staff Scheduling System
// Manage employee shifts and working hours

(function () {
    'use strict';

    var schedules = [];

    // Initialize scheduling system
    function initSchedule() {
        loadSchedules();
    }

    // Load all schedules
    function loadSchedules() {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.getAll('schedules').then(function(data) {
                schedules = data;
                renderSchedule();
            }).catch(function(err) {
                console.error('Error loading schedules:', err);
            });
        } else {
            var db = firebase.firestore();
            db.collection('schedules').orderBy('date', 'asc').get()
                .then(function(snap) {
                    schedules = [];
                    snap.forEach(function(doc) {
                        var schedule = doc.data();
                        schedule.id = doc.id;
                        schedules.push(schedule);
                    });
                    renderSchedule();
                })
                .catch(function(err) {
                    console.error('Error loading schedules:', err);
                });
        }
    }

    // Render schedule list
    function renderSchedule() {
        var container = document.getElementById('scheduleList');
        if (!container) return;

        if (schedules.length === 0) {
            container.innerHTML = '<div class="empty-state" style="padding:40px;text-align:center;color:var(--text-secondary,#888);">No schedules yet</div>';
            return;
        }

        var html = '<div class="schedule-grid">';
        schedules.forEach(function(schedule) {
            html += '<div class="schedule-card" data-id="' + schedule.id + '">' +
                '<div class="schedule-header">' +
                    '<div class="schedule-date">' + schedule.date + '</div>' +
                    '<div class="schedule-day">' + getDayName(schedule.date) + '</div>' +
                '</div>' +
                '<div class="schedule-body">' +
                    '<div class="schedule-employee">' +
                        '<span class="employee-label">Employee:</span>' +
                        '<span class="employee-value">' + schedule.employeeName + '</span>' +
                    '</div>' +
                    '<div class="schedule-shift">' +
                        '<span class="shift-label">Shift:</span>' +
                        '<span class="shift-value">' + schedule.shift + '</span>' +
                    '</div>' +
                    '<div class="schedule-time">' +
                        '<span class="time-label">Time:</span>' +
                        '<span class="time-value">' + schedule.startTime + ' - ' + schedule.endTime + '</span>' +
                    '</div>' +
                    '<div class="schedule-role">' +
                        '<span class="role-label">Role:</span>' +
                        '<span class="role-value">' + schedule.role + '</span>' +
                    '</div>' +
                '</div>' +
                '<div class="schedule-actions">' +
                    '<button onclick="window.Schedule.editSchedule(\'' + schedule.id + '\')" class="btn-edit">Edit</button>' +
                    '<button onclick="window.Schedule.deleteSchedule(\'' + schedule.id + '\')" class="btn-delete">Delete</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div>';
        container.innerHTML = html;
    }

    // Get day name from date
    function getDayName(dateStr) {
        var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        var date = new Date(dateStr);
        return days[date.getDay()];
    }

    // Create new schedule
    function createSchedule(data) {
        var scheduleData = {
            employeeName: data.employeeName,
            employeeId: data.employeeId || '',
            date: data.date,
            shift: data.shift,
            startTime: data.startTime,
            endTime: data.endTime,
            role: data.role,
            notes: data.notes || '',
            createdAt: new Date().toISOString()
        };

        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.add('schedules', scheduleData).then(function(id) {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'schedules', 
                    type: 'add', 
                    data: scheduleData 
                });
                loadSchedules();
                alert('Schedule created successfully!');
            }).catch(function(err) {
                alert('Error creating schedule: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('schedules').add(scheduleData)
                .then(function() {
                    loadSchedules();
                    alert('Schedule created successfully!');
                })
                .catch(function(err) {
                    alert('Error creating schedule: ' + err.message);
                });
        }
    }

    // Edit schedule
    function editSchedule(id) {
        var schedule = schedules.find(function(s) { return s.id === id; });
        if (!schedule) return;

        showScheduleModal(schedule);
    }

    // Delete schedule
    function deleteSchedule(id) {
        if (!confirm('Are you sure you want to delete this schedule?')) return;
        
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.remove('schedules', { id: id }).then(function() {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'schedules', 
                    type: 'delete', 
                    data: { id: id } 
                });
                loadSchedules();
            }).catch(function(err) {
                alert('Error deleting schedule: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('schedules').doc(id).delete()
                .then(function() {
                    loadSchedules();
                })
                .catch(function(err) {
                    alert('Error deleting schedule: ' + err.message);
                });
        }
    }

    // Show schedule modal
    function showScheduleModal(schedule) {
        var modal = document.getElementById('scheduleModal');
        var isEdit = schedule && schedule.id;

        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'scheduleModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="modal-container">
                <div class="modal-header">
                    <h3>${isEdit ? 'Edit Schedule' : 'New Schedule'}</h3>
                    <button class="modal-close" onclick="window.Schedule.closeModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Employee Name *</label>
                        <input type="text" id="schEmployeeName" class="form-input" value="${isEdit ? schedule.employeeName : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>Date *</label>
                        <input type="date" id="schDate" class="form-input" value="${isEdit ? schedule.date : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>Shift *</label>
                        <select id="schShift" class="form-select" required>
                            <option value="">Select Shift</option>
                            <option value="Morning" ${isEdit && schedule.shift === 'Morning' ? 'selected' : ''}>Morning (6:00 - 14:00)</option>
                            <option value="Afternoon" ${isEdit && schedule.shift === 'Afternoon' ? 'selected' : ''}>Afternoon (14:00 - 22:00)</option>
                            <option value="Evening" ${isEdit && schedule.shift === 'Evening' ? 'selected' : ''}>Evening (22:00 - 6:00)</option>
                            <option value="Custom" ${isEdit && schedule.shift === 'Custom' ? 'selected' : ''}>Custom</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Start Time *</label>
                        <input type="time" id="schStartTime" class="form-input" value="${isEdit ? schedule.startTime : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>End Time *</label>
                        <input type="time" id="schEndTime" class="form-input" value="${isEdit ? schedule.endTime : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>Role *</label>
                        <select id="schRole" class="form-select" required>
                            <option value="">Select Role</option>
                            <option value="Admin" ${isEdit && schedule.role === 'Admin' ? 'selected' : ''}>Admin</option>
                            <option value="Captain" ${isEdit && schedule.role === 'Captain' ? 'selected' : ''}>Captain</option>
                            <option value="Kitchen" ${isEdit && schedule.role === 'Kitchen' ? 'selected' : ''}>Kitchen</option>
                            <option value="Cashier" ${isEdit && schedule.role === 'Cashier' ? 'selected' : ''}>Cashier</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Notes</label>
                        <textarea id="schNotes" class="form-textarea" rows="3">${isEdit ? schedule.notes : ''}</textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="window.Schedule.closeModal()">Cancel</button>
                    <button class="btn-primary" onclick="window.Schedule.submitModal('${isEdit ? schedule.id : ''}')">${isEdit ? 'Update' : 'Create'}</button>
                </div>
            </div>
        `;

        // Set minimum date to today
        var today = new Date().toISOString().split('T')[0];
        document.getElementById('schDate').setAttribute('min', today);

        modal.classList.add('active');
    }

    // Close modal
    function closeModal() {
        var modal = document.getElementById('scheduleModal');
        if (modal) modal.classList.remove('active');
    }

    // Submit from modal
    function submitModal(id) {
        var employeeName = document.getElementById('schEmployeeName').value.trim();
        var date = document.getElementById('schDate').value;
        var shift = document.getElementById('schShift').value;
        var startTime = document.getElementById('schStartTime').value;
        var endTime = document.getElementById('schEndTime').value;
        var role = document.getElementById('schRole').value;
        var notes = document.getElementById('schNotes').value.trim();

        if (!employeeName || !date || !shift || !startTime || !endTime || !role) {
            alert('Please fill in all required fields');
            return;
        }

        var data = {
            employeeName: employeeName,
            date: date,
            shift: shift,
            startTime: startTime,
            endTime: endTime,
            role: role,
            notes: notes
        };

        if (id) {
            // Update existing
            var schedule = schedules.find(function(s) { return s.id === id; });
            if (schedule) {
                Object.assign(schedule, data);
                
                if (window.OfflineDB && !window.OfflineDB.isOnline()) {
                    window.OfflineDB.update('schedules', schedule).then(function() {
                        window.OfflineDB.addToSyncQueue({ 
                            collection: 'schedules', 
                            type: 'update', 
                            data: schedule 
                        });
                        loadSchedules();
                        closeModal();
                        alert('Schedule updated successfully!');
                    }).catch(function(err) {
                        alert('Error updating schedule: ' + err.message);
                    });
                } else {
                    var db = firebase.firestore();
                    db.collection('schedules').doc(id).update(data)
                        .then(function() {
                            loadSchedules();
                            closeModal();
                            alert('Schedule updated successfully!');
                        })
                        .catch(function(err) {
                            alert('Error updating schedule: ' + err.message);
                        });
                }
            }
        } else {
            // Create new
            createSchedule(data);
            closeModal();
        }
    }

    // Get schedules for date range
    function getSchedulesForDateRange(startDate, endDate) {
        return schedules.filter(function(s) {
            return s.date >= startDate && s.date <= endDate;
        });
    }

    // Get schedules for employee
    function getSchedulesForEmployee(employeeName) {
        return schedules.filter(function(s) {
            return s.employeeName === employeeName;
        });
    }

    // Public API
    window.Schedule = {
        init: initSchedule,
        create: createSchedule,
        edit: editSchedule,
        delete: deleteSchedule,
        show: showScheduleModal,
        close: closeModal,
        closeModal: closeModal,
        submitModal: submitModal,
        getSchedulesForDateRange: getSchedulesForDateRange,
        getSchedulesForEmployee: getSchedulesForEmployee
    };

    // Auto-initialize if on schedule page
    if (document.getElementById('scheduleList')) {
        initSchedule();
    }

})();
