const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

// User Registration
router.post('/signup', async (req, res) => {
  try {
    const { email, phone, password, gender, name, age, bio, hobbies } = req.body;
    
    // Validation
    if (!email && !phone) {
      return res.status(400).json({ 
        success: false,
        message: 'Email or phone number is required' 
      });
    }
    
    if (!password || password.length < 6) {
      return res.status(400).json({ 
        success: false,
        message: 'Password must be at least 6 characters long' 
      });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { phone }]
    });
    
    if (existingUser) {
      return res.status(400).json({ 
        success: false,
        message: 'User with this email or phone already exists' 
      });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    
    // Create new user
    const user = new User({
      email: email || undefined,
      phone: phone || undefined,
      password: hashedPassword,
      passwordVersion: 2,
      gender,
      profile: { 
        name, 
        age,
        bio: bio || 'Ready to make new connections! 🌟',
        hobbies: hobbies || ['Travel', 'Music', 'Food'],
        location: {
          type: 'Point',
          coordinates: [36.8219, -1.2921]
        },
        country: 'Kenya'
      },
      preferences: {
        ageRange: { min: 18, max: 99 },
        maxDistance: 50,
        genderPreference: gender === 'male' ? 'female' : 'male'
      }
    });
    
    await user.save();
    
    // Create token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'fallback-secret-key',
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.profile.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        age: user.profile.age,
        subscription: 'free'
      }
    });
    
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration'
    });
  }
});

// User Login
router.post('/login', async (req, res) => {
  try {
    const { email, phone, password } = req.body;
    
    if (!email && !phone) {
      return res.status(400).json({
        success: false,
        message: 'Email or phone is required'
      });
    }
    
    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required'
      });
    }
    
    // Find user
    const user = await User.findOne({
      $or: [{ email }, { phone }]
    });
    
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email/phone or password'
      });
    }
    
    // Password checking
    let isPasswordValid = false;
    
    if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
      isPasswordValid = await bcrypt.compare(password, user.password);
    } else {
      isPasswordValid = (user.password === password);
      
      if (isPasswordValid) {
        user.password = await bcrypt.hash(password, 12);
        user.passwordVersion = 2;
        await user.save();
      }
    }
    
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email/phone or password'
      });
    }
    
    // Update online status
    user.isOnline = true;
    user.lastSeen = new Date();
    await user.save();
    
    // Create token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'fallback-secret-key',
      { expiresIn: '7d' }
    );
    
    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.profile.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        age: user.profile.age,
        photos: user.profile.photos || [],
        subscription: 'free',
        boostExpiresAt: user.boostExpiresAt
      }
    });
    
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

// Logout
router.post('/logout', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret-key');
        await User.findByIdAndUpdate(decoded.userId, { 
          isOnline: false,
          lastSeen: new Date()
        });
      } catch (error) {
        // Silent fail for invalid tokens
      }
    }
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
    
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during logout'
    });
  }
});

// Verify token
router.get('/verify', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret-key');
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.profile.name,
        email: user.email,
        gender: user.gender,
        subscription: 'free'
      }
    });
    
  } catch (error) {
    console.error('Token verify error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
});

module.exports = router;
