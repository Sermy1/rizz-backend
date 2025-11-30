const express = require('express');
const auth = require('../middleware/auth');
const Event = require('../models/Event');
const User = require('../models/User');
const router = express.Router();

// Get all virtual events
router.get('/virtual', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const isPremium = user.subscription?.type !== 'free';

    // Return demo events with string IDs to avoid ObjectId casting issues
    const demoEvents = [
      {
        id: '1',
        title: 'Speed Dating Night',
        description: '5-minute virtual dates with amazing people. Quick connections and fun conversations!',
        date: 'Today, 8:00 PM',
        participants: 24,
        maxParticipants: 30,
        host: { profile: { name: 'RiZZ Team' } },
        price: isPremium ? 'FREE' : 'PREMIUM',
        tags: ['Speed Dating', 'Social', 'Quick Connections'],
        locked: !isPremium,
        duration: '2 hours'
      },
      {
        id: '2',
        title: 'Cooking Class & Chat',
        description: 'Learn to cook delicious meals while meeting new people. Perfect for food lovers!',
        date: 'Tomorrow, 7:00 PM',
        participants: 18,
        maxParticipants: 25,
        host: { profile: { name: 'Chef Maria' } },
        price: isPremium ? 'FREE' : 'PREMIUM', 
        tags: ['Cooking', 'Fun', 'Food Lovers'],
        locked: !isPremium,
        duration: '1.5 hours'
      },
      {
        id: '3',
        title: 'Virtual Game Night',
        description: 'Play exciting games and break the ice with fun challenges and trivia!',
        date: 'Friday, 9:00 PM',
        participants: 32,
        maxParticipants: 40,
        host: { profile: { name: 'Game Masters' } },
        price: isPremium ? 'FREE' : 'PREMIUM',
        tags: ['Games', 'Entertainment', 'Trivia'],
        locked: !isPremium,
        duration: '2.5 hours'
      },
      {
        id: '4',
        title: 'Music Trivia Dating',
        description: 'Test your music knowledge while dating. Perfect for music enthusiasts!',
        date: 'Saturday, 8:30 PM',
        participants: 28,
        maxParticipants: 35,
        host: { profile: { name: 'DJ Alex' } },
        price: isPremium ? 'FREE' : 'PREMIUM',
        tags: ['Music', 'Trivia', 'Entertainment'],
        locked: !isPremium,
        duration: '2 hours'
      }
    ];

    res.json({
      success: true,
      events: demoEvents,
      message: `Found ${demoEvents.length} virtual events`
    });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching events'
    });
  }
});

// Join virtual event - FIXED ObjectId casting issue
router.post('/:eventId/join', auth, async (req, res) => {
  try {
    const eventId = req.params.eventId;
    const user = await User.findById(req.userId);
    
    // Handle demo events (string IDs) - don't try to cast to ObjectId
    if (!eventId.match(/^[0-9a-fA-F]{24}$/)) {
      // This is a demo event with string ID
      const demoEvent = {
        id: '1',
        title: 'Speed Dating Night',
        description: '5-minute virtual dates with amazing people',
        date: 'Today, 8:00 PM',
        participants: 24,
        maxParticipants: 30,
        host: 'RiZZ Team',
        price: 'FREE',
        tags: ['Speed Dating', 'Social'],
        locked: false
      };

      // Simulate premium check for demo events
      if (eventId === '2' || eventId === '4') {
        if (user.subscription?.type === 'free') {
          return res.status(403).json({
            success: false,
            error: 'PREMIUM_REQUIRED',
            message: 'This event requires a premium subscription. Upgrade to join.',
            feature: 'premium_events'
          });
        }
      }

      return res.json({
        success: true,
        message: '🎉 Successfully joined the event!',
        event: {
          id: eventId,
          title: demoEvent.title,
          date: new Date().toLocaleString(),
          participants: Math.floor(Math.random() * 20) + 10,
          meetingLink: 'https://meet.rizz-eastafrica.com/event-' + eventId,
          instructions: [
            'Test your audio and video before joining',
            'Have a stable internet connection',
            'Be ready to have fun and meet new people!'
          ]
        }
      });
    }

    // Only try to find real events if it's a valid ObjectId
    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if event is premium and user has access
    if (event.isPremium && user.subscription?.type === 'free') {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_REQUIRED',
        message: 'This is a premium event. Upgrade to join.',
        feature: 'premium_events'
      });
    }

    // Check if event is full
    if (event.participants.length >= event.maxParticipants) {
      return res.status(400).json({
        success: false,
        message: 'Event is full'
      });
    }

    // Check if user already joined
    if (event.participants.some(p => p.user.toString() === req.userId)) {
      return res.status(400).json({
        success: false,
        message: 'Already joined this event'
      });
    }

    // Add user to participants
    event.participants.push({
      user: req.userId,
      joinedAt: new Date()
    });

    await event.save();

    res.json({
      success: true,
      message: 'Successfully joined the event! 🎉',
      event: {
        id: event._id,
        title: event.title,
        startTime: event.startTime,
        meetingLink: event.meetingLink || `https://meet.rizz-eastafrica.com/event-${event._id}`
      }
    });
  } catch (error) {
    console.error('Join event error:', error);
    
    // Enhanced error handling with specific messages
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid event ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error joining event: ' + error.message
    });
  }
});

