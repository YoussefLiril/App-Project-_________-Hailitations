let currentEmployee = null;
let currentEmployeeId = null;
let currentPdfFiles = [];

// Initialize details page
document.addEventListener('DOMContentLoaded', function() {
    const urlParams = new URLSearchParams(window.location.search);
    currentEmployeeId = urlParams.get('id');
    
    if (currentEmployeeId) {
        loadEmployeeDetails();
        loadEmployeePDFs();
        setupPDFUpload();
    } else {
        showPopup('Erreur', 'Aucun employé sélectionné');
        setTimeout(() => navigateTo('gestion.html'), 2000);
    }
});

// Load employee details
async function loadEmployeeDetails() {
    try {
        const response = await fetch(`/api/employees/${currentEmployeeId}`);
        const data = await response.json();
        
        if (data.success && data.data) {
            currentEmployee = data.data;
            displayEmployeeInfo(currentEmployee);
        } else {
            throw new Error('Employé non trouvé');
        }
    } catch (error) {
        console.error('Error loading employee details:', error);
        showPopup('Erreur', 'Erreur lors du chargement des détails: ' + error.message);
    }
}

function displayEmployeeInfo(employee) {
    const container = document.getElementById('employeeInfo');
    
    const status = getEmployeeStatus(employee.date_expiration);
    const statusBadge = getStatusBadge(employee.date_expiration);
    
    container.innerHTML = `
        <div class="employee-header">
            <div class="employee-avatar">
                <i class="fas fa-user"></i>
            </div>
            <div class="employee-name">
                <h2>${employee.prenom} ${employee.nom}</h2>
                <div class="matricule">Matricule: ${employee.matricule}</div>
                <div style="margin-top: 8px;">${statusBadge}</div>
            </div>
        </div>
        
        <div class="info-grid">
            <div class="info-item">
                <span class="info-label">Fonction</span>
                <span class="info-value">${employee.fonction || 'Non spécifié'}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Division</span>
                <span class="info-value">${employee.division}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Service</span>
                <span class="info-value">${employee.service}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Équipe</span>
                <span class="info-value">${employee.equipe}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Type Habilitation</span>
                <span class="info-value">${employee.type_habilitation}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Date Délivrance</span>
                <span class="info-value">${formatDate(employee.date_delivrance)}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Date Expiration</span>
                <span class="info-value">${formatDate(employee.date_expiration)}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Jours restants</span>
                <span class="info-value">${getDaysRemaining(employee.date_expiration)}</span>
            </div>
        </div>
    `;
}

function getEmployeeStatus(expirationDate) {
    if (isExpired(expirationDate)) return 'expired';
    if (isExpiringSoon(expirationDate)) return 'warning';
    return 'active';
}

function getStatusBadge(expirationDate) {
    const status = getEmployeeStatus(expirationDate);
    const days = getDaysRemaining(expirationDate);
    
    if (status === 'expired') {
        return '<span class="status-badge status-expired">Expiré</span>';
    } else if (status === 'warning') {
        return `<span class="status-badge status-warning">Expire dans ${days} jours</span>`;
    } else {
        return `<span class="status-badge status-active">Valide (${days} jours)</span>`;
    }
}

function getDaysRemaining(expirationDate) {
    const expDate = new Date(expirationDate);
    const today = new Date();
    const diffTime = expDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
}

// PDF Upload System
function setupPDFUpload() {
    const uploadInput = document.getElementById('pdfUpload');
    const uploadArea = document.getElementById('uploadArea');
    
    // Click to select file
    uploadArea.addEventListener('click', () => {
        uploadInput.click();
    });
    
    // Drag and drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type === 'application/pdf') {
            handleFileSelection(files[0]);
        }
    });
    
    // File input change
    uploadInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelection(e.target.files[0]);
        }
    });
}

function handleFileSelection(file) {
    if (file.type !== 'application/pdf') {
        showPopup('Erreur', 'Veuillez sélectionner un fichier PDF');
        return;
    }
    
    const fileInfo = document.getElementById('fileInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    fileInfo.style.display = 'block';
    
    // Store the file for upload
    currentPdfFiles = [file];
}

function cancelUpload() {
    document.getElementById('fileInfo').style.display = 'none';
    document.getElementById('pdfUpload').value = '';
    currentPdfFiles = [];
}

async function confirmUpload() {
    if (currentPdfFiles.length === 0) {
        showPopup('Erreur', 'Aucun fichier sélectionné');
        return;
    }
    
    const file = currentPdfFiles[0];
    const formData = new FormData();
    formData.append('pdf', file);
    formData.append('employeeId', currentEmployeeId);
    
    try {
        showPopup('Upload', 'Upload du PDF en cours...');
        
        const response = await fetch('/upload-pdf', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            showPopup('Succès', 'PDF uploadé avec succès !');
            cancelUpload();
            loadEmployeePDFs();
        } else {
            throw new Error(data.error || 'Erreur inconnue');
        }
    } catch (error) {
        showPopup('Erreur', 'Erreur lors de l\'upload: ' + error.message);
    }
}

// Load existing PDFs
async function loadEmployeePDFs() {
    try {
        const response = await fetch(`/api/files/${currentEmployeeId}`);
        const data = await response.json();
        
        if (data.success) {
            displayPDFs(data.data);
        } else {
            throw new Error(data.error || 'Erreur inconnue');
        }
    } catch (error) {
        console.error('Error loading PDFs:', error);
        // Don't show popup for this error as it might be normal if no PDFs exist
        displayPDFs([]);
    }
}

function displayPDFs(pdfFiles) {
    const pdfList = document.getElementById('pdfList');
    const noPdfMessage = document.getElementById('noPdfMessage');
    
    if (pdfFiles.length === 0) {
        pdfList.innerHTML = '';
        noPdfMessage.style.display = 'block';
        return;
    }
    
    noPdfMessage.style.display = 'none';
    
    pdfList.innerHTML = pdfFiles.map(pdfFile => `
        <div class="pdf-thumbnail">
            <div class="pdf-icon">
                <i class="fas fa-file-pdf"></i>
            </div>
            <div class="pdf-name">${pdfFile}</div>
            <div class="pdf-actions">
                <button class="btn-pdf-action btn-view" onclick="viewPDF('${pdfFile}')" title="Voir le PDF">
                    <i class="fas fa-eye"></i> Voir
                </button>
                <button class="btn-pdf-action btn-delete" onclick="deletePDF('${pdfFile}')" title="Supprimer">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function viewPDF(fileName) {
    const filePath = `/uploads/employee_${currentEmployeeId}/${fileName}`;
    window.open(filePath, '_blank');
}

function deletePDF(fileName) {
    showPopup(
        'Supprimer PDF',
        `Êtes-vous sûr de vouloir supprimer le fichier "${fileName}" ?`,
        async () => {
            try {
                const response = await fetch(`/delete-pdf/${fileName}?employeeId=${currentEmployeeId}`, {
                    method: 'DELETE'
                });
                
                const data = await response.json();
                
                if (data.success) {
                    showPopup('Succès', 'PDF supprimé avec succès');
                    loadEmployeePDFs();
                } else {
                    throw new Error(data.error || 'Erreur inconnue');
                }
            } catch (error) {
                showPopup('Erreur', 'Erreur lors de la suppression: ' + error.message);
            }
        }
    );
}

// Utility functions
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function editCurrentEmployee() {
    if (currentEmployeeId) {
        window.location.href = `gestion.html?edit=${currentEmployeeId}`;
    }
}