// Login functionality
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    
    // Check if user is already logged in
    checkExistingLogin();
    
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        handleLogin();
    });
    
    // Enter key support
    document.getElementById('password').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleLogin();
        }
    });
});

function checkExistingLogin() {
    const savedLogin = localStorage.getItem('userLogin');
    if (savedLogin) {
        const loginData = JSON.parse(savedLogin);
        if (loginData.rememberMe && loginData.loggedIn) {
            // Auto-redirect to main app
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        }
    }
}

async function handleLogin() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const rememberMe = document.getElementById('rememberMe').checked;
    
    // Basic validation
    if (!username || !password) {
        showPopup('Erreur', 'Veuillez remplir tous les champs');
        return;
    }
    
    // Show loading state
    const loginBtn = document.querySelector('.login-btn');
    const originalText = loginBtn.innerHTML;
    loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connexion...';
    loginBtn.disabled = true;
    
    try {
        // Simulate API call delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Demo authentication (replace with real API call)
        const isAuthenticated = authenticateUser(username, password);
        
        if (isAuthenticated) {
            // Save login state
            const loginData = {
                username: username,
                loggedIn: true,
                rememberMe: rememberMe,
                loginTime: new Date().toISOString()
            };
            
            if (rememberMe) {
                localStorage.setItem('userLogin', JSON.stringify(loginData));
            } else {
                sessionStorage.setItem('userLogin', JSON.stringify(loginData));
            }
            
            showPopup('Succès', 'Connexion réussie ! Redirection...', () => {
                window.location.href = 'index.html';
            });
            
        } else {
            throw new Error('Identifiants incorrects');
        }
        
    } catch (error) {
        showPopup('Erreur', error.message);
    } finally {
        // Reset button
        loginBtn.innerHTML = originalText;
        loginBtn.disabled = false;
    }
}

function authenticateUser(username, password) {
    // Demo credentials (replace with real authentication)
    const demoCredentials = [
        { username: 'admin', password: 'admin123' },
        { username: 'user', password: 'user123' },
        { username: 'manager', password: 'manager123' }
    ];
    
    return demoCredentials.some(cred => 
        cred.username === username && cred.password === password
    );
}

// Logout function (to be used in other pages)
function logout() {
    localStorage.removeItem('userLogin');
    sessionStorage.removeItem('userLogin');
    window.location.href = 'login.html';
}

// Check authentication on other pages
function checkAuthentication() {
    const savedLogin = localStorage.getItem('userLogin') || sessionStorage.getItem('userLogin');
    
    if (!savedLogin) {
        window.location.href = 'login.html';
        return false;
    }
    
    const loginData = JSON.parse(savedLogin);
    
    if (!loginData.loggedIn) {
        window.location.href = 'login.html';
        return false;
    }
    
    return true;
}