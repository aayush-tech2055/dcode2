const express = require('express');
const { authenticateToken, requireMentor, requireMentee } = require('../middleware/auth');
const Mentorship = require('../models/Mentorship');
const User = require('../models/User');
const Chat = require('../models/Chat');
const { body, validationResult, param } = require('express-validator');

const router = express.Router();

// Create mentorship request
router.post('/request', authenticateToken, requireMentee, [
  body('mentorId').isMongoId(),
  body('title').notEmpty().trim().isLength({ max: 100 }),
  body('description').notEmpty().isLength({ max: 1000 }),
  body('goals').isArray({ min: 1 }),
  body('duration.startDate').isISO8601(),
  body('duration.endDate').isISO8601(),
  body('communicationPreferences').optional().isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      mentorId,
      title,
      description,
      goals,
      duration,
      communicationPreferences
    } = req.body;

    // Check if mentor exists and is active
    const mentor = await User.findById(mentorId);
    if (!mentor || mentor.status !== 'active' || !mentor.isMentor) {
      return res.status(404).json({ message: 'Mentor not found or not available' });
    }

    // Check if mentor has capacity
    const activeMentorships = await Mentorship.countDocuments({
      mentor: mentorId,
      status: { $in: ['pending', 'active'] }
    });

    if (activeMentorships >= mentor.mentorshipPreferences.mentorProfile.maxMentees) {
      return res.status(400).json({ message: 'Mentor is at capacity' });
    }

    // Check for existing mentorship between these users
    const existingMentorship = await Mentorship.findOne({
      mentor: mentorId,
      mentee: req.user._id,
      status: { $in: ['pending', 'active'] }
    });

    if (existingMentorship) {
      return res.status(400).json({ message: 'Mentorship request already exists' });
    }

    // Create mentorship
    const mentorship = new Mentorship({
      mentor: mentorId,
      mentee: req.user._id,
      title,
      description,
      goals: goals.map(goal => ({
        title: goal.title,
        description: goal.description
      })),
      duration: {
        startDate: new Date(duration.startDate),
        endDate: new Date(duration.endDate)
      },
      communicationPreferences: communicationPreferences || {
        primaryMethod: 'chat',
        frequency: 'weekly'
      }
    });

    await mentorship.save();

    // Create chat room
    const chat = new Chat({
      mentorship: mentorship._id,
      participants: [
        { user: mentorId, role: 'mentor' },
        { user: req.user._id, role: 'mentee' }
      ]
    });

    await chat.save();

    // Populate the mentorship with user details
    await mentorship.populate('mentor', 'firstName lastName username avatar');
    await mentorship.populate('mentee', 'firstName lastName username avatar');

    res.status(201).json({
      message: 'Mentorship request created successfully',
      mentorship
    });
  } catch (error) {
    console.error('Create mentorship error:', error);
    res.status(500).json({ message: 'Failed to create mentorship request' });
  }
});

// Get mentorship details
router.get('/:mentorshipId', authenticateToken, [
  param('mentorshipId').isMongoId()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const mentorship = await Mentorship.findById(req.params.mentorshipId)
      .populate('mentor', 'firstName lastName username avatar bio skills')
      .populate('mentee', 'firstName lastName username avatar bio skills');

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    // Check if user is part of this mentorship
    const isParticipant = mentorship.mentor._id.toString() === req.user._id.toString() ||
                        mentorship.mentee._id.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ mentorship });
  } catch (error) {
    console.error('Get mentorship error:', error);
    res.status(500).json({ message: 'Failed to get mentorship' });
  }
});

// Update mentorship status (accept/reject/complete)
router.patch('/:mentorshipId/status', authenticateToken, [
  param('mentorshipId').isMongoId(),
  body('status').isIn(['pending', 'active', 'completed', 'cancelled', 'paused']),
  body('reason').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, reason } = req.body;
    const mentorship = await Mentorship.findById(req.params.mentorshipId);

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    // Check permissions
    const isMentor = mentorship.mentor.toString() === req.user._id.toString();
    const isMentee = mentorship.mentee.toString() === req.user._id.toString();

    if (!isMentor && !isMentee) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Validate status transitions
    const currentStatus = mentorship.status;
    const validTransitions = {
      'pending': ['active', 'cancelled'],
      'active': ['completed', 'cancelled', 'paused'],
      'paused': ['active', 'cancelled'],
      'completed': [],
      'cancelled': []
    };

    if (!validTransitions[currentStatus].includes(status)) {
      return res.status(400).json({ 
        message: `Cannot transition from ${currentStatus} to ${status}` 
      });
    }

    // Update status
    mentorship.status = status;
    
    if (status === 'completed') {
      mentorship.duration.endDate = new Date();
    }

    await mentorship.save();

    res.json({
      message: 'Mentorship status updated successfully',
      mentorship
    });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ message: 'Failed to update status' });
  }
});

