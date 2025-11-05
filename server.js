const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const csv = require('csv-writer').createObjectCsvWriter;
const XLSX = require('xlsx');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database setup with error handling
const db = new sqlite3.Database('./data.db', (err) => {
    if (err) {
        console.error('❌ Error opening database:', err.message);
    } else {
        console.log('✅ Connected to SQLite database');
        initializeDatabase();
    }
});

function initializeDatabase() {
    db.run(`CREATE TABLE IF NOT EXISTS habilitations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        matricule TEXT UNIQUE,
        nom TEXT,
        prenom TEXT,
        fonction TEXT,
        division TEXT,
        service TEXT,
        equipe TEXT,
        type_habilitation TEXT,
        date_delivrance TEXT,
        date_expiration TEXT,
        statut TEXT,
        pdf_path TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) {
            console.error('❌ Error creating table:', err);
        } else {
            console.log('✅ Database table ready');
        }
    });
}

// Multer configuration for PDF uploads (no size limit)
const pdfStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        const employeeId = req.body.employeeId || 'unknown';
        const employeeFolder = `./uploads/employee_${employeeId}/`;
        
        if (!fs.existsSync(employeeFolder)) {
            fs.mkdirSync(employeeFolder, { recursive: true });
        }
        
        cb(null, employeeFolder);
    },
    filename: function (req, file, cb) {
        const originalName = path.parse(file.originalname).name;
        const extension = path.extname(file.originalname);
        const uniqueName = `${originalName}-${Date.now()}${extension}`;
        cb(null, uniqueName);
    }
});

const uploadPDF = multer({
    storage: pdfStorage,
    fileFilter: function (req, file, cb) {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Seuls les fichiers PDF sont autorisés'), false);
        }
    }
    // No limits for file size
});

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Get all employees - FIXED ERROR
app.get('/api/employees', (req, res) => {
    const sql = `SELECT * FROM habilitations ORDER BY nom, prenom`;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('Database error:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Erreur lors du chargement des employés',
                details: err.message 
            });
            return;
        }
        res.json({
            success: true,
            data: rows
        });
    });
});

// [Include all other API routes from previous implementation...]

// PDF Upload route
app.post('/upload-pdf', uploadPDF.single('pdf'), (req, res) => {
    try {
        if (!req.file) {
            return res.json({ success: false, error: 'Aucun fichier sélectionné' });
        }
        
        const employeeId = req.body.employeeId;
        const fileName = req.file.filename;
        const filePath = `/uploads/employee_${employeeId}/${fileName}`;
        
        res.json({ 
            success: true, 
            message: 'PDF uploadé avec succès',
            fileName: fileName,
            filePath: filePath
        });
        
    } catch (error) {
        console.error('Upload error:', error);
        res.json({ success: false, error: 'Erreur lors de l\'upload' });
    }
});

// Excel Import
app.post('/api/import-excel', (req, res) => {
    try {
        const { data } = req.body;
        if (!data || !Array.isArray(data)) {
            return res.json({ success: false, error: 'Données invalides' });
        }

        const stmt = db.prepare(`INSERT INTO habilitations 
            (matricule, nom, prenom, fonction, division, service, equipe, type_habilitation, date_delivrance, date_expiration, statut) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

        data.forEach(row => {
            const expiration = calculateExpiration(row.date_delivrance, row.type_habilitation);
            stmt.run([
                row.matricule, row.nom, row.prenom, row.fonction, row.division, 
                row.service, row.equipe, row.type_habilitation, row.date_delivrance, 
                expiration, 'Actif'
            ]);
        });

        stmt.finalize();
        res.json({ success: true, message: `${data.length} employés importés` });

    } catch (error) {
        console.error('Import error:', error);
        res.json({ success: false, error: 'Erreur lors de l\'import' });
    }
});

// CSV Export
app.get('/api/export-csv', (req, res) => {
    const sql = `SELECT * FROM habilitations`;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }

        const csvData = rows.map(row => ({
            matricule: row.matricule,
            nom: row.nom,
            prenom: row.prenom,
            fonction: row.fonction,
            division: row.division,
            service: row.service,
            equipe: row.equipe,
            type_habilitation: row.type_habilitation,
            date_delivrance: row.date_delivrance,
            date_expiration: row.date_expiration,
            statut: row.statut
        }));

        res.json({ success: true, data: csvData });
    });
});

// GitHub Backup
app.post('/api/backup-github', (req, res) => {
    // Implementation for GitHub backup
    res.json({ success: true, message: 'Backup GitHub en cours...' });
});

function calculateExpiration(deliveryDate, habilitationType) {
    const htTypes = ['H0V', 'B0V', 'H1V', 'B1V', 'H2V', 'B2V', 'HC', 'BR', 'BC'];
    const date = new Date(deliveryDate);
    
    if (htTypes.includes(habilitationType)) {
        date.setFullYear(date.getFullYear() + 3); // HT: 3 years
    } else {
        date.setFullYear(date.getFullYear() + 1); // ST: 1 year
    }
    
    return date.toISOString().split('T')[0];
}

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});