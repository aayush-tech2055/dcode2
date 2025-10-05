import { Router } from 'express';
import { authenticate, requireCompleteProfile } from '@/middleware/auth';
import { Mentorship } from '@/models/Mentorship';
import { User } from '@/models/User';
import { findBestMatches, findCompatibleMentees } from '@/utils/matching';
import mongoose from 'mongoose';

const router = Router();

// GET /api/mentorships/matches - Get matching recommendations
router.get('/matches', authenticate, requireCompleteProfile, async (req, res) => {
  try {
    const user = req.user!;
    const { limit = 10, type } = req.query;
    const limitNum = Math.min(parseInt(limit as string) || 10, 50); // Max 50 matches

    let matches: any[] = [];
    let users: any[] = [];

    if (user.role === 'mentee' || (user.role === 'both' && (!type || type === 'mentor'))) {
      // Find mentors for this mentee
      users = await User.find({
        role: { $in: ['mentor', 'both'] },
        isActive: true,
        profileCompleted: true,
        _id: { $ne: user._id },
        'mentorProfile.currentMenteeCount': { 
          $lt: { $expr: { $ifNull: ['$mentorProfile.maxMentees', 3] } }
        }
      }).limit(100); // Pre-filter to reasonable number

      matches = findBestMatches(user, users, limitNum);

      // Populate user data for matches
      const mentorIds = matches.map(m => new mongoose.Types.ObjectId(m.userId));
      const mentorsData = await User.find({ _id: { $in: mentorIds } })
        .select('username displayName avatar bio location mentorProfile achievements points level profileViews connectionsCount createdAt');

      // Combine match scores with user data
      matches = matches.map(match => {
        const mentorData = mentorsData.find(m => m._id.toString() === match.userId);
        return {
          ...match,
          user: mentorData
        };
      });
    }

    if (user.role === 'mentor' || (user.role === 'both' && type === 'mentee')) {
      // Find mentees for this mentor
      users = await User.find({
        role: { $in: ['mentee', 'both'] },
        isActive: true,
        profileCompleted: true,
        _id: { $ne: user._id }
      }).limit(100);

      matches = findCompatibleMentees(user, users, limitNum);

      // Populate user data for matches
      const menteeIds = matches.map(m => new mongoose.Types.ObjectId(m.userId));
      const menteesData = await User.find({ _id: { $in: menteeIds } })
        .select('username displayName avatar bio location menteeProfile achievements points level profileViews connectionsCount createdAt');

      // Combine match scores with user data
      matches = matches.map(match => {
        const menteeData = menteesData.find(m => m._id.toString() === match.userId);
        return {
          ...match,
          user: menteeData
        };
      });
    }

    res.json({
      success: true,
      data: {
        matches,
        total: matches.length,
        role: user.role,
        searchType: type || (user.role === 'mentor' ? 'mentee' : 'mentor')
      }
    });
  } catch (error) {
    console.error('Get matches error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get matches' }
    });
  }
});

