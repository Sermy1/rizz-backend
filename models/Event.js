const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  type: {
    type: String,
    enum: ['virtual', 'irl', 'stream'],
    default: 'virtual'
  },
  host: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  startTime: {
    type: Date,
    required: true
  },
  duration: {
    type: Number, // in minutes
    default: 60
  },
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],
  maxParticipants: {
    type: Number,
    default: 30
  },
  price: {
    type: String,
    enum: ['free', 'premium', 'paid'],
    default: 'free'
  },
  tags: [String],
  isPremium: {
    type: Boolean,
    default: false
  },
  streamLink: String,
  meetingId: String,
  isActive: {
    type: Boolean,
    default: true
  },
  requirements: {
    minAge: Number,
    maxAge: Number,
    gender: String,
    subscription: String
  }
}, {
  timestamps: true
});

// Indexes
eventSchema.index({ type: 1, startTime: 1 });
eventSchema.index({ host: 1 });
eventSchema.index({ isActive: 1 });
eventSchema.index({ 'participants.user': 1 });

// Virtual for available spots
eventSchema.virtual('availableSpots').get(function() {
  return this.maxParticipants - this.participants.length;
});

// Check if event is full
eventSchema.methods.isFull = function() {
  return this.participants.length >= this.maxParticipants;
};

// Check if user can join (age requirements, etc.)
eventSchema.methods.canUserJoin = function(user) {
  if (this.requirements.minAge && user.profile.age < this.requirements.minAge) {
    return false;
  }
  if (this.requirements.maxAge && user.profile.age > this.requirements.maxAge) {
    return false;
  }
  if (this.requirements.gender && user.gender !== this.requirements.gender) {
    return false;
  }
  if (this.requirements.subscription && user.subscription.type !== this.requirements.subscription) {
    return false;
  }
  return true;
};

module.exports = mongoose.model('Event', eventSchema);
