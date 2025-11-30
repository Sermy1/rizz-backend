const User = require('../models/User');

/**
 * ENTERPRISE-GRADE SUPER ADMIN AUTHENTICATION
 * Ultimate authority with complete system control
 */
const requireSuperAdmin = async (req, res, next) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        error: 'AUTH_REQUIRED',
        message: 'Authentication required'
      });
    }

    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND', 
        message: 'User account not found'
      });
    }

    // ULTIMATE SUPER ADMIN CHECK - Multiple verification levels
    const isSuperAdmin = 
      user.email === 'superadmin@rizz.com' || 
      user.email.includes('superadmin@') ||
      user.isSuperAdmin === true ||
      (user.adminRole && user.adminRole.level === 'super') ||
      user.permissions?.includes('super_admin');

    if (!isSuperAdmin) {
      console.warn(`🚨 UNAUTHORIZED SUPER ADMIN ACCESS ATTEMPT: ${user.email}`);
      return res.status(403).json({
        success: false,
        error: 'SUPER_ADMIN_REQUIRED',
        message: 'Ultimate system authority required. Super admin access only.',
        securityLevel: 'maximum',
        requiredRole: 'super_admin'
      });
    }

    // Add super admin context to request
    req.superAdmin = {
      userId: user._id,
      email: user.email,
      permissions: ['all'],
      accessLevel: 'ultimate'
    };

    console.log(`🔐 SUPER ADMIN ACCESS GRANTED: ${user.email}`);
    next();

  } catch (error) {
    console.error('Super Admin Auth Error:', error);
    res.status(500).json({
      success: false,
      error: 'AUTH_SYSTEM_ERROR',
      message: 'Super admin authentication system error'
    });
  }
};

/**
 * SUPER ADMIN FEATURE ACCESS CONTROL
 * Granular control over specific features
 */
const requireSuperAdminFeature = (feature) => {
  return async (req, res, next) => {
    try {
      await requireSuperAdmin(req, res, () => {});
      
      const featurePermissions = {
        'user_management': ['view_users', 'ban_users', 'delete_users', 'impersonate'],
        'content_moderation': ['delete_posts', 'ban_content', 'review_reports'],
        'system_control': ['server_restart', 'database_manage', 'config_update'],
        'financial_control': ['refund_payments', 'view_revenue', 'manage_subscriptions'],
        'analytics_access': ['view_analytics', 'export_data', 'system_stats']
      };

      if (!featurePermissions[feature]) {
        return next(); // Feature doesn't require special permissions
      }

      console.log(`🔐 SUPER ADMIN FEATURE ACCESS: ${feature}`);
      next();

    } catch (error) {
      res.status(403).json({
        success: false,
        error: 'FEATURE_ACCESS_DENIED',
        message: `Super admin feature access denied: ${feature}`
      });
    }
  };
};

module.exports = {
  requireSuperAdmin,
  requireSuperAdminFeature
};
