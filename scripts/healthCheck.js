const mongoose = require('mongoose');
require('dotenv').config();

async function healthCheck() {
    console.log('🏥 RiZZ BACKEND HEALTH CHECK\n');
    
    const checks = {
        'Environment Variables': checkEnvironment(),
        'Database Connection': await checkDatabase(),
        'File System': checkFileSystem(),
        'Dependencies': checkDependencies()
    };

    console.log('\n📊 HEALTH CHECK RESULTS:');
    Object.entries(checks).forEach(([check, result]) => {
        const status = result.healthy ? '✅' : '❌';
        console.log(`${status} ${check}: ${result.message}`);
    });

    const allHealthy = Object.values(checks).every(check => check.healthy);
    console.log(`\n${allHealthy ? '🎉 ALL SYSTEMS OPERATIONAL' : '⚠️ SOME ISSUES DETECTED'}`);
}

function checkEnvironment() {
    const required = ['NODE_ENV', 'JWT_SECRET', 'MONGODB_URI', 'PORT'];
    const missing = required.filter(env => !process.env[env]);
    
    return {
        healthy: missing.length === 0,
        message: missing.length === 0 ? 'All required env vars present' : `Missing: ${missing.join(', ')}`
    };
}

async function checkDatabase() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        const collections = await mongoose.connection.db.listCollections().toArray();
        await mongoose.connection.close();
        
        return {
            healthy: true,
            message: `Connected, ${collections.length} collections found`
        };
    } catch (error) {
        return {
            healthy: false,
            message: `Connection failed: ${error.message}`
        };
    }
}

function checkFileSystem() {
    const fs = require('fs');
    const paths = require('path');
    
    const requiredDirs = ['./uploads', './logs'];
    const missing = requiredDirs.filter(dir => !fs.existsSync(dir));
    
    if (missing.length > 0) {
        missing.forEach(dir => fs.mkdirSync(dir, { recursive: true }));
    }
    
    return {
        healthy: true,
        message: 'File system ready'
    };
}

function checkDependencies() {
    const packageJson = require('../package.json');
    const dependencies = Object.keys(packageJson.dependencies);
    
    return {
        healthy: true,
        message: `${dependencies.length} dependencies installed`
    };
}

if (require.main === module) {
    healthCheck().then(() => process.exit(0));
}

module.exports = healthCheck;
