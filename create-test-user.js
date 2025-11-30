const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

async function createTestUser() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz-dating');
    console.log('✅ Connected to MongoDB');

    // Check if test user exists
    let user = await User.findOne({ email: 'test@test.com' });
    
    if (!user) {
      // Create test user with proper location data
      user = new User({
        name: 'Test User',
        email: 'test@test.com',
        phone: '+254712345678',
        password: await bcrypt.hash('test123', 10),
        gender: 'male',
        profile: {
          name: 'Test User',
          age: 25,
          bio: 'Just testing the app!',
          location: {
            type: 'Point',
            coordinates: [36.8219, -1.2921] // Nairobi coordinates
          },
          country: 'Kenya'
        },
        preferences: {
          ageRange: { min: 18, max: 99 },
          maxDistance: 50,
          genderPreference: 'female'
        }
      });
      await user.save();
      console.log('✅ Test user created: test@test.com / test123');
    } else {
      console.log('✅ Test user already exists: test@test.com / test123');
    }
    
    process.exit();
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

createTestUser();
