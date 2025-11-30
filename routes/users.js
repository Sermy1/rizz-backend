const express = require('express');
const User = require('../models/User');
const Match = require('../models/Match');
const auth = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// =======================
// BEAUTIFUL SAMPLE USERS DATA - EAST AFRICAN WOMEN
// =======================
const sampleUsersData = [
  {
    name: "Amina",
    age: 24,
    bio: "Fashion designer and art lover. Looking for someone who appreciates creativity and good conversations.",
    photos: [
      { 
        url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=500&fit=crop",
        isVerified: true,
        isPrimary: true
      }
    ],
    hobbies: ["Fashion", "Art", "Travel", "Photography"],
    distance: 2,
    matchScore: 85,
    hasVerifiedPhotos: true,
    isOnline: true
  },
  {
    name: "Zahara",
    age: 26,
    bio: "Medical student passionate about community health. Love hiking and trying new restaurants.",
    photos: [
      { 
        url: "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400&h=500&fit=crop",
        isVerified: true,
        isPrimary: true
      }
    ],
    hobbies: ["Medicine", "Hiking", "Food", "Reading"],
    distance: 5,
    matchScore: 78,
    hasVerifiedPhotos: true,
    isOnline: false
  },
  {
    name: "Kendi",
    age: 22,
    bio: "Software developer by day, dancer by night. Always up for an adventure!",
    photos: [
      { 
        url: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&h=500&fit=crop",
        isVerified: true,
        isPrimary: true
      }
    ],
    hobbies: ["Coding", "Dancing", "Adventure", "Music"],
    distance: 8,
    matchScore: 92,
    hasVerifiedPhotos: true,
    isOnline: true
  },
  {
    name: "Makena",
    age: 28,
    bio: "Entrepreneur building my fashion brand. Love coffee dates and deep conversations.",
    photos: [
      { 
        url: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=500&fit=crop",
        isVerified: true,
        isPrimary: true
      }
    ],
    hobbies: ["Business", "Fashion", "Coffee", "Networking"],
    distance: 3,
    matchScore: 76,
    hasVerifiedPhotos: true,
    isOnline: true
  },
  {
    name: "Nyah",
    age: 25,
    bio: "Teacher and nature enthusiast. Believe in making the world a better place.",
    photos: [
      { 
        url: "https://images.unsplash.com/photo-1494790108755-2616b612b786?w=400&h=500&fit=crop",
        isVerified: true,
        isPrimary: true
      }
    ],
    hobbies: ["Teaching", "Nature", "Volunteering", "Yoga"],
    distance: 12,
    matchScore: 88,
    hasVerifiedPhotos: true,
    isOnline: false
  },
  {
    name: "Imani",
    age: 23,
    bio: "Model and activist. Passionate about African culture and women empowerment.",
    photos: [
      { 
        url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=500&fit=crop",
        isVerified: true,
        isPrimary: true
      }
    ],
    hobbies: ["Modeling", "Activism", "Culture", "Fitness"],
    distance: 7,
    matchScore: 81,
    hasVerifiedPhotos: true,
    isOnline: true
  }
];

// =======================
// FILE UPLOAD CONFIGURATION
// =======================

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads/profiles');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + req.userId + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// =======================
// USER PROFILE ENDPOINTS
// =======================

// Get current user profile (for AuthContext)
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select('-password')
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.profile?.name,
        email: user.email,
        phone: user.phone,
        age: user.profile?.age,
        gender: user.gender,
        bio: user.profile?.bio,
        photos: user.profile?.photos || [],
        hobbies: user.profile?.hobbies || [],
        subscription: user.subscription,
        boostExpiresAt: user.boostExpiresAt,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        stats: {
          matches: user.matches?.length || 0,
          likes: user.likes?.length || 0
        }
      }
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user profile'
    });
  }
});

