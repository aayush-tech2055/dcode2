const express = require('express');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const Testimonial = require('../models/Testimonial');
const User = require('../models/User');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Get approved testimonials
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { limit = 10, page = 1 } = req.query;
    const skip = (page - 1) * limit;

    const testimonials = await Testimonial.find({ status: 'approved' })
      .populate('author.userId', 'firstName lastName username avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Testimonial.countDocuments({ status: 'approved' });

    res.json({
      testimonials: testimonials.map(testimonial => ({
        _id: testimonial._id,
        content: testimonial.content,
        rating: testimonial.rating,
        author: {
          name: testimonial.author.name,
          role: testimonial.author.role,
          avatar: testimonial.author.avatar
        },
        createdAt: testimonial.createdAt
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get testimonials error:', error);
    res.status(500).json({ message: 'Failed to get testimonials' });
  }
});

// Submit testimonial
router.post('/', authenticateToken, [
  body('content').notEmpty().trim().isLength({ min: 10, max: 500 }),
  body('rating').optional().isInt({ min: 1, max: 5 }),
  body('mentorshipId').optional().isMongoId()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { content, rating, mentorshipId } = req.body;
    
    // Check if user already submitted a testimonial
    const existingTestimonial = await Testimonial.findOne({
      'author.userId': req.user._id,
      status: { $in: ['pending', 'approved'] }
    });

    if (existingTestimonial) {
      return res.status(400).json({ 
        message: 'You have already submitted a testimonial' 
      });
    }

    const testimonial = new Testimonial({
      content,
      rating: rating || 5,
      mentorship: mentorshipId,
      author: {
        userId: req.user._id,
        name: `${req.user.firstName} ${req.user.lastName}`,
        role: req.user.role,
        avatar: req.user.avatar
      }
    });

    await testimonial.save();

    res.status(201).json({
      message: 'Testimonial submitted successfully and is pending approval',
      testimonial: {
        _id: testimonial._id,
        content: testimonial.content,
        rating: testimonial.rating,
        status: testimonial.status
      }
    });
  } catch (error) {
    console.error('Submit testimonial error:', error);
    res.status(500).json({ message: 'Failed to submit testimonial' });
  }
});

// Get user's testimonials (for profile)
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ 'author.userId': req.user._id })
      .sort({ createdAt: -1 });

    res.json({ testimonials });
  } catch (error) {
    console.error('Get user testimonials error:', error);
    res.status(500).json({ message: 'Failed to get user testimonials' });
  }
});

// Moderate testimonial (admin only)
router.patch('/:id/moderate', authenticateToken, [
  body('action').isIn(['approve', 'reject']),
  body('notes').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if user is admin (you can implement admin role check here)
    // For now, we'll allow any authenticated user to moderate
    
    const { action, notes } = req.body;
    const testimonial = await Testimonial.findById(req.params.id);

    if (!testimonial) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }

    if (action === 'approve') {
      await testimonial.approve(req.user._id, notes);
    } else {
      await testimonial.reject(req.user._id, notes);
    }

    res.json({
      message: `Testimonial ${action}d successfully`,
      testimonial: {
        _id: testimonial._id,
        status: testimonial.status,
        moderatedAt: testimonial.moderatedAt
      }
    });
  } catch (error) {
    console.error('Moderate testimonial error:', error);
    res.status(500).json({ message: 'Failed to moderate testimonial' });
  }
});

module.exports = router;
