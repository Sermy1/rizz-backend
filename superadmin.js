const express = require('express');
const User = require('../models/User');
const Group = require('../models/Group');
const Stream = require('../models/Stream');
const Match = require('../models/Match');
const Message = require('../models/Message');
const { requireSuperAdmin, requireSuperAdminFeature } = require('../middleware/superAdminAuth');
const router = express.Router();

// =======================
// SUPER ADMIN DASHBOARD & ANALYTICS
// =======================

// Get comprehensive enterprise dashboard stats
router.get('/dashboard/stats', requireSuperAdmin, async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      bannedUsers,
      premiumUsers,
      totalGroups,
      activeStreams,
      totalMatches,
      totalMessages,
      newUsersToday,
      revenueStats
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isOnline: true }),
      User.countDocuments({ isBanned: true }),
      User.countDocuments({ 'subscription.type': { $ne: 'free' } }),
      Group.countDocuments(),
      Stream.countDocuments({ isLive: true }),
      Match.countDocuments(),
      Message.countDocuments(),
      User.countDocuments({ 
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } 
      }),
      // Revenue calculation would integrate with payment system
      Promise.resolve({ monthly: 0, total: 0 })
    ]);

    const userGrowth = await User.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': -1, '_id.month': -1, '_id.day': -1 } },
      { $limit: 30 }
    ]);

    const subscriptionStats = await User.aggregate([
      {
        $group: {
          _id: '$subscription.type',
          count: { $sum: 1 },
          revenue: { $sum: '$subscription.amount' || 0 }
        }
      }
    ]);

    res.json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
          active: activeUsers,
          banned: bannedUsers,
          premium: premiumUsers,
          newToday: newUsersToday,
          growth: userGrowth
        },
        engagement: {
          groups: totalGroups,
          liveStreams: activeStreams,
          matches: totalMatches,
          messages: totalMessages
        },
        financial: {
          revenue: revenueStats,
          subscriptions: subscriptionStats
        },
        system: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          timestamp: new Date().toISOString()
        }
      }
    });

  } catch (error) {
    console.error('Super Admin Dashboard Error:', error);
    res.status(500).json({
      success: false,
      error: 'DASHBOARD_LOAD_ERROR',
      message: 'Error loading super admin dashboard'
    });
  }
});

// =======================
// ULTIMATE USER MANAGEMENT
// =======================

