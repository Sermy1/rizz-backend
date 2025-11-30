const express = require('express');
const auth = require('../middleware/auth');
const Match = require('../models/Match');
const User = require('../models/User');

const router = express.Router();

// Get all matches for current user
router.get('/', auth, async (req, res) => {
  try {
    const matches = await Match.find({
      users: req.userId,
      isActive: true
    })
    .populate('users', 'profile.name profile.age profile.photos gender isOnline lastSeen')
    .sort({ matchedAt: -1 });

    res.json({
      success: true,
      matches: matches.map(match => {
        const otherUser = match.users.find(user => user._id.toString() !== req.userId.toString());
        return {
          id: match._id,
          user: {
            id: otherUser._id,
            name: otherUser.profile.name,
            age: otherUser.profile.age,
            photos: otherUser.profile.photos,
            isOnline: otherUser.isOnline,
            lastSeen: otherUser.lastSeen
          },
          matchedAt: match.matchedAt,
          lastMessage: match.lastMessage
        };
      }),
      count: matches.length
    });
  } catch (error) {
    console.error('Get matches error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching matches'
    });
  }
});

module.exports = router;
