/**
 * File: WebcamCapture.jsx
 * Fungsi: Komponen React untuk menampilkan webcam live dan melakukan klasifikasi sampah
 */

import React, { useRef, useEffect, useState } from 'react';
import './WebcamCapture.css';

const WebcamCapture = () => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const [stream, setStream] = useState(null);
    const [result, setResult] = useState('-');
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState(null);
    const [capturedImage, setCapturedImage] = useState(null);
    const [classificationResult, setClassificationResult] = useState(null);
    const [showSidebar, setShowSidebar] = useState(false);

    // Backend endpoint
    const API_URL = 'http://localhost:5000/api/classify';

    /**
     * Inisialisasi webcam menggunakan getUserMedia
     */
    useEffect(() => {
        initWebcam();

        // Cleanup: stop video stream saat component unmount
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, []);

    const initWebcam = async () => {
        try {
            // Request akses ke webcam
            const mediaStream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    facingMode: 'environment' // Gunakan kamera belakang jika tersedia
                } 
            });
            
            // Set video stream ke elemen video
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
                setStream(mediaStream);
            }
            
            // Update status
            setResult('Kamera siap. Klik "Deteksi Sampah" untuk memulai.');
            setError(null);
            
        } catch (err) {
            console.error('Error accessing webcam:', err);
            setError('Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan.');
            setResult('Error: Tidak dapat mengakses kamera.');
        }
    };

    /**
     * Capture frame dari webcam dan kirim ke backend
     */
    const detectWaste = async () => {
        try {
            // Validasi webcam tersedia
            if (!stream || !videoRef.current || !videoRef.current.videoWidth) {
                setError('Kamera belum siap.');
                setResult('Error: Kamera belum siap.');
                return;
            }

            // Disable button saat processing
            setIsProcessing(true);
            setResult('Memproses...');
            setError(null);

            // Setup canvas dengan ukuran yang sama dengan video
            const canvas = canvasRef.current;
            const video = videoRef.current;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            // Capture frame dari video ke canvas
            const context = canvas.getContext('2d');
            context.drawImage(video, 0, 0, canvas.width, canvas.height);

            // Convert canvas ke blob (format JPEG)
            canvas.toBlob(async (blob) => {
                if (!blob) {
                    setError('Gagal mengkonversi gambar.');
                    setResult('Error: Gagal mengkonversi gambar.');
                    setIsProcessing(false);
                    return;
                }

                // Kirim ke backend
                await sendToBackend(blob);
            }, 'image/jpeg', 0.95);

        } catch (err) {
            console.error('Error capturing image:', err);
            setError('Gagal mengambil gambar.');
            setResult('Error: Gagal mengambil gambar.');
            setIsProcessing(false);
        }
    };

    /**
     * Mengirim gambar ke backend untuk klasifikasi
     * @param {Blob} blob - Gambar yang akan dikirim
     */
    const sendToBackend = async (blob) => {
        try {
            // Buat FormData untuk multipart/form-data
            const formData = new FormData();
            formData.append('image', blob, 'capture.jpg');

            // Kirim POST request ke backend
            const response = await fetch(API_URL, {
                method: 'POST',
                body: formData
            });

            // Cek apakah response OK
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.details || `HTTP error! status: ${response.status}`;
                throw new Error(errorMessage);
            }

            // Parse response JSON
            const resultData = await response.json();
            
            // Validasi response memiliki error
            if (resultData.error) {
                throw new Error(resultData.error);
            }
            
            // Tampilkan hasil klasifikasi
            displayResult(resultData);

        } catch (err) {
            console.error('Error sending to backend:', err);
            const errorMsg = err.message || 'Gagal memproses gambar';
            setError(errorMsg);
            setResult(`Error: ${errorMsg}`);
            
            // Reset captured image jika error
            setCapturedImage(null);
            setClassificationResult(null);
            setShowSidebar(false);
        } finally {
            // Enable button kembali
            setIsProcessing(false);
        }
    };

    /**
     * Menampilkan hasil klasifikasi dari backend
     * @param {Object} resultData - Hasil dari backend { label: string, confidence: number }
     */
    const displayResult = (resultData) => {
        // Validasi hasil
        if (!resultData.label) {
            setError('Format hasil tidak valid.');
            setResult('Error: Format hasil tidak valid.');
            return;
        }

        // Format label (pastikan kapitalisasi konsisten)
        const label = resultData.label.charAt(0).toUpperCase() + resultData.label.slice(1).toLowerCase();
        
        // Format confidence jika ada
        let resultMessage = `Hasil: ${label}`;
        if (resultData.confidence !== undefined) {
            const confidencePercent = (resultData.confidence * 100).toFixed(2);
            resultMessage += ` (${confidencePercent}% confidence)`;
        }
        
        // Simpan hasil klasifikasi
        setClassificationResult({
            label: label,
            confidence: resultData.confidence
        });
        
        // Capture gambar yang sudah di-deteksi
        const canvas = canvasRef.current;
        if (canvas) {
            const imageDataUrl = canvas.toDataURL('image/jpeg', 0.95);
            setCapturedImage(imageDataUrl);
            setShowSidebar(true);
        }
        
        // Tampilkan hasil
        setResult(resultMessage);
        setError(null);
    };

    /**
     * Mendapatkan deskripsi berdasarkan kategori
     */
    const getDescription = () => {
        if (!classificationResult) return '';
        
        const label = classificationResult.label.toLowerCase();
        const confidence = classificationResult.confidence;
        
        if (label === 'organik') {
            return {
                title: 'Sampah Organik',
                description: 'Sampah organik adalah jenis sampah yang tidak dapat terurai secara alami oleh mikroorganisme. Sampah ini memerlukan waktu yang sangat lama untuk terurai dan dapat mencemari lingkungan jika tidak ditangani dengan baik.',
                examples: [

                    'Sisa makanan',
                    'Daun dan ranting',
                    'Kulit buah',
                    'Sisa sayuran',
                    'Kotoran hewan',
                    'Sisa teh dan kopi',
                    'Cangkang telur',
                    'Kayu',
                    'Kardus',
                    'Kertas',
                    'Tumbuhan'
                ],
                tips: 'Sampah organik sebaiknya didaur ulang atau dibuang ke tempat pembuangan khusus. Hindari membuang sampah organik ke lingkungan karena dapat mencemari tanah dan air. Banyak sampah organik yang dapat didaur ulang menjadi produk baru.',
                color: '#4CAF50'
            };
        } else {
            return {
                title: 'Sampah Anorganik',
                description: 'Sampah anorganik adalah jenis sampah yang berasal dari makhluk hidup dan dapat terurai secara alami oleh mikroorganisme. Sampah ini dapat diolah menjadi kompos atau pupuk organik yang bermanfaat untuk tanaman.',
                examples: [
                    'Kaca',
                    'Karet',
                    'Logam',
                    'Plastik',
                    'Sepatu',
                    'Styrofoam',
                    'Elektronik'
                ],
                tips: 'Sampah anorganik dapat dikomposkan untuk mengurangi volume sampah dan menghasilkan pupuk alami yang bermanfaat untuk tanaman. Pisahkan sampah anorganik dari sampah organik untuk memudahkan proses pengomposan.',
                color: '#2196F3'
            };
        }
    };

    /**
     * Download captured image
     */
    const downloadImage = () => {
        if (!capturedImage) return;
        
        const link = document.createElement('a');
        link.download = `waste-classification-${Date.now()}.jpg`;
        link.href = capturedImage;
        link.click();
    };

    // Tentukan warna berdasarkan label
    const getResultColor = () => {
        if (result.toLowerCase().includes('organik')) {
            return '#4CAF50'; // Hijau untuk organik
        } else if (result.toLowerCase().includes('anorganik')) {
            return '#2196F3'; // Biru untuk anorganik
        } else if (result.toLowerCase().includes('error')) {
            return '#f44336'; // Merah untuk error
        }
        return '#666'; // Default
    };

    const description = getDescription();

    return (
        <div className="webcam-container">
            <div className="main-content">
                <div className="container">
                    {/* Title */}
                    <h1 className="title">Waste Classification - Organik atau Anorganik</h1>
                    
                    {/* Video element to show webcam stream */}
                    <div className="video-container">
                        {capturedImage ? (
                            <img 
                                src={capturedImage} 
                                alt="Captured waste" 
                                className="captured-image"
                            />
                        ) : (
                            <video 
                                ref={videoRef} 
                                autoPlay 
                                playsInline
                                className="webcam-video"
                            />
                        )}
                    </div>
                    
                    {/* Button to capture image */}
                    <div className="button-container">
                        <button 
                            id="detectBtn" 
                            className="detect-button"
                            onClick={detectWaste}
                            disabled={isProcessing || !stream}
                        >
                            {isProcessing ? 'Memproses...' : 'Deteksi Sampah'}
                        </button>
                        {capturedImage && (
                            <button 
                                className="capture-button"
                                onClick={() => {
                                    setCapturedImage(null);
                                    setShowSidebar(false);
                                    setClassificationResult(null);
                                }}
                            >
                                Ambil Gambar Baru
                            </button>
                        )}
                    </div>
                    
                    {/* Result text below */}
                    <div className="result-container">
                        <p 
                            id="result" 
                            className="result-text"
                            style={{ color: getResultColor() }}
                        >
                            {result}
                        </p>
                    </div>

                    {/* Error message */}
                    {error && (
                        <div className="error-message">
                            {error}
                        </div>
                    )}
                </div>
            </div>

            {/* Sidebar dengan deskripsi */}
            {showSidebar && classificationResult && (
                <div className="sidebar">
                    <div className="sidebar-header">
                        <h2>Informasi Sampah</h2>
                        <button 
                            className="close-sidebar"
                            onClick={() => setShowSidebar(false)}
                        >
                            ×
                        </button>
                    </div>
                    
                    <div className="sidebar-content">
                        {/* Captured Image */}
                        {capturedImage && (
                            <div className="sidebar-image-container">
                                <img 
                                    src={capturedImage} 
                                    alt="Classified waste" 
                                    className="sidebar-image"
                                />
                                <button 
                                    className="download-button"
                                    onClick={downloadImage}
                                >
                                    📥 Download Gambar
                                </button>
                            </div>
                        )}

                        {/* Classification Result */}
                        <div 
                            className="classification-badge"
                            style={{ backgroundColor: description.color }}
                        >
                            <h3>{description.title}</h3>
                            <p className="confidence-text">
                                Akurasi: {(classificationResult.confidence * 100).toFixed(2)}%
                            </p>
                        </div>

                        {/* Description */}
                        <div className="description-section">
                            <h4>Deskripsi</h4>
                            <p>{description.description}</p>
                        </div>

                        {/* Examples */}
                        <div className="examples-section">
                            <h4>Contoh Sampah {description.title}:</h4>
                            <ul>
                                {description.examples.map((example, index) => (
                                    <li key={index}>{example}</li>
                                ))}
                            </ul>
                        </div>

                        {/* Tips */}
                        <div className="tips-section">
                            <h4>💡 Tips</h4>
                            <p>{description.tips}</p>
                        </div>
                    </div>
                </div>
            )}
            
            {/* Hidden canvas for capturing frame */}
            <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>
    );
};

export default WebcamCapture;

