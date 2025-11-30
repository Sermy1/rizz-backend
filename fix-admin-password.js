const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function fixAdminPassword() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz-dating');
    
    // Delete existing admin
    await mongoose.connection.collection('users').deleteMany({ email: 'admin@rizz.com' });
    
    // Create admin with CORRECT password hash
    const hashedPassword = await bcrypt.hash('admin2024', 12);
    
    await mongoose.connection.collection('users').insertOne({
      email: 'admin@rizz.com',
      password: hashedPassword,
      gender: 'male',
      profile: {
        name: 'RiZZ Admin',
        age: 30,
        bio: 'System Administrator',
        photos: [],
        location: {
          type: 'Point',
          coordinates: [36.8219, -1.2921]
        },
        country: 'Kenya'
      },
      subscription: {
        type: 'platinum',
        features: {
          unlimitedSwipes: true,
          seeWhoLiked: true,
          boostProfile: true,
          incognitoMode: true,
          readReceipts: true
        }
      },
      createdAt: new Date(),
      updatedAt: new Date()
    });
    
    console.log('✅ ADMIN USER CREATED: admin@rizz.com / admin2024');
    
    // Verify password works
    const admin = await mongoose.connection.collection('users').findOne({ email: 'admin@rizz.com' });
    const passwordMatch = await bcrypt.compare('admin2024', admin.password);
    console.log('✅ Password verification:', passwordMatch);
    
    process.exit();
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

fixAdminPassword();