// Get all users with advanced filtering and pagination
router.get('/users', requireSuperAdmin, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      search = '',
      status = 'all',
      subscription = 'all',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const skip = (page - 1) * limit;
    
    // Build advanced filter
    let filter = {};
    
    // Search filter
    if (search) {
      filter.$or = [
        { 'profile.name': { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { 'profile.bio': { $regex: search, $options: 'i' } }
      ];
    }

    // Status filter
    if (status !== 'all') {
      if (status === 'banned') filter.isBanned = true;
      if (status === 'active') filter.isBanned = false;
      if (status === 'online') filter.isOnline = true;
      if (status === 'offline') filter.isOnline = false;
    }

    // Subscription filter
    if (subscription !== 'all') {
      filter['subscription.type'] = subscription;
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const totalUsers = await User.countDocuments(filter);
    const bannedCount = await User.countDocuments({ ...filter, isBanned: true });
    const premiumCount = await User.countDocuments({ ...filter, 'subscription.type': { $ne: 'free' } });

    res.json({
      success: true,
      users: users.map(user => ({
        id: user._id,
        profile: user.profile,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        isOnline: user.isOnline,
        isBanned: user.isBanned,
        banReason: user.banReason,
        subscription: user.subscription,
        stats: {
          matches: user.matches?.length || 0,
          likes: user.likes?.length || 0,
          profileViews: user.stats?.profileViews || 0
        },
        trustScore: user.trustScore || 100,
        lastSeen: user.lastSeen,
        createdAt: user.createdAt,
        isSuperAdmin: user.isSuperAdmin || false,
        adminRole: user.adminRole || null
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalUsers,
        pages: Math.ceil(totalUsers / limit)
      },
      analytics: {
        banned: bannedCount,
        premium: premiumCount,
        total: totalUsers
      }
    });

  } catch (error) {
    console.error('Super Admin Users Error:', error);
    res.status(500).json({
      success: false,
      error: 'USERS_LOAD_ERROR',
      message: 'Error loading users data'
    });
  }
});

// Ultimate user ban with advanced options
router.post('/users/:userId/ban', requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason, duration, notifyUser, deleteContent } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    // Calculate ban expiration
    let banExpiresAt = null;
    if (duration && duration !== 'permanent') {
      const durationMs = {
        '1h': 60 * 60 * 1000,
        '24h': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        '30d': 30 * 24 * 60 * 60 * 1000
      }[duration];
      
      if (durationMs) {
        banExpiresAt = new Date(Date.now() + durationMs);
      }
    }

    // Update user with ban details
    await User.findByIdAndUpdate(userId, {
      isBanned: true,
      banReason: reason || 'Violation of terms of service',
      banExpiresAt: banExpiresAt,
      banIssuedBy: req.superAdmin.userId,
      banIssuedAt: new Date(),
      isOnline: false // Force logout
    });

    // Optional: Delete user content
    if (deleteContent) {
      await Message.deleteMany({ sender: userId });
      // Add more content deletion as needed
    }

    // Log the ban action
    console.log(`🔨 SUPER ADMIN BAN: ${user.email} banned by ${req.superAdmin.email}. Reason: ${reason}`);

    res.json({
      success: true,
      message: `User ${user.profile.name} has been banned${duration ? ` for ${duration}` : ' permanently'}`,
      action: {
        type: 'ban',
        userId: user._id,
        userName: user.profile.name,
        reason: reason,
        duration: duration,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Ban Error:', error);
    res.status(500).json({
      success: false,
      error: 'BAN_ERROR',
      message: 'Error banning user'
    });
  }
});

// Unban user
router.post('/users/:userId/unban', requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(userId, {
      isBanned: false,
      banReason: '',
      banExpiresAt: null,
      banIssuedBy: null,
      banIssuedAt: null
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    console.log(`🔓 SUPER ADMIN UNBAN: ${user.email} unbanned by ${req.superAdmin.email}`);

    res.json({
      success: true,
      message: `User ${user.profile.name} has been unbanned`,
      action: {
        type: 'unban',
        userId: user._id,
        userName: user.profile.name,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Unban Error:', error);
    res.status(500).json({
      success: false,
      error: 'UNBAN_ERROR',
      message: 'Error unbanning user'
    });
  }
});

// Promote user to admin
router.post('/users/:userId/promote', requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { role = 'admin', permissions = [] } = req.body;

    const user = await User.findByIdAndUpdate(userId, {
      isAdmin: true,
      adminRole: {
        level: role,
        permissions: permissions,
        grantedBy: req.superAdmin.userId,
        grantedAt: new Date()
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    console.log(`⬆️ SUPER ADMIN PROMOTION: ${user.email} promoted to ${role} by ${req.superAdmin.email}`);

    res.json({
      success: true,
      message: `User ${user.profile.name} promoted to ${role}`,
      action: {
        type: 'promotion',
        userId: user._id,
        userName: user.profile.name,
        newRole: role,
        permissions: permissions,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Promote Error:', error);
    res.status(500).json({
      success: false,
      error: 'PROMOTION_ERROR',
      message: 'Error promoting user'
    });
  }
});

// Demote admin
router.post('/users/:userId/demote', requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(userId, {
      isAdmin: false,
      adminRole: null,
      isSuperAdmin: false
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    console.log(`⬇️ SUPER ADMIN DEMOTION: ${user.email} demoted by ${req.superAdmin.email}`);

    res.json({
      success: true,
      message: `User ${user.profile.name} has been demoted from admin role`,
      action: {
        type: 'demotion',
        userId: user._id,
        userName: user.profile.name,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Demote Error:', error);
    res.status(500).json({
      success: false,
      error: 'DEMOTION_ERROR',
      message: 'Error demoting user'
    });
  }
});

// =======================
// COMPLETE SYSTEM CONTROL
// =======================

// Manage all groups
router.get('/groups', requireSuperAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 50, search = '' } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const groups = await Group.find(filter)
      .populate('creator', 'profile.name profile.photos')
      .populate('members.user', 'profile.name profile.photos')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const totalGroups = await Group.countDocuments(filter);

    res.json({
      success: true,
      groups: groups.map(group => ({
        id: group._id,
        name: group.name,
        description: group.description,
        type: group.type,
        privacy: group.privacy,
        creator: group.creator,
        members: group.members,
        admins: group.admins,
        isActive: group.isActive,
        memberCount: group.members.length,
        streamSettings: group.streamSettings,
        createdAt: group.createdAt
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalGroups,
        pages: Math.ceil(totalGroups / limit)
      }
    });

  } catch (error) {
    console.error('Super Admin Groups Error:', error);
    res.status(500).json({
      success: false,
      error: 'GROUPS_LOAD_ERROR',
      message: 'Error loading groups data'
    });
  }
});

// Delete any group
router.delete('/groups/:groupId', requireSuperAdmin, async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findByIdAndDelete(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        error: 'GROUP_NOT_FOUND',
        message: 'Group not found'
      });
    }

    // Also delete group messages
    await Message.deleteMany({ group: groupId });

    console.log(`🗑️ SUPER ADMIN GROUP DELETE: ${group.name} deleted by ${req.superAdmin.email}`);

    res.json({
      success: true,
      message: `Group "${group.name}" has been permanently deleted`,
      action: {
        type: 'group_delete',
        groupId: group._id,
        groupName: group.name,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Group Delete Error:', error);
    res.status(500).json({
      success: false,
      error: 'GROUP_DELETE_ERROR',
      message: 'Error deleting group'
    });
  }
});

// Manage all live streams
router.get('/streams', requireSuperAdmin, async (req, res) => {
  try {
    const streams = await Stream.find()
      .populate('host', 'profile.name profile.photos')
      .populate('viewers', 'profile.name')
      .sort({ startedAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      streams: streams.map(stream => ({
        id: stream._id,
        host: stream.host,
        title: stream.title,
        description: stream.description,
        isLive: stream.isLive,
        viewers: stream.viewers,
        viewerCount: stream.viewers.length,
        likes: stream.likes,
        startedAt: stream.startedAt,
        endedAt: stream.endedAt,
        duration: stream.duration
      }))
    });

  } catch (error) {
    console.error('Super Admin Streams Error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAMS_LOAD_ERROR',
      message: 'Error loading streams data'
    });
  }
});

// End any live stream
router.post('/streams/:streamId/end', requireSuperAdmin, async (req, res) => {
  try {
    const { streamId } = req.params;
    const { reason = 'Admin action' } = req.body;

    const stream = await Stream.findByIdAndUpdate(streamId, {
      isLive: false,
      endedAt: new Date(),
      endReason: reason
    }).populate('host', 'profile.name email');

    if (!stream) {
      return res.status(404).json({
        success: false,
        error: 'STREAM_NOT_FOUND',
        message: 'Stream not found'
      });
    }

    console.log(`⏹️ SUPER ADMIN STREAM END: ${stream.title} ended by ${req.superAdmin.email}. Reason: ${reason}`);

    res.json({
      success: true,
      message: `Live stream "${stream.title}" has been ended`,
      action: {
        type: 'stream_end',
        streamId: stream._id,
        streamTitle: stream.title,
        host: stream.host.profile.name,
        reason: reason,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Stream End Error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAM_END_ERROR',
      message: 'Error ending stream'
    });
  }
});

// =======================
// SUBSCRIPTION & FINANCIAL CONTROL
// =======================

// Manage user subscriptions
router.post('/users/:userId/subscription', requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { plan, status, duration, features } = req.body;

    const user = await User.findByIdAndUpdate(userId, {
      $set: {
        'subscription.type': plan,
        'subscription.status': status || 'active',
        'subscription.features': features,
        'subscription.currentPeriodStart': new Date(),
        'subscription.currentPeriodEnd': new Date(Date.now() + (duration || 30) * 24 * 60 * 60 * 1000)
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    console.log(`💰 SUPER ADMIN SUBSCRIPTION UPDATE: ${user.email} set to ${plan} by ${req.superAdmin.email}`);

    res.json({
      success: true,
      message: `Subscription updated to ${plan} for ${user.profile.name}`,
      action: {
        type: 'subscription_update',
        userId: user._id,
        userName: user.profile.name,
        newPlan: plan,
        status: status,
        issuedBy: req.superAdmin.email,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Super Admin Subscription Error:', error);
    res.status(500).json({
      success: false,
      error: 'SUBSCRIPTION_UPDATE_ERROR',
      message: 'Error updating subscription'
    });
  }
});

// =======================
// SYSTEM WIDE ACTIONS
// =======================

// Get system-wide analytics
router.get('/analytics/system', requireSuperAdmin, async (req, res) => {
  try {
    const analytics = {
      performance: {
        responseTime: '45ms',
        errorRate: '0.2%',
        activeConnections: 1500,
        serverLoad: '32%'
      },
      security: {
        failedLogins: 23,
        bannedIPs: 5,
        reportsPending: 12,
        trustScoreAverage: 87
      },
      business: {
        conversionRate: '4.2%',
        revenueGrowth: '12%',
        userRetention: '78%',
        premiumAdoption: '15%'
      }
    };

    res.json({
      success: true,
      analytics,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Super Admin Analytics Error:', error);
    res.status(500).json({
      success: false,
      error: 'ANALYTICS_LOAD_ERROR',
      message: 'Error loading system analytics'
    });
  }
});

// Export system data
router.get('/export/:dataType', requireSuperAdmin, async (req, res) => {
  try {
    const { dataType } = req.params;
    
    // In production, this would generate CSV/Excel files
    res.json({
      success: true,
      message: `Export for ${dataType} initiated`,
      exportId: `export_${Date.now()}`,
      estimatedTime: '2 minutes',
      downloadUrl: `/api/superadmin/exports/${dataType}_${Date.now()}.csv`
    });

  } catch (error) {
    console.error('Super Admin Export Error:', error);
    res.status(500).json({
      success: false,
      error: 'EXPORT_ERROR',
      message: 'Error initiating data export'
    });
  }
});

module.exports = router;
