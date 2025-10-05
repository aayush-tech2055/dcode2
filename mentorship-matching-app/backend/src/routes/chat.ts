import { Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { Message } from '@/models/Message';
import { Mentorship } from '@/models/Mentorship';
import { io } from '../server';
import mongoose from 'mongoose';

const router = Router();

// GET /api/chat/conversations - Get user's chat conversations
router.get('/conversations', authenticate, async (req, res) => {
  try {
    const user = req.user!;

    // Get all active mentorships for this user
    const mentorships = await Mentorship.find({
      $or: [
        { mentor: user._id },
        { mentee: user._id }
      ],
      status: 'active'
    })
    .populate('mentor', 'username displayName avatar lastActive')
    .populate('mentee', 'username displayName avatar lastActive')
    .sort({ updatedAt: -1 });

    // Get latest message and unread count for each conversation
    const conversations = await Promise.all(
      mentorships.map(async (mentorship) => {
        // Get latest message
        const latestMessage = await Message.findOne({
          mentorship: mentorship._id
        })
        .populate('sender', 'username displayName')
        .sort({ createdAt: -1 });

        // Get unread message count for this user
        const unreadCount = await Message.countDocuments({
          mentorship: mentorship._id,
          receiver: user._id,
          isRead: false
        });

        // Determine the other participant
        const otherParticipant = mentorship.mentor._id.toString() === user._id.toString() 
          ? mentorship.mentee 
          : mentorship.mentor;

        return {
          mentorshipId: mentorship._id,
          mentorship,
          otherParticipant,
          latestMessage,
          unreadCount,
          updatedAt: mentorship.updatedAt
        };
      })
    );

    res.json({
      success: true,
      data: {
        conversations,
        total: conversations.length
      }
    });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get conversations' }
    });
  }
});

// GET /api/chat/messages/:mentorshipId - Get messages for a mentorship
router.get('/messages/:mentorshipId', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { mentorshipId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    if (!mongoose.Types.ObjectId.isValid(mentorshipId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    // Verify user is part of this mentorship
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship || !mentorship.isParticipant(user._id.toString())) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100); // Max 100 messages per request
    const skip = (pageNum - 1) * limitNum;

    // Get messages with pagination (newest first, then reverse for chronological order)
    const messages = await Message.find({
      mentorship: mentorshipId
    })
    .populate('sender', 'username displayName avatar')
    .populate('replyTo', 'content sender type')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);

    // Reverse to get chronological order (oldest first)
    messages.reverse();

    // Mark messages as read for the current user
    await Message.updateMany(
      {
        mentorship: mentorshipId,
        receiver: user._id,
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    const total = await Message.countDocuments({ mentorship: mentorshipId });

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
          hasMore: skip + messages.length < total
        },
        mentorshipId
      }
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get messages' }
    });
  }
});

// POST /api/chat/messages - Send a new message
router.post('/messages', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { mentorshipId, content, type = 'text', replyTo, codeMetadata, attachments } = req.body;

    // Validation
    if (!mentorshipId || !content) {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentorship ID and content are required' }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(mentorshipId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    // Verify mentorship exists and user is participant
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship || !mentorship.isParticipant(user._id.toString())) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    if (mentorship.status !== 'active') {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentorship is not active' }
      });
    }

    // Determine receiver (the other participant)
    const receiverId = mentorship.getOtherParticipant(user._id.toString());
    if (!receiverId) {
      return res.status(500).json({
        success: false,
        error: { message: 'Could not determine message receiver' }
      });
    }

    // Validate reply-to message if provided
    if (replyTo && !mongoose.Types.ObjectId.isValid(replyTo)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid reply-to message ID' }
      });
    }

    // Create message
    const messageData: any = {
      mentorship: mentorshipId,
      sender: user._id,
      receiver: receiverId,
      content: content.trim(),
      type
    };

    if (replyTo) messageData.replyTo = replyTo;
    if (type === 'code' && codeMetadata) messageData.codeMetadata = codeMetadata;
    if (attachments && attachments.length > 0) messageData.attachments = attachments;

    const message = new Message(messageData);
    await message.save();
    await message.populate([
      { path: 'sender', select: 'username displayName avatar' },
      { path: 'receiver', select: 'username displayName avatar' },
      { path: 'replyTo', select: 'content sender type' }
    ]);

    // Update mentorship's last activity
    mentorship.updatedAt = new Date();
    await mentorship.save();

    // Emit real-time message to the mentorship room
    io.to(`mentorship:${mentorshipId}`).emit('new-message', {
      message,
      mentorshipId
    });

    // Emit notification to receiver's personal room
    io.to(`user:${receiverId}`).emit('new-notification', {
      type: 'new_message',
      message: 'You have a new message',
      data: {
        mentorshipId,
        senderName: user.displayName,
        preview: content.length > 100 ? content.substring(0, 100) + '...' : content
      }
    });

    res.status(201).json({
      success: true,
      data: { message },
      message: 'Message sent successfully'
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to send message' }
    });
  }
});

