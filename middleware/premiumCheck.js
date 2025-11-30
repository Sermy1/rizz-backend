const Subscription = require('../models/Subscription');
const User = require('../models/User');

/**
 * ENTERPRISE-READY PREMIUM SYSTEM WITH ADMIN GOD MODE
 * ADMIN USERS AUTOMATICALLY GET PLATINUM FEATURES
 * No subscription required for admin - full access to everything
 */
const checkPremium = async (userId) => {
  try {
    if (!userId) {
      return { 
        isPremium: false, 
        plan: 'free', 
        features: getPlanFeatures('free'),
        isActive: false,
        hasFeature: () => false,
        isAdmin: false
      };
    }
    
    // FIXED: FIRST CHECK IF USER IS ADMIN - GOD MODE ACTIVATE!
    const user = await User.findById(userId);
    const isAdminUser = user && (user.role === 'admin' || user.role === 'superadmin' || user.isAdmin);
    
    // ADMIN USERS GET AUTOMATIC PLATINUM POWERS! 🚀
    if (isAdminUser) {
      console.log(`🎯 ADMIN GOD MODE: User ${userId} granted full platinum features`);
      return {
        isPremium: true,
        plan: 'platinum',
        features: getPlanFeatures('platinum'),
        isActive: true,
        subscription: { plan: 'platinum', isActive: true },
        hasFeature: () => true, // ADMIN HAS ALL FEATURES
        isAdmin: true,
        godMode: true
      };
    }
    
    // Regular users check subscription as normal
    const subscription = await Subscription.findOne({ user: userId });
    
    if (!subscription) {
      return { 
        isPremium: false, 
        plan: 'free', 
        features: getPlanFeatures('free'),
        isActive: false,
        hasFeature: () => false,
        isAdmin: false
      };
    }
    
    const isActive = subscription.isActive();
    const isPremium = isActive && subscription.plan !== 'free';
    const features = subscription.features || getPlanFeatures(subscription.plan);
    
    return {
      isPremium: isPremium,
      plan: subscription.plan,
      features: features,
      isActive: isActive,
      subscription: subscription,
      hasFeature: (featureName) => {
        if (!isActive) return false;
        const featureValue = features[featureName];
        return featureValue === true || featureValue > 0 || featureValue === -1;
      },
      isAdmin: false
    };
  } catch (error) {
    // SAFE FALLBACK: If anything fails, return free tier
    console.error('Premium check error:', error);
    return { 
      isPremium: false, 
      plan: 'free', 
      features: getPlanFeatures('free'),
      isActive: false,
      hasFeature: () => false,
      isAdmin: false
    };
  }
};

// Helper function to get plan features
const getPlanFeatures = (plan) => {
  const features = {
    free: {
      unlimitedSwipes: false,
      seeWhoLiked: false,
      superLikes: 0,
      boosts: 0,
      liveStreaming: false,
      groupCreation: false,
      videoCalls: false,
      incognitoMode: false,
      readReceipts: false,
      advancedFilters: false,
      rewindSwipes: false,
      prioritySupport: false,
      halal: false
    },
    premium: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      superLikes: 5,
      boosts: 1,
      liveStreaming: true,
      groupCreation: false,
      videoCalls: false,
      incognitoMode: false,
      readReceipts: false,
      advancedFilters: false,
      rewindSwipes: false,
      prioritySupport: false,
      halal: true
    },
    gold: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      superLikes: 10,
      boosts: 5,
      liveStreaming: true,
      groupCreation: true,
      videoCalls: true,
      incognitoMode: true,
      readReceipts: true,
      advancedFilters: true,
      rewindSwipes: true,
      prioritySupport: true,
      halal: true
    },
    platinum: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      superLikes: -1, // unlimited
      boosts: -1, // unlimited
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
  };
  
  return features[plan] || features.free;
};

// Middleware to attach premium info to all requests
const attachPremiumInfo = async (req, res, next) => {
  try {
    if (req.userId) {
      req.premium = await checkPremium(req.userId);
      // FIXED: Add admin info to request for easy access
      req.isAdmin = req.premium.isAdmin;
    } else {
      req.premium = { 
        isPremium: false, 
        plan: 'free', 
        features: getPlanFeatures('free'),
        isActive: false,
        hasFeature: () => false,
        isAdmin: false
      };
      req.isAdmin = false;
    }
    next();
  } catch (error) {
    // SAFE FALLBACK: Always provide premium info, even if error
    req.premium = { 
      isPremium: false, 
      plan: 'free', 
      features: getPlanFeatures('free'),
      isActive: false,
      hasFeature: () => false,
      isAdmin: false
    };
    req.isAdmin = false;
    next();
  }
};

// Check specific feature access - NOW WITH ADMIN GOD MODE!
const requireFeature = (featureName) => {
  return async (req, res, next) => {
    try {
      const premiumInfo = await checkPremium(req.userId);
      
      // FIXED: ADMIN USERS AUTOMATICALLY PASS ALL FEATURE CHECKS! 🎯
      if (premiumInfo.isAdmin) {
        console.log(`🔓 ADMIN BYPASS: Feature ${featureName} granted to admin`);
        return next();
      }
      
      if (!premiumInfo.hasFeature(featureName)) {
        return res.status(403).json({
          success: false,
          error: 'PREMIUM_FEATURE_REQUIRED',
          message: `This feature requires a premium subscription`,
          requiredPlan: 'premium',
          currentPlan: premiumInfo.plan,
          feature: featureName
        });
      }
      
      next();
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error checking feature access'
      });
    }
  };
};

// NEW: Simple admin check middleware
const requireAdmin = (req, res, next) => {
  if (!req.isAdmin) {
    return res.status(403).json({
      success: false,
      error: 'ADMIN_ACCESS_REQUIRED',
      message: 'This action requires administrator privileges'
    });
  }
  next();
};

module.exports = {
  checkPremium,
  attachPremiumInfo,
  requireFeature,
  requireAdmin
};
