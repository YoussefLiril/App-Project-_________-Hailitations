let allEmployees = [];

// Initialize apercu page
document.addEventListener('DOMContentLoaded', function() {
    loadOverviewData();
});

// Load all data for overview
async function loadOverviewData() {
    try {
        showChartsLoading();
        
        const response = await fetch('/api/employees');
        const data = await response.json();
        
        if (data.success) {
            allEmployees = data.data;
            updateStatistics(allEmployees);
            renderCharts(allEmployees);
            showExpiringEmployees(allEmployees);
            hideChartsLoading();
        } else {
            throw new Error(data.error || 'Erreur inconnue');
        }
    } catch (error) {
        console.error('Error loading overview data:', error);
        showPopup('Erreur', 'Erreur lors du chargement des données: ' + error.message);
        hideChartsLoading();
    }
}

// Update statistics cards
function updateStatistics(employees) {
    const htTypes = ['H0V', 'B0V', 'H1V', 'B1V', 'H2V', 'B2V', 'HC', 'BR', 'BC'];
    
    // Count HT vs ST
    const htCount = employees.filter(emp => htTypes.includes(emp.type_habilitation)).length;
    const stCount = employees.filter(emp => !htTypes.includes(emp.type_habilitation)).length;
    
    // Count expiring and expired
    const today = new Date();
    const nextMonth = new Date();
    nextMonth.setDate(today.getDate() + 30);
    
    const expiringCount = employees.filter(emp => {
        const expDate = new Date(emp.date_expiration);
        return expDate <= nextMonth && expDate >= today;
    }).length;
    
    const expiredCount = employees.filter(emp => isExpired(emp.date_expiration)).length;
    
    // Update DOM
    document.getElementById('totalEmployees').textContent = employees.length;
    document.getElementById('htCount').textContent = htCount;
    document.getElementById('stCount').textContent = stCount;
    document.getElementById('expiringCount').textContent = expiringCount;
    document.getElementById('expiredCount').textContent = expiredCount;
}

// Render simple CSS charts
function renderCharts(employees) {
    renderDivisionChart(employees);
    renderTypeChart(employees);
    renderTimelineChart(employees);
}

// Division distribution chart
function renderDivisionChart(employees) {
    const divisions = {};
    
    employees.forEach(emp => {
        divisions[emp.division] = (divisions[emp.division] || 0) + 1;
    });
    
    const chartHtml = Object.entries(divisions)
        .sort((a, b) => b[1] - a[1])
        .map(([division, count]) => {
            const percentage = ((count / employees.length) * 100).toFixed(1);
            return `
                <div class="chart-item">
                    <div>
                        <div class="chart-label">${division}</div>
                        <div class="chart-progress">
                            <div class="chart-progress-fill" style="width: ${percentage}%"></div>
                        </div>
                    </div>
                    <div class="chart-value">${count} (${percentage}%)</div>
                </div>
            `;
        })
        .join('');
    
    document.getElementById('divisionChart').innerHTML = chartHtml;
}

// Habilitation type chart
function renderTypeChart(employees) {
    const types = {};
    const htTypes = ['H0V', 'B0V', 'H1V', 'B1V', 'H2V', 'B2V', 'HC', 'BR', 'BC'];
    
    employees.forEach(emp => {
        types[emp.type_habilitation] = (types[emp.type_habilitation] || 0) + 1;
    });
    
    // Group by HT/ST
    const categories = {
        'Hors-tension (HT)': 0,
        'Sous-tension (ST)': 0
    };
    
    Object.entries(types).forEach(([type, count]) => {
        if (htTypes.includes(type)) {
            categories['Hors-tension (HT)'] += count;
        } else {
            categories['Sous-tension (ST)'] += count;
        }
    });
    
    const chartHtml = Object.entries(categories)
        .map(([category, count]) => {
            const percentage = ((count / employees.length) * 100).toFixed(1);
            const colorClass = category.includes('HT') ? 'ht' : 'st';
            return `
                <div class="chart-item">
                    <div>
                        <div class="chart-label">
                            <i class="fas fa-bolt ${colorClass}"></i> ${category}
                        </div>
                        <div class="chart-progress">
                            <div class="chart-progress-fill" style="width: ${percentage}%"></div>
                        </div>
                    </div>
                    <div class="chart-value">${count} (${percentage}%)</div>
                </div>
            `;
        })
        .join('');
    
    document.getElementById('typeChart').innerHTML = chartHtml;
}

