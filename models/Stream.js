const mongoose = require('mongoose');

const streamSchema = new mongoose.Schema({
  host: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  title: { 
    type: String, 
    required: true,
    maxlength: 100 
  },
  description: { 
    type: String, 
    maxlength: 200 
  },
  isLive: { 
    type: Boolean, 
    default: true 
  },
  viewers: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  }],
  group: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group'
  },
  streamKey: String,
  likes: {
    type: Number,
    default: 0
  },
  comments: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    content: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  gifts: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    giftType: String,
    value: Number,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  startedAt: {
    type: Date,
    default: Date.now
  },
  endedAt: Date,
  duration: Number // in minutes
}, {
  timestamps: true
});

// Indexes for efficient querying
streamSchema.index({ isLive: 1, createdAt: -1 });
streamSchema.index({ host: 1 });
streamSchema.index({ group: 1 });

// Virtual for viewer count
streamSchema.virtual('viewerCount').get(function() {
  return this.viewers.length;
});

// Method to add viewer
streamSchema.methods.addViewer = function(userId) {
  if (!this.viewers.includes(userId)) {
    this.viewers.push(userId);
  }
};

// Method to remove viewer
streamSchema.methods.removeViewer = function(userId) {
  this.viewers = this.viewers.filter(viewer => viewer.toString() !== userId.toString());
};

// Method to end stream
streamSchema.methods.endStream = function() {
  this.isLive = false;
  this.endedAt = new Date();
  this.duration = Math.floor((this.endedAt - this.startedAt) / (1000 * 60)); // minutes
};

module.exports = mongoose.model('Stream', streamSchema);
