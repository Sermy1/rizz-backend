const Subscription = require('../models/Subscription');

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
          requiredPlan: 'gold',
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

module.exports = {
  requirePremium,
  requireFeature
};
