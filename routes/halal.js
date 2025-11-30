const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const router = express.Router();

// Get Halal dating profiles
router.get('/', auth, async (req, res) => {
  try {
    // Check subscription directly from Subscription model
    const subscription = await Subscription.findOne({ user: req.userId });
    
    // Check if user has premium subscription for Halal features
    const isPremium = subscription && subscription.isActive() && subscription.plan !== 'free';
    
    if (!isPremium) {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_REQUIRED',
        message: 'Halal Dating is a premium feature. Upgrade to access Islamic matching.',
        requiredPlan: 'premium'
      });
    }

    // Return sample users with Halal profiles for demo
    const halalUsers = [
      {
        id: 'halal-sample-1',
        name: 'Amina',
        age: 24,
        photos: [{ url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=500&fit=crop', isPrimary: true }],
        halalProfile: {
          religiousLevel: 'Practicing',
          prayerHabits: '5 Times Daily',
          marriageIntent: 'Serious Marriage',
          polygynyAcceptance: 'Open to First Wife',
          waliInvolvement: true,
          hijabObservance: 'Hijab'
        }
      },
      {
        id: 'halal-sample-2', 
        name: 'Fatima',
        age: 26,
        photos: [{ url: 'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400&h=500&fit=crop', isPrimary: true }],
        halalProfile: {
          religiousLevel: 'Revert',
          prayerHabits: 'Most Prayers',
          marriageIntent: 'Getting to Know',
          polygynyAcceptance: 'Not Interested',
          waliInvolvement: false,
          hijabObservance: 'Modest Dress'
        }
      },
      {
        id: 'halal-sample-3',
        name: 'Zahra',
        age: 28,
        photos: [{ url: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&h=500&fit=crop', isPrimary: true }],
        halalProfile: {
          religiousLevel: 'Practicing',
          prayerHabits: '5 Times Daily',
          marriageIntent: 'Serious Marriage',
          polygynyAcceptance: 'Considering',
          waliInvolvement: true,
          hijabObservance: 'Hijab'
        }
      },
      {
        id: 'halal-sample-4',
        name: 'Maryam',
        age: 22,
        photos: [{ url: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=400&h=500&fit=crop', isPrimary: true }],
        halalProfile: {
          religiousLevel: 'Learning',
          prayerHabits: 'Sometimes',
          marriageIntent: 'Islamic Dating',
          polygynyAcceptance: 'Open to Second Wife',
          waliInvolvement: true,
          hijabObservance: 'Modest Dress'
        }
      }
    ];

    res.json({
      success: true,
      users: halalUsers,
      message: '🌙 Halal profiles loaded successfully'
    });

  } catch (error) {
    console.error('Halal profiles error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching Halal profiles'
    });
  }
});

// Update Halal dating profile
router.put('/profile', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ user: req.userId });
    
    // Check if user has premium subscription
    const isPremium = subscription && subscription.isActive() && subscription.plan !== 'free';
    
    if (!isPremium) {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_REQUIRED',
        message: 'Halal Dating is a premium feature'
      });
    }

    const halalProfile = req.body;
    
    // Update user's Halal profile
    await User.findByIdAndUpdate(req.userId, {
      $set: {
        halalProfile: {
          ...halalProfile,
          isActive: true,
          updatedAt: new Date()
        }
      }
    });

    res.json({
      success: true,
      message: 'Halal profile updated successfully 🌙',
      halalProfile: halalProfile
    });

  } catch (error) {
    console.error('Update Halal profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating Halal profile'
    });
  }
});

// Get user's Halal profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('halalProfile');
    const subscription = await Subscription.findOne({ user: req.userId });
    
    const isPremium = subscription && subscription.isActive() && subscription.plan !== 'free';

    res.json({
      success: true,
      halalProfile: user.halalProfile || {
        isActive: false,
        religiousLevel: 'Practicing',
        prayerHabits: '5 Times Daily',
        marriageIntent: 'Serious Marriage',
        polygynyAcceptance: 'Open to First Wife',
        waliInvolvement: false,
        hijabObservance: 'Modest Dress',
        revertSupport: false,
        islamicValues: []
      },
      isPremium: isPremium
    });

  } catch (error) {
    console.error('Get Halal profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching Halal profile'
    });
  }
});

// Check Halal feature access
router.get('/check-access', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ user: req.userId });
    
    const isPremium = subscription && subscription.isActive() && subscription.plan !== 'free';

    res.json({
      success: true,
      hasAccess: isPremium,
      isPremium: isPremium,
      subscription: subscription ? {
        plan: subscription.plan,
        status: subscription.status,
        isActive: subscription.isActive()
      } : null
    });

  } catch (error) {
    console.error('Halal access check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking Halal access'
    });
  }
});

module.exports = router;
