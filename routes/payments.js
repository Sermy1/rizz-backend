const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const paymentService = require('../services/paymentService');

const router = express.Router();

// Enhanced subscription plans with East African pricing and RiZZ HOME features
const SUBSCRIPTION_PLANS = {
  free: {
    name: 'Free',
    price: { weekly: 0, monthly: 0, quarterly: 0, yearly: 0 },
    duration: { weekly: 7, monthly: 30, quarterly: 90, yearly: 365 },
    features: {
      unlimitedSwipes: false,
      seeWhoLiked: false,
      boostProfile: false,
      incognitoMode: false,
      readReceipts: false,
      voiceMessages: false,
      liveStreaming: false,
      groupCreation: false,
      videoCalls: false,
      advancedFilters: false,
      eventCreation: false,
      prioritySupport: false
    },
    maxSwipes: 50,
    maxGroups: 0,
    maxStreams: 0
  },
  premium: {
    name: 'Premium',
    price: { weekly: 340, monthly: 1200, quarterly: 3000, yearly: 10000 }, // KES
    duration: { weekly: 7, monthly: 30, quarterly: 90, yearly: 365 },
    features: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      boostProfile: true,
      incognitoMode: false,
      readReceipts: false,
      voiceMessages: true,
      liveStreaming: true,
      groupCreation: false,
      videoCalls: false,
      advancedFilters: true,
      eventCreation: false,
      prioritySupport: false
    },
    maxSwipes: -1, // unlimited
    maxGroups: 0,
    maxStreams: 5,
    superLikes: 5,
    boosts: 1
  },
  gold: {
    name: 'Gold', 
    price: { weekly: 680, monthly: 2200, quarterly: 5500, yearly: 18000 }, // KES
    duration: { weekly: 7, monthly: 30, quarterly: 90, yearly: 365 },
    features: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      boostProfile: true,
      incognitoMode: true,
      readReceipts: true,
      voiceMessages: true,
      liveStreaming: true,
      groupCreation: true,
      videoCalls: true,
      advancedFilters: true,
      eventCreation: false,
      prioritySupport: true
    },
    maxSwipes: -1,
    maxGroups: 3,
    maxStreams: 20,
    superLikes: 10,
    boosts: 5,
    popular: true
  },
  platinum: {
    name: 'Platinum',
    price: { weekly: 1360, monthly: 4500, quarterly: 12000, yearly: 40000 }, // KES
    duration: { weekly: 7, monthly: 30, quarterly: 90, yearly: 365 },
    features: {
      unlimitedSwipes: true,
      seeWhoLiked: true,
      boostProfile: true,
      incognitoMode: true,
      readReceipts: true,
      voiceMessages: true,
      liveStreaming: true,
      groupCreation: true,
      videoCalls: true,
      advancedFilters: true,
      eventCreation: true,
      prioritySupport: true
    },
    maxSwipes: -1,
    maxGroups: -1, // unlimited
    maxStreams: -1, // unlimited
    superLikes: -1, // unlimited
    boosts: -1, // unlimited
    bestValue: true
  }
};

// Get available subscription plans
router.get('/plans', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const currentSubscription = await Subscription.findOne({ user: req.userId });
    
    const plansWithUserStatus = Object.entries(SUBSCRIPTION_PLANS).map(([planId, plan]) => ({
      id: planId,
      name: plan.name,
      price: plan.price,
      duration: plan.duration,
      features: plan.features,
      limits: {
        maxSwipes: plan.maxSwipes,
        maxGroups: plan.maxGroups,
        maxStreams: plan.maxStreams,
        superLikes: plan.superLikes,
        boosts: plan.boosts
      },
      popular: plan.popular || false,
      bestValue: plan.bestValue || false,
      isCurrent: currentSubscription?.plan === planId,
      isUpgrade: planId !== 'free' && (!currentSubscription || currentSubscription.plan === 'free' || 
                Object.keys(SUBSCRIPTION_PLANS).indexOf(planId) > Object.keys(SUBSCRIPTION_PLANS).indexOf(currentSubscription.plan))
    }));

    res.json({
      success: true,
      plans: plansWithUserStatus,
      currentPlan: currentSubscription?.plan || 'free',
      currencies: ['KES', 'UGX', 'TZS', 'USD'], // East African currencies + USD
      exchangeRates: {
        USD: 130, // 1 USD = 130 KES (approximate)
        UGX: 0.034, // 1 KES = 34 UGX (approximate)
        TZS: 0.057 // 1 KES = 57 TZS (approximate)
      }
    });
  } catch (error) {
    console.error('Plans error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subscription plans'
    });
  }
});

