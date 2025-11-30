const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
require('dotenv').config();

// Import ALL routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const matchRoutes = require('./routes/matches');
const messageRoutes = require('./routes/messages');
const chatRoutes = require('./routes/chat');
const paymentRoutes = require('./routes/payments');
const adminRoutes = require('./routes/admin');
const streamRoutes = require('./routes/streams');
const premiumRoutes = require('./routes/premium');
const groupRoutes = require('./routes/groups');
const eventRoutes = require('./routes/events');
const halalRoutes = require('./routes/halal'); // ADDED: Halal routes

// Import premium middleware with GOD MODE
const { attachPremiumInfo } = require('./middleware/premiumCheck'); // ADDED: Premium system with ADMIN GOD MODE

// Database connection
require('./config/database');

const app = express();

// =======================
// SECURITY MIDDLEWARE
// =======================

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false
}));

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: {
    success: false,
    error: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests from this IP, please try again later.'
  }
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: {
    success: false,
    error: 'AUTH_RATE_LIMIT',
    message: 'Too many authentication attempts, please try again later.'
  }
});
app.use('/api/auth/', authLimiter);

// =======================
// PERFORMANCE & LOGGING
// =======================

app.use(compression());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// =======================
// APPLICATION MIDDLEWARE
// =======================

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// =======================
// PREMIUM MIDDLEWARE WITH GOD MODE
// =======================
app.use(attachPremiumInfo); // ADDED: Adds premium info to all requests + ADMIN GOD MODE

// File uploads directory check
const fs = require('fs');
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// =======================
// ALL ROUTES - COMPLETE LIST
// =======================

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/streams', streamRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/halal', halalRoutes); // ADDED: Halal routes

// =======================
// HEALTH & MONITORING
// =======================

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '✅ RiZZ EastAfrica Backend is running',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    features: ['Authentication', 'User Management', 'Matches', 'Messages', 'Chat', 'Live Streaming', 'Groups', 'Events', 'Payments', 'Admin', 'Halal Dating'],
    adminGodMode: 'ACTIVE 🚀' // NEW: Show God Mode status
  });
});

app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: '🚀 RiZZ EastAfrica Backend is fully operational!',
    database: 'MongoDB connected',
    services: ['Authentication', 'User Management', 'Matches', 'Messages', 'Chat', 'Live Streaming', 'Group Chats', 'Virtual Events', 'Payments', 'Admin Panel', 'Halal Dating'],
    adminFeatures: 'GOD MODE ACTIVATED 👑', // NEW: Admin God Mode confirmation
    timestamp: new Date().toISOString()
  });
});

// =======================
// ADMIN GOD MODE STATUS
// =======================

app.get('/api/admin/status', (req, res) => {
  res.json({
    success: true,
    message: '🔧 System Status Check',
    adminGodMode: {
      status: 'ACTIVE 🚀',
      description: 'Admin users automatically receive Platinum subscription features',
      features: [
        'Full LiveStream access without subscription',
        'Unlimited swipes and matches',
        'Group creation and management',
        'Video calls and premium messaging',
        'All premium features unlocked'
      ],
      middleware: 'premiumCheck.js with GOD MODE logic',
      timestamp: new Date().toISOString()
    }
  });
});

// =======================
// ERROR HANDLING
// =======================

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'ENDPOINT_NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('Global Error Handler:', error);
  
  // Mongoose validation error
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'VALIDATION_ERROR',
      message: Object.values(error.errors).map(e => e.message).join(', '),
      timestamp: new Date().toISOString()
    });
  }
  
  // Mongoose duplicate key error
  if (error.code === 11000) {
    return res.status(400).json({
      success: false,
      error: 'DUPLICATE_ENTRY',
      message: 'A user with this email or phone already exists',
      timestamp: new Date().toISOString()
    });
  }
  
  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: 'INVALID_TOKEN',
      message: 'Invalid authentication token',
      timestamp: new Date().toISOString()
    });
  }
  
  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: 'TOKEN_EXPIRED',
      message: 'Authentication token has expired',
      timestamp: new Date().toISOString()
    });
  }
  
  // Default error response
  res.status(error.status || 500).json({
    success: false,
    error: 'SERVER_ERROR',
    message: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message,
    timestamp: new Date().toISOString(),
    ...(process.env.NODE_ENV !== 'production' && { stack: error.stack })
  });
});

module.exports = app;
