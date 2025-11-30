const mongoose = require('mongoose');
require('dotenv').config();

// Connect to database
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/rizz-dating');

const User = require('../models/User');
const Subscription = require('../models/Subscription');

async function makeAdminPremium() {
  try {
    // Find admin user (replace with your admin email)
    const adminEmail = 'admin@rizz.com'; // Change this to your admin email
    const adminUser = await User.findOne({ email: adminEmail });
    
    if (!adminUser) {
      console.log('❌ Admin user not found. Please check the email address.');
      console.log('Available users:');
      const users = await User.find({}, 'email profile.name');
      users.forEach(user => {
        console.log(`   - ${user.email} (${user.profile.name})`);
      });
      return;
    }

    console.log(`👤 Found admin user: ${adminUser.profile.name} (${adminUser.email})`);

    // Check if subscription already exists
    let subscription = await Subscription.findOne({ user: adminUser._id });
    
    if (subscription) {
      console.log('📊 Existing subscription found, upgrading to Platinum...');
      // Update existing subscription to platinum
      subscription.plan = 'platinum';
      subscription.status = 'active';
      subscription.features = subscription.getPlanFeatures('platinum');
      subscription.billing = {
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
        cancelAtPeriodEnd: false
      };
    } else {
      console.log('📊 Creating new Platinum subscription...');
      // Create new platinum subscription
      subscription = new Subscription({
        user: adminUser._id,
        plan: 'platinum',
        status: 'active',
        features: {},
        billing: {
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          cancelAtPeriodEnd: false
        }
      });
    }

    await subscription.save();
    
    // Update user's subscription reference
    adminUser.subscription = subscription._id;
    await adminUser.save();

    console.log('✅ Successfully upgraded admin to Platinum subscription!');
    console.log('📊 Subscription Details:');
    console.log(`   Plan: ${subscription.plan}`);
    console.log(`   Status: ${subscription.status}`);
    console.log(`   Features:`, subscription.features);
    console.log(`   Expires: ${subscription.billing.currentPeriodEnd}`);
    console.log(`   User subscription reference updated: ${adminUser.subscription}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    mongoose.connection.close();
  }
}

makeAdminPremium();
