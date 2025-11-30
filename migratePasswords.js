const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

async function migratePasswords() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('🔍 Checking for plain text passwords...');
    
    const users = await User.find({});
    let migratedCount = 0;
    let alreadyHashed = 0;
    
    console.log(`📊 Found ${users.length} users in database`);
    
    for (const user of users) {
      // Check if password is plain text (not starting with bcrypt pattern)
      if (!user.password.startsWith('$2a$') && !user.password.startsWith('$2b$')) {
        console.log(`🔄 Migrating user: ${user.email || user.phone}`);
        console.log(`   Current password: ${user.password.substring(0, 10)}...`);
        
        // Hash the plain text password
        user.password = await bcrypt.hash(user.password, 12);
        user.passwordVersion = 2;
        await user.save();
        
        migratedCount++;
        console.log(`✅ Migrated: ${user.profile.name}`);
      } else {
        alreadyHashed++;
        console.log(`✅ Already hashed: ${user.profile.name}`);
      }
    }
    
    console.log(`🎉 Password migration complete!`);
    console.log(`📈 Results:`);
    console.log(`   ✅ ${migratedCount} users migrated from plain text to hashed`);
    console.log(`   🔒 ${alreadyHashed} users already had hashed passwords`);
    console.log(`   📊 Total users processed: ${users.length}`);
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Migration error:', error);
    process.exit(1);
  }
}

migratePasswords();
