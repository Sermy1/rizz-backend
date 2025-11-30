const Stream = require('../models/Stream');
const User = require('../models/User');
const { formatStream, formatUser } = require('../utils/dataFormatter');

/**
 * 🚀 ENHANCED STREAM CONTROLLER - WITH SAFE DATA ACCESS & BETTER ERROR HANDLING
 */

// 🚀 ENHANCED: Safe data access helper
const safeGet = (obj, path, fallback = null) => {
  if (!obj) return fallback;
  const properties = path.split('.');
  let value = obj;
  
  for (const prop of properties) {
    value = value?.[prop];
    if (value === undefined || value === null) return fallback;
  }
  
  return value || fallback;
};

// Get specific stream details - ENHANCED
exports.getStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.streamId)
      .populate('host', 'profile.name profile.age profile.photos email isAdmin role')
      .populate('viewers', 'profile.name profile.photos');

    if (!stream) {
      return res.status(404).json({
        success: false,
        error: 'STREAM_NOT_FOUND',
        message: 'Stream not found'
      });
    }

    // 🚀 ENHANCED: Safe data formatting with fallbacks
    const safeStreamData = {
      id: stream._id,
      host: {
        id: stream.host._id,
        name: safeGet(stream, 'host.profile.name', stream.host.email || 'Unknown User'),
        age: safeGet(stream, 'host.profile.age'),
        profilePicture: safeGet(stream, 'host.profile.photos.0.url', ''),
        email: stream.host.email,
        isAdmin: stream.host.isAdmin || stream.host.role === 'admin' || stream.host.role === 'superadmin'
      },
      title: stream.title || 'Untitled Stream',
      description: stream.description || 'No description available',
      viewers: stream.viewers.map(viewer => ({
        id: viewer._id,
        name: safeGet(viewer, 'profile.name', 'Unknown User'),
        profilePicture: safeGet(viewer, 'profile.photos.0.url', '')
      })),
      likes: stream.likes || 0,
      isLive: stream.isLive || false,
      startedAt: stream.startedAt,
      endedAt: stream.endedAt,
      duration: stream.duration
    };

    res.json({
      success: true,
      stream: safeStreamData
    });
  } catch (error) {
    console.error('Get stream error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAM_FETCH_ERROR',
      message: 'Error fetching stream details'
    });
  }
};

// Like a stream - ENHANCED
exports.likeStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.streamId);
    
    if (!stream) {
      return res.status(404).json({
        success: false,
        error: 'STREAM_NOT_FOUND',
        message: 'Stream not found'
      });
    }

    if (!stream.isLive) {
      return res.status(400).json({
        success: false,
        error: 'STREAM_NOT_LIVE',
        message: 'Cannot like an ended stream'
      });
    }

    stream.likes = (stream.likes || 0) + 1;
    await stream.save();

    res.json({
      success: true,
      likes: stream.likes,
      message: 'Stream liked successfully ❤️',
      streamId: stream._id
    });
  } catch (error) {
    console.error('Like stream error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAM_LIKE_ERROR',
      message: 'Error liking stream'
    });
  }
};

// Join stream as viewer - ENHANCED
exports.joinStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.streamId)
      .populate('host', 'profile.name profile.photos email');
    
    if (!stream) {
      return res.status(404).json({
        success: false,
        error: 'STREAM_NOT_FOUND',
        message: 'Stream not found'
      });
    }

    if (!stream.isLive) {
      return res.status(400).json({
        success: false,
        error: 'STREAM_NOT_LIVE',
        message: 'This stream has ended'
      });
    }

    const isAlreadyViewer = stream.viewers.includes(req.userId);
    if (!isAlreadyViewer) {
      stream.viewers.push(req.userId);
      await stream.save();
    }

    // 🚀 ENHANCED: Safe response data
    res.json({
      success: true,
      message: isAlreadyViewer ? 'Already watching stream' : 'Joined stream successfully',
      viewerCount: stream.viewers.length,
      stream: {
        id: stream._id,
        title: stream.title || 'Untitled Stream',
        host: {
          id: stream.host._id,
          name: safeGet(stream, 'host.profile.name', stream.host.email || 'Unknown Host'),
          profilePicture: safeGet(stream, 'host.profile.photos.0.url', '')
        },
        viewers: stream.viewers.length,
        likes: stream.likes || 0,
        isLive: stream.isLive
      }
    });
  } catch (error) {
    console.error('Join stream error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAM_JOIN_ERROR',
      message: 'Error joining stream'
    });
  }
};

// Leave stream - ENHANCED
exports.leaveStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.streamId);
    
    if (stream && stream.isLive) {
      stream.viewers = stream.viewers.filter(viewer => viewer.toString() !== req.userId.toString());
      await stream.save();
    }

    res.json({
      success: true,
      message: 'Left stream successfully',
      viewerCount: stream ? stream.viewers.length : 0
    });
  } catch (error) {
    console.error('Leave stream error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAM_LEAVE_ERROR',
      message: 'Error leaving stream'
    });
  }
};

// 🚀 NEW: Get multiple streams with safe data
exports.getStreams = async (req, res) => {
  try {
    const { limit = 10, page = 1, status = 'live' } = req.query;
    const skip = (page - 1) * limit;

    let filter = { isLive: status === 'live' };
    
    const streams = await Stream.find(filter)
      .populate('host', 'profile.name profile.photos email isAdmin role')
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // 🚀 ENHANCED: Safe data processing
    const safeStreams = streams.map(stream => ({
      id: stream._id,
      title: stream.title || 'Untitled Stream',
      description: stream.description || 'No description',
      isLive: stream.isLive || false,
      viewers: stream.viewers.length || 0,
      likes: stream.likes || 0,
      startedAt: stream.startedAt,
      host: {
        id: stream.host._id,
        name: safeGet(stream, 'host.profile.name', stream.host.email || 'Unknown User'),
        profilePicture: safeGet(stream, 'host.profile.photos.0.url', ''),
        isAdmin: stream.host.isAdmin || stream.host.role === 'admin' || stream.host.role === 'superadmin'
      }
    }));

    res.json({
      success: true,
      streams: safeStreams,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: await Stream.countDocuments(filter)
      }
    });
  } catch (error) {
    console.error('Get streams error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAMS_FETCH_ERROR',
      message: 'Error fetching streams'
    });
  }
};

module.exports = exports;