// Get user profile for editing
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select('profile.name profile.age profile.bio profile.photos profile.hobbies gender subscription matches likes');

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.profile.name,
        age: user.profile.age,
        bio: user.profile.bio,
        photos: user.profile.photos,
        hobbies: user.profile.hobbies,
        gender: user.gender,
        subscription: user.subscription,
        stats: {
          matches: user.matches.length,
          likes: user.likes.length
        }
      }
    });

  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile'
    });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, age, bio, hobbies } = req.body;
    
    const user = await User.findById(req.userId);
    
    user.profile = {
      ...user.profile,
      name: name || user.profile.name,
      age: age || user.profile.age,
      bio: bio || user.profile.bio,
      hobbies: hobbies || user.profile.hobbies
    };

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        name: user.profile.name,
        age: user.profile.age,
        bio: user.profile.bio,
        hobbies: user.profile.hobbies
      }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
});

// =======================
// DISCOVERY & MATCHING
// =======================

// Get users for discovery (potential matches) - FIXED
router.get('/discover', auth, async (req, res) => {
  try {
    const currentUser = await User.findById(req.userId);
    
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // FIXED: Safe subscription check with fallbacks
    const userSubscription = currentUser.subscription || {};
    const subscriptionType = userSubscription.type || 'free';
    const isUserPremium = subscriptionType !== 'free';
    
    console.log('User subscription check:', {
      userId: currentUser._id,
      email: currentUser.email,
      subscription: userSubscription,
      subscriptionType: subscriptionType,
      isPremium: isUserPremium
    });

    // Return beautiful sample users for demo
    const sampleUsers = sampleUsersData.map((user, index) => ({
      id: `sample-${index}`,
      name: user.name,
      age: user.age,
      bio: user.bio,
      photos: user.photos,
      hobbies: user.hobbies,
      distance: user.distance,
      matchScore: user.matchScore,
      hasVerifiedPhotos: user.hasVerifiedPhotos,
      isOnline: user.isOnline
    }));

    res.json({
      success: true,
      users: sampleUsers,
      remainingSwipes: currentUser.getRemainingSwipes ? currentUser.getRemainingSwipes() : 50,
      isPremium: isUserPremium
    });

  } catch (error) {
    console.error('Discovery error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching potential matches'
    });
  }
});

// Swipe action (like/pass) - FIXED
router.post('/swipe', auth, async (req, res) => {
  try {
    const { targetUserId, action } = req.body;
    const currentUser = await User.findById(req.userId);

    if (!targetUserId || !action) {
      return res.status(400).json({
        success: false,
        message: 'Target user ID and action are required'
      });
    }

    // FIXED: Safe subscription check
    const userSubscription = currentUser.subscription || {};
    const subscriptionType = userSubscription.type || 'free';
    const isUserPremium = subscriptionType !== 'free';

    // Handle sample user swipes (for demo)
    if (targetUserId.startsWith('sample-')) {
      const sampleIndex = parseInt(targetUserId.split('-')[1]);
      const sampleUser = sampleUsersData[sampleIndex];
      
      let isMatch = false;
      let message = '';

      if (action === 'like') {
        // 30% chance of match with sample users for demo
        isMatch = Math.random() < 0.3;
        if (isMatch) {
          message = `It's a match with ${sampleUser.name}! 🎉`;
        } else {
          message = `You liked ${sampleUser.name}`;
        }
      } else if (action === 'pass') {
        message = `You passed on ${sampleUser.name}`;
      }

      return res.json({
        success: true,
        isMatch,
        message,
        remainingSwipes: currentUser.getRemainingSwipes ? currentUser.getRemainingSwipes() : 50,
        isPremium: isUserPremium,
        matchData: isMatch ? {
          matchId: targetUserId,
          userName: sampleUser.name,
          userPhoto: sampleUser.photos[0].url
        } : null
      });
    }

    // Handle real user swipes (your existing code)
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    let isMatch = false;
    let message = '';

    if (action === 'like') {
      if (!currentUser.likes.includes(targetUserId)) {
        currentUser.likes.push(targetUserId);
      }

      if (targetUser.likes.includes(currentUser._id)) {
        isMatch = true;
        message = "It's a match! 🎉";
        
        if (!currentUser.matches.includes(targetUserId)) {
          currentUser.matches.push(targetUserId);
        }
        if (!targetUser.matches.includes(currentUser._id)) {
          targetUser.matches.push(currentUser._id);
          await targetUser.save();
        }

        const match = new Match({
          users: [currentUser._id, targetUserId],
          matchedAt: new Date()
        });
        await match.save();
      } else {
        message = `You liked ${targetUser.profile.name}`;
      }
    } else if (action === 'pass') {
      if (!currentUser.passes.includes(targetUserId)) {
        currentUser.passes.push(targetUserId);
      }
      message = `You passed on ${targetUser.profile.name}`;
    }

    await currentUser.save();

    res.json({
      success: true,
      isMatch,
      message,
      remainingSwipes: currentUser.getRemainingSwipes ? currentUser.getRemainingSwipes() : 50,
      isPremium: isUserPremium,
      matchData: isMatch ? {
        matchId: targetUser._id,
        userName: targetUser.profile.name,
        userPhoto: targetUser.profile.photos?.[0]?.url || '/uploads/profiles/default-profile.jpg'
      } : null
    });

  } catch (error) {
    console.error('Swipe error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing swipe'
    });
  }
});

