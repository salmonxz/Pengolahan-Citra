/**
 * File: predictController.js
 * Fungsi: Controller untuk menangani request prediksi gambar
 * Fitur:
 * - Menerima file gambar yang di-upload
 * - Memanggil script Python untuk klasifikasi
 * - Mengembalikan hasil klasifikasi (label + confidence) ke frontend
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

/**
 * Controller untuk endpoint POST /predict
 * @param {Object} req - Request object dari Express (req.file berisi gambar)
 * @param {Object} res - Response object dari Express
 */
async function predict(req, res) {
    try {
        // Validasi file
        if (!req.file) {
            return res.status(400).json({ 
                error: 'Tidak ada file gambar yang diupload' 
            });
        }

        const imagePath = req.file.path;
        const pythonScriptPath = path.join(__dirname, '../python/classify.py');

        // Pastikan script Python ada
        if (!fs.existsSync(pythonScriptPath)) {
            return res.status(500).json({ 
                error: 'Script Python tidak ditemukan' 
            });
        }

        // Jalankan script Python untuk klasifikasi
        // Gunakan py -3.11 karena Python 3.14 tidak kompatibel dengan TensorFlow
        const isWindows = process.platform === 'win32';
        const pythonCommand = isWindows ? 'py' : 'python';
        const pythonArgs = isWindows ? ['-3.11', pythonScriptPath, imagePath] : [pythonScriptPath, imagePath];
        const pythonProcess = spawn(pythonCommand, pythonArgs);

        let pythonOutput = '';
        let pythonError = '';

        // Tangkap output dari Python script
        pythonProcess.stdout.on('data', (data) => {
            pythonOutput += data.toString();
        });

        pythonProcess.stderr.on('data', (data) => {
            pythonError += data.toString();
        });

        // Handle ketika proses selesai
        pythonProcess.on('close', (code) => {
            // Hapus file gambar setelah diproses (opsional)
            // fs.unlinkSync(imagePath);

            if (code !== 0) {
                console.error('Python script error:', pythonError);
                console.error('Python output:', pythonOutput);
                
                // Coba parse error dari output jika ada
                let errorMessage = 'Error saat memproses gambar';
                try {
                    const errorData = JSON.parse(pythonOutput.trim());
                    if (errorData.error) {
                        errorMessage = errorData.error;
                    }
                } catch (e) {
                    // Jika tidak bisa parse, gunakan pythonError atau pythonOutput
                    errorMessage = pythonError || pythonOutput || 'Error saat memproses gambar';
                }
                
                return res.status(500).json({ 
                    error: errorMessage,
                    details: pythonError || pythonOutput
                });
            }

            try {
                // Parse output JSON dari Python script
                // Format yang diharapkan: {"label": "organik", "confidence": 0.95}
                const result = JSON.parse(pythonOutput.trim());
                
                // Validasi hasil
                if (!result.label || result.confidence === undefined) {
                    throw new Error('Format hasil tidak valid');
                }

                // Kirim hasil ke frontend
                res.json({
                    label: result.label,
                    confidence: result.confidence
                });
            } catch (parseError) {
                console.error('Error parsing Python output:', parseError);
                console.error('Python output:', pythonOutput);
                return res.status(500).json({ 
                    error: 'Error parsing hasil dari Python script' 
                });
            }
        });

        // Handle error saat menjalankan proses
        pythonProcess.on('error', (error) => {
            console.error('Error spawning Python process:', error);
            res.status(500).json({ 
                error: 'Tidak dapat menjalankan script Python',
                details: error.message 
            });
        });

    } catch (error) {
        console.error('Error in predict controller:', error);
        res.status(500).json({ 
            error: 'Internal server error',
            message: error.message 
        });
    }
}

module.exports = {
    predict
};