// Process subscription payment
router.post('/subscribe', auth, async (req, res) => {
  try {
    const { plan, duration, paymentMethod, phone, cardDetails, currency = 'KES' } = req.body;
    const user = await User.findById(req.userId);

    if (!SUBSCRIPTION_PLANS[plan]) {
      return res.status(400).json({
        success: false,
        message: 'Invalid subscription plan'
      });
    }

    // Check if trying to downgrade
    const currentSubscription = await Subscription.findOne({ user: req.userId });
    if (currentSubscription && currentSubscription.plan !== 'free') {
      const planHierarchy = ['free', 'premium', 'gold', 'platinum'];
      const currentLevel = planHierarchy.indexOf(currentSubscription.plan);
      const newLevel = planHierarchy.indexOf(plan);
      
      if (newLevel < currentLevel) {
        return res.status(400).json({
          success: false,
          message: 'Cannot downgrade subscription. Please cancel current subscription first.'
        });
      }
    }

    const selectedPlan = SUBSCRIPTION_PLANS[plan];
    
    // Convert currency if needed
    let amount = selectedPlan.price[duration];
    if (currency !== 'KES') {
      const exchangeRates = { USD: 130, UGX: 0.034, TZS: 0.057 };
      amount = Math.round(amount * (exchangeRates[currency] || 1));
    }

    let paymentResult;

    // Process payment based on method
    switch (paymentMethod) {
      case 'mpesa':
        paymentResult = await paymentService.processMPesaPayment(phone, amount, plan, currency);
        break;
      case 'airtel':
        paymentResult = await paymentService.processAirtelPayment(phone, amount, plan, currency);
        break;
      case 'card':
        paymentResult = await paymentService.processCardPayment(cardDetails, amount, plan, currency);
        break;
      case 'demo': // For testing without real payment
        paymentResult = { 
          success: true, 
          transactionId: 'DEMO_' + Date.now(),
          message: 'Demo payment successful'
        };
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid payment method'
        });
    }

    if (!paymentResult.success) {
      return res.status(400).json({
        success: false,
        message: paymentResult.message || 'Payment failed. Please try again.'
      });
    }

    // Calculate expiration date
    const currentPeriodStart = new Date();
    const currentPeriodEnd = new Date();
    currentPeriodEnd.setDate(currentPeriodEnd.getDate() + selectedPlan.duration[duration]);

    // Create or update subscription
    let subscription;
    if (currentSubscription) {
      subscription = currentSubscription;
      subscription.plan = plan;
      subscription.status = 'active';
      subscription.features = selectedPlan.features;
      subscription.billing = {
        currentPeriodStart,
        currentPeriodEnd,
        lastPaymentAmount: amount,
        lastPaymentCurrency: currency,
        lastPaymentMethod: paymentMethod
      };
    } else {
      subscription = new Subscription({
        user: req.userId,
        plan: plan,
        status: 'active',
        features: selectedPlan.features,
        billing: {
          currentPeriodStart,
          currentPeriodEnd,
          lastPaymentAmount: amount,
          lastPaymentCurrency: currency,
          lastPaymentMethod: paymentMethod
        }
      });
    }

    await subscription.save();

    // Update user's subscription reference and limits
    await User.findByIdAndUpdate(req.userId, {
      subscription: subscription._id,
      $set: {
        'swipes.count': 0, // Reset swipe count on upgrade
        'subscriptionLimits': {
          maxGroups: selectedPlan.maxGroups,
          maxStreams: selectedPlan.maxStreams,
          superLikes: selectedPlan.superLikes,
          boosts: selectedPlan.boosts
        }
      }
    });

    // Log subscription activity
    console.log(`User ${user._id} subscribed to ${plan} plan for ${duration}`);

    res.json({
      success: true,
      message: `Successfully subscribed to ${selectedPlan.name} ${duration} plan! 🎉`,
      subscription: {
        plan: subscription.plan,
        status: subscription.status,
        features: subscription.features,
        currentPeriodEnd: subscription.billing.currentPeriodEnd,
        limits: {
          maxGroups: selectedPlan.maxGroups,
          maxStreams: selectedPlan.maxStreams,
          superLikes: selectedPlan.superLikes,
          boosts: selectedPlan.boosts
        }
      },
      transaction: paymentResult
    });

  } catch (error) {
    console.error('Subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing subscription'
    });
  }
});

