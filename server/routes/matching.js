const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const User = require('../models/User');
const Mentorship = require('../models/Mentorship');
const { body, validationResult, query } = require('express-validator');

const router = express.Router();

// Get matching suggestions
router.get('/suggestions', authenticateToken, [
  query('role').isIn(['mentor', 'mentee']),
  query('limit').optional().isInt({ min: 1, max: 20 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { role, limit = 10 } = req.query;
    const userId = req.user._id;

    if (role === 'mentor') {
      // Find mentors for this mentee
      const suggestions = await findMentorsForMentee(userId, parseInt(limit));
      res.json({ suggestions });
    } else {
      // Find mentees for this mentor
      const suggestions = await findMenteesForMentor(userId, parseInt(limit));
      res.json({ suggestions });
    }
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ message: 'Failed to get suggestions' });
  }
});

// Get AI-powered recommendations
router.post('/recommendations', authenticateToken, [
  body('preferences').optional().isObject(),
  body('skills').optional().isArray(),
  body('interests').optional().isArray(),
  body('availability').optional().isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { preferences, skills, interests, availability } = req.body;
    
    // Call Python matching service if available
    try {
      const axios = require('axios');
      const response = await axios.post(`${process.env.MATCHING_SERVICE_URL}/recommend`, {
        userId: req.user._id,
        preferences,
        skills,
        interests,
        availability
      });
      
      res.json({ recommendations: response.data });
    } catch (error) {
      // Use built-in matching algorithm if service is unavailable
      console.log('Matching service unavailable, using built-in algorithm');
      const recommendations = await getBuiltInRecommendations(req.user._id, {
        preferences,
        skills,
        interests,
        availability
      });
      
      res.json({ recommendations });
    }
  } catch (error) {
    console.error('Get recommendations error:', error);
    res.status(500).json({ message: 'Failed to get recommendations' });
  }
});

