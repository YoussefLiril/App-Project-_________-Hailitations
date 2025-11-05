let importData = [];
let currentFile = null;

// Initialize import/export page
document.addEventListener('DOMContentLoaded', function() {
    setupExcelUpload();
    loadExportStats();
});

// Setup Excel file upload
function setupExcelUpload() {
    const uploadArea = document.getElementById('excelUploadArea');
    const fileInput = document.getElementById('excelFile');

    // Click to select file
    uploadArea.addEventListener('click', () => {
        fileInput.click();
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
        if (files.length > 0) {
            handleExcelFile(files[0]);
        }
    });

    // File input change
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleExcelFile(e.target.files[0]);
        }
    });
}

function handleExcelFile(file) {
    // Validate file type
    const validTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel'
    ];
    
    if (!validTypes.includes(file.type) && !file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
        showPopup('Erreur', 'Veuillez sélectionner un fichier Excel (.xlsx ou .xls)');
        return;
    }

    currentFile = file;
    
    // Show file info
    const fileInfo = document.getElementById('excelFileInfo');
    const fileName = document.getElementById('excelFileName');
    const fileSize = document.getElementById('excelFileSize');
    
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    fileInfo.style.display = 'block';
    
    // Preview the file
    previewExcelFile(file);
}

function cancelExcelImport() {
    document.getElementById('excelFileInfo').style.display = 'none';
    document.getElementById('excelFile').value = '';
    document.getElementById('importPreview').style.display = 'none';
    currentFile = null;
    importData = [];
}

async function previewExcelFile(file) {
    try {
        showPopup('Chargement', 'Lecture du fichier Excel...');
        
        // Read the Excel file
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        
        // Get first sheet
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert to JSON
        const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        
        if (data.length <= 1) {
            throw new Error('Le fichier Excel est vide ou ne contient pas de données');
        }
        
        // Process data (skip header row)
        const headers = data[0];
        const rows = data.slice(1);
        
        // Validate required columns
        const requiredColumns = ['matricule', 'nom', 'prenom', 'type_habilitation', 'date_delivrance'];
        const missingColumns = requiredColumns.filter(col => 
            !headers.map(h => h?.toString().toLowerCase()).includes(col)
        );
        
        if (missingColumns.length > 0) {
            throw new Error(`Colonnes manquantes: ${missingColumns.join(', ')}`);
        }
        
        // Map data to our format
        importData = rows.map((row, index) => {
            const record = {};
            headers.forEach((header, colIndex) => {
                if (header && row[colIndex] !== undefined) {
                    const key = header.toString().toLowerCase();
                    record[key] = row[colIndex];
                }
            });
            
            // Calculate expiration date
            if (record.date_delivrance && record.type_habilitation) {
                record.date_expiration = calculateExpiration(record.date_delivrance, record.type_habilitation);
            }
            
            record._rowNumber = index + 2; // +2 because of header and 1-based indexing
            return record;
        }).filter(record => record.matricule && record.nom); // Filter out empty rows

        // Show preview
        showImportPreview(importData, file.name);
        closePopup();
        
    } catch (error) {
        console.error('Error reading Excel file:', error);
        showPopup('Erreur', 'Erreur lors de la lecture du fichier: ' + error.message);
        cancelExcelImport();
    }
}

function showImportPreview(data, fileName) {
    const previewSection = document.getElementById('importPreview');
    const previewFileName = document.getElementById('previewFileName');
    const previewRecordCount = document.getElementById('previewRecordCount');
    const previewStatus = document.getElementById('previewStatus');
    const previewTableBody = document.getElementById('previewTableBody');
    
    previewFileName.textContent = fileName;
    previewRecordCount.textContent = data.length;
    previewStatus.textContent = 'Prêt pour import';
    previewStatus.className = 'status-ready';
    
    // Show preview table (first 10 records)
    const displayData = data.slice(0, 10);
    previewTableBody.innerHTML = displayData.map(record => `
        <tr>
            <td>${record.matricule || '-'}</td>
            <td>${record.nom || '-'}</td>
            <td>${record.prenom || '-'}</td>
            <td>${record.division || '-'}</td>
            <td>${record.type_habilitation || '-'}</td>
            <td>${record.date_expiration ? formatDate(record.date_expiration) : '-'}</td>
        </tr>
    `).join('');
    
    if (data.length > 10) {
        previewTableBody.innerHTML += `
            <tr>
                <td colspan="6" style="text-align: center; color: #718096; font-style: italic;">
                    ... et ${data.length - 10} autres enregistrements
                </td>
            </tr>
        `;
    }
    
    previewSection.style.display = 'block';
    previewSection.scrollIntoView({ behavior: 'smooth' });
}

