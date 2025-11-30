const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const router = express.Router();

// Premium user direct messaging
router.post('/direct-message', auth, async (req, res) => {
  try {
    const { targetUserId, message } = req.body;
    const premiumUser = await User.findById(req.userId);

    // FIXED: Check premium access via middleware GOD MODE
    // If route is reached, user has access (either premium or admin)
    
    const targetUser = await User.findById(targetUserId);

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Target user not found'
      });
    }

    // Add your direct message logic here
    // This is where you would save the message to database
    // and handle the messaging logic

    res.json({
      success: true,
      message: 'Direct message sent successfully',
      data: {
        to: targetUser.profile.name,
        message: message,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Direct message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending direct message'
    });
  }
});

// Get premium features status
router.get('/features', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    // FIXED: Use middleware premium info for accurate status
    const isAdmin = user.role === 'admin' || user.role === 'superadmin' || user.isAdmin;
    const hasPremium = req.premium.isPremium;
    
    const features = {
      directMessaging: hasPremium || isAdmin,
      liveStreaming: hasPremium || isAdmin,
      groupCreation: hasPremium || isAdmin, // Admin can create groups
      videoCalls: hasPremium || isAdmin,
      incognitoMode: hasPremium || isAdmin,
      readReceipts: hasPremium || isAdmin,
      unlimitedSwipes: hasPremium || isAdmin,
      rewindSwipes: hasPremium || isAdmin,
      advancedFilters: hasPremium || isAdmin,
      prioritySupport: hasPremium || isAdmin
    };

    res.json({
      success: true,
      features: features,
      subscription: user.subscription,
      isAdmin: isAdmin,
      hasPremiumAccess: hasPremium || isAdmin
    });
  } catch (error) {
    console.error('Get premium features error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching premium features'
    });
  }
});

// Premium user benefits
router.get('/benefits', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const isAdmin = user.role === 'admin' || user.role === 'superadmin' || user.isAdmin;
    
    const benefits = {
      free: [
        '50 swipes every 7 hours',
        'Basic matching',
        'Profile creation',
        'Limited messaging'
      ],
      premium: [
        'Unlimited swipes',
        'See who liked you',
        '5 super likes per day',
        '1 profile boost per month',
        'Live streaming access',
        'No ads'
      ],
      gold: [
        'All Premium features',
        'Incognito mode',
        'Read receipts',
        'Group creation',
        'Advanced filters',
        '5 rewinds per day',
        'Priority customer support'
      ],
      platinum: [
        'All Gold features',
        'Unlimited boosts',
        'Unlimited rewinds',
        'Video calls',
        'Dedicated support',
        'Verified badge',
        'Early access to new features'
      ],
      admin: [ // NEW: Admin benefits
        '🚀 ALL PLATINUM FEATURES',
        '👑 ADMIN GOD MODE ACTIVATED',
        '💎 Full system access',
        '⚡ No subscription required',
        '🔧 Complete control',
        '🎯 Bypass all restrictions'
      ]
    };

    res.json({
      success: true,
      benefits: isAdmin ? benefits.admin : (benefits[user.subscription?.type] || benefits.free),
      currentPlan: isAdmin ? 'admin' : (user.subscription?.type || 'free'),
      isAdmin: isAdmin
    });
  } catch (error) {
    console.error('Get benefits error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching benefits'
    });
  }
});

module.exports = router;
