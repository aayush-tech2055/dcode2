const express = require('express');
const { authenticateToken, requireMentor, requireMentee } = require('../middleware/auth');
const User = require('../models/User');
const Mentorship = require('../models/Mentorship');
const { body, validationResult, query } = require('express-validator');

const router = express.Router();

// Get user profile
router.get('/profile/:userId', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user: user.getPublicProfile() });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Failed to get profile' });
  }
});

// Update user profile
router.put('/profile', authenticateToken, [
  body('firstName').optional().notEmpty().trim(),
  body('lastName').optional().notEmpty().trim(),
  body('bio').optional().isLength({ max: 500 }),
  body('location').optional().trim(),
  body('timezone').optional().trim(),
  body('languages').optional().isArray(),
  body('skills').optional().isArray(),
  body('interests').optional().isArray(),
  body('techStack').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const allowedUpdates = [
      'firstName', 'lastName', 'bio', 'location', 'timezone',
      'languages', 'skills', 'interests', 'techStack',
      'mentorshipPreferences', 'settings'
    ];

    const updates = {};
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    ).select('-password');

    res.json({ 
      message: 'Profile updated successfully',
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// Search users
router.get('/search', authenticateToken, [
  query('q').optional().trim(),
  query('role').optional().isIn(['mentor', 'mentee', 'both']),
  query('skills').optional().isString(),
  query('location').optional().trim(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      q,
      role,
      skills,
      location,
      page = 1,
      limit = 20
    } = req.query;

    const query = { status: 'active' };

    // Text search
    if (q) {
      query.$or = [
        { firstName: { $regex: q, $options: 'i' } },
        { lastName: { $regex: q, $options: 'i' } },
        { username: { $regex: q, $options: 'i' } },
        { bio: { $regex: q, $options: 'i' } }
      ];
    }

    // Role filter
    if (role) {
      if (role === 'both') {
        query.role = 'both';
      } else {
        query.$or = [
          { role: role },
          { role: 'both' }
        ];
      }
    }

    // Skills filter
    if (skills) {
      const skillArray = skills.split(',').map(s => s.trim());
      query['skills.name'] = { $in: skillArray };
    }

    // Location filter
    if (location) {
      query.location = { $regex: location, $options: 'i' };
    }

    const skip = (page - 1) * limit;

    const users = await User.find(query)
      .select('-password -emailVerificationToken -passwordResetToken')
      .sort({ 'stats.rating.average': -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.json({
      users: users.map(user => user.getPublicProfile()),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ message: 'Failed to search users' });
  }
});

// Get user's mentorships
router.get('/mentorships', authenticateToken, async (req, res) => {
  try {
    const { status, role } = req.query;
    
    let query = {};
    
    if (role === 'mentor') {
      query.mentor = req.user._id;
    } else if (role === 'mentee') {
      query.mentee = req.user._id;
    } else {
      query.$or = [
        { mentor: req.user._id },
        { mentee: req.user._id }
      ];
    }

    if (status) {
      query.status = status;
    }

    const mentorships = await Mentorship.find(query)
      .populate('mentor', 'firstName lastName username avatar')
      .populate('mentee', 'firstName lastName username avatar')
      .sort({ createdAt: -1 });

    res.json({ mentorships });
  } catch (error) {
    console.error('Get mentorships error:', error);
    res.status(500).json({ message: 'Failed to get mentorships' });
  }
});

// Get user statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user._id;

    // Get mentorship statistics
    const mentorCount = await Mentorship.countDocuments({ 
      mentor: userId, 
      status: { $in: ['active', 'completed'] } 
    });
    
    const menteeCount = await Mentorship.countDocuments({ 
      mentee: userId, 
      status: { $in: ['active', 'completed'] } 
    });

    // Get average ratings
    const mentorRatings = await Mentorship.aggregate([
      { $match: { mentor: userId, 'reviews.menteeReview.rating': { $exists: true } } },
      { $group: { _id: null, avgRating: { $avg: '$reviews.menteeReview.rating' } } }
    ]);

    const menteeRatings = await Mentorship.aggregate([
      { $match: { mentee: userId, 'reviews.mentorReview.rating': { $exists: true } } },
      { $group: { _id: null, avgRating: { $avg: '$reviews.mentorReview.rating' } } }
    ]);

    // Get recent activity
    const recentMentorships = await Mentorship.find({
      $or: [{ mentor: userId }, { mentee: userId }]
    })
    .populate('mentor', 'firstName lastName username')
    .populate('mentee', 'firstName lastName username')
    .sort({ updatedAt: -1 })
    .limit(5);

    res.json({
      stats: {
        mentorCount,
        menteeCount,
        averageMentorRating: mentorRatings[0]?.avgRating || 0,
        averageMenteeRating: menteeRatings[0]?.avgRating || 0,
        totalMentorships: mentorCount + menteeCount
      },
      recentActivity: recentMentorships
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Failed to get statistics' });
  }
});

// Upload avatar
router.post('/avatar', authenticateToken, async (req, res) => {
  try {
    const multer = require('multer');
    const path = require('path');
    const fs = require('fs');

    // Configure multer for avatar upload
    const storage = multer.diskStorage({
      destination: (req, file, cb) => {
        const uploadDir = 'uploads/avatars';
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `avatar-${req.user._id}-${uniqueSuffix}${path.extname(file.originalname)}`);
      }
    });

    const upload = multer({
      storage,
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
      fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
          cb(null, true);
        } else {
          cb(new Error('Only image files are allowed'), false);
        }
      }
    });

    upload.single('avatar')(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ message: err.message });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      // Update user avatar
      const user = await User.findByIdAndUpdate(
        req.user._id,
        { avatar: `/uploads/avatars/${req.file.filename}` },
        { new: true }
      ).select('-password');

      res.json({
        message: 'Avatar uploaded successfully',
        avatar: user.avatar
      });
    });
  } catch (error) {
    console.error('Upload avatar error:', error);
    res.status(500).json({ message: 'Failed to upload avatar' });
  }
});

// Delete account
router.delete('/account', authenticateToken, async (req, res) => {
  try {
    const { password } = req.body;

    // Verify password if user has one
    if (req.user.password) {
      const isMatch = await req.user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid password' });
      }
    }

    // Soft delete - mark as inactive
    await User.findByIdAndUpdate(req.user._id, { 
      status: 'inactive',
      email: `deleted_${Date.now()}_${req.user.email}`,
      username: `deleted_${Date.now()}_${req.user.username}`
    });

    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ message: 'Failed to delete account' });
  }
});

module.exports = router;
