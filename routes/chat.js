const express = require('express');
const Message = require('../models/Message');
const Match = require('../models/Match');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const jwt = require('jsonwebtoken');

const router = express.Router();

// Authentication middleware
const requireAuth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No token provided.'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// FIXED: Check if user has premium access (ADMIN GOD MODE + subscription)
const checkPremiumAccess = async (userId) => {
  try {
    const user = await User.findById(userId);
    const isAdmin = user && (user.role === 'admin' || user.role === 'superadmin' || user.isAdmin);
    
    // ADMIN USERS ALWAYS HAVE PREMIUM ACCESS
    if (isAdmin) {
      return {
        hasAccess: true,
        isAdmin: true,
        features: {
          readReceipts: true,
          fileSharing: true,
          directMessaging: true,
          unlimitedMessages: true
        }
      };
    }
    
    // Regular users check subscription
    const subscription = await Subscription.findOne({ user: userId });
    const hasPremium = subscription && subscription.isActive() && subscription.plan !== 'free';
    
    return {
      hasAccess: hasPremium,
      isAdmin: false,
      features: hasPremium ? subscription.features : {
        readReceipts: false,
        fileSharing: false,
        directMessaging: false,
        unlimitedMessages: false
      }
    };
  } catch (error) {
    console.error('Premium check error:', error);
    return {
      hasAccess: false,
      isAdmin: false,
      features: {
        readReceipts: false,
        fileSharing: false,
        directMessaging: false,
        unlimitedMessages: false
      }
    };
  }
};

// Get all matches with last message for chat list
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const userMatches = await Match.find({ 
      users: req.userId,
      isActive: true 
    })
    .populate('users', 'profile.name profile.age profile.photos gender isOnline lastSeen')
    .sort({ lastMessageAt: -1 });

    const conversations = await Promise.all(
      userMatches.map(async (match) => {
        const otherUser = match.users.find(user => user._id.toString() !== req.userId);
        const unreadCount = await Message.countDocuments({
          match: match._id,
          sender: otherUser._id,
          isRead: false
        });

        return {
          matchId: match._id,
          user: {
            id: otherUser._id,
            name: otherUser.profile.name,
            age: otherUser.profile.age,
            photos: otherUser.profile.photos,
            isOnline: otherUser.isOnline,
            lastSeen: otherUser.lastSeen
          },
          lastMessage: match.lastMessage,
          lastMessageAt: match.lastMessageAt,
          unreadCount,
          matchedAt: match.matchedAt
        };
      })
    );

    res.json({
      success: true,
      conversations,
      count: conversations.length
    });

  } catch (error) {
    console.error('Conversations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversations'
    });
  }
});

