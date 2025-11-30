const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    maxlength: 100,
    trim: true
  },
  description: {
    type: String,
    maxlength: 200,
    default: ''
  },
  type: {
    type: String,
    enum: ['dating', 'interest', 'event', 'stream', 'general'],
    default: 'dating'
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  admins: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  members: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    role: {
      type: String,
      enum: ['member', 'admin'],
      default: 'member'
    }
  }],
  privacy: {
    type: String,
    enum: ['public', 'private', 'hidden'],
    default: 'public'
  },
  maxMembers: {
    type: Number,
    default: 50,
    min: 2,
    max: 100
  },
  tags: {
    type: [String],
    default: []
  },
  rules: {
    type: [String],
    default: []
  },
  avatar: String,
  banner: String,
  isActive: {
    type: Boolean,
    default: true
  },
  location: {
    type: {
      type: String,
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      default: [0, 0]
    }
  },
  streamSettings: {
    canStream: {
      type: Boolean,
      default: false
    },
    streamKey: String,
    isLive: {
      type: Boolean,
      default: false
    },
    currentStream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Stream'
    }
  },
  lastActivity: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes
groupSchema.index({ type: 1, isActive: 1 });
groupSchema.index({ 'members.user': 1 });
groupSchema.index({ privacy: 1 });
groupSchema.index({ 'location': '2dsphere' });
groupSchema.index({ name: 'text', description: 'text' });

// Virtual for member count
groupSchema.virtual('memberCount').get(function() {
  return this.members.length;
});

// Check if user is member
groupSchema.methods.isMember = function(userId) {
  return this.members.some(member => 
    member.user && member.user.toString() === userId.toString()
  );
};

// Check if user is admin
groupSchema.methods.isAdmin = function(userId) {
  const isCreator = this.creator && this.creator.toString() === userId.toString();
  const isInAdmins = this.admins.some(admin => 
    admin && admin.toString() === userId.toString()
  );
  return isCreator || isInAdmins;
};

// Add member to group
groupSchema.methods.addMember = function(userId, role = 'member') {
  if (!this.isMember(userId)) {
    this.members.push({
      user: userId,
      role: role
    });
    
    // Add to admins array if role is admin
    if (role === 'admin' && !this.admins.includes(userId)) {
      this.admins.push(userId);
    }
    
    this.lastActivity = new Date();
    return true;
  }
  return false;
};

// Remove member from group
groupSchema.methods.removeMember = function(userId) {
  const initialLength = this.members.length;
  this.members = this.members.filter(member => 
    member.user && member.user.toString() !== userId.toString()
  );
  
  // Remove from admins as well
  this.admins = this.admins.filter(admin => 
    admin && admin.toString() !== userId.toString()
  );
  
  this.lastActivity = new Date();
  return this.members.length < initialLength;
};

// Check if group is full
groupSchema.methods.isFull = function() {
  return this.members.length >= this.maxMembers;
};

// Update last activity
groupSchema.methods.updateActivity = function() {
  this.lastActivity = new Date();
};

// Pre-save middleware to ensure creator is always an admin and member
groupSchema.pre('save', function(next) {
  // Ensure creator is in admins array
  if (this.creator && !this.admins.includes(this.creator)) {
    this.admins.push(this.creator);
  }
  
  // Ensure creator is in members array
  if (this.creator && !this.isMember(this.creator)) {
    this.addMember(this.creator, 'admin');
  }
  
  // Ensure admins are also members
  this.admins.forEach(adminId => {
    if (!this.isMember(adminId)) {
      this.addMember(adminId, 'admin');
    }
  });
  
  next();
});

// Transform for JSON output
groupSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Group', groupSchema);
