const express = require('express');
const auth = require('../middleware/auth');
const { requirePremium, requireFeature } = require('../middleware/premium');
const Group = require('../models/Group');
const GroupMessage = require('../models/GroupMessage');
const User = require('../models/User');
const Stream = require('../models/Stream');
const router = express.Router();

// Get all groups user can access
router.get('/', auth, async (req, res) => {
  try {
    const groups = await Group.find({
      $or: [
        { privacy: 'public' },
        { 'members.user': req.userId },
        { creator: req.userId }
      ],
      isActive: true
    })
    .populate('creator', 'profile.name profile.age profile.photos')
    .populate('members.user', 'profile.name profile.photos')
    .sort({ lastActivity: -1 })
    .limit(50);

    res.json({
      success: true,
      groups: groups.map(group => ({
        id: group._id,
        name: group.name,
        description: group.description,
        type: group.type,
        creator: group.creator,
        memberCount: group.members.length,
        privacy: group.privacy,
        avatar: group.avatar,
        isMember: group.isMember(req.userId),
        isAdmin: group.isAdmin(req.userId),
        streamSettings: group.streamSettings,
        lastActivity: group.lastActivity,
        tags: group.tags
      }))
    });
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching groups'
    });
  }
});

// Create new group (Premium feature)
router.post('/', auth, requireFeature('groupCreation'), async (req, res) => {
  try {
    const { name, description, type, privacy, tags, maxMembers } = req.body;

    // Validate input
    if (!name || name.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Group name must be at least 3 characters long'
      });
    }

    // Check if user has reached group creation limit
    const userGroupsCount = await Group.countDocuments({ 
      creator: req.userId, 
      isActive: true 
    });
    
    if (userGroupsCount >= 5) { // Limit to 5 groups per user
      return res.status(400).json({
        success: false,
        message: 'You have reached the maximum number of groups (5)'
      });
    }

    const group = new Group({
      name: name.trim(),
      description: description?.trim() || '',
      type: type || 'dating',
      privacy: privacy || 'public',
      creator: req.userId,
      admins: [req.userId],
      tags: tags || [],
      maxMembers: Math.min(maxMembers || 50, 100) // Cap at 100 members
    });

    // Add creator as first member with admin role
    group.addMember(req.userId, 'admin');

    await group.save();
    await group.populate('creator', 'profile.name profile.photos');
    await group.populate('members.user', 'profile.name profile.photos');

    // Create welcome message
    const welcomeMessage = new GroupMessage({
      group: group._id,
      sender: req.userId,
      type: 'system',
      eventData: {
        type: 'group_created',
        data: {
          groupName: group.name,
          creatorName: group.creator.profile.name
        }
      }
    });
    await welcomeMessage.save();

    res.status(201).json({
      success: true,
      message: 'Group created successfully',
      group: {
        id: group._id,
        name: group.name,
        description: group.description,
        type: group.type,
        creator: group.creator,
        memberCount: group.members.length,
        privacy: group.privacy,
        isMember: true,
        isAdmin: true,
        streamSettings: group.streamSettings,
        tags: group.tags,
        maxMembers: group.maxMembers
      }
    });

  } catch (error) {
    console.error('Create group error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A group with this name already exists'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Error creating group'
    });
  }
});

// Join group
router.post('/:groupId/join', auth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.groupId);

    if (!group || !group.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Group not found or has been deleted'
      });
    }

    if (group.isMember(req.userId)) {
      return res.status(400).json({
        success: false,
        message: 'Already a member of this group'
      });
    }

    if (group.members.length >= group.maxMembers) {
      return res.status(400).json({
        success: false,
        message: 'Group is full'
      });
    }

    // For private groups, require approval
    if (group.privacy === 'private') {
      // In future, implement join requests
      return res.status(400).json({
        success: false,
        message: 'This is a private group. Please request to join.'
      });
    }

    group.addMember(req.userId);
    await group.save();

    // Create system message for new member
    const user = await User.findById(req.userId);
    const systemMessage = new GroupMessage({
      group: group._id,
      sender: req.userId,
      type: 'system',
      eventData: {
        type: 'member_join',
        data: {
          userName: user.profile.name
        }
      }
    });
    await systemMessage.save();

    res.json({
      success: true,
      message: 'Joined group successfully',
      group: {
        id: group._id,
        name: group.name,
        isMember: true,
        memberCount: group.members.length
      }
    });

  } catch (error) {
    console.error('Join group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error joining group'
    });
  }
});

// Get group messages
router.get('/:groupId/messages', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const group = await Group.findById(req.params.groupId);
    if (!group || !group.isMember(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to group messages'
      });
    }

    const messages = await GroupMessage.find({ group: req.params.groupId })
      .populate('sender', 'profile.name profile.photos')
      .populate('replyTo', 'content sender')
      .populate('replyTo.sender', 'profile.name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Mark messages as read by current user
    await GroupMessage.updateMany(
      {
        group: req.params.groupId,
        sender: { $ne: req.userId },
        'readBy.user': { $ne: req.userId }
      },
      {
        $push: {
          readBy: {
            user: req.userId,
            readAt: new Date()
          }
        }
      }
    );

    res.json({
      success: true,
      messages: messages.reverse(),
      hasMore: messages.length === limit,
      nextPage: page + 1,
      totalMembers: group.members.length
    });

  } catch (error) {
    console.error('Get group messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching group messages'
    });
  }
});

// Add this route to handle group messaging
router.post('/:groupId/messages', auth, async (req, res) => {
  try {
    const { content, type = 'text' } = req.body;
    const group = await Group.findById(req.params.groupId);

    if (!group || !group.isMember(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to send messages'
      });
    }

    // Create message
    const message = new GroupMessage({
      group: req.params.groupId,
      sender: req.userId,
      content: content?.trim(),
      type: type
    });

    await message.save();
    await message.populate('sender', 'profile.name profile.photos');

    res.json({
      success: true,
      message: {
        id: message._id,
        content: message.content,
        type: message.type,
        sender: message.sender,
        createdAt: message.createdAt
      }
    });

  } catch (error) {
    console.error('Send group message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message'
    });
  }
});

// Send message to group (existing route - keep this one too)
router.post('/:groupId/messages', auth, async (req, res) => {
  try {
    const { content, type = 'text', mediaUrl, replyTo } = req.body;

    const group = await Group.findById(req.params.groupId);
    if (!group || !group.isMember(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to send messages'
      });
    }

    // Validate message content
    if (type === 'text' && (!content || content.trim().length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Message cannot be empty'
      });
    }

    if (type === 'text' && content.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Message too long (max 1000 characters)'
      });
    }

    const message = new GroupMessage({
      group: req.params.groupId,
      sender: req.userId,
      content: content?.trim(),
      type,
      mediaUrl,
      replyTo
    });

    await message.save();
    await message.populate('sender', 'profile.name profile.photos');
    await message.populate('replyTo', 'content sender');
    await message.populate('replyTo.sender', 'profile.name');

    res.json({
      success: true,
      message: {
        id: message._id,
        content: message.content,
        type: message.type,
        sender: message.sender,
        replyTo: message.replyTo,
        createdAt: message.createdAt,
        reactions: message.reactions
      }
    });

  } catch (error) {
    console.error('Send group message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message'
    });
  }
});

module.exports = router;