// Create virtual event (Admin/Host only)
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, startTime, duration, maxParticipants, price, tags, isPremium } = req.body;
    const user = await User.findById(req.userId);

    // Check if user can create events (premium or admin)
    if (user.subscription?.type === 'free' && !user.isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'PREMIUM_REQUIRED',
        message: 'Premium subscription required to create events',
        feature: 'event_creation'
      });
    }

    const event = new Event({
      title,
      description,
      type: 'virtual',
      host: req.userId,
      startTime: new Date(startTime),
      duration: duration || 60, // default 60 minutes
      maxParticipants: maxParticipants || 30,
      price: price || 'free',
      tags: tags || [],
      isPremium: isPremium || false,
      participants: [{
        user: req.userId,
        joinedAt: new Date()
      }]
    });

    await event.save();
    await event.populate('host', 'profile.name profile.photos');

    res.status(201).json({
      success: true,
      message: 'Event created successfully 🎉',
      event: {
        id: event._id,
        title: event.title,
        description: event.description,
        startTime: event.startTime,
        host: event.host,
        maxParticipants: event.maxParticipants,
        price: event.price,
        tags: event.tags
      }
    });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating event: ' + error.message
    });
  }
});

// Get event details
router.get('/:eventId', auth, async (req, res) => {
  try {
    const eventId = req.params.eventId;
    
    // Handle demo events (string IDs)
    if (!eventId.match(/^[0-9a-fA-F]{24}$/)) {
      // Return demo event data for string IDs
      const demoEvents = {
        '1': {
          id: '1',
          title: 'Speed Dating Night',
          description: '5-minute virtual dates with amazing people. Quick connections and fun conversations!',
          type: 'virtual',
          startTime: new Date(),
          duration: 120,
          host: { 
            profile: { 
              name: 'RiZZ Team', 
              bio: 'Professional dating hosts creating amazing experiences',
              photos: [{ url: 'https://images.unsplash.com/photo-1560250056-07ba64664864?w=150&h=150&fit=crop' }]
            } 
          },
          participants: Array.from({ length: 24 }, (_, i) => ({
            user: {
              profile: {
                name: `User${i + 1}`,
                age: 22 + (i % 10),
                photos: [{ url: `https://i.pravatar.cc/150?img=${i + 1}` }]
              }
            }
          })),
          maxParticipants: 30,
          price: 'FREE',
          tags: ['Speed Dating', 'Social', 'Quick Connections'],
          isPremium: false,
          hasJoined: true
        },
        '2': {
          id: '2',
          title: 'Cooking Class & Chat',
          description: 'Learn to cook delicious meals while meeting new people. Perfect for food lovers!',
          type: 'virtual',
          startTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
          duration: 90,
          host: { 
            profile: { 
              name: 'Chef Maria', 
              bio: 'Professional chef with 10+ years experience',
              photos: [{ url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=150&h=150&fit=crop' }]
            } 
          },
          participants: Array.from({ length: 18 }, (_, i) => ({
            user: {
              profile: {
                name: `Foodie${i + 1}`,
                age: 25 + (i % 8),
                photos: [{ url: `https://i.pravatar.cc/150?img=${i + 10}` }]
              }
            }
          })),
          maxParticipants: 25,
          price: 'PREMIUM',
          tags: ['Cooking', 'Fun', 'Food Lovers'],
          isPremium: true,
          hasJoined: false
        }
      };

      const demoEvent = demoEvents[eventId];
      if (!demoEvent) {
        return res.status(404).json({
          success: false,
          message: 'Demo event not found'
        });
      }

      return res.json({
        success: true,
        event: demoEvent
      });
    }

    // Only try to find real events if it's a valid ObjectId
    const event = await Event.findById(eventId)
      .populate('host', 'profile.name profile.photos profile.bio')
      .populate('participants.user', 'profile.name profile.photos profile.age');

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.json({
      success: true,
      event: {
        id: event._id,
        title: event.title,
        description: event.description,
        type: event.type,
        startTime: event.startTime,
        duration: event.duration,
        host: event.host,
        participants: event.participants,
        maxParticipants: event.maxParticipants,
        price: event.price,
        tags: event.tags,
        isPremium: event.isPremium,
        hasJoined: event.participants.some(p => p.user._id.toString() === req.userId)
      }
    });
  } catch (error) {
    console.error('Get event details error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching event details: ' + error.message
    });
  }
});

// Get user's joined events
router.get('/user/joined', auth, async (req, res) => {
  try {
    const events = await Event.find({
      'participants.user': req.userId,
      startTime: { $gte: new Date() },
      isActive: true
    })
    .populate('host', 'profile.name profile.photos')
    .sort({ startTime: 1 });

    res.json({
      success: true,
      events: events.map(event => ({
        id: event._id,
        title: event.title,
        description: event.description,
        startTime: event.startTime,
        duration: event.duration,
        host: event.host,
        participants: event.participants.length,
        maxParticipants: event.maxParticipants
      })),
      count: events.length
    });
  } catch (error) {
    console.error('Get user events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user events'
    });
  }
});

module.exports = router;
