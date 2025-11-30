const mongoose = require('mongoose');

const groupMessageSchema = new mongoose.Schema({
  group: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    maxlength: 1000,
    required: function() {
      return this.type === 'text';
    }
  },
  type: {
    type: String,
    enum: ['text', 'image', 'video', 'voice', 'system', 'event', 'stream'],
    default: 'text'
  },
  mediaUrl: String,
  fileSize: Number,
  duration: Number,
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GroupMessage'
  },
  reactions: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    emoji: String,
    reactedAt: {
      type: Date,
      default: Date.now
    }
  }],
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  mentions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isPinned: {
    type: Boolean,
    default: false
  },
  eventData: {
    type: {
      type: String,
      enum: ['stream_start', 'stream_end', 'member_join', 'member_leave', 'event_created']
    },
    data: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
groupMessageSchema.index({ group: 1, createdAt: -1 });
groupMessageSchema.index({ sender: 1 });
groupMessageSchema.index({ 'readBy.user': 1 });

// Update group's last activity when message is sent
groupMessageSchema.post('save', async function() {
  const Group = mongoose.model('Group');
  await Group.findByIdAndUpdate(this.group, {
    lastActivity: this.createdAt
  });
});

module.exports = mongoose.model('GroupMessage', groupMessageSchema);
