const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: { 
    type: String, 
    unique: true, 
    sparse: true,
    lowercase: true,
    trim: true
  },
  phone: { 
    type: String, 
    unique: true, 
    sparse: true,
    trim: true
  },
  password: { 
    type: String, 
    required: true,
    validate: {
      validator: function(pass) {
        return pass && pass.length >= 6;
      },
      message: 'Password must be at least 6 characters'
    }
  },
  passwordVersion: { type: Number, default: 1 },
  gender: { 
    type: String, 
    enum: ['male', 'female'], 
    required: true 
  },
  
  // Role and admin fields
  role: { 
    type: String, 
    enum: ['user', 'admin', 'superadmin'], 
    default: 'user' 
  },
  isAdmin: { 
    type: Boolean, 
    default: function() {
      return this.role === 'admin' || this.role === 'superadmin';
    }
  },
  isSuperAdmin: { 
    type: Boolean, 
    default: function() {
      return this.role === 'superadmin';
    }
  },

  // FIXED: ADDED SUBSCRIPTION FIELD
  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },
  subscriptionLimits: {
    maxGroups: { type: Number, default: 0 },
    maxStreams: { type: Number, default: 0 },
    superLikes: { type: Number, default: 0 },
    boosts: { type: Number, default: 0 }
  },

  profile: {
    name: { type: String, required: true, trim: true },
    age: { 
      type: Number, 
      required: true,
      min: 18,
      max: 100
    },
    bio: { 
      type: String, 
      maxlength: 500,
      default: 'Ready to make meaningful connections! 💫'
    },
    hobbies: { type: [String], default: [] },
    photos: [{
      url: String,
      filename: String,
      size: Number,
      isVerified: { type: Boolean, default: false },
      isPrimary: { type: Boolean, default: false },
      uploadedAt: { type: Date, default: Date.now }
    }],
    location: {
      type: { type: String, default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }
    },
    city: String,
    country: { type: String, default: 'Kenya' },
    occupation: String,
    education: String,
    height: Number,
    religion: String,
    smoking: String,
    drinking: String
  },
  preferences: {
    ageRange: { 
      min: { type: Number, default: 18, min: 18 }, 
      max: { type: Number, default: 99, max: 99 } 
    },
    maxDistance: { type: Number, default: 50, min: 1, max: 500 },
    genderPreference: { 
      type: String, 
      enum: ['male', 'female', 'both'], 
      default: 'both' 
    },
    showMe: {
      men: { type: Boolean, default: true },
      women: { type: Boolean, default: true }
    }
  },
  verification: {
    emailVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    photoVerified: { type: Boolean, default: false },
    identityVerified: { type: Boolean, default: false }
  },
  settings: {
    notifications: {
      matches: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      likes: { type: Boolean, default: true },
      promotions: { type: Boolean, default: true }
    },
    privacy: {
      showOnlineStatus: { type: Boolean, default: true },
      showDistance: { type: Boolean, default: true },
      showAge: { type: Boolean, default: true },
      incognitoMode: { type: Boolean, default: false }
    }
  },
  stats: {
    profileViews: { type: Number, default: 0 },
    likesSent: { type: Number, default: 0 },
    likesReceived: { type: Number, default: 0 },
    matches: { type: Number, default: 0 },
    messagesSent: { type: Number, default: 0 }
  },
  swipes: {
    count: { type: Number, default: 0 },
    lastReset: { type: Date, default: Date.now }
  },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  passes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  matches: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  reportedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date, default: Date.now },
  profileScore: { type: Number, default: 0 },
  boostExpiresAt: Date,
  isActive: { type: Boolean, default: true },
  deletedAt: Date,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { 
  timestamps: true 
});

// Indexes
userSchema.index({ 'profile.location': '2dsphere' });
userSchema.index({ 'profile.age': 1 });
userSchema.index({ 'profile.name': 'text' });
userSchema.index({ isActive: 1 });
userSchema.index({ 'verification.photoVerified': 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ role: 1 });
userSchema.index({ isAdmin: 1 });
userSchema.index({ isSuperAdmin: 1 });

// Update timestamp before saving
userSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Ensure role consistency when saving
  if (this.isModified('role')) {
    this.isAdmin = this.role === 'admin' || this.role === 'superadmin';
    this.isSuperAdmin = this.role === 'superadmin';
  }
  
  // Update role if boolean fields are modified directly
  if (this.isModified('isSuperAdmin') && this.isSuperAdmin) {
    this.role = 'superadmin';
    this.isAdmin = true;
  } else if (this.isModified('isAdmin') && this.isAdmin && !this.isSuperAdmin) {
    this.role = 'admin';
  } else if (this.isModified('isAdmin') && !this.isAdmin && !this.isSuperAdmin) {
    this.role = 'user';
  }
  
  next();
});

// Smart password hashing
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  if (this.password.startsWith('$2a$') || this.password.startsWith('$2b$')) {
    return next();
  }
  
  try {
    this.password = await bcrypt.hash(this.password, 12);
    this.passwordVersion = 2;
  } catch (error) {
    return next(error);
  }
  
  next();
});

