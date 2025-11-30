const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  match: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Match', 
    required: true 
  },
  sender: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  content: { 
    type: String, 
    maxlength: 200,
    required: function() {
      return this.type === 'text';
    }
  },
  type: { 
    type: String, 
    enum: ['text', 'voice', 'image', 'video', 'location'], 
    default: 'text' 
  },
  mediaUrl: String,
  fileSize: Number,
  duration: Number, // for voice/video messages
  location: {
    lat: Number,
    lng: Number,
    name: String
  },
  isRead: { 
    type: Boolean, 
    default: false 
  },
  readAt: Date,
  delivered: {
    type: Boolean,
    default: false
  },
  deliveredAt: Date
}, { 
  timestamps: true 
});

// Index for efficient querying
messageSchema.index({ match: 1, createdAt: 1 });
messageSchema.index({ sender: 1 });
messageSchema.index({ isRead: 1 });

// Update match's last message when new message is saved
messageSchema.post('save', async function() {
  const Match = mongoose.model('Match');
  await Match.findByIdAndUpdate(this.match, {
    lastMessage: this.type === 'text' ? this.content : `Sent a ${this.type}`,
    lastMessageAt: this.createdAt
  });
});

module.exports = mongoose.model('Message', messageSchema);