// =======================
// REWIND FUNCTIONALITY (PREMIUM FEATURE) - COMPLETELY FIXED
// =======================

// Rewind last swipe (Premium feature) - FIXED FOR ADMIN ACCESS
router.post('/rewind', auth, async (req, res) => {
  try {
    const { previousUserId } = req.body;
    const currentUser = await User.findById(req.userId);

    // FIXED: Enhanced premium check with admin override
    const userSubscription = currentUser.subscription || {};
    const subscriptionType = userSubscription.type || 'free';
    
    // Check if user is admin or super admin
    const isAdminUser = 
      currentUser.isAdmin || 
      currentUser.isSuperAdmin || 
      currentUser.role === 'admin' || 
      currentUser.role === 'superadmin' ||
      currentUser.email === 'admin@rizz.com' ||
      currentUser.email === 'superadmin@rizz.com';

    const isPremiumUser = subscriptionType !== 'free' || isAdminUser;

    console.log('Rewind access check:', {
      userId: currentUser._id,
      email: currentUser.email,
      isAdmin: isAdminUser,
      subscriptionType: subscriptionType,
      isPremium: isPremiumUser
    });

    // Check if user has premium subscription OR is admin
    if (!isPremiumUser) {
      return res.status(403).json({
        success: false,
        message: 'Rewind is a premium feature. Upgrade to access this feature.',
        feature: 'rewind',
        userSubscription: subscriptionType,
        isAdmin: isAdminUser
      });
    }

    // For admin users, give unlimited rewinds
    const rewindCredits = isAdminUser ? 999 : (userSubscription.rewindCredits || 0);
    
    // Check if user has any rewind credits left (only for non-admin users)
    if (!isAdminUser && rewindCredits <= 0) {
      return res.status(400).json({
        success: false,
        message: 'No rewind credits remaining'
      });
    }

    // Handle sample user rewinds
    if (previousUserId && previousUserId.startsWith('sample-')) {
      // For sample users, just return success (admin has unlimited)
      if (!isAdminUser && userSubscription.rewindCredits > 0) {
        currentUser.subscription.rewindCredits -= 1;
        await currentUser.save();
      }

      return res.json({
        success: true,
        message: 'Swipe undone successfully',
        remainingRewinds: isAdminUser ? 'unlimited' : (userSubscription.rewindCredits || 0),
        previousUserId: previousUserId,
        isAdmin: isAdminUser
      });
    }

    // Implement rewind logic for real users
    if (previousUserId) {
      // Remove from passes/likes arrays
      currentUser.passes = currentUser.passes.filter(id => id.toString() !== previousUserId);
      currentUser.likes = currentUser.likes.filter(id => id.toString() !== previousUserId);
      
      // Decrement rewind credits only for non-admin users
      if (!isAdminUser && userSubscription.rewindCredits > 0) {
        currentUser.subscription.rewindCredits -= 1;
      }
    }

    await currentUser.save();

    res.json({
      success: true,
      message: 'Swipe undone successfully',
      remainingRewinds: isAdminUser ? 'unlimited' : (userSubscription.rewindCredits || 0),
      previousUserId: previousUserId,
      isAdmin: isAdminUser
    });

  } catch (error) {
    console.error('Rewind error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing rewind'
    });
  }
});

