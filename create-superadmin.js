// create-superadmin.js
const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config();

const createSuperAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/rizz');
    
    // Create or update super admin
    const superAdmin = await User.findOneAndUpdate(
      { email: 'superadmin@rizz.com' },
      {
        email: 'superadmin@rizz.com',
        phone: '+254700000000',
        password: '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/Lewd5g5Z5cRlzLJW', // password: superadmin123
        gender: 'male',
        profile: {
          name: 'System Super Admin',
          age: 35,
          bio: 'Ultimate System Administrator with complete authority'
        },
        isSuperAdmin: true,
        adminRole: {
          level: 'super_admin',
          permissions: ['all'],
          grantedBy: null,
          grantedAt: new Date()
        },
        subscription: {
          type: 'platinum',
          status: 'active',
          features: {
            unlimitedSwipes: true,
            seeWhoLiked: true,
            superLikes: -1,
            boosts: -1,
            liveStreaming: true,
            groupCreation: true,
            videoCalls: true,
            incognitoMode: true,
            readReceipts: true,
            advancedFilters: true,
            rewindSwipes: true,
            prioritySupport: true,
            halal: true
          }
        },
        verification: {
          emailVerified: true,
          phoneVerified: true,
          photoVerified: true,
          identityVerified: true,
          verifiedAt: new Date()
        }
      },
      { upsert: true, new: true }
    );

    console.log('🎉 SUPER ADMIN CREATED SUCCESSFULLY!');
    console.log('Email: superadmin@rizz.com');
    console.log('Password: superadmin123');
    console.log('Access: http://localhost:3000/superadmin');
    
    process.exit(0);
  } catch (error) {
    console.error('Error creating super admin:', error);
    process.exit(1);
  }
};

createSuperAdmin();

