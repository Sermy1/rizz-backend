const express = require('express');
const auth = require('../middleware/auth');
const Group = require('../models/Group');
const User = require('../models/User');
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

// SIMPLIFIED GROUP CREATION - REMOVED COMPLEX LOGIC
router.post('/', auth, async (req, res) => {
  try {
    console.log('🔧 Group creation attempt by user:', req.userId);
    
    const { name, description, type, privacy, tags } = req.body;

    // Basic validation
    if (!name || name.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Group name must be at least 3 characters long'
      });
    }

    // Get user and check premium access
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if user can create groups (premium or admin)
    const isAdmin = user.role === 'admin' || user.role === 'superadmin' || user.isAdmin;
    const hasPremium = user.subscription?.type !== 'free' || isAdmin;

    if (!hasPremium) {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_REQUIRED',
        message: 'Group creation is a premium feature',
        feature: 'group_creation'
      });
    }

    // Create simple group without complex relationships
    const groupData = {
      name: name.trim(),
      description: description?.trim() || '',
      type: type || 'dating',
      privacy: privacy || 'public',
      creator: req.userId,
      admins: [req.userId],
      tags: tags || [],
      maxMembers: 50
    };

    console.log('📝 Creating group with data:', groupData);

    const group = new Group(groupData);
    await group.save();

    console.log('✅ Group created successfully:', group._id);

    // Send simple success response
    res.status(201).json({
      success: true,
      message: 'Group created successfully! 🎉',
      group: {
        id: group._id,
        name: group.name,
        description: group.description,
        type: group.type,
        privacy: group.privacy,
        memberCount: 1,
        isMember: true,
        isAdmin: true,
        tags: group.tags,
        createdAt: group.createdAt
      }
    });

  } catch (error) {
    console.error('❌ GROUP CREATION ERROR:', error);
    
    // Handle specific errors
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A group with this name already exists'
      });
    }
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while creating group',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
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
        message: 'Group not found'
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

    // Add member
    group.addMember(req.userId);
    await group.save();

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

// Get group details
router.get('/:groupId', auth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.groupId)
      .populate('creator', 'profile.name profile.photos profile.age')
      .populate('members.user', 'profile.name profile.photos')
      .populate('admins', 'profile.name profile.photos');

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    res.json({
      success: true,
      group: {
        id: group._id,
        name: group.name,
        description: group.description,
        type: group.type,
        creator: group.creator,
        members: group.members,
        admins: group.admins,
        privacy: group.privacy,
        memberCount: group.members.length,
        maxMembers: group.maxMembers,
        tags: group.tags,
        isMember: group.isMember(req.userId),
        isAdmin: group.isAdmin(req.userId),
        streamSettings: group.streamSettings,
        createdAt: group.createdAt
      }
    });

  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching group details'
    });
  }
});

// Delete group
router.delete('/:groupId', auth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.groupId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Check if user is creator or admin
    if (!group.isAdmin(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only group admins can delete the group'
      });
    }

    await Group.findByIdAndDelete(req.params.groupId);

    res.json({
      success: true,
      message: 'Group deleted successfully'
    });

  } catch (error) {
    console.error('Delete group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting group'
    });
  }
});

module.exports = router;