// Get user's matches
router.get('/matches', auth, async (req, res) => {
  try {
    const currentUser = await User.findById(req.userId)
      .populate('matches', 'profile.name profile.age profile.photos profile.bio gender isOnline lastSeen');

    // For demo, include some sample matches
    const sampleMatches = sampleUsersData.slice(0, 3).map((user, index) => ({
      id: `sample-match-${index}`,
      user: {
        id: `sample-user-${index}`,
        name: user.name,
        age: user.age,
        photos: user.photos,
        isOnline: user.isOnline,
        lastSeen: new Date().toISOString()
      },
      matchedAt: new Date().toISOString(),
      lastMessage: "Say hello! 👋"
    }));

    const realMatches = currentUser.matches.map(user => ({
      id: user._id,
      user: {
        id: user._id,
        name: user.profile.name,
        age: user.profile.age,
        photos: user.profile.photos || [{ url: '/uploads/profiles/default-profile.jpg' }],
        isOnline: user.isOnline,
        lastSeen: user.lastSeen
      },
      matchedAt: new Date().toISOString(),
      lastMessage: "Say hello! 👋"
    }));

    const allMatches = [...sampleMatches, ...realMatches];

    res.json({
      success: true,
      matches: allMatches,
      count: allMatches.length
    });

  } catch (error) {
    console.error('Matches error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching matches'
    });
  }
});

// =======================
// UNMATCH FUNCTIONALITY
// =======================

// Unmatch with someone
router.post('/unmatch', auth, async (req, res) => {
  try {
    const { matchId } = req.body;
    
    // Handle sample matches (demo users)
    if (matchId.startsWith('sample-match-')) {
      return res.json({
        success: true,
        message: 'Successfully unmatched'
      });
    }

    // Find the match
    const match = await Match.findOne({
      _id: matchId,
      users: req.userId,
      isActive: true
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match not found'
      });
    }

    // Deactivate the match
    match.isActive = false;
    match.unmatchedAt = new Date();
    await match.save();

    // Remove from both users' matches arrays
    await User.updateMany(
      { _id: { $in: match.users } },
      { $pull: { matches: { $in: match.users } } }
    );

    res.json({
      success: true,
      message: 'Successfully unmatched'
    });

  } catch (error) {
    console.error('Unmatch error:', error);
    res.status(500).json({
      success: false,
      message: 'Error unmatching'
    });
  }
});

// =======================
// PROFILE PHOTOS
// =======================

// Upload profile photos
router.post('/upload-photos', auth, upload.array('photos', 7), async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    // Check if user would exceed 7 photo limit
    const currentPhotos = user.profile.photos || [];
    const newPhotos = req.files.map(file => ({
      url: `/uploads/profiles/${file.filename}`,
      filename: file.filename,
      size: file.size,
      isVerified: false,
      isPrimary: currentPhotos.length === 0 // Set as primary if first photo
    }));
    
    if (currentPhotos.length + newPhotos.length > 7) {
      // Delete uploaded files
      req.files.forEach(file => {
        fs.unlinkSync(file.path);
      });
      
      return res.status(400).json({
        success: false,
        message: 'Maximum 7 photos allowed per profile'
      });
    }

    // Add new photos
    user.profile.photos = [...currentPhotos, ...newPhotos];
    await user.save();

    res.json({
      success: true,
      message: 'Photos uploaded successfully',
      photos: user.profile.photos,
      count: user.profile.photos.length
    });

  } catch (error) {
    console.error('Upload error:', error);
    
    // Clean up uploaded files on error
    if (req.files) {
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error uploading photos: ' + error.message
    });
  }
});

// Delete profile photo
router.delete('/photos/:photoName', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const photoName = req.params.photoName;
    
    if (!user.profile?.photos) {
      return res.status(404).json({
        success: false,
        message: 'No photos found'
      });
    }

    const initialLength = user.profile.photos.length;
    user.profile.photos = user.profile.photos.filter(photo => !photo.url.includes(photoName));
    
    if (user.profile.photos.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    // Delete physical file
    const filePath = path.join(__dirname, '..', photoName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await user.save();

    res.json({
      success: true,
      message: 'Photo deleted successfully',
      photos: user.profile.photos
    });

  } catch (error) {
    console.error('Delete photo error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting photo: ' + error.message
    });
  }
});

