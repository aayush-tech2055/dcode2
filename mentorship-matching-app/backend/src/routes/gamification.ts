import { Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { User } from '@/models/User';
import { Mentorship } from '@/models/Mentorship';
import { Message } from '@/models/Message';
import { BADGES, calculateLevel, calculateNextLevelPoints, awardBadges } from '@/utils/gamification';
import mongoose from 'mongoose';

const router = Router();

// GET /api/gamification/badges - Get all available badges
router.get('/badges', async (req, res) => {
  try {
    const badgeList = Object.values(BADGES).map(badge => ({
      ...badge,
      requirements: badge.requirements // Include requirements for display
    }));

    res.json({
      success: true,
      data: {
        badges: badgeList,
        total: badgeList.length
      }
    });
  } catch (error) {
    console.error('Get badges error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get badges' }
    });
  }
});

// GET /api/gamification/progress - Get user's gamification progress
router.get('/progress', authenticate, async (req, res) => {
  try {
    const user = req.user!;

    // Calculate additional stats
    const mentorshipsAsMontor = await Mentorship.countDocuments({
      mentor: user._id,
      status: 'completed'
    });

    const mentorshipsAsMentee = await Mentorship.countDocuments({
      mentee: user._id,
      status: 'completed'
    });

    const totalMentorships = mentorshipsAsMontor + mentorshipsAsMentee;

    const messagesSent = await Message.countDocuments({
      sender: user._id
    });

    // Calculate average rating from mentorships where user was mentor
    const mentorshipsFeedback = await Mentorship.aggregate([
      { $match: { mentor: user._id, 'feedback.0': { $exists: true } } },
      { $unwind: '$feedback' },
      { $match: { 'feedback.from': 'mentee' } },
      { $group: { _id: null, avgRating: { $avg: '$feedback.rating' }, count: { $sum: 1 } } }
    ]);

    const averageRating = mentorshipsFeedback.length > 0 ? mentorshipsFeedback[0].avgRating : 0;
    const feedbackCount = mentorshipsFeedback.length > 0 ? mentorshipsFeedback[0].count : 0;

    // Calculate days active (simplified - days since registration)
    const daysActive = Math.floor(
      (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24)
    );

    const currentLevel = calculateLevel(user.points);
    const nextLevelPoints = calculateNextLevelPoints(currentLevel);
    const currentLevelMinPoints = Math.pow(currentLevel - 1, 2) * 100;
    const progressToNext = Math.round(
      ((user.points - currentLevelMinPoints) / (nextLevelPoints - currentLevelMinPoints)) * 100
    );

    res.json({
      success: true,
      data: {
        user: {
          level: currentLevel,
          points: user.points,
          nextLevelPoints,
          progressToNext: Math.min(100, progressToNext),
          achievements: user.achievements,
          profileViews: user.profileViews,
          connectionsCount: user.connectionsCount
        },
        stats: {
          mentorshipsCompleted: totalMentorships,
          mentorshipsAsMentor: mentorshipsAsMontor,
          mentorshipsAsMentee: mentorshipsAsMentee,
          messagesSent,
          averageRating: Math.round(averageRating * 10) / 10,
          feedbackCount,
          daysActive,
          profileViews: user.profileViews,
          connectionsCount: user.connectionsCount
        },
        availableBadges: Object.values(BADGES).filter(badge => 
          !user.achievements.some(a => a.badgeId === badge.id)
        )
      }
    });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get progress data' }
    });
  }
});

