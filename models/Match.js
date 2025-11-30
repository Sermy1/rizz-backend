const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema({
  users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  matchedAt: { type: Date, default: Date.now },
  lastMessage: String,
  lastMessageAt: Date,
  unreadCount: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true }
});

// Ensure we have exactly 2 users in a match
matchSchema.pre('save', function(next) {
  if (this.users.length !== 2) {
    return next(new Error('A match must have exactly 2 users'));
  }
  next();
});

// Create unique index to prevent duplicate matches
matchSchema.index({ users: 1 }, { unique: true });

module.exports = mongoose.model('Match', matchSchema);