// =======================
// USER SETTINGS
// =======================

// Get user settings
router.get('/settings', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    res.json({
      success: true,
      settings: {
        notifications: true,
        location: true,
        privateProfile: user.isIncognito || false,
        incognitoMode: user.isIncognito || false
      },
      isIncognito: user.isIncognito || false,
      subscription: user.subscription
    });
  } catch (error) {
    console.error('Settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching settings'
    });
  }
});

// Update user settings
router.put('/settings', auth, async (req, res) => {
  try {
    const { notifications, location, privateProfile, incognitoMode } = req.body;
    const user = await User.findById(req.userId);
    
    user.isIncognito = incognitoMode || false;
    
    await user.save();
    
    res.json({
      success: true,
      message: 'Settings updated successfully'
    });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating settings'
    });
  }
});

// =======================
// HALAL DATING FEATURES - FIXED
// =======================

// Get Halal dating profiles
router.get('/halal', auth, async (req, res) => {
  try {
    const currentUser = await User.findById(req.userId);
    
    // FIXED: Safe subscription check with admin override
    const userSubscription = currentUser.subscription || {};
    const subscriptionType = userSubscription.type || 'free';
    
    // Check if user is admin or has premium
    const isAdminUser = 
      currentUser.isAdmin || 
      currentUser.isSuperAdmin || 
      currentUser.role === 'admin' || 
      currentUser.role === 'superadmin';
    
    const hasHalalAccess = subscriptionType !== 'free' || isAdminUser;

    // Check if user has premium subscription for Halal features
    if (!hasHalalAccess) {
      return res.status(403).json({
        success: false,
        message: 'Halal Dating is a premium feature'
      });
    }

    // Return sample users with Halal profiles for demo
    const halalUsers = sampleUsersData.map((user, index) => ({
      id: `halal-sample-${index}`,
      name: user.name,
      age: user.age,
      photos: user.photos,
      halalProfile: {
        religiousLevel: ['Practicing', 'Revert', 'Cultural'][index % 3],
        prayerHabits: ['5 Times Daily', 'Most Prayers', 'Friday Only'][index % 3],
        marriageIntent: ['Serious Marriage', 'Getting to Know', 'Consider Marriage'][index % 3],
        polygynyAcceptance: ['Open to First Wife', 'Open to Second Wife', 'Not Interested'][index % 3]
      }
    }));

    res.json({
      success: true,
      users: halalUsers,
      accessInfo: {
        isAdmin: isAdminUser,
        subscriptionType: subscriptionType
      }
    });

  } catch (error) {
    console.error('Halal profiles error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching Halal profiles'
    });
  }
});

// Update Halal dating profile - FIXED
router.put('/halal-profile', auth, async (req, res) => {
  try {
    const currentUser = await User.findById(req.userId);
    
    // FIXED: Safe subscription check with admin override
    const userSubscription = currentUser.subscription || {};
    const subscriptionType = userSubscription.type || 'free';
    
    // Check if user is admin or has premium
    const isAdminUser = 
      currentUser.isAdmin || 
      currentUser.isSuperAdmin || 
      currentUser.role === 'admin' || 
      currentUser.role === 'superadmin';
    
    const hasHalalAccess = subscriptionType !== 'free' || isAdminUser;

    // Check if user has premium subscription
    if (!hasHalalAccess) {
      return res.status(403).json({
        success: false,
        message: 'Halal Dating is a premium feature'
      });
    }

    const halalProfile = req.body;
    
    // Update user's Halal profile (you might want to add this field to your User model)
    currentUser.halalProfile = halalProfile;
    await currentUser.save();

    res.json({
      success: true,
      message: 'Halal profile updated successfully',
      accessInfo: {
        isAdmin: isAdminUser,
        subscriptionType: subscriptionType
      }
    });

  } catch (error) {
    console.error('Update Halal profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating Halal profile'
    });
  }
});

// 404 handler for user routes
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `User API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

module.exports = router;
