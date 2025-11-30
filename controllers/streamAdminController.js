const Stream = require('../models/Stream');
const User = require('../models/User');

// Get all streams (GOD MODE - includes banned and private)
exports.getAllStreams = async (req, res) => {
  try {
    const { page = 1, limit = 50, status = 'all' } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    
    // Status filter
    if (status === 'live') filter.isLive = true;
    if (status === 'ended') filter.isLive = false;
    if (status === 'banned') filter.isBanned = true;

    const streams = await Stream.find(filter)
      .populate('host', 'name email profile.name profile.photos isBanned')
      .populate('viewers', 'name profile.name')
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const totalStreams = await Stream.countDocuments(filter);
    const liveStreams = await Stream.countDocuments({ isLive: true });
    const bannedStreams = await Stream.countDocuments({ isBanned: true });

    res.json({
      success: true,
      streams: streams.map(stream => ({
        id: stream._id,
        host: {
          id: stream.host._id,
          name: stream.host.profile?.name || stream.host.name,
          email: stream.host.email,
          isBanned: stream.host.isBanned,
          profilePicture: stream.host.profile?.photos?.[0]?.url || ''
        },
        title: stream.title,
        description: stream.description,
        isLive: stream.isLive,
        isBanned: stream.isBanned,
        viewers: stream.viewers,
        viewerCount: stream.viewers.length,
        likes: stream.likes,
        startedAt: stream.startedAt,
        endedAt: stream.endedAt,
        duration: stream.duration,
        comments: stream.comments?.length || 0,
        gifts: stream.gifts?.length || 0
      })),
      analytics: {
        total: totalStreams,
        live: liveStreams,
        banned: bannedStreams,
        ended: totalStreams - liveStreams - bannedStreams
      },
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalStreams,
        pages: Math.ceil(totalStreams / limit)
      },
      accessInfo: {
        user: req.godModeContext.email,
        accessLevel: req.godModeContext.accessLevel
      }
    });
  } catch (error) {
    console.error('GOD MODE get all streams error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAMS_LOAD_ERROR',
      message: 'Error fetching streams data'
    });
  }
};