function hidePreview() {
    document.getElementById('importPreview').style.display = 'none';
    cancelExcelImport();
}

async function confirmImport() {
    if (importData.length === 0) {
        showPopup('Erreur', 'Aucune donnée à importer');
        return;
    }
    
    const updateExisting = document.getElementById('updateExisting').checked;
    
    showPopup('Import', 'Import des données en cours...');
    
    try {
        const response = await fetch('/api/import-excel', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                data: importData,
                updateExisting: updateExisting
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showPopup('Succès', result.message || `${importData.length} enregistrements importés avec succès`);
            hidePreview();
            cancelExcelImport();
            loadExportStats(); // Refresh stats
        } else {
            throw new Error(result.error || 'Erreur lors de l\'import');
        }
        
    } catch (error) {
        showPopup('Erreur', 'Erreur lors de l\'import: ' + error.message);
    }
}

// Export functionality
async function loadExportStats() {
    try {
        const response = await fetch('/api/employees');
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('exportCount').textContent = data.data.length;
        }
    } catch (error) {
        console.error('Error loading export stats:', error);
    }
}

async function exportData() {
    const format = document.getElementById('exportFormat').value;
    const dateRange = document.getElementById('dateRange').value;
    
    try {
        showPopup('Export', 'Préparation de l\'export...');
        
        const response = await fetch('/api/export-csv');
        const data = await response.json();
        
        if (data.success) {
            let exportData = data.data;
            
            // Filter data based on date range
            if (dateRange !== 'all') {
                const today = new Date();
                exportData = exportData.filter(record => {
                    const expDate = new Date(record.date_expiration);
                    
                    switch (dateRange) {
                        case 'active':
                            return !isExpired(record.date_expiration) && !isExpiringSoon(record.date_expiration);
                        case 'expiring':
                            return isExpiringSoon(record.date_expiration);
                        case 'expired':
                            return isExpired(record.date_expiration);
                        default:
                            return true;
                    }
                });
            }
            
            if (exportData.length === 0) {
                showPopup('Information', 'Aucune donnée à exporter pour les critères sélectionnés');
                return;
            }
            
            // Create and download file
            if (format === 'csv') {
                downloadCSV(exportData, `habilitations_${getCurrentDate()}.csv`);
            } else {
                downloadExcel(exportData, `habilitations_${getCurrentDate()}.xlsx`);
            }
            
            showPopup('Succès', `${exportData.length} enregistrements exportés avec succès`);
            
        } else {
            throw new Error(data.error || 'Erreur lors de l\'export');
        }
        
    } catch (error) {
        showPopup('Erreur', 'Erreur lors de l\'export: ' + error.message);
    }
}

function downloadCSV(data, filename) {
    if (data.length === 0) return;
    
    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => 
            headers.map(header => {
                const value = row[header] || '';
                // Escape quotes and wrap in quotes if contains comma
                return `"${String(value).replace(/"/g, '""')}"`;
            }).join(',')
        )
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, filename);
}

function downloadExcel(data, filename) {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Habilitations');
    XLSX.writeFile(workbook, filename);
}

function downloadBlob(blob, filename) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// Utility functions
function getCurrentDate() {
    return new Date().toISOString().split('T')[0].replace(/-/g, '');
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function showTemplateInfo() {
    showPopup(
        'Format d\'Import Excel',
        `Le fichier Excel doit contenir les colonnes suivantes:
        
        • matricule (obligatoire)
        • nom (obligatoire) 
        • prenom (obligatoire)
        • fonction
        • division
        • service
        • equipe
        • type_habilitation (obligatoire)
        • date_delivrance (obligatoire)
        
        Les dates doivent être au format AAAA-MM-JJ`
    );
}