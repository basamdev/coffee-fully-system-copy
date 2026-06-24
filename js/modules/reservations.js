// reservations.js — Table Reservation Management System
// Admin can create, view, and manage table reservations
// Auto-removes no-show reservations

(function () {
    'use strict';

    var reservations = [];
    var tables = [];

    // Initialize reservation system
    function initReservations() {
        loadReservations();
        loadTables();
        setupAutoRemovalCheck();
    }

    // Load all reservations
    function loadReservations() {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.getAll('reservations').then(function(data) {
                reservations = data;
                renderReservations();
            }).catch(function(err) {
                console.error('Error loading reservations:', err);
            });
        } else {
            var db = firebase.firestore();
            db.collection('reservations').orderBy('createdAt', 'desc').get()
                .then(function(snap) {
                    reservations = [];
                    snap.forEach(function(doc) {
                        var r = doc.data();
                        r.id = doc.id;
                        reservations.push(r);
                    });
                    console.log('Loaded reservations:', reservations);
                    renderReservations();
                })
                .catch(function(err) {
                    console.error('Error loading reservations:', err);
                });
        }
    }

    // Load tables for reservation selection
    function loadTables() {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.getAll('tables').then(function(data) {
                tables = data;
            }).catch(function(err) {
                console.error('Error loading tables:', err);
            });
        } else {
            var db = firebase.firestore();
            db.collection('tables').get()
                .then(function(snap) {
                    tables = [];
                    snap.forEach(function(doc) {
                        var t = doc.data();
                        t.id = doc.id;
                        tables.push(t);
                    });
                })
                .catch(function(err) {
                    console.error('Error loading tables:', err);
                });
        }
    }

    // Setup automatic removal of no-show reservations
    function setupAutoRemovalCheck() {
        // Check every 5 minutes for expired reservations
        setInterval(checkExpiredReservations, 5 * 60 * 1000);
        // Also check on load
        checkExpiredReservations();
    }

    // Check and remove expired reservations (no-shows)
    function checkExpiredReservations() {
        var now = new Date();
        var expiredIds = [];

        reservations.forEach(function(r) {
            var reservationDateTime = new Date(r.reservationDate + 'T' + r.reservationTime);
            // If reservation time passed by more than 30 minutes, consider it no-show
            var expiredTime = new Date(reservationDateTime.getTime() + 30 * 60 * 1000);
            
            if (now > expiredTime && r.status !== 'completed' && r.status !== 'cancelled') {
                expiredIds.push(r.id);
            }
        });

        if (expiredIds.length > 0) {
            removeExpiredReservations(expiredIds);
        }
    }

    // Remove expired reservations
    function removeExpiredReservations(ids) {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            ids.forEach(function(id) {
                window.OfflineDB.remove('reservations', { id: id }).then(function() {
                    window.OfflineDB.addToSyncQueue({ 
                        collection: 'reservations', 
                        type: 'delete', 
                        data: { id: id } 
                    });
                });
            });
            loadReservations();
        } else {
            var db = firebase.firestore();
            var batch = db.batch();
            ids.forEach(function(id) {
                batch.delete(db.collection('reservations').doc(id));
            });
            batch.commit().then(function() {
                console.log('Removed ' + ids.length + ' expired reservations');
                loadReservations();
            }).catch(function(err) {
                console.error('Error removing expired reservations:', err);
            });
        }
    }

    // Render reservations list
    function renderReservations() {
        var container = document.getElementById('reservationsList');
        if (!container) return;

        if (reservations.length === 0) {
            container.innerHTML = '<div class="empty-state" style="padding:40px;text-align:center;color:var(--text-secondary,#888);">No reservations yet</div>';
            return;
        }

        var html = '<div class="reservations-grid">';
        reservations.forEach(function(r) {
            var statusClass = r.status === 'confirmed' ? 'status-confirmed' : 
                              r.status === 'completed' ? 'status-completed' : 
                              r.status === 'cancelled' ? 'status-cancelled' : 'status-pending';
            
            html += '<div class="reservation-card" data-id="' + r.id + '">' +
                '<div class="reservation-header">' +
                    '<div class="reservation-table">Table ' + r.tableNumber + '</div>' +
                    '<div class="reservation-status ' + statusClass + '">' + r.status.toUpperCase() + '</div>' +
                '</div>' +
                '<div class="reservation-body">' +
                    '<div class="reservation-info">' +
                        '<span class="info-label">Customer:</span>' +
                        '<span class="info-value">' + r.customerName + '</span>' +
                    '</div>' +
                    '<div class="reservation-info">' +
                        '<span class="info-label">Phone:</span>' +
                        '<span class="info-value">' + (r.customerPhone || 'N/A') + '</span>' +
                    '</div>' +
                    '<div class="reservation-info">' +
                        '<span class="info-label">Date:</span>' +
                        '<span class="info-value">' + r.reservationDate + '</span>' +
                    '</div>' +
                    '<div class="reservation-info">' +
                        '<span class="info-label">Time:</span>' +
                        '<span class="info-value">' + r.reservationTime + '</span>' +
                    '</div>' +
                    '<div class="reservation-info">' +
                        '<span class="info-label">Guests:</span>' +
                        '<span class="info-value">' + r.guestsCount + '</span>' +
                    '</div>' +
                    (r.notes ? '<div class="reservation-notes">' + r.notes + '</div>' : '') +
                '</div>' +
                '<div class="reservation-actions">' +
                    (r.tableNumber === 'TBD' ? 
                        '<button onclick="window.Reservations.assignTable(\'' + r.id + '\')" class="btn-assign">Assign Table</button>' : '') +
                    (r.status === 'pending' || r.status === 'confirmed' ? 
                        '<button onclick="window.Reservations.confirmReservation(\'' + r.id + '\')" class="btn-confirm">Confirm</button>' +
                        '<button onclick="window.Reservations.cancelReservation(\'' + r.id + '\')" class="btn-cancel">Cancel</button>' : '') +
                    (r.status === 'confirmed' ? 
                        '<button onclick="window.Reservations.completeReservation(\'' + r.id + '\')" class="btn-complete">Complete</button>' : '') +
                    '<button onclick="window.Reservations.deleteReservation(\'' + r.id + '\')" class="btn-delete">Delete</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div>';
        container.innerHTML = html;
    }

    // Create new reservation
    function createReservation(data) {
        var reservationData = {
            customerName: data.customerName,
            customerPhone: data.customerPhone || '',
            tableNumber: data.tableNumber,
            reservationDate: data.reservationDate,
            reservationTime: data.reservationTime,
            guestsCount: data.guestsCount,
            notes: data.notes || '',
            status: 'pending',
            createdAt: new Date().toISOString(),
            createdBy: window.auth && window.auth.currentUser ? window.auth.currentUser.email : 'admin'
        };

        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.add('reservations', reservationData).then(function(id) {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'reservations', 
                    type: 'add', 
                    data: reservationData 
                });
                loadReservations();
                alert('Reservation created successfully!');
            }).catch(function(err) {
                alert('Error creating reservation: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('reservations').add(reservationData)
                .then(function() {
                    loadReservations();
                    alert('Reservation created successfully!');
                })
                .catch(function(err) {
                    alert('Error creating reservation: ' + err.message);
                });
        }
    }

    // Confirm reservation
    function confirmReservation(id) {
        updateReservationStatus(id, 'confirmed');
    }

    // Cancel reservation
    function cancelReservation(id) {
        if (!confirm('Are you sure you want to cancel this reservation?')) return;
        updateReservationStatus(id, 'cancelled');
    }

    // Complete reservation (customer showed up)
    function completeReservation(id) {
        updateReservationStatus(id, 'completed');
    }

    // Delete reservation
    function deleteReservation(id) {
        if (!confirm('Are you sure you want to delete this reservation?')) return;
        
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.remove('reservations', { id: id }).then(function() {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'reservations', 
                    type: 'delete', 
                    data: { id: id } 
                });
                loadReservations();
            }).catch(function(err) {
                alert('Error deleting reservation: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('reservations').doc(id).delete()
                .then(function() {
                    loadReservations();
                })
                .catch(function(err) {
                    alert('Error deleting reservation: ' + err.message);
                });
        }
    }

    // Update reservation status
    function updateReservationStatus(id, status) {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.getAll('reservations').then(function(data) {
                var reservation = data.find(function(r) { return r.id === id; });
                if (reservation) {
                    reservation.status = status;
                    reservation.updatedAt = new Date().toISOString();
                    window.OfflineDB.update('reservations', reservation).then(function() {
                        window.OfflineDB.addToSyncQueue({ 
                            collection: 'reservations', 
                            type: 'update', 
                            data: reservation 
                        });
                        loadReservations();
                    });
                }
            }).catch(function(err) {
                alert('Error updating reservation: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('reservations').doc(id).update({
                status: status,
                updatedAt: new Date().toISOString()
            }).then(function() {
                loadReservations();
            }).catch(function(err) {
                alert('Error updating reservation: ' + err.message);
            });
        }
    }

    // Show reservation modal
    function showReservationModal() {
        var modal = document.getElementById('reservationModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'reservationModal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-container reservation-modal">
                    <button class="modal-close" onclick="window.Reservations.closeModal()">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                    <div class="modal-header">
                        <div class="modal-icon">📅</div>
                        <h2>گرتنی مێزی نوێ</h2>
                        <p>گرتنی مێز بۆ کافتریا</p>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" id="resNameCheck" onchange="window.Reservations.toggleInput('resCustomerName', this.checked)">
                                <span class="checkmark"></span>
                                <span>
                                    <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                        <circle cx="12" cy="7" r="4"></circle>
                                    </svg>
                                    ناوی کڕیار
                                </span>
                            </label>
                            <input type="text" id="resCustomerName" class="form-input" placeholder="ناوت بنووسە" disabled>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" id="resPhoneCheck" onchange="window.Reservations.toggleInput('resCustomerPhone', this.checked)">
                                <span class="checkmark"></span>
                                <span>
                                    <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                                    </svg>
                                    ژمارەی تەلەفۆن
                                </span>
                            </label>
                            <input type="tel" id="resCustomerPhone" class="form-input" placeholder="0750 XXX XXXX" disabled>
                        </div>
                        <div class="form-group">
                            <label>
                                <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="3" y1="9" x2="21" y2="9"></line>
                                    <line x1="9" y1="21" x2="9" y2="9"></line>
                                </svg>
                                ژمارەی مێز *
                            </label>
                            <select id="resTableNumber" class="form-select" required>
                                <option value="">مێز هەڵبژێرە</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>
                                <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="9" cy="7" r="4"></circle>
                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                                </svg>
                                چەند کەس؟ *
                            </label>
                            <select id="resGuests" class="form-select" required>
                                <option value="">هەڵبژێرە</option>
                                <option value="1">1 کەس</option>
                                <option value="2">2 کەس</option>
                                <option value="3">3 کەس</option>
                                <option value="4">4 کەس</option>
                                <option value="5">5 کەس</option>
                                <option value="6">6 کەس</option>
                                <option value="7">7 کەس</option>
                                <option value="8">8 کەس</option>
                                <option value="9">9 کەس</option>
                                <option value="10">10+ کەس</option>
                            </select>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>
                                    <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                        <line x1="16" y1="2" x2="16" y2="6"></line>
                                        <line x1="8" y1="2" x2="8" y2="6"></line>
                                        <line x1="3" y1="10" x2="21" y2="10"></line>
                                    </svg>
                                    بەرواری گرتنی مێز *
                                </label>
                                <input type="date" id="resDate" class="form-input" required>
                            </div>
                            <div class="form-group">
                                <label>
                                    <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <circle cx="12" cy="12" r="10"></circle>
                                        <polyline points="12 6 12 12 16 14"></polyline>
                                    </svg>
                                    کاتی گرتنی مێز *
                                </label>
                                <input type="time" id="resTime" class="form-input" required>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-secondary" onclick="window.Reservations.closeModal()">پاشگەزبوونەوە</button>
                        <button class="btn-primary" onclick="window.Reservations.submitReservation()">دروستکردن</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // Populate table options from 1 to 25
        var tableSelect = document.getElementById('resTableNumber');
        tableSelect.innerHTML = '<option value="">مێز هەڵبژێرە</option>';
        for (var i = 1; i <= 25; i++) {
            tableSelect.innerHTML += '<option value="' + i + '">مێز ' + i + '</option>';
        }

        // Set minimum date to today
        var today = new Date().toISOString().split('T')[0];
        document.getElementById('resDate').setAttribute('min', today);

        modal.classList.add('active');
    }

    // Toggle input enabled/disabled based on checkbox
    function toggleInput(inputId, checked) {
        var input = document.getElementById(inputId);
        if (input) {
            input.disabled = !checked;
        }
    }

    // Close modal
    function closeModal() {
        var modal = document.getElementById('reservationModal');
        if (modal) modal.classList.remove('active');
    }

    // Submit reservation form
    function submitReservation() {
        var nameCheck = document.getElementById('resNameCheck');
        var phoneCheck = document.getElementById('resPhoneCheck');
        var customerName = document.getElementById('resCustomerName').value.trim();
        var customerPhone = document.getElementById('resCustomerPhone').value.trim();
        var tableNumber = document.getElementById('resTableNumber').value;
        var reservationDate = document.getElementById('resDate').value;
        var reservationTime = document.getElementById('resTime').value;
        var guestsCount = parseInt(document.getElementById('resGuests').value);

        console.log('Admin submit reservation:', {
            customerName, customerPhone, tableNumber, reservationDate, reservationTime, guestsCount
        });

        // Validation for required fields
        if (!tableNumber || !reservationDate || !reservationTime || !guestsCount || guestsCount < 1) {
            alert('تکایە هەموو خانە پێویستەکان پڕ بکەوە');
            return;
        }

        // Validation for optional fields when checkboxes are checked
        if (nameCheck && nameCheck.checked && !customerName) {
            alert('تکایە ناوی کڕیار بنووسە');
            return;
        }

        if (phoneCheck && phoneCheck.checked && !customerPhone) {
            alert('تکایە ژمارەی تەلەفۆن بنووسە');
            return;
        }

        createReservation({
            customerName: nameCheck && nameCheck.checked ? customerName : '',
            customerPhone: phoneCheck && phoneCheck.checked ? customerPhone : '',
            tableNumber: tableNumber,
            reservationDate: reservationDate,
            reservationTime: reservationTime,
            guestsCount: guestsCount,
            notes: ''
        });

        closeModal();
    }

    // Assign table to reservation
    function assignTable(id) {
        var modal = document.getElementById('assignTableModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'assignTableModal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-container">
                    <button class="modal-close" onclick="window.Reservations.closeAssignTableModal()">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                    <div class="modal-header">
                        <div class="modal-icon">🪑</div>
                        <h2>Assign Table</h2>
                        <p>Select a table for this reservation</p>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label>
                                <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="3" y1="9" x2="21" y2="9"></line>
                                    <line x1="9" y1="21" x2="9" y2="9"></line>
                                </svg>
                                Table Number *
                            </label>
                            <select id="assignTableSelect" class="form-select" required>
                                <option value="">Select Table</option>
                            </select>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-secondary" onclick="window.Reservations.closeAssignTableModal()">Cancel</button>
                        <button class="btn-primary" onclick="window.Reservations.confirmAssignTable('${id}')">Assign</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // Populate table options from 1 to 25
        var tableSelect = document.getElementById('assignTableSelect');
        tableSelect.innerHTML = '<option value="">Select Table</option>';
        for (var i = 1; i <= 25; i++) {
            tableSelect.innerHTML += '<option value="' + i + '">Table ' + i + '</option>';
        }

        modal.classList.add('active');
    }

    // Close assign table modal
    function closeAssignTableModal() {
        var modal = document.getElementById('assignTableModal');
        if (modal) modal.classList.remove('active');
    }

    // Confirm table assignment
    function confirmAssignTable(id) {
        var tableSelect = document.getElementById('assignTableSelect');
        var tableNumber = tableSelect.value;
        
        if (!tableNumber) {
            alert('Please select a table');
            return;
        }
        
        var tableNum = parseInt(tableNumber);
        if (isNaN(tableNum) || tableNum < 1 || tableNum > 25) {
            alert('Please select a valid table');
            return;
        }
        
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.update('reservations', { id: id, tableNumber: tableNum.toString() }).then(function() {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'reservations', 
                    type: 'update', 
                    data: { id: id, tableNumber: tableNum.toString() } 
                });
                closeAssignTableModal();
                loadReservations();
            }).catch(function(err) {
                console.error('Error assigning table:', err);
            });
        } else {
            var db = firebase.firestore();
            db.collection('reservations').doc(id).update({
                tableNumber: tableNum.toString()
            })
            .then(function() {
                console.log('Table assigned');
                closeAssignTableModal();
                loadReservations();
            })
            .catch(function(err) {
                console.error('Error assigning table:', err);
            });
        }
    }

    // Public API
    window.Reservations = {
        init: initReservations,
        create: createReservation,
        confirm: confirmReservation,
        confirmReservation: confirmReservation,
        cancel: cancelReservation,
        cancelReservation: cancelReservation,
        complete: completeReservation,
        completeReservation: completeReservation,
        delete: deleteReservation,
        deleteReservation: deleteReservation,
        assignTable: assignTable,
        assignTable: assignTable,
        closeAssignTableModal: closeAssignTableModal,
        confirmAssignTable: confirmAssignTable,
        show: showReservationModal,
        close: closeModal,
        closeModal: closeModal,
        submit: submitReservation,
        submitReservation: submitReservation,
        toggleInput: toggleInput
    };

    // Auto-initialize if on reservations page
    if (document.getElementById('reservationsList')) {
        initReservations();
    }

})();
