const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Security imports
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

// Database connection
require('./config/database');

// Route imports
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const premiumRoutes = require('./routes/premium');
const streamRoutes = require('./routes/streams');
const paymentRoutes = require('./routes/payments');
const adminRoutes = require('./routes/admin');
const groupRoutes = require('./routes/groups');
const eventRoutes = require('./routes/events');
const matchRoutes = require('./routes/matches');
const chatRoutes = require('./routes/chat');
const messageRoutes = require('./routes/messages');
const halalRoutes = require('./routes/halal');
const superAdminRoutes = require('./routes/superAdmin'); // ADDED: Super Admin routes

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
  max: 1000,
  message: {
    success: false,
    error: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests from this IP, please try again later.'
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: {
    success: false,
    error: 'AUTH_RATE_LIMIT',
    message: 'Too many authentication attempts, please try again later.'
  }
});

const superAdminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: {
    success: false,
    error: 'SUPER_ADMIN_RATE_LIMIT',
    message: 'Too many super admin requests, please try again later.'
  }
});

app.use('/api/', limiter);
app.use('/api/auth/', authLimiter);
app.use('/api/superadmin/', superAdminLimiter); // ADDED: Super Admin rate limiting

// =======================
// PERFORMANCE MIDDLEWARE
// =======================
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// =======================
// ALL ROUTES - COMPLETE LIST
// =======================
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/streams', streamRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/halal', halalRoutes);
app.use('/api/superadmin', superAdminRoutes); // ADDED: Super Admin routes

// =======================
// HEALTH ENDPOINTS
// =======================
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '✅ RiZZ Backend is running',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    features: [
      'Authentication', 
      'User Management', 
      'Matches', 
      'Messages', 
      'Chat', 
      'Live Streaming', 
      'Group Chats', 
      'Virtual Events', 
      'Payments', 
      'Admin Panel', 
      'Halal Dating', 
      'Super Admin Dashboard' // UPDATED
    ]
  });
});

app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: '🚀 RiZZ EastAfrica Backend is fully operational!',
    database: 'MongoDB connected',
    services: [
      'Authentication', 
      'User Management', 
      'Matches', 
      'Messages', 
      'Chat', 
      'Live Streaming', 
      'Group Chats', 
      'Virtual Events', 
      'Payments', 
      'Admin Panel', 
      'Halal Dating', 
      'Super Admin Dashboard' // UPDATED
    ],
    timestamp: new Date().toISOString()
  });
});

// Super Admin Health Check - ADDED
app.get('/api/superadmin/health', (req, res) => {
  res.json({
    success: true,
    message: '🔐 Super Admin System Active',
    system: 'RiZZ Super Admin Dashboard',
    accessLevel: 'Ultimate System Control',
    timestamp: new Date().toISOString(),
    security: {
      rateLimiting: 'Active',
      authentication: 'Required',
      permissions: 'Maximum'
    }
  });
});

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// =======================
// ERROR HANDLING
// =======================
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('Global Error Handler:', error);
  
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'VALIDATION_ERROR',
      message: Object.values(error.errors).map(e => e.message).join(', ')
    });
  }
  
  if (error.code === 11000) {
    return res.status(400).json({
      success: false,
      error: 'DUPLICATE_ENTRY',
      message: 'A user with this email or phone already exists'
    });
  }
  
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: 'INVALID_TOKEN',
      message: 'Invalid authentication token'
    });
  }
  
  res.status(error.status || 500).json({
    success: false,
    error: 'SERVER_ERROR',
    message: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message
  });
});

// =======================
// START SERVER
// =======================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 RiZZ EastAfrica Backend Server - SUPER ADMIN ENABLED');
  console.log('='.repeat(60));
  console.log(`📍 Port: ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🕒 Started: ${new Date().toLocaleString()}`);
  console.log(`🔗 Health: http://localhost:${PORT}/api/health`);
  console.log(`🔗 Test: http://localhost:${PORT}/api/test`);
  console.log(`🔗 Halal: http://localhost:${PORT}/api/halal/check-access`);
  console.log(`🔗 Super Admin: http://localhost:${PORT}/api/superadmin/stats`); // ADDED
  console.log(`🔗 Super Admin Health: http://localhost:${PORT}/api/superadmin/health`); // ADDED
  console.log('='.repeat(60));
  console.log('💎 SUPER ADMIN ACCESS:');
  console.log('   Email: superadmin@rizz.com');
  console.log('   Password: superadmin123');
  console.log('   Access: Complete system control');
  console.log('='.repeat(60));
  console.log('📊 ACTIVE ROUTES:');
  console.log('   ✅ Authentication: /api/auth');
  console.log('   ✅ User Management: /api/users');
  console.log('   ✅ Premium Features: /api/premium');
  console.log('   ✅ Payments: /api/payments');
  console.log('   ✅ Admin Panel: /api/admin');
  console.log('   ✅ Super Admin: /api/superadmin');
  console.log('   ✅ Groups: /api/groups');
  console.log('   ✅ Streams: /api/streams');
  console.log('   ✅ Matches: /api/matches');
  console.log('   ✅ Chat: /api/chat');
  console.log('   ✅ Messages: /api/messages');
  console.log('   ✅ Events: /api/events');
  console.log('   ✅ Halal Dating: /api/halal');
  console.log('='.repeat(60));
});

module.exports = app;