// Get messages for a specific match
router.get('/messages/:matchId', requireAuth, async (req, res) => {
  try {
    const { matchId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    // Verify user is part of this match
    const match = await Match.findOne({
      _id: matchId,
      users: req.userId
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    const messages = await Message.find({ match: matchId })
      .populate('sender', 'profile.name profile.photos')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Mark messages as read
    await Message.updateMany(
      {
        match: matchId,
        sender: { $ne: req.userId },
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    // Update match unread count
    await Match.findByIdAndUpdate(matchId, {
      unreadCount: 0
    });

    res.json({
      success: true,
      messages: messages.reverse(), // Return in chronological order
      hasMore: messages.length === limit,
      nextPage: page + 1
    });

  } catch (error) {
    console.error('Messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching messages'
    });
  }
});

// Send a message
router.post('/send', requireAuth, async (req, res) => {
  try {
    const { matchId, content, type = 'text', mediaUrl, fileSize, duration, location } = req.body;

    // Verify user is part of this match
    const match = await Match.findOne({
      _id: matchId,
      users: req.userId,
      isActive: true
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    // Check message length for text messages
    if (type === 'text' && (!content || content.length > 200)) {
      return res.status(400).json({
        success: false,
        message: 'Message must be between 1 and 200 characters'
      });
    }

    // FIXED: Check premium access with GOD MODE
    const premiumAccess = await checkPremiumAccess(req.userId);
    
    // ALLOW ALL USERS TO SEND BASIC TEXT MESSAGES
    // Only restrict file sharing and advanced features
    if (type !== 'text' && !premiumAccess.hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_FEATURE_REQUIRED',
        message: 'File sharing and media messages require premium subscription',
        feature: 'file_sharing'
      });
    }

    const message = new Message({
      match: matchId,
      sender: req.userId,
      content,
      type,
      mediaUrl,
      fileSize,
      duration,
      location,
      delivered: true,
      deliveredAt: new Date()
    });

    await message.save();
    await message.populate('sender', 'profile.name profile.photos');

    // Update match with last message
    await Match.findByIdAndUpdate(matchId, {
      lastMessage: type === 'text' ? content : `Sent a ${type}`,
      lastMessageAt: new Date(),
      $inc: { unreadCount: 1 }
    });

    res.json({
      success: true,
      message: {
        id: message._id,
        content: message.content,
        type: message.type,
        mediaUrl: message.mediaUrl,
        sender: message.sender,
        createdAt: message.createdAt,
        isRead: false,
        delivered: true,
        hasReadReceipts: premiumAccess.features.readReceipts,
        isAdmin: premiumAccess.isAdmin
      },
      premiumInfo: {
        isPremium: premiumAccess.hasAccess,
        isAdmin: premiumAccess.isAdmin,
        features: premiumAccess.features
      }
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message'
    });
  }
});

// Mark messages as read
router.post('/mark-read', requireAuth, async (req, res) => {
  try {
    const { matchId } = req.body;

    await Message.updateMany(
      {
        match: matchId,
        sender: { $ne: req.userId },
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    // Reset unread count
    await Match.findByIdAndUpdate(matchId, {
      unreadCount: 0
    });

    res.json({
      success: true,
      message: 'Messages marked as read'
    });

  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking messages as read'
    });
  }
});

// NEW: File upload endpoint
router.post('/send-file', requireAuth, async (req, res) => {
  try {
    const { matchId, type = 'file' } = req.body;

    // Verify user is part of this match
    const match = await Match.findOne({
      _id: matchId,
      users: req.userId,
      isActive: true
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    // FIXED: Check premium access with GOD MODE for file sharing
    const premiumAccess = await checkPremiumAccess(req.userId);
    
    if (!premiumAccess.hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_FEATURE_REQUIRED',
        message: 'File sharing requires premium subscription',
        feature: 'file_sharing'
      });
    }

    // Handle file upload logic here
    // This would typically involve multer or similar file handling
    const mediaUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const message = new Message({
      match: matchId,
      sender: req.userId,
      content: mediaUrl,
      type,
      mediaUrl,
      fileSize: req.file ? req.file.size : 0,
      delivered: true,
      deliveredAt: new Date()
    });

    await message.save();
    await message.populate('sender', 'profile.name profile.photos');

    // Update match with last message
    await Match.findByIdAndUpdate(matchId, {
      lastMessage: `Sent a ${type}`,
      lastMessageAt: new Date(),
      $inc: { unreadCount: 1 }
    });

    res.json({
      success: true,
      message: {
        id: message._id,
        content: message.content,
        type: message.type,
        mediaUrl: message.mediaUrl,
        sender: message.sender,
        createdAt: message.createdAt,
        isRead: false,
        delivered: true,
        hasReadReceipts: premiumAccess.features.readReceipts,
        isAdmin: premiumAccess.isAdmin
      },
      premiumInfo: {
        isPremium: premiumAccess.hasAccess,
        isAdmin: premiumAccess.isAdmin,
        features: premiumAccess.features
      }
    });

  } catch (error) {
    console.error('Send file error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending file'
    });
  }
});

// NEW: Typing indicator endpoint
router.post('/typing', requireAuth, async (req, res) => {
  try {
    const { matchId, isTyping } = req.body;

    // Verify user is part of this match
    const match = await Match.findOne({
      _id: matchId,
      users: req.userId
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    // Emit typing event via WebSocket (you'd integrate with your socket service)
    // For now, just acknowledge
    res.json({
      success: true,
      message: isTyping ? 'Typing indicator sent' : 'Typing stopped'
    });

  } catch (error) {
    console.error('Typing indicator error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending typing indicator'
    });
  }
});

// NEW: Get user's chat premium status
router.get('/premium-status', requireAuth, async (req, res) => {
  try {
    const premiumAccess = await checkPremiumAccess(req.userId);
    
    res.json({
      success: true,
      premiumStatus: {
        hasPremiumAccess: premiumAccess.hasAccess,
        isAdmin: premiumAccess.isAdmin,
        features: premiumAccess.features,
        canSendMessages: true, // All users can send basic messages
        canSendFiles: premiumAccess.hasAccess,
        canUseReadReceipts: premiumAccess.features.readReceipts,
        hasDirectMessaging: premiumAccess.hasAccess
      }
    });

  } catch (error) {
    console.error('Premium status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching premium status'
    });
  }
});

module.exports = router;
