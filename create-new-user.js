const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

async function createNewUser() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz-dating');
    console.log('✅ Connected to MongoDB');

    // Create completely new user with unique email
    const newEmail = 'testuser_' + Date.now() + '@test.com';
    
    const user = new User({
      email: newEmail,
      password: await bcrypt.hash('test123', 12),
      gender: 'male',
      profile: { 
        name: 'Test User',
        age: 25,
        bio: 'Ready to make new connections! 🌟',
        location: {
          type: 'Point',
          coordinates: [36.8219, -1.2921]
        },
        country: 'Kenya'
      }
    });
    
    await user.save();
    console.log('✅ New user created:', newEmail);
    console.log('✅ Password: test123');
    
    process.exit();
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

createNewUser();
