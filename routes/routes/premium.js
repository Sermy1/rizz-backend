const express = require('express');
const auth = require('../middleware/auth');
const { requirePremium, requireFeature } = require('../middleware/premium');
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const router = express.Router();

// Middleware to check if user has premium access
const requirePremium = (feature) => {
  return async (req, res, next) => {
    try {
      const subscription = await Subscription.findOne({ user: req.userId });
      
      if (!subscription || !subscription.isActive()) {
        return res.status(403).json({
          success: false,
          error: 'PREMIUM_REQUIRED',
          message: 'This feature requires a premium subscription',
          feature: feature,
          upgradeUrl: '/premium/plans'
        });
      }

      if (feature && !subscription.hasFeature(feature)) {
        return res.status(403).json({
          success: false,
          error: 'FEATURE_NOT_AVAILABLE',
          message: `This feature is not available in your current plan`,
          feature: feature,
          requiredPlan: 'gold', // or determine required plan dynamically
          upgradeUrl: '/premium/plans'
        });
      }

      req.subscription = subscription;
      next();
    } catch (error) {
      console.error('Premium middleware error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking subscription status'
      });
    }
  };
};

// Middleware to check specific feature access
const requireFeature = (featureName) => {
  return async (req, res, next) => {
    try {
      const subscription = await Subscription.findOne({ user: req.userId });
      
      if (!subscription || !subscription.isActive() || !subscription.hasFeature(featureName)) {
        return res.status(403).json({
          success: false,
          error: 'FEATURE_RESTRICTED',
          message: `"${featureName}" feature requires premium subscription`,
          feature: featureName,
          upgradeUrl: '/premium/plans'
        });
      }

      req.subscription = subscription;
      next();
    } catch (error) {
      console.error('Feature middleware error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking feature access'
      });
    }
  };
};

// Premium user direct messaging - add to routes/premium.js
router.post('/direct-message', auth, async (req, res) => {
  try {
    const { targetUserId, message } = req.body;
    const premiumUser = await User.findById(req.userId);

    // Check if user has premium subscription
    if (premiumUser.subscription?.type === 'free') {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_REQUIRED',
        message: 'This feature requires a premium subscription',
        feature: 'direct_messaging'
      });
    }

    const targetUser = await User.findById(targetUserId);

    // Add your direct message logic here
    // This is where you would save the message to database
    // and handle the messaging logic

    res.json({
      success: true,
      message: 'Direct message sent successfully'
    });

  } catch (error) {
    console.error('Direct message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending direct message'
    });
  }
});

module.exports = {
  requirePremium,
  requireFeature,
  router
};