// POST /api/mentorships/request - Request mentorship
router.post('/request', authenticate, requireCompleteProfile, async (req, res) => {
  try {
    const user = req.user!;
    const { mentorId, title, description, goals, duration, preferredCommunication } = req.body;

    // Validation
    if (!mentorId || !title) {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentor ID and title are required' }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(mentorId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentor ID' }
      });
    }

    // Check if user can be a mentee
    if (user.role !== 'mentee' && user.role !== 'both') {
      return res.status(403).json({
        success: false,
        error: { message: 'Only mentees can request mentorship' }
      });
    }

    // Check if mentor exists and can mentor
    const mentor = await User.findById(mentorId);
    if (!mentor || !mentor.isActive || !mentor.profileCompleted) {
      return res.status(404).json({
        success: false,
        error: { message: 'Mentor not found or inactive' }
      });
    }

    if (mentor.role !== 'mentor' && mentor.role !== 'both') {
      return res.status(400).json({
        success: false,
        error: { message: 'User is not available as a mentor' }
      });
    }

    // Check mentor capacity
    if (!mentor.hasMentorCapacity()) {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentor has reached maximum capacity' }
      });
    }

    // Check for existing mentorship
    const existingMentorship = await Mentorship.findOne({
      mentor: mentorId,
      mentee: user._id,
      status: { $in: ['pending', 'active'] }
    });

    if (existingMentorship) {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentorship request already exists or is active' }
      });
    }

    // Create mentorship request
    const mentorship = new Mentorship({
      mentor: mentorId,
      mentee: user._id,
      title,
      description,
      goals: goals || [],
      duration,
      preferredCommunication: preferredCommunication || ['chat'],
      status: 'pending'
    });

    await mentorship.save();
    await mentorship.populate([
      { path: 'mentor', select: 'username displayName avatar bio' },
      { path: 'mentee', select: 'username displayName avatar bio' }
    ]);

    // Award points for making connection
    user.points += 25;
    await user.save();

    res.status(201).json({
      success: true,
      data: { mentorship },
      message: 'Mentorship request sent successfully'
    });
  } catch (error) {
    console.error('Request mentorship error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to request mentorship' }
    });
  }
});

// POST /api/mentorships/:id/accept - Accept mentorship request
router.post('/:id/accept', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    const mentorship = await Mentorship.findById(id).populate(['mentor', 'mentee']);
    if (!mentorship) {
      return res.status(404).json({
        success: false,
        error: { message: 'Mentorship request not found' }
      });
    }

    // Only mentor can accept
    if (mentorship.mentor._id.toString() !== user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: { message: 'Only the mentor can accept this request' }
      });
    }

    if (mentorship.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentorship request is not pending' }
      });
    }

    // Check if mentor still has capacity
    if (!user.hasMentorCapacity()) {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentor capacity reached' }
      });
    }

    // Accept mentorship
    mentorship.status = 'active';
    mentorship.acceptedAt = new Date();
    await mentorship.save();

    // Update mentor's current mentee count
    if (user.mentorProfile) {
      user.mentorProfile.currentMenteeCount += 1;
    }
    user.points += 50; // Award points for accepting mentorship
    user.connectionsCount += 1;
    await user.save();

    // Update mentee's connections
    const mentee = await User.findById(mentorship.mentee._id);
    if (mentee) {
      mentee.connectionsCount += 1;
      mentee.points += 50;
      
      // Add connection achievement
      if (!mentee.achievements.some(a => a.badgeId === 'connector')) {
        mentee.achievements.push({
          badgeId: 'connector',
          earnedAt: new Date(),
          title: 'Connector',
          description: 'Made your first connection'
        });
        mentee.points += 25; // Bonus for achievement
      }
      
      await mentee.save();
    }

    res.json({
      success: true,
      data: { mentorship },
      message: 'Mentorship request accepted successfully'
    });
  } catch (error) {
    console.error('Accept mentorship error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to accept mentorship' }
    });
  }
});

// POST /api/mentorships/:id/decline - Decline mentorship request
router.post('/:id/decline', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    const mentorship = await Mentorship.findById(id);
    if (!mentorship) {
      return res.status(404).json({
        success: false,
        error: { message: 'Mentorship request not found' }
      });
    }

    // Only mentor can decline
    if (mentorship.mentor.toString() !== user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: { message: 'Only the mentor can decline this request' }
      });
    }

    if (mentorship.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: { message: 'Mentorship request is not pending' }
      });
    }

    mentorship.status = 'declined';
    if (reason) {
      mentorship.description = `Declined: ${reason}`;
    }
    await mentorship.save();

    res.json({
      success: true,
      data: { mentorship },
      message: 'Mentorship request declined'
    });
  } catch (error) {
    console.error('Decline mentorship error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to decline mentorship' }
    });
  }
});