// Get current subscription status
router.get('/current', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const subscription = await Subscription.findOne({ user: req.userId });
    
    if (!subscription) {
      return res.json({
        success: true,
        subscription: null,
        plan: 'free',
        features: SUBSCRIPTION_PLANS.free.features,
        limits: {
          maxGroups: SUBSCRIPTION_PLANS.free.maxGroups,
          maxStreams: SUBSCRIPTION_PLANS.free.maxStreams,
          superLikes: SUBSCRIPTION_PLANS.free.superLikes,
          boosts: SUBSCRIPTION_PLANS.free.boosts
        },
        isActive: false
      });
    }

    const isActive = subscription.status === 'active' && 
                    subscription.billing.currentPeriodEnd > new Date();

    res.json({
      success: true,
      subscription: {
        id: subscription._id,
        plan: subscription.plan,
        status: subscription.status,
        features: subscription.features,
        currentPeriodEnd: subscription.billing.currentPeriodEnd,
        isActive: isActive,
        limits: {
          maxGroups: SUBSCRIPTION_PLANS[subscription.plan]?.maxGroups || 0,
          maxStreams: SUBSCRIPTION_PLANS[subscription.plan]?.maxStreams || 0,
          superLikes: SUBSCRIPTION_PLANS[subscription.plan]?.superLikes || 0,
          boosts: SUBSCRIPTION_PLANS[subscription.plan]?.boosts || 0
        }
      }
    });

  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subscription status'
    });
  }
});

// Cancel subscription
router.post('/cancel', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ user: req.userId });
    
    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No active subscription found'
      });
    }

    if (subscription.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Subscription is not active'
      });
    }

    // Set to cancel at period end (graceful cancellation)
    subscription.status = 'canceled';
    subscription.billing.cancelAtPeriodEnd = true;
    await subscription.save();

    // Update user limits to free tier
    await User.findByIdAndUpdate(req.userId, {
      $set: {
        'subscriptionLimits': {
          maxGroups: SUBSCRIPTION_PLANS.free.maxGroups,
          maxStreams: SUBSCRIPTION_PLANS.free.maxStreams,
          superLikes: SUBSCRIPTION_PLANS.free.superLikes,
          boosts: SUBSCRIPTION_PLANS.free.boosts
        }
      }
    });

    res.json({
      success: true,
      message: 'Subscription canceled successfully. You will have access until the end of your billing period.',
      cancelAtPeriodEnd: subscription.billing.currentPeriodEnd
    });

  } catch (error) {
    console.error('Cancel subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Error canceling subscription'
    });
  }
});

