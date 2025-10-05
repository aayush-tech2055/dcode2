const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Chat = require('../models/Chat');
const Mentorship = require('../models/Mentorship');

const socketHandlers = (io) => {
  // Middleware to authenticate socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-password');
      
      if (!user || user.status !== 'active') {
        return next(new Error('Authentication error: Invalid user'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User ${socket.user.username} connected with socket ${socket.id}`);

    // Join user to their personal room for notifications
    socket.join(`user_${socket.userId}`);

    // Handle joining mentorship chat rooms
    socket.on('join_mentorship', async (mentorshipId) => {
      try {
        // Verify user is part of this mentorship
        const mentorship = await Mentorship.findById(mentorshipId);
        if (!mentorship) {
          socket.emit('error', { message: 'Mentorship not found' });
          return;
        }

        const isParticipant = mentorship.mentor.toString() === socket.userId ||
                            mentorship.mentee.toString() === socket.userId;

        if (!isParticipant) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        // Join the mentorship chat room
        socket.join(`mentorship_${mentorshipId}`);
        
        // Mark messages as read
        const chat = await Chat.findOne({ mentorship: mentorshipId });
        if (chat) {
          await chat.markAsRead(socket.userId);
        }

        socket.emit('joined_mentorship', { mentorshipId });
        console.log(`User ${socket.user.username} joined mentorship ${mentorshipId}`);
      } catch (error) {
        console.error('Join mentorship error:', error);
        socket.emit('error', { message: 'Failed to join mentorship' });
      }
    });

    // Handle leaving mentorship chat rooms
    socket.on('leave_mentorship', (mentorshipId) => {
      socket.leave(`mentorship_${mentorshipId}`);
      socket.emit('left_mentorship', { mentorshipId });
      console.log(`User ${socket.user.username} left mentorship ${mentorshipId}`);
    });

    // Handle sending messages
    socket.on('send_message', async (data) => {
      try {
        const { mentorshipId, content, type = 'text', replyTo } = data;

        if (!content || !mentorshipId) {
          socket.emit('error', { message: 'Message content and mentorship ID required' });
          return;
        }

        // Verify user is part of this mentorship
        const mentorship = await Mentorship.findById(mentorshipId);
        if (!mentorship) {
          socket.emit('error', { message: 'Mentorship not found' });
          return;
        }

        const isParticipant = mentorship.mentor.toString() === socket.userId ||
                            mentorship.mentee.toString() === socket.userId;

        if (!isParticipant) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        // Get or create chat
        let chat = await Chat.findOne({ mentorship: mentorshipId });
        if (!chat) {
          chat = new Chat({
            mentorship: mentorshipId,
            participants: [
              { user: mentorship.mentor, role: 'mentor' },
              { user: mentorship.mentee, role: 'mentee' }
            ]
          });
          await chat.save();
        }

        // Add message
        const messageData = {
          sender: socket.userId,
          content: content.trim(),
          type,
          replyTo
        };

        await chat.addMessage(messageData);

        // Get the created message with populated sender
        const message = chat.messages[chat.messages.length - 1];
        await message.populate('sender', 'firstName lastName username avatar');

        // Broadcast message to all participants in the mentorship
        io.to(`mentorship_${mentorshipId}`).emit('new_message', {
          message,
          mentorshipId
        });

        console.log(`Message sent in mentorship ${mentorshipId} by ${socket.user.username}`);
      } catch (error) {
        console.error('Send message error:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (data) => {
      const { mentorshipId } = data;
      socket.to(`mentorship_${mentorshipId}`).emit('user_typing', {
        userId: socket.userId,
        username: socket.user.username,
        mentorshipId
      });
    });

    socket.on('typing_stop', (data) => {
      const { mentorshipId } = data;
      socket.to(`mentorship_${mentorshipId}`).emit('user_stopped_typing', {
        userId: socket.userId,
        mentorshipId
      });
    });

    // Handle message reactions
    socket.on('react_to_message', async (data) => {
      try {
        const { mentorshipId, messageId, reaction } = data;

        // Verify user is part of this mentorship
        const mentorship = await Mentorship.findById(mentorshipId);
        if (!mentorship) {
          socket.emit('error', { message: 'Mentorship not found' });
          return;
        }

        const isParticipant = mentorship.mentor.toString() === socket.userId ||
                            mentorship.mentee.toString() === socket.userId;

        if (!isParticipant) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        const chat = await Chat.findOne({ mentorship: mentorshipId });
        if (!chat) {
          socket.emit('error', { message: 'Chat not found' });
          return;
        }

        const message = chat.messages.id(messageId);
        if (!message) {
          socket.emit('error', { message: 'Message not found' });
          return;
        }

        // Add or update reaction
        if (!message.reactions) {
          message.reactions = [];
        }

        const existingReaction = message.reactions.find(r => r.user.toString() === socket.userId);
        if (existingReaction) {
          existingReaction.reaction = reaction;
        } else {
          message.reactions.push({
            user: socket.userId,
            reaction,
            createdAt: new Date()
          });
        }

        await chat.save();

        // Broadcast reaction to all participants
        io.to(`mentorship_${mentorshipId}`).emit('message_reaction', {
          messageId,
          reactions: message.reactions,
          mentorshipId
        });
      } catch (error) {
        console.error('React to message error:', error);
        socket.emit('error', { message: 'Failed to react to message' });
      }
    });

    // Handle file sharing
    socket.on('file_shared', async (data) => {
      try {
        const { mentorshipId, filename, originalName, mimeType, size, url } = data;

        // Verify user is part of this mentorship
        const mentorship = await Mentorship.findById(mentorshipId);
        if (!mentorship) {
          socket.emit('error', { message: 'Mentorship not found' });
          return;
        }

        const isParticipant = mentorship.mentor.toString() === socket.userId ||
                            mentorship.mentee.toString() === socket.userId;

        if (!isParticipant) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        const chat = await Chat.findOne({ mentorship: mentorshipId });
        if (!chat) {
          socket.emit('error', { message: 'Chat not found' });
          return;
        }

        // Add file message
        const attachment = {
          filename,
          originalName,
          mimeType,
          size,
          url
        };

        await chat.addMessage({
          sender: socket.userId,
          content: `Shared file: ${originalName}`,
          type: mimeType.startsWith('image/') ? 'image' : 'file',
          attachments: [attachment]
        });

        const message = chat.messages[chat.messages.length - 1];
        await message.populate('sender', 'firstName lastName username avatar');

        // Broadcast file message to all participants
        io.to(`mentorship_${mentorshipId}`).emit('new_message', {
          message,
          mentorshipId
        });

        console.log(`File shared in mentorship ${mentorshipId} by ${socket.user.username}`);
      } catch (error) {
        console.error('File share error:', error);
        socket.emit('error', { message: 'Failed to share file' });
      }
    });

    // Handle online status
    socket.on('update_status', (status) => {
      socket.userStatus = status;
      socket.broadcast.emit('user_status_changed', {
        userId: socket.userId,
        username: socket.user.username,
        status
      });
    });

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      console.log(`User ${socket.user.username} disconnected: ${reason}`);
      
      // Notify other users about offline status
      socket.broadcast.emit('user_status_changed', {
        userId: socket.userId,
        username: socket.user.username,
        status: 'offline'
      });
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error(`Socket error for user ${socket.user.username}:`, error);
    });
  });

  // Broadcast system notifications
  const broadcastNotification = (userId, notification) => {
    io.to(`user_${userId}`).emit('notification', notification);
  };

  // Broadcast mentorship updates
  const broadcastMentorshipUpdate = (mentorshipId, update) => {
    io.to(`mentorship_${mentorshipId}`).emit('mentorship_update', update);
  };

  return {
    broadcastNotification,
    broadcastMentorshipUpdate
  };
};

module.exports = socketHandlers;