// Expiration timeline chart
function renderTimelineChart(employees) {
    const months = {};
    const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    
    // Initialize next 12 months
    const today = new Date();
    for (let i = 0; i < 12; i++) {
        const futureDate = new Date(today);
        futureDate.setMonth(today.getMonth() + i);
        const key = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, '0')}`;
        const label = `${monthNames[futureDate.getMonth()]} ${futureDate.getFullYear()}`;
        months[key] = { label, count: 0 };
    }
    
    // Count expirations per month
    employees.forEach(emp => {
        const expDate = new Date(emp.date_expiration);
        const key = `${expDate.getFullYear()}-${String(expDate.getMonth() + 1).padStart(2, '0')}`;
        
        if (months[key]) {
            months[key].count++;
        }
    });
    
    const maxCount = Math.max(...Object.values(months).map(m => m.count));
    
    const chartHtml = Object.values(months)
        .map(month => {
            const percentage = maxCount > 0 ? (month.count / maxCount) * 100 : 0;
            const isCurrentMonth = month.label.includes(monthNames[today.getMonth()]);
            
            return `
                <div class="chart-item">
                    <div class="chart-label">
                        ${month.label} ${isCurrentMonth ? '<i class="fas fa-star current-month"></i>' : ''}
                    </div>
                    <div class="chart-value">${month.count}</div>
                    <div class="chart-progress">
                        <div class="chart-progress-fill" style="width: ${percentage}%"></div>
                    </div>
                </div>
            `;
        })
        .join('');
    
    document.getElementById('timelineChart').innerHTML = chartHtml;
}

// Show expiring employees
function showExpiringEmployees(employees) {
    const today = new Date();
    const nextMonth = new Date();
    nextMonth.setDate(today.getDate() + 30);
    
    const expiringEmployees = employees.filter(emp => {
        const expDate = new Date(emp.date_expiration);
        return expDate <= nextMonth && expDate >= today;
    }).sort((a, b) => new Date(a.date_expiration) - new Date(b.date_expiration));
    
    const tbody = document.getElementById('expiringTableBody');
    const noExpiringMessage = document.getElementById('noExpiringMessage');
    
    if (expiringEmployees.length === 0) {
        tbody.innerHTML = '';
        noExpiringMessage.style.display = 'block';
        return;
    }
    
    noExpiringMessage.style.display = 'none';
    
    tbody.innerHTML = expiringEmployees.map(emp => {
        const daysRemaining = getDaysRemaining(emp.date_expiration);
        let statusClass = 'status-safe';
        let statusText = `${daysRemaining} jours`;
        
        if (daysRemaining <= 7) {
            statusClass = 'status-danger';
            statusText = `${daysRemaining} jours ⚠️`;
        } else if (daysRemaining <= 15) {
            statusClass = 'status-warning';
            statusText = `${daysRemaining} jours`;
        }
        
        return `
            <tr>
                <td>${emp.matricule}</td>
                <td>${emp.nom}</td>
                <td>${emp.prenom}</td>
                <td>${emp.division}</td>
                <td>${emp.type_habilitation}</td>
                <td>${formatDate(emp.date_expiration)}</td>
                <td>
                    <span class="status-indicator ${statusClass}">
                        <i class="fas fa-clock"></i> ${statusText}
                    </span>
                </td>
                <td>
                    <button class="btn-sm btn-view" onclick="viewEmployee(${emp.id})" title="Voir détails">
                        <i class="fas fa-eye"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// Utility functions
function getDaysRemaining(expirationDate) {
    const expDate = new Date(expirationDate);
    const today = new Date();
    const diffTime = expDate - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function viewEmployee(id) {
    window.location.href = `details.html?id=${id}`;
}

function refreshData() {
    loadOverviewData();
    showPopup('Actualisation', 'Données actualisées avec succès');
}

function showChartsLoading() {
    const charts = ['divisionChart', 'typeChart', 'timelineChart'];
    charts.forEach(chartId => {
        document.getElementById(chartId).innerHTML = `
            <div class="chart-loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Chargement...</p>
            </div>
        `;
    });
}

function hideChartsLoading() {
    // Charts are now rendered with data
}