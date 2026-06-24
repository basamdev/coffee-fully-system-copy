// feedback.js — Customer Feedback and Rating System
// Collects customer ratings after orders are completed

(function () {
    'use strict';

    var feedbackData = [];

    // Initialize feedback system
    function initFeedback() {
        loadFeedback();
    }

    // Load all feedback
    function loadFeedback() {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.getAll('feedback').then(function(data) {
                feedbackData = data;
                renderFeedback();
            }).catch(function(err) {
                console.error('Error loading feedback:', err);
            });
        } else {
            var db = firebase.firestore();
            db.collection('feedback').orderBy('createdAt', 'desc').get()
                .then(function(snap) {
                    feedbackData = [];
                    snap.forEach(function(doc) {
                        var f = doc.data();
                        f.id = doc.id;
                        feedbackData.push(f);
                    });
                    renderFeedback();
                })
                .catch(function(err) {
                    console.error('Error loading feedback:', err);
                });
        }
    }

    // Render feedback list
    function renderFeedback() {
        var container = document.getElementById('feedbackList');
        if (!container) return;

        if (feedbackData.length === 0) {
            container.innerHTML = '<div class="empty-state" style="padding:40px;text-align:center;color:var(--text-secondary,#888);">No feedback yet</div>';
            return;
        }

        var html = '<div class="feedback-grid">';
        feedbackData.forEach(function(f) {
            var stars = renderStars(f.rating);
            html += '<div class="feedback-card" data-id="' + f.id + '">' +
                '<div class="feedback-header">' +
                    '<div class="feedback-order">Order #' + (f.orderId || 'N/A') + '</div>' +
                    '<div class="feedback-date">' + formatDate(f.createdAt) + '</div>' +
                '</div>' +
                '<div class="feedback-rating">' + stars + '</div>' +
                '<div class="feedback-comment">' + (f.comment || 'No comment') + '</div>' +
                (f.customerName ? '<div class="feedback-customer">By: ' + f.customerName + '</div>' : '') +
                '<div class="feedback-actions">' +
                    '<button onclick="window.Feedback.deleteFeedback(\'' + f.id + '\')" class="btn-delete">Delete</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div>';
        container.innerHTML = html;
    }

    // Render star rating
    function renderStars(rating) {
        var stars = '';
        for (var i = 1; i <= 5; i++) {
            if (i <= rating) {
                stars += '⭐';
            } else {
                stars += '☆';
            }
        }
        return stars;
    }

    // Format date
    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        var date = new Date(dateStr);
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    }

    // Submit feedback
    function submitFeedback(data) {
        var feedback = {
            orderId: data.orderId,
            rating: data.rating,
            comment: data.comment || '',
            customerName: data.customerName || '',
            createdAt: new Date().toISOString()
        };

        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.add('feedback', feedback).then(function(id) {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'feedback', 
                    type: 'add', 
                    data: feedback 
                });
                alert('Thank you for your feedback!');
            }).catch(function(err) {
                alert('Error submitting feedback: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('feedback').add(feedback)
                .then(function() {
                    alert('Thank you for your feedback!');
                })
                .catch(function(err) {
                    alert('Error submitting feedback: ' + err.message);
                });
        }
    }

    // Delete feedback
    function deleteFeedback(id) {
        if (!confirm('Are you sure you want to delete this feedback?')) return;
        
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.remove('feedback', { id: id }).then(function() {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'feedback', 
                    type: 'delete', 
                    data: { id: id } 
                });
                loadFeedback();
            }).catch(function(err) {
                alert('Error deleting feedback: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('feedback').doc(id).delete()
                .then(function() {
                    loadFeedback();
                })
                .catch(function(err) {
                    alert('Error deleting feedback: ' + err.message);
                });
        }
    }

    // Show feedback modal for customer
    function showFeedbackModal(orderId) {
        var modal = document.getElementById('feedbackModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'feedbackModal';
            modal.className = 'modal';
            modal.innerHTML = `
                <div class="modal-content feedback-modal">
                    <div class="modal-header">
                        <h3>Rate Your Experience</h3>
                        <button class="modal-close" onclick="window.Feedback.closeModal()">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label>How was your experience?</label>
                            <div class="star-rating" id="starRating">
                                <span class="star" data-rating="1">☆</span>
                                <span class="star" data-rating="2">☆</span>
                                <span class="star" data-rating="3">☆</span>
                                <span class="star" data-rating="4">☆</span>
                                <span class="star" data-rating="5">☆</span>
                            </div>
                            <input type="hidden" id="feedbackRating" value="0">
                        </div>
                        <div class="form-group">
                            <label>Your Name (Optional)</label>
                            <input type="text" id="feedbackCustomerName">
                        </div>
                        <div class="form-group">
                            <label>Additional Comments (Optional)</label>
                            <textarea id="feedbackComment" rows="3" placeholder="Tell us more about your experience..."></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-cancel" onclick="window.Feedback.closeModal()">Cancel</button>
                        <button class="btn-primary" onclick="window.Feedback.submitModal('${orderId || ''}')">Submit Feedback</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            // Setup star rating interaction
            var stars = modal.querySelectorAll('.star');
            stars.forEach(function(star) {
                star.addEventListener('click', function() {
                    var rating = parseInt(this.getAttribute('data-rating'));
                    document.getElementById('feedbackRating').value = rating;
                    updateStars(rating);
                });
            });
        }

        modal.style.display = 'flex';
    }

    // Update star display
    function updateStars(rating) {
        var stars = document.querySelectorAll('.star');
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

    // Close modal
    function closeModal() {
        var modal = document.getElementById('feedbackModal');
        if (modal) modal.style.display = 'none';
    }

    // Submit from modal
    function submitModal(orderId) {
        var rating = parseInt(document.getElementById('feedbackRating').value);
        var customerName = document.getElementById('feedbackCustomerName').value.trim();
        var comment = document.getElementById('feedbackComment').value.trim();

        if (rating === 0) {
            alert('Please select a rating');
            return;
        }

        submitFeedback({
            orderId: orderId,
            rating: rating,
            customerName: customerName,
            comment: comment
        });

        closeModal();
    }

    // Get average rating
    function getAverageRating() {
        if (feedbackData.length === 0) return 0;
        var total = feedbackData.reduce(function(sum, f) {
            return sum + (f.rating || 0);
        }, 0);
        return (total / feedbackData.length).toFixed(1);
    }

    // Get rating distribution
    function getRatingDistribution() {
        var distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        feedbackData.forEach(function(f) {
            var rating = f.rating || 0;
            if (rating >= 1 && rating <= 5) {
                distribution[rating]++;
            }
        });
        return distribution;
    }

    // Public API
    window.Feedback = {
        init: initFeedback,
        submit: submitFeedback,
        delete: deleteFeedback,
        show: showFeedbackModal,
        close: closeModal,
        submitModal: submitModal,
        getAverageRating: getAverageRating,
        getRatingDistribution: getRatingDistribution
    };

    // Auto-initialize if on feedback page
    if (document.getElementById('feedbackList')) {
        initFeedback();
    }

})();
