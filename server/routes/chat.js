const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const Chat = require('../models/Chat');
const Mentorship = require('../models/Mentorship');
const { param, query } = require('express-validator');

const router = express.Router();

// Get chat messages
router.get('/:mentorshipId/messages', authenticateToken, [
  param('mentorshipId').isMongoId(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const mentorshipId = req.params.mentorshipId;

    // Verify mentorship exists and user is participant
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get chat
    const chat = await Chat.findOne({ mentorship: mentorshipId })
      .populate('messages.sender', 'firstName lastName username avatar')
      .populate('participants.user', 'firstName lastName username avatar');

    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    // Get messages with pagination
    const skip = (page - 1) * limit;
    const messages = chat.getRecentMessages(parseInt(limit));

    res.json({
      messages: messages.slice(skip, skip + parseInt(limit)),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: messages.length,
        hasMore: skip + parseInt(limit) < messages.length
      }
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Failed to get messages' });
  }
});

// Mark messages as read
router.post('/:mentorshipId/read', authenticateToken, [
  param('mentorshipId').isMongoId()
], async (req, res) => {
  try {
    const mentorshipId = req.params.mentorshipId;

    // Verify mentorship exists and user is participant
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get chat and mark as read
    const chat = await Chat.findOne({ mentorship: mentorshipId });
    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    await chat.markAsRead(req.user._id);

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ message: 'Failed to mark messages as read' });
  }
});

// Get unread count
router.get('/:mentorshipId/unread', authenticateToken, [
  param('mentorshipId').isMongoId()
], async (req, res) => {
  try {
    const mentorshipId = req.params.mentorshipId;

    // Verify mentorship exists and user is participant
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get chat and unread count
    const chat = await Chat.findOne({ mentorship: mentorshipId });
    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    const unreadCount = chat.getUnreadCount(req.user._id);

    res.json({ unreadCount });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({ message: 'Failed to get unread count' });
  }
});

// Upload file to chat
router.post('/:mentorshipId/upload', authenticateToken, [
  param('mentorshipId').isMongoId()
], async (req, res) => {
  try {
    const mentorshipId = req.params.mentorshipId;

    // Verify mentorship exists and user is participant
    const mentorship = await Mentorship.findById(mentorshipId);
    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const multer = require('multer');
    const path = require('path');
    const fs = require('fs');

    // Configure multer for file upload
    const storage = multer.diskStorage({
      destination: (req, file, cb) => {
        const uploadDir = 'uploads/chat';
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `chat-${mentorshipId}-${uniqueSuffix}${path.extname(file.originalname)}`);
      }
    });

    const upload = multer({
      storage,
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
      fileFilter: (req, file, cb) => {
        // Allow common file types
        const allowedTypes = [
          'image/jpeg', 'image/png', 'image/gif',
          'application/pdf', 'text/plain',
          'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        ];
        
        if (allowedTypes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('File type not allowed'), false);
        }
      }
    });

    upload.single('file')(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ message: err.message });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      // Get chat
      const chat = await Chat.findOne({ mentorship: mentorshipId });
      if (!chat) {
        return res.status(404).json({ message: 'Chat not found' });
      }

      // Add file message
      const attachment = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        url: `/uploads/chat/${req.file.filename}`
      };

      await chat.addMessage({
        sender: req.user._id,
        content: `Shared file: ${req.file.originalname}`,
        type: req.file.mimetype.startsWith('image/') ? 'image' : 'file',
        attachments: [attachment]
      });

      res.json({
        message: 'File uploaded successfully',
        attachment
      });
    });
  } catch (error) {
    console.error('Upload file error:', error);
    res.status(500).json({ message: 'Failed to upload file' });
  }
});

module.exports = router;