// GET /api/gamification/leaderboard - Get leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { type = 'points', limit = 10 } = req.query;
    const limitNum = Math.min(parseInt(limit as string) || 10, 100);

    let sortField: string;
    let aggregationPipeline: any[] = [];

    switch (type) {
      case 'points':
        sortField = 'points';
        break;
      case 'level':
        sortField = 'level';
        break;
      case 'connections':
        sortField = 'connectionsCount';
        break;
      case 'achievements':
        sortField = 'achievementCount';
        aggregationPipeline = [
          { $match: { isActive: true, profileCompleted: true } },
          { $addFields: { achievementCount: { $size: '$achievements' } } },
          { $sort: { achievementCount: -1, points: -1 } }
        ];
        break;
      case 'mentorships':
        // This requires aggregation with Mentorship collection
        const mentorshipCounts = await Mentorship.aggregate([
          { $match: { status: 'completed' } },
          { $group: { 
            _id: '$mentor', 
            mentorshipCount: { $sum: 1 } 
          }},
          { $sort: { mentorshipCount: -1 } },
          { $limit: limitNum }
        ]);

        const mentorIds = mentorshipCounts.map(m => m._id);
        const mentors = await User.find({ 
          _id: { $in: mentorIds },
          isActive: true,
          profileCompleted: true
        })
        .select('username displayName avatar points level connectionsCount achievements');

        const leaderboardWithMentorships = mentorshipCounts.map((count, index) => {
          const mentor = mentors.find(m => m._id.toString() === count._id.toString());
          return {
            rank: index + 1,
            user: mentor ? {
              _id: mentor._id,
              username: mentor.username,
              displayName: mentor.displayName,
              avatar: mentor.avatar,
              level: mentor.level,
              points: mentor.points,
              connectionsCount: mentor.connectionsCount,
              badgeCount: mentor.achievements.length
            } : null,
            value: count.mentorshipCount
          };
        }).filter(item => item.user !== null);

        return res.json({
          success: true,
          data: {
            leaderboard: leaderboardWithMentorships,
            type,
            total: leaderboardWithMentorships.length
          }
        });

      default:
        sortField = 'points';
    }

    // Default aggregation for non-mentorship leaderboards
    if (aggregationPipeline.length === 0) {
      aggregationPipeline = [
        { $match: { isActive: true, profileCompleted: true } },
        { $sort: { [sortField]: -1, level: -1 } },
        { $limit: limitNum }
      ];
    } else {
      aggregationPipeline.push({ $limit: limitNum });
    }

    const users = await User.aggregate([
      ...aggregationPipeline,
      {
        $project: {
          username: 1,
          displayName: 1,
          avatar: 1,
          points: 1,
          level: 1,
          connectionsCount: 1,
          achievements: 1,
          achievementCount: type === 'achievements' ? { $size: '$achievements' } : '$achievementCount'
        }
      }
    ]);

    const leaderboard = users.map((user, index) => ({
      rank: index + 1,
      user: {
        _id: user._id,
        username: user.username,
        displayName: user.displayName,
        avatar: user.avatar,
        level: user.level,
        points: user.points,
        connectionsCount: user.connectionsCount,
        badgeCount: user.achievements?.length || 0
      },
      value: type === 'achievements' ? user.achievementCount : user[sortField]
    }));

    res.json({
      success: true,
      data: {
        leaderboard,
        type,
        total: leaderboard.length
      }
    });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get leaderboard' }
    });
  }
});

// POST /api/gamification/award-badge - Manually award a badge (admin only)
router.post('/award-badge', authenticate, async (req, res) => {
  try {
    const { userId, badgeId } = req.body;

    // For demo purposes, allow any authenticated user to award badges
    // In production, this should be admin-only
    if (!userId || !badgeId) {
      return res.status(400).json({
        success: false,
        error: { message: 'User ID and badge ID are required' }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid user ID' }
      });
    }

    if (!BADGES[badgeId]) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid badge ID' }
      });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found' }
      });
    }

    // Check if user already has the badge
    if (targetUser.achievements.some(a => a.badgeId === badgeId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'User already has this badge' }
      });
    }

    await awardBadges(targetUser, [badgeId]);

    res.json({
      success: true,
      data: {
        user: {
          _id: targetUser._id,
          username: targetUser.username,
          displayName: targetUser.displayName,
          level: targetUser.level,
          points: targetUser.points,
          achievements: targetUser.achievements
        },
        badge: BADGES[badgeId]
      },
      message: 'Badge awarded successfully'
    });
  } catch (error) {
    console.error('Award badge error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to award badge' }
    });
  }
});

// GET /api/gamification/user/:userId - Get another user's gamification data
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid user ID' }
      });
    }

    const user = await User.findById(userId)
      .select('username displayName avatar points level achievements connectionsCount profileViews createdAt');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found' }
      });
    }

    // Get public stats
    const mentorshipsCompleted = await Mentorship.countDocuments({
      $or: [{ mentor: userId }, { mentee: userId }],
      status: 'completed'
    });

    const currentLevel = calculateLevel(user.points);
    const nextLevelPoints = calculateNextLevelPoints(currentLevel);
    const currentLevelMinPoints = Math.pow(currentLevel - 1, 2) * 100;
    const progressToNext = Math.round(
      ((user.points - currentLevelMinPoints) / (nextLevelPoints - currentLevelMinPoints)) * 100
    );

    res.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          username: user.username,
          displayName: user.displayName,
          avatar: user.avatar,
          level: currentLevel,
          points: user.points,
          nextLevelPoints,
          progressToNext: Math.min(100, progressToNext),
          achievements: user.achievements,
          connectionsCount: user.connectionsCount,
          profileViews: user.profileViews,
          joinedAt: user.createdAt
        },
        publicStats: {
          mentorshipsCompleted,
          badgeCount: user.achievements.length,
          connectionsCount: user.connectionsCount
        }
      }
    });
  } catch (error) {
    console.error('Get user gamification error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get user data' }
    });
  }
});

export default router;