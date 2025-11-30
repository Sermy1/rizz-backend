const express = require('express');
const auth = require('../middleware/auth');
const Stream = require('../models/Stream');
const User = require('../models/User');
const router = express.Router();

// Get active live streams
router.get('/active', auth, async (req, res) => {
  try {
    const streams = await Stream.find({ isLive: true })
      .populate('host', 'profile.name profile.age profile.photos')
      .sort({ viewers: -1 })
      .limit(10);

    res.json({
      success: true,
      streams: streams.map(stream => ({
        id: stream._id,
        host: {
          name: stream.host.profile.name,
          age: stream.host.profile.age,
          profilePicture: stream.host.profile.photos?.[0]?.url || ''
        },
        title: stream.title,
        description: stream.description,
        viewers: stream.viewers.length,
        likes: stream.likes,
        isLive: stream.isLive,
        startedAt: stream.startedAt
      }))
    });
  } catch (error) {
    console.error('Get streams error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching live streams'
    });
  }
});

// Start a live stream (Premium feature)
router.post('/start', auth, async (req, res) => {
  try {
    const { title, description } = req.body;
    const user = await User.findById(req.userId);

    // Check if user has premium subscription
    if (user.subscription.type === 'free') {
      return res.status(403).json({
        success: false,
        message: 'Live streaming is a premium feature. Upgrade to access this feature.'
      });
    }

    const stream = new Stream({
      host: req.userId,
      title,
      description,
      isLive: true,
      viewers: [req.userId]
    });

    await stream.save();
    await stream.populate('host', 'profile.name profile.age profile.photos');

    res.json({
      success: true,
      message: 'Live stream started successfully',
      stream: {
        id: stream._id,
        host: {
          name: stream.host.profile.name,
          profilePicture: stream.host.profile.photos?.[0]?.url || ''
        },
        title: stream.title,
        streamKey: `rizz_${stream._id}_${Date.now()}`
      }
    });
  } catch (error) {
    console.error('Start stream error:', error);
    res.status(500).json({
      success: false,
      message: 'Error starting live stream'
    });
  }
});

// End a live stream
router.post('/:streamId/end', auth, async (req, res) => {
  try {
    const stream = await Stream.findOne({
      _id: req.params.streamId,
      host: req.userId
    });

    if (!stream) {
      return res.status(404).json({
        success: false,
        message: 'Stream not found'
      });
    }

    stream.endStream();
    await stream.save();

    res.json({
      success: true,
      message: 'Live stream ended successfully'
    });
  } catch (error) {
    console.error('End stream error:', error);
    res.status(500).json({
      success: false,
      message: 'Error ending live stream'
    });
  }
});

// Join a live stream as viewer
router.post('/:streamId/join', auth, async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.streamId);

    if (!stream || !stream.isLive) {
      return res.status(404).json({
        success: false,
        message: 'Stream not found or has ended'
      });
    }

    // Add user to viewers if not already there
    if (!stream.viewers.includes(req.userId)) {
      stream.viewers.push(req.userId);
      await stream.save();
    }

    res.json({
      success: true,
      message: 'Joined stream successfully',
      stream: {
        id: stream._id,
        title: stream.title,
        host: stream.host,
        viewers: stream.viewers.length
      }
    });
  } catch (error) {
    console.error('Join stream error:', error);
    res.status(500).json({
      success: false,
      message: 'Error joining stream'
    });
  }
});

// Like a stream
router.post('/:streamId/like', auth, async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.streamId);

    if (!stream || !stream.isLive) {
      return res.status(404).json({
        success: false,
        message: 'Stream not found'
      });
    }

    stream.likes += 1;
    await stream.save();

    res.json({
      success: true,
      message: 'Stream liked',
      likes: stream.likes
    });
  } catch (error) {
    console.error('Like stream error:', error);
    res.status(500).json({
      success: false,
      message: 'Error liking stream'
    });
  }
});

module.exports = router;