// Helper function to find mentors for mentee
async function findMentorsForMentee(menteeId, limit) {
  const mentee = await User.findById(menteeId);
  if (!mentee) return [];

  // Get mentee's skills and interests
  const menteeSkills = mentee.skills.map(s => s.name);
  const menteeInterests = mentee.interests;

  // Find mentors with matching skills and interests
  const mentors = await User.find({
    _id: { $ne: menteeId },
    role: { $in: ['mentor', 'both'] },
    status: 'active',
    $or: [
      { 'skills.name': { $in: menteeSkills } },
      { interests: { $in: menteeInterests } }
    ]
  })
  .select('-password')
  .limit(limit * 2); // Get more to filter

  // Calculate compatibility scores
  const scoredMentors = mentors.map(mentor => {
    let score = 0;
    
    // Skill matching (40% weight)
    const matchingSkills = mentor.skills.filter(skill => 
      menteeSkills.includes(skill.name)
    ).length;
    score += (matchingSkills / Math.max(menteeSkills.length, 1)) * 40;
    
    // Interest matching (30% weight)
    const matchingInterests = mentor.interests.filter(interest => 
      menteeInterests.includes(interest)
    ).length;
    score += (matchingInterests / Math.max(menteeInterests.length, 1)) * 30;
    
    // Rating (20% weight)
    score += (mentor.stats.rating.average / 5) * 20;
    
    // Experience (10% weight)
    const experienceScore = {
      '0-1': 1,
      '1-3': 2,
      '3-5': 3,
      '5-10': 4,
      '10+': 5
    }[mentor.mentorshipPreferences.mentorProfile.experience] || 1;
    score += (experienceScore / 5) * 10;
    
    return {
      mentor: mentor.getPublicProfile(),
      score: Math.round(score),
      reasons: [
        `${matchingSkills} matching skills`,
        `${matchingInterests} matching interests`,
        `Rating: ${mentor.stats.rating.average.toFixed(1)}/5`
      ]
    };
  });

  // Sort by score and return top results
  return scoredMentors
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Helper function to find mentees for mentor
async function findMenteesForMentor(mentorId, limit) {
  const mentor = await User.findById(mentorId);
  if (!mentor) return [];

  // Get mentor's specialties and preferences
  const mentorSpecialties = mentor.mentorshipPreferences.mentorProfile.specialties;
  const mentorSkills = mentor.skills.map(s => s.name);
  const preferredLevel = mentor.mentorshipPreferences.mentorProfile.preferredMenteeLevel;

  // Find mentees with matching needs
  const mentees = await User.find({
    _id: { $ne: mentorId },
    role: { $in: ['mentee', 'both'] },
    status: 'active',
    $or: [
      { 'skills.name': { $in: mentorSpecialties } },
      { interests: { $in: mentorSpecialties } }
    ]
  })
  .select('-password')
  .limit(limit * 2);

  // Filter by preferred level if specified
  const filteredMentees = preferredLevel === 'any' ? mentees : 
    mentees.filter(mentee => {
      const avgSkillLevel = mentee.skills.reduce((sum, skill) => {
        const levelScores = { beginner: 1, intermediate: 2, advanced: 3, expert: 4 };
        return sum + (levelScores[skill.level] || 1);
      }, 0) / Math.max(mentee.skills.length, 1);
      
      switch (preferredLevel) {
        case 'beginner': return avgSkillLevel <= 1.5;
        case 'intermediate': return avgSkillLevel >= 1.5 && avgSkillLevel <= 2.5;
        case 'advanced': return avgSkillLevel >= 2.5;
        default: return true;
      }
    });

  // Calculate compatibility scores
  const scoredMentees = filteredMentees.map(mentee => {
    let score = 0;
    
    // Skill matching (50% weight)
    const matchingSkills = mentee.skills.filter(skill => 
      mentorSpecialties.includes(skill.name)
    ).length;
    score += (matchingSkills / Math.max(mentorSpecialties.length, 1)) * 50;
    
    // Interest matching (30% weight)
    const matchingInterests = mentee.interests.filter(interest => 
      mentorSpecialties.includes(interest)
    ).length;
    score += (matchingInterests / Math.max(mentorSpecialties.length, 1)) * 30;
    
    // Activity level (20% weight)
    const activityScore = Math.min(mentee.stats.mentorshipCount / 5, 1);
    score += activityScore * 20;
    
    return {
      mentee: mentee.getPublicProfile(),
      score: Math.round(score),
      reasons: [
        `${matchingSkills} matching skills`,
        `${matchingInterests} matching interests`,
        `Previous mentorships: ${mentee.stats.mentorshipCount}`
      ]
    };
  });

  // Sort by score and return top results
  return scoredMentees
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Built-in recommendations when Python service is unavailable
async function getBuiltInRecommendations(userId, preferences) {
  const user = await User.findById(userId);
  if (!user) return [];

  if (user.role === 'mentee' || user.role === 'both') {
    return await findMentorsForMentee(userId, 10);
  } else {
    return await findMenteesForMentor(userId, 10);
  }
}

// Get matching statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user._id;
    
    // Get user's matching statistics
    const activeMentorships = await Mentorship.countDocuments({
      $or: [{ mentor: userId }, { mentee: userId }],
      status: 'active'
    });
    
    const completedMentorships = await Mentorship.countDocuments({
      $or: [{ mentor: userId }, { mentee: userId }],
      status: 'completed'
    });
    
    const pendingRequests = await Mentorship.countDocuments({
      mentee: userId,
      status: 'pending'
    });
    
    res.json({
      stats: {
        activeMentorships,
        completedMentorships,
        pendingRequests,
        totalMentorships: activeMentorships + completedMentorships
      }
    });
  } catch (error) {
    console.error('Get matching stats error:', error);
    res.status(500).json({ message: 'Failed to get matching statistics' });
  }
});

module.exports = router;
