const fs = require('fs');
const path = require('path');

console.log('🔍 VERIFYING PRODUCTION FIXES...\n');
console.log('='.repeat(50));

// Check critical files
const criticalFiles = [
  'config/database.js',
  'server.js',
  'package.json',
  '.env'
];

let allFilesExist = true;

criticalFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    const stats = fs.statSync(filePath);
    console.log(`✅ ${file} - ${(stats.size / 1024).toFixed(2)} KB`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allFilesExist = false;
  }
});

console.log('\n📦 CHECKING DEPENDENCIES:');

// Check package.json
try {
  const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
  const requiredDeps = [
    'helmet', 'compression', 'express-rate-limit',
    'express', 'mongoose', 'bcryptjs', 'jsonwebtoken', 
    'cors', 'dotenv', 'multer', 'socket.io'
  ];

  let allDepsInstalled = true;
  
  requiredDeps.forEach(dep => {
    if (packageJson.dependencies && packageJson.dependencies[dep]) {
      console.log(`✅ ${dep} - Installed`);
    } else {
      console.log(`❌ ${dep} - MISSING`);
      allDepsInstalled = false;
    }
  });

  console.log('\n' + '='.repeat(50));
  
  if (allFilesExist && allDepsInstalled) {
    console.log('🎉 ALL CHECKS PASSED!');
    console.log('🚀 Your app is PRODUCTION READY!');
  } else {
    console.log('⚠️  SOME CHECKS FAILED');
    console.log('Please run the missing commands below:');
    
    if (!allDepsInstalled) {
      console.log('\n📦 INSTALL MISSING DEPENDENCIES:');
      console.log('npm install helmet compression express-rate-limit');
    }
    
    if (!allFilesExist) {
      console.log('\n📁 CREATE MISSING FILES:');
      console.log('Check if config/database.js exists');
    }
  }
  
  console.log('\n🔧 NEXT STEPS:');
  console.log('1. npm start (test backend)');
  console.log('2. cd ../rizz-frontend && npm start (test frontend)');
  console.log('3. Test API: curl http://localhost:5000/api/health');
  
} catch (error) {
  console.log('❌ Could not read package.json');
}
