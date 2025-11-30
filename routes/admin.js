const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const router = express.Router();

// Simple admin check (in production, add proper admin role field)
const isAdmin = async (userId) => {
  try {
    const user = await User.findById(userId);
    return user && user.email === 'admin@rizz.com';
  } catch (error) {
    return false;
  }
};

// Admin authentication middleware
const adminAuth = async (req, res, next) => {
  try {
    if (await isAdmin(req.userId)) {
      next();
    } else {
      res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Admin dashboard stats
router.get('/stats', auth, adminAuth, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const maleUsers = await User.countDocuments({ gender: 'male' });
    const femaleUsers = await User.countDocuments({ gender: 'female' });
    const onlineUsers = await User.countDocuments({ isOnline: true });
    
    // Subscription stats
    const freeUsers = await User.countDocuments({ 'subscription.type': 'free' });
    const premiumUsers = await User.countDocuments({ 'subscription.type': 'premium' });
    const goldUsers = await User.countDocuments({ 'subscription.type': 'gold' });
    const platinumUsers = await User.countDocuments({ 'subscription.type': 'platinum' });
    
    res.json({
      success: true,
      stats: {
        totalUsers,
        maleUsers,
        femaleUsers,
        onlineUsers,
        subscriptions: {
          free: freeUsers,
          premium: premiumUsers,
          gold: goldUsers,
          platinum: platinumUsers,
          totalPaid: premiumUsers + goldUsers + platinumUsers
        }
      }
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching admin stats'
    });
  }
});

// Get all users with pagination
router.get('/users', auth, adminAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const totalUsers = await User.countDocuments();
    
    res.json({
      success: true,
      users: users.map(user => ({
        id: user._id,
        name: user.profile.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        age: user.profile.age,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        subscription: user.subscription.type,
        profileScore: user.profileScore,
        matches: user.matches.length,
        likes: user.likes.length,
        createdAt: user.createdAt
      })),
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages: Math.ceil(totalUsers / limit)
      }
    });
  } catch (error) {
    console.error('Admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

// Get user details
router.get('/users/:userId', auth, adminAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('-password')
      .populate('matches', 'profile.name profile.age')
      .populate('likes', 'profile.name profile.age');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.profile.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        age: user.profile.age,
        bio: user.profile.bio,
        hobbies: user.profile.hobbies,
        photos: user.profile.photos,
        location: user.profile.location,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        subscription: user.subscription,
        profileScore: user.profileScore,
        matches: user.matches,
        likes: user.likes,
        isIncognito: user.isIncognito,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });
  } catch (error) {
    console.error('Admin user detail error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user details'
    });
  }
});

module.exports = router;
