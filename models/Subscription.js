const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  plan: {
    type: String,
    enum: ['free', 'premium', 'gold', 'platinum'],
    default: 'free'
  },
  status: {
    type: String,
    enum: ['active', 'canceled', 'expired', 'trial'],
    default: 'active'
  },
  features: {
    unlimitedSwipes: { type: Boolean, default: false },
    seeWhoLiked: { type: Boolean, default: false },
    superLikes: { type: Number, default: 0 },
    boosts: { type: Number, default: 0 },
    liveStreaming: { type: Boolean, default: false },
    groupCreation: { type: Boolean, default: false },
    videoCalls: { type: Boolean, default: false },
    incognitoMode: { type: Boolean, default: false },
    readReceipts: { type: Boolean, default: false },
    advancedFilters: { type: Boolean, default: false },
    rewindSwipes: { type: Boolean, default: false },
    prioritySupport: { type: Boolean, default: false }
  },
  billing: {
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    currentPeriodStart: Date,
    currentPeriodEnd: Date,
    cancelAtPeriodEnd: { type: Boolean, default: false },
    lastPaymentAmount: Number,
    lastPaymentCurrency: { type: String, default: 'KES' },
    lastPaymentMethod: String
  },
  limits: {
    maxGroups: { type: Number, default: 0 },
    maxStreams: { type: Number, default: 0 },
    superLikes: { type: Number, default: 0 },
    boosts: { type: Number, default: 0 }
  },
  trialEndsAt: Date,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true
});

// Update timestamp before saving
subscriptionSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Set features based on plan
  if (this.isModified('plan')) {
    this.setPlanFeatures();
  }
  
  next();
});

// Method to set features based on plan
subscriptionSchema.methods.setPlanFeatures = function() {
  const planFeatures = {
    free: {
      unlimitedSwipes: false,
      seeWhoLiked: false,
      superLikes: 0,
      boosts: 0,
      liveStreaming: false,
      groupCreation: false,
      videoCalls: false,
      incognitoMode: false,
      readReceipts: false,
      advancedFilters: false,
      rewindSwipes: false,
      prioritySupport: false
    },
    premium: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      superLikes: 5,
      boosts: 1,
      liveStreaming: true,
      groupCreation: false,
      videoCalls: false,
      incognitoMode: false,
      readReceipts: false,
      advancedFilters: false,
      rewindSwipes: false,
      prioritySupport: false
    },
    gold: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      superLikes: 10,
      boosts: 5,
      liveStreaming: true,
      groupCreation: true,
      videoCalls: true,
      incognitoMode: true,
      readReceipts: true,
      advancedFilters: true,
      rewindSwipes: true,
      prioritySupport: true
    },
    platinum: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      superLikes: -1, // unlimited
      boosts: -1, // unlimited
      liveStreaming: true,
      groupCreation: true,
      videoCalls: true,
      incognitoMode: true,
      readReceipts: true,
      advancedFilters: true,
      rewindSwipes: true,
      prioritySupport: true
    }
  };

  this.features = planFeatures[this.plan] || planFeatures.free;
  
  // Set limits
  this.setPlanLimits();
};

// Method to set plan limits
subscriptionSchema.methods.setPlanLimits = function() {
  const planLimits = {
    free: { maxGroups: 0, maxStreams: 0, superLikes: 0, boosts: 0 },
    premium: { maxGroups: 0, maxStreams: 5, superLikes: 5, boosts: 1 },
    gold: { maxGroups: 3, maxStreams: 20, superLikes: 10, boosts: 5 },
    platinum: { maxGroups: -1, maxStreams: -1, superLikes: -1, boosts: -1 } // -1 = unlimited
  };

  this.limits = planLimits[this.plan] || planLimits.free;
};

// Check if subscription is active
subscriptionSchema.methods.isActive = function() {
  return this.status === 'active' && 
         (!this.billing.currentPeriodEnd || new Date() < this.billing.currentPeriodEnd);
};

// Check if feature is available
subscriptionSchema.methods.hasFeature = function(featureName) {
  if (!this.isActive()) return false;
  
  const featureValue = this.features[featureName];
  return featureValue === true || featureValue > 0 || featureValue === -1;
};

// Get remaining feature count
subscriptionSchema.methods.getRemainingFeature = function(featureName) {
  if (!this.isActive()) return 0;
  
  const featureValue = this.features[featureName];
  if (featureValue === -1) return 'unlimited';
  if (featureValue === true) return true;
  return featureValue;
};

module.exports = mongoose.model('Subscription', subscriptionSchema);
