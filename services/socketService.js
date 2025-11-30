const socketIo = require('socket.io');
const Message = require('../models/Message');
const User = require('../models/User');

let io;

const initializeSocket = (server) => {
  io = socketIo(server, {
    cors: {
      origin: "http://localhost:3001",
      methods: ["GET", "POST"]
    }
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Join user to their personal room
    socket.on('join-user', (userId) => {
      socket.join(`user-${userId}`);
      console.log(`User ${userId} joined their room`);
    });

    // Join chat room for a specific match
    socket.on('join-chat', (matchId) => {
      socket.join(`match-${matchId}`);
      console.log(`User joined chat for match ${matchId}`);
    });

    // Handle sending messages
    socket.on('send-message', async (data) => {
      try {
        const { matchId, senderId, content, type = 'text' } = data;

        // Save message to database
        const message = new Message({
          match: matchId,
          sender: senderId,
          content,
          type,
          delivered: true,
          deliveredAt: new Date()
        });

        await message.save();
        await message.populate('sender', 'profile.name profile.photos');

        // Get receiver ID (the other user in the match)
        const sender = await User.findById(senderId);
        const receiverId = sender.matches.find(match => match.toString() === matchId);

        // Emit to both users in the match
        io.to(`match-${matchId}`).emit('new-message', {
          id: message._id,
          content: message.content,
          type: message.type,
          sender: message.sender,
          createdAt: message.createdAt,
          isRead: false,
          delivered: true
        });

        // Send notification to receiver if they're not in the chat
        io.to(`user-${receiverId}`).emit('message-notification', {
          matchId,
          senderName: message.sender.profile.name,
          preview: content.length > 50 ? content.substring(0, 50) + '...' : content
        });

      } catch (error) {
        console.error('Socket message error:', error);
        socket.emit('message-error', {
          error: 'Failed to send message'
        });
      }
    });

    // Handle typing indicators
    socket.on('typing-start', (data) => {
      socket.to(`match-${data.matchId}`).emit('user-typing', {
        userId: data.userId,
        isTyping: true
      });
    });

    socket.on('typing-stop', (data) => {
      socket.to(`match-${data.matchId}`).emit('user-typing', {
        userId: data.userId,
        isTyping: false
      });
    });

    // Handle message read receipts
    socket.on('mark-messages-read', async (data) => {
      try {
        const { matchId, userId } = data;

        await Message.updateMany(
          {
            match: matchId,
            sender: { $ne: userId },
            isRead: false
          },
          {
            isRead: true,
            readAt: new Date()
          }
        );

        // Notify sender that their messages were read
        socket.to(`match-${matchId}`).emit('messages-read', {
          matchId,
          readerId: userId
        });

      } catch (error) {
        console.error('Read receipt error:', error);
      }
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });

  return io;
};

const getIo = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

module.exports = {
  initializeSocket,
  getIo
};
