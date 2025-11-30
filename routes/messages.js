const express = require('express');
const auth = require('../middleware/auth');
const Message = require('../models/Message');

const router = express.Router();

// This file can be used for additional message-related endpoints
// Main chat functionality is in chat.js

router.get('/test', auth, (req, res) => {
  res.json({
    success: true,
    message: 'Messages endpoint is working'
  });
});

module.exports = router;