// GET /api/mentorships/active - Get active mentorships for user
router.get('/active', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { status = 'active' } = req.query;

    const mentorships = await Mentorship.find({
      $or: [
        { mentor: user._id },
        { mentee: user._id }
      ],
      status: status || 'active'
    })
    .populate('mentor', 'username displayName avatar bio location mentorProfile')
    .populate('mentee', 'username displayName avatar bio location menteeProfile')
    .sort({ updatedAt: -1 });

    res.json({
      success: true,
      data: {
        mentorships,
        total: mentorships.length
      }
    });
  } catch (error) {
    console.error('Get active mentorships error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get mentorships' }
    });
  }
});

// GET /api/mentorships/requests - Get pending mentorship requests
router.get('/requests', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { type = 'received' } = req.query; // 'received' or 'sent'

    const query: any = {
      status: 'pending'
    };

    if (type === 'received') {
      query.mentor = user._id; // Requests I received as a mentor
    } else {
      query.mentee = user._id; // Requests I sent as a mentee
    }

    const requests = await Mentorship.find(query)
      .populate('mentor', 'username displayName avatar bio mentorProfile')
      .populate('mentee', 'username displayName avatar bio menteeProfile')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: {
        requests,
        total: requests.length,
        type
      }
    });
  } catch (error) {
    console.error('Get mentorship requests error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get mentorship requests' }
    });
  }
});

// GET /api/mentorships/:id - Get specific mentorship details
router.get('/:id', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    const mentorship = await Mentorship.findById(id)
      .populate('mentor', 'username displayName avatar bio mentorProfile achievements')
      .populate('mentee', 'username displayName avatar bio menteeProfile achievements');

    if (!mentorship) {
      return res.status(404).json({
        success: false,
        error: { message: 'Mentorship not found' }
      });
    }

    // Check if user is participant
    if (!mentorship.isParticipant(user._id.toString())) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    res.json({
      success: true,
      data: { mentorship }
    });
  } catch (error) {
    console.error('Get mentorship details error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get mentorship details' }
    });
  }
});

// POST /api/mentorships/:id/feedback - Add feedback and rating
router.post('/:id/feedback', authenticate, async (req, res) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const { rating, comment } = req.body;

    // Validation
    if (!rating || !comment || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        error: { message: 'Rating (1-5) and comment are required' }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid mentorship ID' }
      });
    }

    const mentorship = await Mentorship.findById(id);
    if (!mentorship) {
      return res.status(404).json({
        success: false,
        error: { message: 'Mentorship not found' }
      });
    }

    // Check if user is participant
    if (!mentorship.isParticipant(user._id.toString())) {
      return res.status(403).json({
        success: false,
        error: { message: 'Only mentorship participants can leave feedback' }
      });
    }

    // Determine feedback source
    const from = mentorship.mentor.toString() === user._id.toString() ? 'mentor' : 'mentee';

    // Check if user already left feedback
    const existingFeedback = mentorship.feedback.find(f => f.from === from);
    if (existingFeedback) {
      return res.status(400).json({
        success: false,
        error: { message: 'Feedback already provided' }
      });
    }

    // Add feedback
    mentorship.feedback.push({
      from,
      rating,
      comment,
      createdAt: new Date()
    });

    await mentorship.save();

    // Award points for feedback
    user.points += 25;
    await user.save();

    // Award points to the other participant if high rating
    if (rating >= 4) {
      const otherParticipantId = mentorship.getOtherParticipant(user._id.toString());
      if (otherParticipantId) {
        const otherUser = await User.findById(otherParticipantId);
        if (otherUser) {
          otherUser.points += rating === 5 ? 100 : 50; // Bonus for 5-star rating
          
          // Add helpful achievement for high ratings
          if (rating === 5 && !otherUser.achievements.some(a => a.badgeId === 'helpful')) {
            otherUser.achievements.push({
              badgeId: 'helpful',
              earnedAt: new Date(),
              title: 'Helpful',
              description: 'Received a 5-star rating'
            });
            otherUser.points += 50; // Achievement bonus
          }
          
          await otherUser.save();
        }
      }
    }

    res.json({
      success: true,
      data: { mentorship },
      message: 'Feedback added successfully'
    });
  } catch (error) {
    console.error('Add feedback error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to add feedback' }
    });
  }
});

export default router;