// GOD MODE: Force end any stream
exports.forceEndStream = async (req, res) => {
  try {
    const { streamId } = req.params;
    const { reason = 'Admin action' } = req.body;
    
    const stream = await Stream.findByIdAndUpdate(streamId, {
      isLive: false,
      endedAt: new Date(),
      endReason: reason,
      endedBy: req.godModeContext.userId
    }).populate('host', 'name email profile.name');

    if (!stream) {
      return res.status(404).json({
        success: false,
        error: 'STREAM_NOT_FOUND',
        message: 'Stream not found'
      });
    }

    console.log(`⏹️ GOD MODE STREAM END: ${stream.title} ended by ${req.godModeContext.email}. Reason: ${reason}`);

    res.json({
      success: true,
      message: `Live stream "${stream.title}" has been forcefully ended`,
      action: {
        type: 'stream_force_end',
        streamId: stream._id,
        streamTitle: stream.title,
        host: stream.host.profile?.name || stream.host.name,
        hostEmail: stream.host.email,
        reason: reason,
        issuedBy: req.godModeContext.email,
        accessLevel: req.godModeContext.accessLevel,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('GOD MODE end stream error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAM_END_ERROR',
      message: 'Error ending stream'
    });
  }
};

// GOD MODE: Ban user from streaming
exports.banUserFromStreaming = async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason = 'Violation of streaming policies', duration = 'permanent' } = req.body;
    
    const user = await User.findByIdAndUpdate(userId, {
      isBanned: true,
      banReason: reason,
      streamingBanned: true,
      streamingBanReason: reason,
      streamingBanExpiresAt: duration === 'permanent' ? null : new Date(Date.now() + getDurationMs(duration)),
      streamingBannedBy: req.godModeContext.userId,
      streamingBannedAt: new Date()
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    // End any active streams by this user
    await Stream.updateMany(
      { host: userId, isLive: true },
      { 
        isLive: false, 
        endedAt: new Date(),
        endReason: `User banned from streaming: ${reason}`,
        endedBy: req.godModeContext.userId
      }
    );

    console.log(`🔨 GOD MODE STREAM BAN: ${user.email} banned from streaming by ${req.godModeContext.email}. Reason: ${reason}`);

    res.json({
      success: true,
      message: `User ${user.profile?.name || user.email} has been banned from streaming${duration !== 'permanent' ? ` for ${duration}` : ' permanently'}`,
      action: {
        type: 'streaming_ban',
        userId: user._id,
        userName: user.profile?.name,
        userEmail: user.email,
        reason: reason,
        duration: duration,
        issuedBy: req.godModeContext.email,
        accessLevel: req.godModeContext.accessLevel,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('GOD MODE streaming ban error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAMING_BAN_ERROR',
      message: 'Error banning user from streaming'
    });
  }
};

// GOD MODE: Unban user from streaming
exports.unbanUserFromStreaming = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findByIdAndUpdate(userId, {
      streamingBanned: false,
      streamingBanReason: '',
      streamingBanExpiresAt: null,
      streamingBannedBy: null,
      streamingBannedAt: null
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    console.log(`🔓 GOD MODE STREAM UNBAN: ${user.email} unbanned from streaming by ${req.godModeContext.email}`);

    res.json({
      success: true,
      message: `User ${user.profile?.name || user.email} has been unbanned from streaming`,
      action: {
        type: 'streaming_unban',
        userId: user._id,
        userName: user.profile?.name,
        userEmail: user.email,
        issuedBy: req.godModeContext.email,
        accessLevel: req.godModeContext.accessLevel,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('GOD MODE streaming unban error:', error);
    res.status(500).json({
      success: false,
      error: 'STREAMING_UNBAN_ERROR',
      message: 'Error unbanning user from streaming'
    });
  }
};

// GOD MODE: Get streaming analytics
exports.getStreamingAnalytics = async (req, res) => {
  try {
    const analytics = await Stream.aggregate([
      {
        $group: {
          _id: null,
          totalStreams: { $sum: 1 },
          totalLiveStreams: { $sum: { $cond: ['$isLive', 1, 0] } },
          totalViewers: { $sum: { $size: '$viewers' } },
          totalLikes: { $sum: '$likes' },
          totalDuration: { $sum: '$duration' },
          averageViewers: { $avg: { $size: '$viewers' } },
          averageLikes: { $avg: '$likes' }
        }
      }
    ]);

    // Streams by time period
    const streamsByHour = await Stream.aggregate([
      {
        $group: {
          _id: { $hour: '$startedAt' },
          count: { $sum: 1 },
          averageViewers: { $avg: { $size: '$viewers' } }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    // Top streamers
    const topStreamers = await Stream.aggregate([
      {
        $group: {
          _id: '$host',
          totalStreams: { $sum: 1 },
          totalViewers: { $sum: { $size: '$viewers' } },
          totalLikes: { $sum: '$likes' },
          averageViewers: { $avg: { $size: '$viewers' } }
        }
      },
      { $sort: { totalViewers: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'hostInfo'
        }
      }
    ]);

    res.json({
      success: true,
      analytics: {
        overview: analytics[0] || {},
        timeDistribution: streamsByHour,
        topStreamers: topStreamers.map(streamer => ({
          host: streamer.hostInfo[0] ? {
            id: streamer.hostInfo[0]._id,
            name: streamer.hostInfo[0].profile?.name,
            email: streamer.hostInfo[0].email
          } : null,
          totalStreams: streamer.totalStreams,
          totalViewers: streamer.totalViewers,
          totalLikes: streamer.totalLikes,
          averageViewers: Math.round(streamer.averageViewers || 0)
        })),
        timestamp: new Date().toISOString()
      },
      accessInfo: {
        user: req.godModeContext.email,
        accessLevel: req.godModeContext.accessLevel
      }
    });
  } catch (error) {
    console.error('GOD MODE analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'ANALYTICS_LOAD_ERROR',
      message: 'Error loading streaming analytics'
    });
  }
};

// Helper function for duration conversion
function getDurationMs(duration) {
  const durations = {
    '1h': 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000
  };
  return durations[duration] || 0;
}

module.exports = exports;
