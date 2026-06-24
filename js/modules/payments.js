// payments.js — Payment Integration for Kurdistan/Erbil
// Supports FIB, Q Card, FastPay, and Cash payments

(function () {
    'use strict';

    // Payment methods available in Kurdistan/Erbil
    var paymentMethods = {
        cash: {
            id: 'cash',
            name: 'Cash',
            icon: '💵',
            description: 'Pay with cash'
        },
        fib: {
            id: 'fib',
            name: 'FIB',
            icon: '🏦',
            description: 'First Iraqi Bank Card'
        },
        qcard: {
            id: 'qcard',
            name: 'Q Card',
            icon: '💳',
            description: 'Q Card Payment'
        },
        fastpay: {
            id: 'fastpay',
            name: 'FastPay',
            icon: '📱',
            description: 'FastPay Mobile Payment'
        }
    };

    // Show payment method selection modal
    function showPaymentModal(totalAmount, onPaymentComplete) {
        var modal = document.getElementById('paymentModal');
        
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'paymentModal';
            modal.className = 'modal';
            document.body.appendChild(modal);
        }

        var methodsHtml = '';
        Object.values(paymentMethods).forEach(function(method) {
            methodsHtml += `
                <div class="payment-method-card" data-method="${method.id}" onclick="window.Payments.selectPayment('${method.id}')">
                    <div class="payment-method-icon">${method.icon}</div>
                    <div class="payment-method-name">${method.name}</div>
                    <div class="payment-method-desc">${method.description}</div>
                </div>
            `;
        });

        modal.innerHTML = `
            <div class="modal-content payment-modal">
                <div class="modal-header">
                    <h3>Select Payment Method</h3>
                    <button class="modal-close" onclick="window.Payments.closeModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="payment-total">
                        <span class="total-label">Total Amount:</span>
                        <span class="total-amount">${totalAmount.toLocaleString()} IQD</span>
                    </div>
                    <div class="payment-methods-grid">
                        ${methodsHtml}
                    </div>
                    <div id="paymentDetails" class="payment-details" style="display:none;">
                        <div class="payment-details-header">Payment Details</div>
                        <div id="paymentDetailsContent"></div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" onclick="window.Payments.closeModal()">Cancel</button>
                    <button class="btn-primary" id="confirmPaymentBtn" onclick="window.Payments.confirmPayment()" disabled>Confirm Payment</button>
                </div>
            </div>
        `;

        modal.style.display = 'flex';
        window.Payments.currentTotal = totalAmount;
        window.Payments.selectedMethod = null;
        window.Payments.onPaymentComplete = onPaymentComplete;
    }

    // Select payment method
    function selectPayment(methodId) {
        var method = paymentMethods[methodId];
        if (!method) return;

        window.Payments.selectedMethod = method;
        
        // Update UI
        document.querySelectorAll('.payment-method-card').forEach(function(card) {
            card.classList.remove('selected');
            if (card.getAttribute('data-method') === methodId) {
                card.classList.add('selected');
            }
        });

        // Show payment details based on method
        var detailsDiv = document.getElementById('paymentDetails');
        var detailsContent = document.getElementById('paymentDetailsContent');
        var confirmBtn = document.getElementById('confirmPaymentBtn');

        if (methodId === 'cash') {
            detailsDiv.style.display = 'none';
            confirmBtn.disabled = false;
        } else {
            detailsDiv.style.display = 'block';
            detailsContent.innerHTML = `
                <div class="form-group">
                    <label>${method.name} Number / ID</label>
                    <input type="text" id="paymentCardNumber" placeholder="Enter card number or ID">
                </div>
                <div class="form-group">
                    <label>Transaction Reference (Optional)</label>
                    <input type="text" id="paymentReference" placeholder="Transaction reference">
                </div>
            `;
            confirmBtn.disabled = false;
        }
    }

    // Confirm payment
    function confirmPayment() {
        var method = window.Payments.selectedMethod;
        if (!method) {
            alert('Please select a payment method');
            return;
        }

        var paymentData = {
            method: method.id,
            methodName: method.name,
            amount: window.Payments.currentTotal,
            timestamp: new Date().toISOString()
        };

        // Add additional details for non-cash payments
        if (method.id !== 'cash') {
            var cardNumber = document.getElementById('paymentCardNumber');
            var reference = document.getElementById('paymentReference');
            
            if (cardNumber && !cardNumber.value.trim()) {
                alert('Please enter card number or ID');
                return;
            }
            
            paymentData.cardNumber = cardNumber ? cardNumber.value.trim() : '';
            paymentData.reference = reference ? reference.value.trim() : '';
        }

        // Call the completion callback
        if (window.Payments.onPaymentComplete) {
            window.Payments.onPaymentComplete(paymentData);
        }

        closeModal();
    }

    // Close modal
    function closeModal() {
        var modal = document.getElementById('paymentModal');
        if (modal) modal.style.display = 'none';
    }

    // Process payment (save to database)
    function processPayment(orderData, paymentData) {
        var transactionData = {
            orderId: orderData.orderId || 'cashier-' + Date.now(),
            items: orderData.items || [],
            totalAmount: paymentData.amount,
            paymentMethod: paymentData.method,
            paymentMethodName: paymentData.methodName,
            cardNumber: paymentData.cardNumber || '',
            reference: paymentData.reference || '',
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            createdAt: new Date().toISOString(),
            tableNumber: orderData.tableNumber || 'cashier'
        };

        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.add('transactions', transactionData).then(function(id) {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'transactions', 
                    type: 'add', 
                    data: transactionData 
                });
                return true;
            }).catch(function(err) {
                console.error('Error processing payment:', err);
                return false;
            });
        } else {
            var db = firebase.firestore();
            return db.collection('transactions').add(transactionData)
                .then(function() {
                    return true;
                })
                .catch(function(err) {
                    console.error('Error processing payment:', err);
                    return false;
                });
        }
    }

    // Get payment statistics
    function getPaymentStats(startDate, endDate) {
        // This would fetch payment statistics from the database
        // For now, return a placeholder
        return {
            cash: 0,
            fib: 0,
            qcard: 0,
            fastpay: 0,
            total: 0
        };
    }

    // Public API
    window.Payments = {
        show: showPaymentModal,
        select: selectPayment,
        confirm: confirmPayment,
        close: closeModal,
        process: processPayment,
        getStats: getPaymentStats,
        methods: paymentMethods
    };

})();