// Add session
router.post('/:mentorshipId/sessions', authenticateToken, [
  param('mentorshipId').isMongoId(),
  body('scheduledAt').isISO8601(),
  body('duration').isInt({ min: 15, max: 480 }),
  body('notes').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { scheduledAt, duration, notes } = req.body;
    const mentorship = await Mentorship.findById(req.params.mentorshipId);

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    // Check if user is part of this mentorship
    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Add session
    await mentorship.addSession({
      scheduledAt: new Date(scheduledAt),
      duration: parseInt(duration),
      notes: notes || ''
    });

    await mentorship.save();

    res.json({
      message: 'Session added successfully',
      session: mentorship.sessions[mentorship.sessions.length - 1]
    });
  } catch (error) {
    console.error('Add session error:', error);
    res.status(500).json({ message: 'Failed to add session' });
  }
});

// Update session
router.patch('/:mentorshipId/sessions/:sessionId', authenticateToken, [
  param('mentorshipId').isMongoId(),
  param('sessionId').isMongoId(),
  body('status').optional().isIn(['scheduled', 'completed', 'cancelled', 'rescheduled']),
  body('notes').optional().trim(),
  body('feedback').optional().isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, notes, feedback } = req.body;
    const mentorship = await Mentorship.findById(req.params.mentorshipId);

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    const session = mentorship.sessions.id(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    // Check permissions
    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Update session
    if (status) session.status = status;
    if (notes !== undefined) session.notes = notes;
    if (feedback) {
      if (mentorship.mentor.toString() === req.user._id.toString()) {
        session.feedback.mentor = feedback;
      } else {
        session.feedback.mentee = feedback;
      }
    }

    await mentorship.save();

    res.json({
      message: 'Session updated successfully',
      session
    });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({ message: 'Failed to update session' });
  }
});

// Add resource
router.post('/:mentorshipId/resources', authenticateToken, [
  param('mentorshipId').isMongoId(),
  body('title').notEmpty().trim(),
  body('type').isIn(['document', 'video', 'link', 'code', 'other']),
  body('url').optional().isURL(),
  body('description').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, type, url, description } = req.body;
    const mentorship = await Mentorship.findById(req.params.mentorshipId);

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    // Check if user is part of this mentorship
    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Add resource
    mentorship.resources.push({
      title,
      type,
      url,
      description,
      uploadedBy: req.user._id
    });

    await mentorship.save();

    res.json({
      message: 'Resource added successfully',
      resource: mentorship.resources[mentorship.resources.length - 1]
    });
  } catch (error) {
    console.error('Add resource error:', error);
    res.status(500).json({ message: 'Failed to add resource' });
  }
});

// Submit review
router.post('/:mentorshipId/review', authenticateToken, [
  param('mentorshipId').isMongoId(),
  body('rating').isInt({ min: 1, max: 5 }),
  body('comment').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { rating, comment } = req.body;
    const mentorship = await Mentorship.findById(req.params.mentorshipId);

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    // Check if user is part of this mentorship
    const isMentor = mentorship.mentor.toString() === req.user._id.toString();
    const isMentee = mentorship.mentee.toString() === req.user._id.toString();

    if (!isMentor && !isMentee) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Submit review
    if (isMentor) {
      mentorship.reviews.mentorReview = {
        rating: parseInt(rating),
        comment: comment || '',
        submittedAt: new Date()
      };
    } else {
      mentorship.reviews.menteeReview = {
        rating: parseInt(rating),
        comment: comment || '',
        submittedAt: new Date()
      };
    }

    await mentorship.save();

    res.json({
      message: 'Review submitted successfully',
      review: isMentor ? mentorship.reviews.mentorReview : mentorship.reviews.menteeReview
    });
  } catch (error) {
    console.error('Submit review error:', error);
    res.status(500).json({ message: 'Failed to submit review' });
  }
});

// Get mentorship statistics
router.get('/:mentorshipId/stats', authenticateToken, async (req, res) => {
  try {
    const mentorship = await Mentorship.findById(req.params.mentorshipId);

    if (!mentorship) {
      return res.status(404).json({ message: 'Mentorship not found' });
    }

    // Check if user is part of this mentorship
    const isParticipant = mentorship.mentor.toString() === req.user._id.toString() ||
                        mentorship.mentee.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const stats = {
      totalSessions: mentorship.sessions.length,
      completedSessions: mentorship.sessions.filter(s => s.status === 'completed').length,
      totalGoals: mentorship.goals.length,
      completedGoals: mentorship.goals.filter(g => g.completed).length,
      totalResources: mentorship.resources.length,
      progress: mentorship.progress.overallProgress,
      duration: mentorship.durationInDays,
      averageSessionRating: 0
    };

    // Calculate average session rating
    const sessionRatings = mentorship.sessions
      .filter(s => s.feedback.mentor.rating || s.feedback.mentee.rating)
      .map(s => (s.feedback.mentor.rating + s.feedback.mentee.rating) / 2);

    if (sessionRatings.length > 0) {
      stats.averageSessionRating = sessionRatings.reduce((a, b) => a + b, 0) / sessionRatings.length;
    }

    res.json({ stats });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Failed to get statistics' });
  }
});

module.exports = router;
