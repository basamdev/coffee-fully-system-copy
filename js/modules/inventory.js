// inventory.js — Inventory Management System
// Track stock of coffee, milk, ingredients, and supplies

(function () {
    'use strict';

    var inventoryItems = [];

    // Initialize inventory system
    function initInventory() {
        loadInventory();
    }

    // Load all inventory items
    function loadInventory() {
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.getAll('inventory').then(function(data) {
                inventoryItems = data;
                renderInventory();
            }).catch(function(err) {
                console.error('Error loading inventory:', err);
            });
        } else {
            var db = firebase.firestore();
            db.collection('inventory').orderBy('name', 'asc').get()
                .then(function(snap) {
                    inventoryItems = [];
                    snap.forEach(function(doc) {
                        var item = doc.data();
                        item.id = doc.id;
                        inventoryItems.push(item);
                    });
                    renderInventory();
                })
                .catch(function(err) {
                    console.error('Error loading inventory:', err);
                });
        }
    }

    // Render inventory list
    function renderInventory() {
        var container = document.getElementById('inventoryList');
        if (!container) return;

        if (inventoryItems.length === 0) {
            container.innerHTML = '<div class="empty-state" style="padding:40px;text-align:center;color:var(--text-secondary,#888);">No inventory items yet</div>';
            return;
        }

        var html = '<div class="inventory-grid">';
        inventoryItems.forEach(function(item) {
            var stockLevel = getStockLevel(item.quantity, item.minQuantity);
            html += '<div class="inventory-card" data-id="' + item.id + '">' +
                '<div class="inventory-header">' +
                    '<div class="inventory-name">' + item.name + '</div>' +
                    '<div class="inventory-category">' + item.category + '</div>' +
                '</div>' +
                '<div class="inventory-body">' +
                    '<div class="inventory-quantity">' +
                        '<span class="quantity-label">Stock:</span>' +
                        '<span class="quantity-value ' + stockLevel + '">' + item.quantity + ' ' + item.unit + '</span>' +
                    '</div>' +
                    '<div class="inventory-min">' +
                        '<span class="min-label">Min:</span>' +
                        '<span class="min-value">' + item.minQuantity + ' ' + item.unit + '</span>' +
                    '</div>' +
                    '<div class="inventory-price">' +
                        '<span class="price-label">Price:</span>' +
                        '<span class="price-value">' + item.price.toLocaleString() + ' IQD</span>' +
                    '</div>' +
                    '<div class="inventory-supplier">' +
                        '<span class="supplier-label">Supplier:</span>' +
                        '<span class="supplier-value">' + (item.supplier || 'N/A') + '</span>' +
                    '</div>' +
                '</div>' +
                '<div class="inventory-actions">' +
                    '<button onclick="window.Inventory.adjustStock(\'' + item.id + '\', 1)" class="btn-add">+ Add</button>' +
                    '<button onclick="window.Inventory.adjustStock(\'' + item.id + '\', -1)" class="btn-remove">- Remove</button>' +
                    '<button onclick="window.Inventory.editItem(\'' + item.id + '\')" class="btn-edit">Edit</button>' +
                    '<button onclick="window.Inventory.deleteItem(\'' + item.id + '\')" class="btn-delete">Delete</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div>';
        container.innerHTML = html;
    }

    // Get stock level class
    function getStockLevel(quantity, minQuantity) {
        if (quantity <= minQuantity) return 'low-stock';
        if (quantity <= minQuantity * 2) return 'medium-stock';
        return 'good-stock';
    }

    // Create new inventory item
    function createInventoryItem(data) {
        var itemData = {
            name: data.name,
            category: data.category,
            quantity: data.quantity,
            minQuantity: data.minQuantity,
            unit: data.unit,
            price: data.price || 0,
            supplier: data.supplier || '',
            lastRestocked: new Date().toISOString(),
            createdAt: new Date().toISOString()
        };

        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.add('inventory', itemData).then(function(id) {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'inventory', 
                    type: 'add', 
                    data: itemData 
                });
                loadInventory();
                alert('Inventory item created successfully!');
            }).catch(function(err) {
                alert('Error creating inventory item: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('inventory').add(itemData)
                .then(function() {
                    loadInventory();
                    alert('Inventory item created successfully!');
                })
                .catch(function(err) {
                    alert('Error creating inventory item: ' + err.message);
                });
        }
    }

    // Adjust stock quantity
    function adjustStock(id, amount) {
        var item = inventoryItems.find(function(i) { return i.id === id; });
        if (!item) return;

        var newQuantity = item.quantity + amount;
        if (newQuantity < 0) {
            alert('Quantity cannot be negative');
            return;
        }

        item.quantity = newQuantity;
        item.lastRestocked = new Date().toISOString();

        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.update('inventory', item).then(function() {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'inventory', 
                    type: 'update', 
                    data: item 
                });
                loadInventory();
            }).catch(function(err) {
                alert('Error adjusting stock: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('inventory').doc(id).update({
                quantity: newQuantity,
                lastRestocked: new Date().toISOString()
            }).then(function() {
                loadInventory();
            }).catch(function(err) {
                alert('Error adjusting stock: ' + err.message);
            });
        }
    }

    // Edit inventory item
    function editItem(id) {
        var item = inventoryItems.find(function(i) { return i.id === id; });
        if (!item) return;

        showInventoryModal(item);
    }

    // Delete inventory item
    function deleteItem(id) {
        if (!confirm('Are you sure you want to delete this inventory item?')) return;
        
        if (window.OfflineDB && !window.OfflineDB.isOnline()) {
            window.OfflineDB.remove('inventory', { id: id }).then(function() {
                window.OfflineDB.addToSyncQueue({ 
                    collection: 'inventory', 
                    type: 'delete', 
                    data: { id: id } 
                });
                loadInventory();
            }).catch(function(err) {
                alert('Error deleting inventory item: ' + err.message);
            });
        } else {
            var db = firebase.firestore();
            db.collection('inventory').doc(id).delete()
                .then(function() {
                    loadInventory();
                })
                .catch(function(err) {
                    alert('Error deleting inventory item: ' + err.message);
                });
        }
    }

    // Show inventory modal
    function showInventoryModal(item) {
        var modal = document.getElementById('inventoryModal');
        var isEdit = item && item.id;

        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'inventoryModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="modal-container">
                <div class="modal-header">
                    <h3>${isEdit ? 'Edit Inventory Item' : 'New Inventory Item'}</h3>
                    <button class="modal-close" onclick="window.Inventory.closeModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Item Name *</label>
                        <input type="text" id="invName" class="form-input" value="${isEdit ? item.name : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>Category *</label>
                        <select id="invCategory" class="form-select" required>
                            <option value="">Select Category</option>
                            <option value="Coffee Beans" ${isEdit && item.category === 'Coffee Beans' ? 'selected' : ''}>Coffee Beans</option>
                            <option value="Milk" ${isEdit && item.category === 'Milk' ? 'selected' : ''}>Milk</option>
                            <option value="Syrups" ${isEdit && item.category === 'Syrups' ? 'selected' : ''}>Syrups</option>
                            <option value="Spices" ${isEdit && item.category === 'Spices' ? 'selected' : ''}>Spices</option>
                            <option value="Cups" ${isEdit && item.category === 'Cups' ? 'selected' : ''}>Cups</option>
                            <option value="Other" ${isEdit && item.category === 'Other' ? 'selected' : ''}>Other</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Quantity *</label>
                        <input type="number" id="invQuantity" class="form-input" value="${isEdit ? item.quantity : ''}" min="0" required>
                    </div>
                    <div class="form-group">
                        <label>Unit *</label>
                        <select id="invUnit" class="form-select" required>
                            <option value="">Select Unit</option>
                            <option value="kg" ${isEdit && item.unit === 'kg' ? 'selected' : ''}>kg</option>
                            <option value="g" ${isEdit && item.unit === 'g' ? 'selected' : ''}>g</option>
                            <option value="L" ${isEdit && item.unit === 'L' ? 'selected' : ''}>L</option>
                            <option value="ml" ${isEdit && item.unit === 'ml' ? 'selected' : ''}>ml</option>
                            <option value="pcs" ${isEdit && item.unit === 'pcs' ? 'selected' : ''}>pcs</option>
                            <option value="pack" ${isEdit && item.unit === 'pack' ? 'selected' : ''}>pack</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Minimum Quantity *</label>
                        <input type="number" id="invMinQuantity" class="form-input" value="${isEdit ? item.minQuantity : ''}" min="0" required>
                    </div>
                    <div class="form-group">
                        <label>Price (IQD)</label>
                        <input type="number" id="invPrice" class="form-input" value="${isEdit ? item.price : ''}" min="0">
                    </div>
                    <div class="form-group">
                        <label>Supplier</label>
                        <input type="text" id="invSupplier" class="form-input" value="${isEdit ? item.supplier : ''}">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="window.Inventory.closeModal()">Cancel</button>
                    <button class="btn-primary" onclick="window.Inventory.submitModal('${isEdit ? item.id : ''}')">${isEdit ? 'Update' : 'Create'}</button>
                </div>
            </div>
        `;

        modal.classList.add('active');
    }

    // Close modal
    function closeModal() {
        var modal = document.getElementById('inventoryModal');
        if (modal) modal.classList.remove('active');
    }

    // Submit from modal
    function submitModal(id) {
        var name = document.getElementById('invName').value.trim();
        var category = document.getElementById('invCategory').value;
        var quantity = parseInt(document.getElementById('invQuantity').value);
        var unit = document.getElementById('invUnit').value;
        var minQuantity = parseInt(document.getElementById('invMinQuantity').value);
        var price = parseFloat(document.getElementById('invPrice').value) || 0;
        var supplier = document.getElementById('invSupplier').value.trim();

        if (!name || !category || isNaN(quantity) || !unit || isNaN(minQuantity)) {
            alert('Please fill in all required fields');
            return;
        }

        var data = {
            name: name,
            category: category,
            quantity: quantity,
            minQuantity: minQuantity,
            unit: unit,
            price: price,
            supplier: supplier
        };

        if (id) {
            // Update existing
            var item = inventoryItems.find(function(i) { return i.id === id; });
            if (item) {
                Object.assign(item, data);
                item.lastRestocked = new Date().toISOString();
                
                if (window.OfflineDB && !window.OfflineDB.isOnline()) {
                    window.OfflineDB.update('inventory', item).then(function() {
                        window.OfflineDB.addToSyncQueue({ 
                            collection: 'inventory', 
                            type: 'update', 
                            data: item 
                        });
                        loadInventory();
                        closeModal();
                        alert('Inventory item updated successfully!');
                    }).catch(function(err) {
                        alert('Error updating inventory item: ' + err.message);
                    });
                } else {
                    var db = firebase.firestore();
                    db.collection('inventory').doc(id).update({
                        ...data,
                        lastRestocked: new Date().toISOString()
                    }).then(function() {
                        loadInventory();
                        closeModal();
                        alert('Inventory item updated successfully!');
                    }).catch(function(err) {
                        alert('Error updating inventory item: ' + err.message);
                    });
                }
            }
        } else {
            // Create new
            createInventoryItem(data);
            closeModal();
        }
    }

    // Get low stock items
    function getLowStockItems() {
        return inventoryItems.filter(function(item) {
            return item.quantity <= item.minQuantity;
        });
    }

    // Public API
    window.Inventory = {
        init: initInventory,
        create: createInventoryItem,
        adjustStock: adjustStock,
        edit: editItem,
        delete: deleteItem,
        show: showInventoryModal,
        close: closeModal,
        closeModal: closeModal,
        submitModal: submitModal,
        getLowStockItems: getLowStockItems
    };

    // Auto-initialize if on inventory page
    if (document.getElementById('inventoryList')) {
        initInventory();
    }

})();
