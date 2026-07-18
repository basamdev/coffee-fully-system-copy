// admin-patch.js — Runtime patch for admin.js to add Tables overview on dashboard

document.addEventListener('DOMContentLoaded', function() {
    // Wait for admin.js to load and define functions
    var checkInterval = setInterval(function() {
        if (window.loadDashboard) {
            clearInterval(checkInterval);
            patchLoadDashboard();
        }
    }, 100);
    
    // Timeout after 5 seconds
    setTimeout(function() {
        clearInterval(checkInterval);
    }, 5000);
});

function patchLoadDashboard() {
    // Save the original function
    var originalLoadDashboard = window.loadDashboard;

    // Replace with enhanced version that adds table grid
    window.loadDashboard = function() {
        // Call the original function first
        originalLoadDashboard();
        
        // Add table grid immediately (no delay to avoid reload flicker)
        var adminContent = document.getElementById('adminContent');
        if (!adminContent) return;
        
        // Find the stats cards and insert table grid after them
        var statsCards = adminContent.querySelectorAll('.admin-stats');
        if (statsCards.length >= 2) {
            var tableGridCard = document.createElement('div');
            tableGridCard.className = 'card';
            tableGridCard.style.marginTop = '20px';
            var _pl = localStorage.getItem('selectedLang') || 'ku';
            var _overview = _pl === 'ku' ? 'پێداچوونەوەی مێزەکان' : (_pl === 'ar' ? 'نظرة عامة على الطاولات' : 'Tables Overview');
            tableGridCard.innerHTML = '<h2>🪑 ' + _overview + '</h2><div id="dashboardTableGrid"><div class="loading">' + (_pl === 'ku' ? 'بارکردنی مێزەکان...' : (_pl === 'ar' ? 'جارٍ تحميل الطاولات...' : 'Loading tables...')) + '</div></div>';
            
            // Insert after the second stats row
            statsCards[1].parentNode.insertBefore(tableGridCard, statsCards[1].nextSibling);
            
            // Load the table grid immediately
            if (window.loadDashboardTableGrid) {
                window.loadDashboardTableGrid();
            }
        }
    };
    
    console.log('Admin patch applied: Dashboard table grid added');
}