// PUT /api/chat/messages/:messageId - Edit a message
router.put('/messages/:messageId', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { messageId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        error: { message: 'Content is required' }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid message ID' }
      });
    }

    const message = await Message.findById(messageId)
      .populate('sender', 'username displayName avatar');

    if (!message) {
      return res.status(404).json({
        success: false,
        error: { message: 'Message not found' }
      });
    }

    // Check if user can edit this message
    if (!message.canEdit(user._id.toString())) {
      return res.status(403).json({
        success: false,
        error: { message: 'Cannot edit this message' }
      });
    }

    // Update message
    message.content = content.trim();
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    // Emit real-time update
    io.to(`mentorship:${message.mentorship}`).emit('message-edited', {
      messageId: message._id,
      content: message.content,
      editedAt: message.editedAt
    });

    res.json({
      success: true,
      data: { message },
      message: 'Message edited successfully'
    });
  } catch (error) {
    console.error('Edit message error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to edit message' }
    });
  }
});

// DELETE /api/chat/messages/:messageId - Delete a message
router.delete('/messages/:messageId', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid message ID' }
      });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        error: { message: 'Message not found' }
      });
    }

    // Only sender can delete, and only within 1 hour
    const oneHour = 60 * 60 * 1000;
    const timeDiff = Date.now() - message.createdAt.getTime();
    
    if (message.sender.toString() !== user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: { message: 'Only the sender can delete this message' }
      });
    }

    if (timeDiff > oneHour) {
      return res.status(400).json({
        success: false,
        error: { message: 'Message can only be deleted within 1 hour' }
      });
    }

    // Soft delete - replace content with deletion message
    message.content = '[Message deleted]';
    message.type = 'system';
    message.systemData = {
      action: 'message_deleted',
      metadata: { deletedBy: user._id, deletedAt: new Date() }
    };
    await message.save();

    // Emit real-time update
    io.to(`mentorship:${message.mentorship}`).emit('message-deleted', {
      messageId: message._id
    });

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to delete message' }
    });
  }
});

// POST /api/chat/typing - Handle typing indicators
router.post('/typing', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { mentorshipId, isTyping } = req.body;

    if (!mentorshipId) {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentorship ID is required' }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(mentorshipId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    // Verify user is part of mentorship
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship || !mentorship.isParticipant(user._id.toString())) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    // Emit typing status to mentorship room
    io.to(`mentorship:${mentorshipId}`).emit('user-typing', {
      userId: user._id,
      username: user.displayName,
      isTyping: Boolean(isTyping)
    });

    res.json({
      success: true,
      message: 'Typing status updated'
    });
  } catch (error) {
    console.error('Typing indicator error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to update typing status' }
    });
  }
});

// GET /api/chat/unread-count - Get total unread message count
router.get('/unread-count', authenticate, async (req, res) => {
  try {
    const user = req.user!;

    const unreadCount = await Message.countDocuments({
      receiver: user._id,
      isRead: false
    });

    res.json({
      success: true,
      data: { unreadCount }
    });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get unread count' }
    });
  }
});

export default router;
