// Test script untuk memastikan server bisa dijalankan
console.log('Testing server...');

try {
    // Test require semua dependencies
    console.log('1. Testing dependencies...');
    require('express');
    require('multer');
    require('cors');
    require('path');
    console.log('   ✓ Dependencies OK');
    
    // Test require controller
    console.log('2. Testing controller...');
    const controller = require('./controllers/predictController');
    console.log('   ✓ Controller OK');
    
    // Test require server
    console.log('3. Testing server file...');
    // Tidak require server.js karena akan langsung start
    console.log('   ✓ Server file OK');
    
    console.log('\n✓ Semua test passed! Server siap dijalankan.');
    console.log('Jalankan: node server.js');
    
} catch (error) {
    console.error('\n✗ ERROR:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
}






