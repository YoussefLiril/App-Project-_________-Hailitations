// Global variables
let currentPopupCallback = null;

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    loadDashboardStats();
});

// Navigation
function navigateTo(page) {
    window.location.href = page;
}

function openLogin() {
    window.location.href = 'login.html';
}

// Dashboard statistics
async function loadDashboardStats() {
    try {
        const response = await fetch('/api/employees');
        const data = await response.json();
        
        if (data.success) {
            const employees = data.data;
            const htTypes = ['H0V', 'B0V', 'H1V', 'B1V', 'H2V', 'B2V', 'HC', 'BR', 'BC'];
            
            const htCount = employees.filter(emp => htTypes.includes(emp.type_habilitation)).length;
            const stCount = employees.filter(emp => !htTypes.includes(emp.type_habilitation)).length;
            
            // Count expiring in next 30 days
            const today = new Date();
            const nextMonth = new Date();
            nextMonth.setDate(today.getDate() + 30);
            
            const expiringCount = employees.filter(emp => {
                const expDate = new Date(emp.date_expiration);
                return expDate <= nextMonth && expDate >= today;
            }).length;
            
            document.getElementById('totalEmployees').textContent = employees.length;
            document.getElementById('htCount').textContent = htCount;
            document.getElementById('stCount').textContent = stCount;
            document.getElementById('expiringCount').textContent = expiringCount;
        } else {
            console.error('Error loading stats:', data.error);
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
        showPopup('Erreur', 'Erreur lors du chargement des statistiques');
    }
}

// Custom Popup System
function showPopup(title, message, confirmCallback = null) {
    document.getElementById('popupTitle').textContent = title;
    document.getElementById('popupMessage').textContent = message;
    document.getElementById('customPopup').style.display = 'flex';
    currentPopupCallback = confirmCallback;
}

function closePopup() {
    document.getElementById('customPopup').style.display = 'none';
    currentPopupCallback = null;
}

function confirmPopup() {
    if (currentPopupCallback) {
        currentPopupCallback();
    }
    closePopup();
}

// GitHub Backup
function showBackupPopup() {
    showPopup(
        'Sauvegarde GitHub', 
        'Voulez-vous sauvegarder la base de données sur GitHub ?',
        performBackup
    );
}

async function performBackup() {
    try {
        showPopup('Sauvegarde', 'Sauvegarde en cours...');
        
        const response = await fetch('/api/backup-github', {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            showPopup('Succès', 'Sauvegarde effectuée avec succès !');
        } else {
            showPopup('Erreur', 'Erreur lors de la sauvegarde: ' + data.error);
        }
    } catch (error) {
        showPopup('Erreur', 'Erreur de connexion lors de la sauvegarde');
    }
}

// Utility functions
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('fr-FR');
}

function isExpiringSoon(expirationDate) {
    const expDate = new Date(expirationDate);
    const today = new Date();
    const daysDiff = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
    return daysDiff <= 30 && daysDiff >= 0;
}

function isExpired(expirationDate) {
    return new Date(expirationDate) < new Date();
}