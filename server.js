/**
 * File: server.js
 * Fungsi: Server utama Node.js dengan Express untuk menangani request dari frontend
 * Fitur:
 * - Menyediakan static files untuk frontend
 * - Menangani upload gambar
 * - Routing ke controller untuk prediksi
 * - Menjalankan script Python melalui child_process
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const predictController = require('./controllers/predictController');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors()); // Enable CORS untuk komunikasi dengan frontend
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Konfigurasi multer untuk upload file
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, 'uploads'));
    },
    filename: (req, file, cb) => {
        // Generate unique filename dengan timestamp
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'image-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // Limit 5MB
    fileFilter: (req, file, cb) => {
        // Hanya terima file gambar
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Hanya file gambar yang diperbolehkan'));
        }
    }
});

// Serve static files dari frontend (jika frontend di-deploy bersama backend)
app.use(express.static(path.join(__dirname, '../frontend')));

/**
 * Endpoint: POST /predict
 * Fungsi: Menerima gambar dari frontend dan mengembalikan hasil klasifikasi
 * Request: multipart/form-data dengan field 'image'
 * Response: { label: 'organik' | 'anorganik', confidence: number }
 */
app.post('/predict', upload.single('image'), predictController.predict);

/**
 * Endpoint: POST /api/classify
 * Fungsi: Endpoint alternatif untuk klasifikasi (untuk kompatibilitas)
 * Request: multipart/form-data dengan field 'image'
 * Response: { label: 'organik' | 'anorganik', confidence: number }
 */
app.post('/api/classify', upload.single('image'), predictController.predict);

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Server is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ 
        error: 'Internal server error', 
        message: err.message 
    });
});

// Start server
app.listen(PORT, () => {
    console.log('Server running on port 5000');
});
