let employees = [];
let currentEditId = null;

// Initialize gestion page
document.addEventListener('DOMContentLoaded', function() {
    loadEmployees();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('searchInput').addEventListener('input', filterEmployees);
    document.getElementById('divisionFilter').addEventListener('change', filterEmployees);
    document.getElementById('typeFilter').addEventListener('change', filterEmployees);
    document.getElementById('statutFilter').addEventListener('change', filterEmployees);
}

// Load employees with error handling
async function loadEmployees() {
    showLoadingState();
    
    try {
        const response = await fetch('/api/employees');
        const data = await response.json();
        
        if (data.success) {
            employees = data.data;
            displayEmployees(employees);
            hideLoadingState();
        } else {
            throw new Error(data.error || 'Erreur inconnue');
        }
    } catch (error) {
        console.error('Error loading employees:', error);
        showPopup('Erreur', 'Erreur lors du chargement des employés: ' + error.message);
        hideLoadingState();
        showEmptyState();
    }
}

function displayEmployees(employeesList) {
    const tbody = document.getElementById('employeesTableBody');
    
    if (employeesList.length === 0) {
        showEmptyState();
        return;
    }
    
    hideEmptyState();
    
    tbody.innerHTML = employeesList.map(employee => `
        <tr>
            <td>${employee.matricule}</td>
            <td>${employee.nom}</td>
            <td>${employee.prenom}</td>
            <td>${employee.division}</td>
            <td>${employee.service}</td>
            <td>${employee.equipe}</td>
            <td>${employee.type_habilitation}</td>
            <td>${formatDate(employee.date_delivrance)}</td>
            <td>${formatDate(employee.date_expiration)}</td>
            <td>${getStatusBadge(employee.date_expiration)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-sm btn-view" onclick="viewEmployee(${employee.id})" title="Voir détails">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-sm btn-edit" onclick="editEmployee(${employee.id})" title="Modifier">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-sm btn-delete" onclick="deleteEmployee(${employee.id})" title="Supprimer">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function getStatusBadge(expirationDate) {
    if (isExpired(expirationDate)) {
        return '<span class="status-badge status-expired">Expiré</span>';
    } else if (isExpiringSoon(expirationDate)) {
        return '<span class="status-badge status-warning">À renouveler</span>';
    } else {
        return '<span class="status-badge status-active">Actif</span>';
    }
}

// Filter employees
function filterEmployees() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const divisionFilter = document.getElementById('divisionFilter').value;
    const typeFilter = document.getElementById('typeFilter').value;
    const statutFilter = document.getElementById('statutFilter').value;
    
    const htTypes = ['H0V', 'B0V', 'H1V', 'B1V', 'H2V', 'B2V', 'HC', 'BR', 'BC'];
    
    const filtered = employees.filter(employee => {
        const matchesSearch = 
            employee.matricule.toLowerCase().includes(searchTerm) ||
            employee.nom.toLowerCase().includes(searchTerm) ||
            employee.prenom.toLowerCase().includes(searchTerm);
        
        const matchesDivision = !divisionFilter || employee.division === divisionFilter;
        const matchesType = !typeFilter || 
            (typeFilter === 'HT' && htTypes.includes(employee.type_habilitation)) ||
            (typeFilter === 'ST' && !htTypes.includes(employee.type_habilitation));
        
        const matchesStatut = !statutFilter || 
            (statutFilter === 'Actif' && !isExpired(employee.date_expiration) && !isExpiringSoon(employee.date_expiration)) ||
            (statutFilter === 'Expiré' && isExpired(employee.date_expiration)) ||
            (statutFilter === 'À renouveler' && isExpiringSoon(employee.date_expiration));
        
        return matchesSearch && matchesDivision && matchesType && matchesStatut;
    });
    
    displayEmployees(filtered);
}

// Employee form functions
function showAddEmployeeForm() {
    currentEditId = null;
    document.getElementById('formTitle').textContent = 'Nouvel Employé';
    document.getElementById('employeeForm').reset();
    document.getElementById('employeeFormPopup').style.display = 'flex';
}

function closeEmployeeForm() {
    document.getElementById('employeeFormPopup').style.display = 'none';
    currentEditId = null;
}

function updateExpirationDate() {
    const type = document.getElementById('type_habilitation').value;
    const deliveryDate = document.getElementById('date_delivrance').value;
    
    if (type && deliveryDate) {
        const expirationDate = calculateExpiration(deliveryDate, type);
        document.getElementById('date_expiration').value = expirationDate;
    }
}

function calculateExpiration(deliveryDate, type) {
    const htTypes = ['H0V', 'B0V', 'H1V', 'B1V', 'H2V', 'B2V', 'HC', 'BR', 'BC'];
    const date = new Date(deliveryDate);
    
    if (htTypes.includes(type)) {
        date.setFullYear(date.getFullYear() + 3);
    } else {
        date.setFullYear(date.getFullYear() + 1);
    }
    
    return date.toISOString().split('T')[0];
}

// Service and Equipe data
const servicesData = {
    'Division Exploitation Casa': ['Service Maintenance Casa', 'Service Conduite et Exploitation Casa'],
    'Division Exploitation El Jadida': ['Service Maintenance El Jadida', 'Service Conduite et Exploitation El Jadida'],
    'Division Technique': ['Service Etude', 'Service Realisation'],
    'Division Exploitation Afourer': ['Service Maintenance Afourer', 'Service Conduite et Exploitation Afourer']
};

const equipesData = {
    'Service Maintenance Casa': [
        'Equipe Postes Casa', 'Equipe Postes Settat', 'Equipe Contrôle Commande et Télécom Casa',
        'Equipe TST Lignes Casa', 'Equipe Lignes Settat', 'Equipe Lignes Casa'
    ],
    'Service Conduite et Exploitation Casa': [
        'Equipe Conduite Casa', 'Equipe Postes Casa', 'Equipe TST Postes Casa',
        'Equipe Contrôle Commande et Télécom Casa', 'Equipe Conduite Settat'
    ],
    'Service Maintenance El Jadida': [
        'Equipe Postes Safi', 'Equipe Contrôle Commande et Télécom El Jadida', 'Equipe Lignes El Jadida',
        'Equipe Lignes Safi', 'Equipe Postes El Jadida'
    ],
    'Service Conduite et Exploitation El Jadida': [
        'Equipe Conduite Chemaia', 'Equipe Conduite Ghanem', 'Equipe Conduite Bouguedra',
        'Equipe Conduite Sidi Bennour', 'Equipe Conduite Safi', 'Equipe Conduite Jorf Lasfer',
        'Equipe TST Postes El Jadida', 'Equipe Conduite El Jadida'
    ],
    'Service Etude': ['Service Etude'],
    'Service Realisation': ['Service Realisation'],
    'Service Maintenance Afourer': [
        'Equipe Contrôle Commande et Télécom Afourer', 'Equipe Lignes Afourer', 'Equipe Lignes Tadla',
        'Equipe Lignes Kalaa', 'Equipe TST Lignes Afourer', 'Equipe Postes Afourer'
    ],
    'Service Conduite et Exploitation Afourer': [
        'Equipe Conduite KHOURIBGA', 'Equipe Conduite Afourer', 'Equipe Conduite BENGURIR',
        'Equipe Conduite KALAA', 'Equipe TST Postes Afourer'
    ]
};

function updateServices() {
    const division = document.getElementById('division').value;
    const serviceSelect = document.getElementById('service');
    
    serviceSelect.innerHTML = '<option value="">Sélectionner un service</option>';
    
    if (division && servicesData[division]) {
        servicesData[division].forEach(service => {
            const option = document.createElement('option');
            option.value = service;
            option.textContent = service;
            serviceSelect.appendChild(option);
        });
    }
    
    updateEquipes();
}

function updateEquipes() {
    const service = document.getElementById('service').value;
    const equipeSelect = document.getElementById('equipe');
    
    equipeSelect.innerHTML = '<option value="">Sélectionner une équipe</option>';
    
    if (service && equipesData[service]) {
        equipesData[service].forEach(equipe => {
            const option = document.createElement('option');
            option.value = equipe;
            option.textContent = equipe;
            equipeSelect.appendChild(option);
        });
    }
}

// Save employee
async function saveEmployee() {
    const form = document.getElementById('employeeForm');
    const formData = new FormData(form);
    
    // Basic validation
    if (!formData.get('matricule') || !formData.get('nom') || !formData.get('prenom')) {
        showPopup('Erreur', 'Veuillez remplir tous les champs obligatoires');
        return;
    }
    
    const employeeData = {
        matricule: formData.get('matricule'),
        nom: formData.get('nom'),
        prenom: formData.get('prenom'),
        fonction: formData.get('fonction'),
        division: formData.get('division'),
        service: formData.get('service'),
        equipe: formData.get('equipe'),
        type_habilitation: formData.get('type_habilitation'),
        date_delivrance: formData.get('date_delivrance'),
        date_expiration: formData.get('date_expiration'),
        statut: 'Actif'
    };
    
    try {
        const url = currentEditId ? `/api/employees/${currentEditId}` : '/api/employees';
        const method = currentEditId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeData)
        });
        
        const result = await response.json();
        
        if (result.success || result.message === 'success') {
            showPopup('Succès', currentEditId ? 'Employé modifié avec succès' : 'Employé ajouté avec succès');
            closeEmployeeForm();
            loadEmployees();
        } else {
            throw new Error(result.error || 'Erreur inconnue');
        }
    } catch (error) {
        showPopup('Erreur', 'Erreur lors de la sauvegarde: ' + error.message);
    }
}

// Edit employee
function editEmployee(id) {
    const employee = employees.find(emp => emp.id === id);
    if (!employee) return;
    
    currentEditId = id;
    document.getElementById('formTitle').textContent = 'Modifier Employé';
    
    // Fill form with employee data
    Object.keys(employee).forEach(key => {
        const element = document.getElementById(key);
        if (element) {
            element.value = employee[key];
        }
    });
    
    // Update services and equipes based on division
    updateServices();
    setTimeout(() => {
        document.getElementById('service').value = employee.service;
        updateEquipes();
        setTimeout(() => {
            document.getElementById('equipe').value = employee.equipe;
        }, 100);
    }, 100);
    
    document.getElementById('employeeFormPopup').style.display = 'flex';
}

// Delete employee
function deleteEmployee(id) {
    const employee = employees.find(emp => emp.id === id);
    if (!employee) return;
    
    showPopup(
        'Supprimer Employé',
        `Êtes-vous sûr de vouloir supprimer ${employee.prenom} ${employee.nom} (${employee.matricule}) ?`,
        async () => {
            try {
                const response = await fetch(`/api/employees/${id}`, { method: 'DELETE' });
                const result = await response.json();
                
                if (result.message === 'deleted') {
                    showPopup('Succès', 'Employé supprimé avec succès');
                    loadEmployees();
                } else {
                    throw new Error(result.error || 'Erreur inconnue');
                }
            } catch (error) {
                showPopup('Erreur', 'Erreur lors de la suppression: ' + error.message);
            }
        }
    );
}

// View employee details
function viewEmployee(id) {
    window.location.href = `details.html?id=${id}`;
}

// UI state management
function showLoadingState() {
    document.getElementById('loadingState').style.display = 'block';
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('employeesTable').style.display = 'none';
}

function hideLoadingState() {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('employeesTable').style.display = 'table';
}

function showEmptyState() {
    document.getElementById('emptyState').style.display = 'block';
    document.getElementById('employeesTable').style.display = 'none';
    document.getElementById('loadingState').style.display = 'none';
}

function hideEmptyState() {
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('employeesTable').style.display = 'table';
}