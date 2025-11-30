const fs = require('fs');
const path = require('path');

console.log('🔍 BACKEND AUDIT REPORT\n');

// Required backend files
const requiredFiles = {
  'server.js': 'Main server file',
  'app.js': 'Express app configuration',
  'package.json': 'Dependencies configuration',
  '.env': 'Environment variables',
  'config/database.js': 'Database connection',
  'models/User.js': 'User model',
  'models/Match.js': 'Match model',
  'middleware/auth.js': 'Authentication middleware',
  'routes/auth.js': 'Authentication routes',
  'routes/users.js': 'User management routes',
  'routes/matches.js': 'Match routes',
  'routes/streams.js': 'Live streaming routes',
  'routes/groups.js': 'Group chat routes',
  'routes/events.js': 'Virtual events routes',
  'routes/payments.js': 'Payment processing routes',
  'routes/admin.js': 'Admin panel routes',
  'routes/chat.js': 'Real-time chat routes',
  'routes/messages.js': 'Message routes'
};

// Check each file
Object.entries(requiredFiles).forEach(([file, description]) => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    console.log(`✅ ${file} - ${description}`);
  } else {
    console.log(`❌ MISSING: ${file} - ${description}`);
  }
});

// Check package.json dependencies
console.log('\n📦 CHECKING DEPENDENCIES:');
const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const requiredDeps = [
  'express', 'mongoose', 'bcryptjs', 'jsonwebtoken', 'cors', 
  'dotenv', 'multer', 'socket.io', 'helmet', 'compression'
];

requiredDeps.forEach(dep => {
  if (packageJson.dependencies && packageJson.dependencies[dep]) {
    console.log(`✅ ${dep} - Installed`);
  } else {
    console.log(`❌ ${dep} - NOT INSTALLED`);
  }
});

console.log('\n🎯 BACKEND AUDIT COMPLETE');
