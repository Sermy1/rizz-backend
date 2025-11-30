const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function resetPassword() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz-dating');
    console.log('Connected to database...');

    const newPassword = 'superadmin123';
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    const result = await mongoose.connection.collection('users').updateOne(
      { email: "superadmin@rizz.com" },
      { 
        $set: { 
          password: hashedPassword,
          passwordVersion: 2,
          updatedAt: new Date()
        }
      }
    );

    console.log('✅ Password reset successfully!');
    console.log('Email: superadmin@rizz.com');
    console.log('New Password: superadmin123');
    console.log('Result:', result);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.connection.close();
  }
}

resetPassword();