// Process boost payment
router.post('/boost', auth, async (req, res) => {
  try {
    const { paymentMethod, phone, currency = 'KES' } = req.body;
    const user = await User.findById(req.userId);

    // Check if user already has active boost
    if (user.boostExpiresAt && user.boostExpiresAt > new Date()) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active profile boost'
      });
    }

    const boostAmount = 200; // KES 200 for boost
    
    // Convert currency if needed
    let amount = boostAmount;
    if (currency !== 'KES') {
      const exchangeRates = { USD: 130, UGX: 0.034, TZS: 0.057 };
      amount = Math.round(amount * (exchangeRates[currency] || 1));
    }

    let paymentResult;
    if (paymentMethod === 'mpesa') {
      paymentResult = await paymentService.processMPesaPayment(phone, amount, 'boost', currency);
    } else if (paymentMethod === 'airtel') {
      paymentResult = await paymentService.processAirtelPayment(phone, amount, 'boost', currency);
    } else if (paymentMethod === 'demo') {
      paymentResult = { 
        success: true, 
        transactionId: 'BOOST_DEMO_' + Date.now(),
        message: 'Demo boost payment successful'
      };
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method for boost'
      });
    }

    if (!paymentResult.success) {
      return res.status(400).json({
        success: false,
        message: paymentResult.message || 'Boost payment failed'
      });
    }

    // Activate boost for 6 hours
    const boostExpiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000);
    await User.findByIdAndUpdate(req.userId, {
      boostExpiresAt: boostExpiresAt,
      $inc: { 'stats.boostsUsed': 1 }
    });

    res.json({
      success: true,
      message: 'Profile boost activated for 6 hours! 🚀',
      boostExpiresAt: boostExpiresAt,
      transaction: paymentResult
    });

  } catch (error) {
    console.error('Boost error:', error);
    res.status(500).json({
      success: false,
      message: 'Error activating profile boost'
    });
  }
});

// Check feature access
router.get('/check-feature/:feature', auth, async (req, res) => {
  try {
    const { feature } = req.params;
    const subscription = await Subscription.findOne({ user: req.userId });
    
    const isActive = subscription?.status === 'active' && 
                    subscription.billing.currentPeriodEnd > new Date();
    
    const hasFeature = isActive && subscription?.features[feature] === true;

    if (!hasFeature) {
      const requiredPlan = Object.entries(SUBSCRIPTION_PLANS).find(([planId, plan]) => 
        plan.features[feature] === true
      )?.[0] || 'premium';

      return res.json({
        success: false,
        hasAccess: false,
        feature: feature,
        requiredPlan: requiredPlan,
        message: `This feature requires ${requiredPlan} subscription`,
        upgradeUrl: `/premium/plans?feature=${feature}`
      });
    }

    res.json({
      success: true,
      hasAccess: true,
      feature: feature,
      message: 'Feature access granted'
    });

  } catch (error) {
    console.error('Check feature error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking feature access'
    });
  }
});

// Get user's usage statistics
router.get('/usage', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const subscription = await Subscription.findOne({ user: req.userId });
    
    const currentPlan = subscription?.plan || 'free';
    const planLimits = SUBSCRIPTION_PLANS[currentPlan];
    
    // Count user's current groups
    const Group = require('../models/Group');
    const userGroupsCount = await Group.countDocuments({
      $or: [
        { creator: req.userId },
        { 'members.user': req.userId }
      ],
      isActive: true
    });

    // Count user's streams (you'll need to implement this)
    const Stream = require('../models/Stream');
    const userStreamsCount = await Stream.countDocuments({
      host: req.userId,
      isLive: true
    });

    res.json({
      success: true,
      usage: {
        groups: {
          current: userGroupsCount,
          max: planLimits.maxGroups,
          remaining: planLimits.maxGroups === -1 ? 'unlimited' : Math.max(0, planLimits.maxGroups - userGroupsCount)
        },
        streams: {
          current: userStreamsCount,
          max: planLimits.maxStreams,
          remaining: planLimits.maxStreams === -1 ? 'unlimited' : Math.max(0, planLimits.maxStreams - userStreamsCount)
        },
        swipes: {
          current: user.swipes?.count || 0,
          max: planLimits.maxSwipes,
          remaining: planLimits.maxSwipes === -1 ? 'unlimited' : Math.max(0, planLimits.maxSwipes - (user.swipes?.count || 0))
        }
      },
      limits: planLimits
    });

  } catch (error) {
    console.error('Usage stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching usage statistics'
    });
  }
});

module.exports = router;