// Smart password comparison
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    if (this.password.startsWith('$2a$') || this.password.startsWith('$2b$')) {
      return await bcrypt.compare(candidatePassword, this.password);
    }
    return this.password === candidatePassword;
  } catch (error) {
    console.error('Password comparison error:', error);
    return false;
  }
};

// Role-based helper methods
userSchema.methods.hasAdminAccess = function() {
  return this.isAdmin || this.role === 'admin' || this.role === 'superadmin';
};

userSchema.methods.hasSuperAdminAccess = function() {
  return this.isSuperAdmin || this.role === 'superadmin';
};

userSchema.methods.promoteToAdmin = function() {
  this.role = 'admin';
  this.isAdmin = true;
  this.isSuperAdmin = false;
};

userSchema.methods.promoteToSuperAdmin = function() {
  this.role = 'superadmin';
  this.isAdmin = true;
  this.isSuperAdmin = true;
};

userSchema.methods.demoteToUser = function() {
  this.role = 'user';
  this.isAdmin = false;
  this.isSuperAdmin = false;
};

// FIXED: ADMIN ALWAYS HAS PREMIUM ACCESS
userSchema.methods.hasPremiumAccess = function() {
  // ADMIN USERS ALWAYS HAVE PREMIUM ACCESS
  if (this.hasAdminAccess()) {
    return true;
  }
  
  // Check subscription for regular users
  if (this.subscription) {
    return this.subscription.plan !== 'free';
  }
  
  return false;
};

// FIXED: ADMIN CAN ALWAYS LIVE STREAM
userSchema.methods.canLiveStream = function() {
  // ADMIN USERS ALWAYS CAN LIVE STREAM
  if (this.hasAdminAccess()) {
    return true;
  }
  
  // Check subscription for regular users
  if (this.subscription) {
    return this.subscription.plan !== 'free';
  }
  
  return false;
};

// Calculate profile completeness score
userSchema.methods.calculateProfileScore = function() {
  let score = 0;
  
  // Photos (max 30 points)
  if (this.profile.photos && this.profile.photos.length > 0) {
    score += Math.min(this.profile.photos.length * 10, 30);
  }
  
  // Bio (max 20 points)
  if (this.profile.bio && this.profile.bio.length >= 50) score += 20;
  else if (this.profile.bio && this.profile.bio.length >= 20) score += 10;
  
  // Hobbies (max 15 points)
  if (this.profile.hobbies && this.profile.hobbies.length > 0) {
    score += Math.min(this.profile.hobbies.length * 3, 15);
  }
  
  // Location (10 points)
  if (this.profile.location && this.profile.location.coordinates && 
      this.profile.location.coordinates.length === 2) score += 10;
  
  // Basic info (25 points)
  if (this.profile.name) score += 10;
  if (this.profile.age) score += 10;
  if (this.profile.occupation) score += 5;
  
  return Math.min(score, 100);
};

// Check if user can swipe (ADMIN HAS UNLIMITED)
userSchema.methods.canSwipe = function() {
  // ADMIN USERS HAVE UNLIMITED SWIPES
  if (this.hasAdminAccess()) return true;
  
  // Premium users have unlimited swipes
  if (this.subscription && this.subscription.plan !== 'free') return true;
  
  const sevenHoursAgo = new Date(Date.now() - 7 * 60 * 60 * 1000);
  if (this.swipes.lastReset < sevenHoursAgo) {
    this.swipes.count = 0;
    this.swipes.lastReset = new Date();
    return true;
  }
  
  return this.swipes.count < 50;
};

// Get remaining swipes (ADMIN SHOWS UNLIMITED)
userSchema.methods.getRemainingSwipes = function() {
  // ADMIN USERS HAVE UNLIMITED SWIPES
  if (this.hasAdminAccess()) return 'unlimited';
  
  if (this.subscription && this.subscription.plan !== 'free') return 'unlimited';
  
  const sevenHoursAgo = new Date(Date.now() - 7 * 60 * 60 * 1000);
  if (this.swipes.lastReset < sevenHoursAgo) {
    return 50;
  }
  
  return Math.max(0, 50 - this.swipes.count);
};

// Soft delete method
userSchema.methods.softDelete = function() {
  this.isActive = false;
  this.deletedAt = new Date();
};

// Check if profile is complete enough for matching
userSchema.methods.isProfileComplete = function() {
  const score = this.calculateProfileScore();
  return score >= 60;
};

// Ensure virtual fields are included in JSON output
userSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    // Ensure role fields are always present in output
    ret.isAdmin = ret.isAdmin || ret.role === 'admin' || ret.role === 'superadmin';
    ret.isSuperAdmin = ret.isSuperAdmin || ret.role === 'superadmin';
    
    // Add premium access info for frontend
    ret.hasPremiumAccess = doc.hasPremiumAccess();
    ret.canLiveStream = doc.canLiveStream();
    
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);
