const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

async function ultimateFix() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz-dating');
    
    // Delete ALL users
    await User.deleteMany({});
    
    // Create user with manually hashed password
    const hashedPassword = await bcrypt.hash('rizz2024', 12);
    
    // Use insertOne to bypass mongoose pre-save hooks
    const result = await mongoose.connection.collection('users').insertOne({
      email: 'user@rizz.com',
      password: hashedPassword,
      gender: 'male',
      profile: {
        name: 'RiZZ User',
        age: 25,
        bio: 'Ready to connect!',
        photos: [],
        location: {
          type: 'Point',
          coordinates: [36.8219, -1.2921]
        },
        country: 'Kenya'
      },
      subscription: {
        type: 'free',
        features: {
          unlimitedSwipes: false,
          seeWhoLiked: false,
          boostProfile: false,
          incognitoMode: false,
          readReceipts: false
        }
      },
      createdAt: new Date(),
      updatedAt: new Date()
    });
    
    console.log('✅ USER CREATED WITH MANUAL INSERT');
    console.log('✅ Email: user@rizz.com');
    console.log('✅ Password: rizz2024');
    
    // Verify it works
    const user = await User.findOne({ email: 'user@rizz.com' });
    const passwordMatch = await bcrypt.compare('rizz2024', user.password);
    console.log('✅ Password verification:', passwordMatch);
    
    process.exit();
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

ultimateFix();
