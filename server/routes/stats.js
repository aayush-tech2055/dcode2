const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const User = require('../models/User');
const Mentorship = require('../models/Mentorship');

const router = express.Router();

// Get platform statistics
router.get('/platform', optionalAuth, async (req, res) => {
  try {
    // Get real statistics from database
    const [
      activeMentors,
      activeMentees,
      completedMentorships,
      totalUsers,
      countriesCount
    ] = await Promise.all([
      User.countDocuments({ 
        role: { $in: ['mentor', 'both'] }, 
        status: 'active' 
      }),
      User.countDocuments({ 
        role: { $in: ['mentee', 'both'] }, 
        status: 'active' 
      }),
      Mentorship.countDocuments({ status: 'completed' }),
      User.countDocuments({ status: 'active' }),
      User.distinct('location').then(locations => 
        locations.filter(loc => loc && loc.trim()).length
      )
    ]);

    const stats = [
      { 
        name: 'Active Mentors', 
        value: activeMentors.toString(),
        description: 'Mentors ready to help'
      },
      { 
        name: 'Successful Matches', 
        value: completedMentorships.toString(),
        description: 'Completed mentorships'
      },
      { 
        name: 'Active Mentees', 
        value: activeMentees.toString(),
        description: 'Mentees seeking guidance'
      },
      { 
        name: 'Countries Represented', 
        value: countriesCount.toString(),
        description: 'Global community reach'
      },
    ];

    res.json({
      stats,
      totalUsers,
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get platform stats error:', error);
    res.status(500).json({ message: 'Failed to get platform statistics' });
  }
});

// Get user statistics
router.get('/user/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    
    const [
      mentorCount,
      menteeCount,
      completedMentorships,
      averageRating
    ] = await Promise.all([
      Mentorship.countDocuments({ 
        mentor: userId, 
        status: { $in: ['active', 'completed'] } 
      }),
      Mentorship.countDocuments({ 
        mentee: userId, 
        status: { $in: ['active', 'completed'] } 
      }),
      Mentorship.countDocuments({ 
        $or: [{ mentor: userId }, { mentee: userId }],
        status: 'completed'
      }),
      Mentorship.aggregate([
        {
          $match: {
            $or: [{ mentor: userId }, { mentee: userId }],
            status: 'completed'
          }
        },
        {
          $group: {
            _id: null,
            avgRating: {
              $avg: {
                $cond: [
                  { $eq: ['$mentor', userId] },
                  '$reviews.menteeReview.rating',
                  '$reviews.mentorReview.rating'
                ]
              }
            }
          }
        }
      ])
    ]);

    res.json({
      stats: {
        mentorCount,
        menteeCount,
        completedMentorships,
        averageRating: averageRating[0]?.avgRating || 0
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ message: 'Failed to get user statistics' });
  }
});

module.exports = router;
