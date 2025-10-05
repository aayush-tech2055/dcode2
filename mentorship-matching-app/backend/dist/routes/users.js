"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("@/middleware/auth");
const User_1 = require("@/models/User");
const mongoose_1 = __importDefault(require("mongoose"));
const router = (0, express_1.Router)();
router.get('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const viewerId = req.query.viewer;
        if (viewerId && viewerId !== user._id.toString()) {
            user.profileViews += 1;
            await user.save();
        }
        res.json({
            success: true,
            data: { user }
        });
    }
    catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get profile' }
        });
    }
});
router.get('/profile/:id', auth_1.optionalAuth, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid user ID' }
            });
        }
        const user = await User_1.User.findById(id).select('-__v');
        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                error: { message: 'User not found' }
            });
        }
        if (req.user && req.user._id.toString() !== id) {
            user.profileViews += 1;
            await user.save();
        }
        const publicUser = {
            _id: user._id,
            username: user.username,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            location: user.location,
            role: user.role,
            menteeProfile: user.menteeProfile,
            mentorProfile: user.mentorProfile,
            achievements: user.achievements,
            points: user.points,
            level: user.level,
            profileViews: user.profileViews,
            connectionsCount: user.connectionsCount,
            createdAt: user.createdAt
        };
        res.json({
            success: true,
            data: { user: publicUser }
        });
    }
    catch (error) {
        console.error('Get user profile error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get user profile' }
        });
    }
});
router.put('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const updateData = req.body;
        const allowedFields = [
            'displayName', 'bio', 'location', 'timezone', 'role',
            'menteeProfile', 'mentorProfile'
        ];
        const filteredData = {};
        allowedFields.forEach(field => {
            if (updateData[field] !== undefined) {
                filteredData[field] = updateData[field];
            }
        });
        if (filteredData.role && !['mentee', 'mentor', 'both'].includes(filteredData.role)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid role specified' }
            });
        }
        Object.assign(user, filteredData);
        const isComplete = user.displayName &&
            user.bio &&
            user.timezone &&
            ((user.role === 'mentee' || user.role === 'both') ? user.menteeProfile : true) &&
            ((user.role === 'mentor' || user.role === 'both') ? user.mentorProfile : true);
        if (isComplete && !user.profileCompleted) {
            user.profileCompleted = true;
            user.points += 100;
            if (!user.achievements.some(a => a.badgeId === 'first-steps')) {
                user.achievements.push({
                    badgeId: 'first-steps',
                    earnedAt: new Date(),
                    title: 'First Steps',
                    description: 'Completed your profile'
                });
            }
        }
        await user.save();
        res.json({
            success: true,
            data: { user },
            message: 'Profile updated successfully'
        });
    }
    catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to update profile' }
        });
    }
});
router.get('/mentors', auth_1.optionalAuth, async (req, res) => {
    try {
        const { page = 1, limit = 10, skills, languages, availability, experience } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;
        const query = {
            role: { $in: ['mentor', 'both'] },
            isActive: true,
            profileCompleted: true,
            'mentorProfile.currentMenteeCount': {
                $lt: { $ifNull: ['$mentorProfile.maxMentees', 3] }
            }
        };
        if (skills) {
            const skillsArray = skills.split(',');
            query['mentorProfile.expertise'] = { $in: skillsArray };
        }
        if (languages) {
            const languagesArray = languages.split(',');
            query['mentorProfile.programmingLanguages'] = { $in: languagesArray };
        }
        if (experience) {
            const expNum = parseInt(experience);
            query['mentorProfile.yearsOfExperience'] = { $gte: expNum };
        }
        const mentors = await User_1.User.find(query)
            .select('username displayName avatar bio location mentorProfile achievements points level profileViews connectionsCount createdAt')
            .sort({ 'mentorProfile.totalContributions': -1, points: -1 })
            .skip(skip)
            .limit(limitNum);
        const total = await User_1.User.countDocuments(query);
        res.json({
            success: true,
            data: {
                mentors,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    pages: Math.ceil(total / limitNum)
                }
            }
        });
    }
    catch (error) {
        console.error('Get mentors error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get mentors' }
        });
    }
});
router.get('/mentees', auth_1.authenticate, (0, auth_1.requireRole)('mentor'), async (req, res) => {
    try {
        const { page = 1, limit = 10, skills, languages, level } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;
        const query = {
            role: { $in: ['mentee', 'both'] },
            isActive: true,
            profileCompleted: true
        };
        if (skills) {
            const skillsArray = skills.split(',');
            query['menteeProfile.interests'] = { $in: skillsArray };
        }
        if (languages) {
            const languagesArray = languages.split(',');
            query['menteeProfile.programmingLanguages'] = { $in: languagesArray };
        }
        if (level) {
            query['menteeProfile.skillLevel'] = level;
        }
        const mentees = await User_1.User.find(query)
            .select('username displayName avatar bio location menteeProfile achievements points level profileViews connectionsCount createdAt')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limitNum);
        const total = await User_1.User.countDocuments(query);
        res.json({
            success: true,
            data: {
                mentees,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    pages: Math.ceil(total / limitNum)
                }
            }
        });
    }
    catch (error) {
        console.error('Get mentees error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get mentees' }
        });
    }
});
router.post('/onboarding', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { step, data } = req.body;
        switch (step) {
            case 'role':
                if (!['mentee', 'mentor', 'both'].includes(data.role)) {
                    return res.status(400).json({
                        success: false,
                        error: { message: 'Invalid role' }
                    });
                }
                user.role = data.role;
                break;
            case 'profile':
                user.displayName = data.displayName || user.displayName;
                user.bio = data.bio || user.bio;
                user.location = data.location || user.location;
                user.timezone = data.timezone || user.timezone;
                break;
            case 'mentee':
                if (user.role === 'mentee' || user.role === 'both') {
                    user.menteeProfile = {
                        ...user.menteeProfile,
                        ...data
                    };
                }
                break;
            case 'mentor':
                if (user.role === 'mentor' || user.role === 'both') {
                    user.mentorProfile = {
                        ...user.mentorProfile,
                        ...data
                    };
                }
                break;
            case 'complete':
                user.onboardingCompleted = true;
                user.profileCompleted = true;
                user.points += 100;
                if (!user.achievements.some(a => a.badgeId === 'first-steps')) {
                    user.achievements.push({
                        badgeId: 'first-steps',
                        earnedAt: new Date(),
                        title: 'First Steps',
                        description: 'Completed your profile'
                    });
                }
                break;
            default:
                return res.status(400).json({
                    success: false,
                    error: { message: 'Invalid onboarding step' }
                });
        }
        await user.save();
        res.json({
            success: true,
            data: { user },
            message: `Onboarding step '${step}' completed`
        });
    }
    catch (error) {
        console.error('Onboarding error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to complete onboarding step' }
        });
    }
});
router.get('/search', auth_1.optionalAuth, async (req, res) => {
    try {
        const { q, type = 'both', page = 1, limit = 10 } = req.query;
        if (!q) {
            return res.status(400).json({
                success: false,
                error: { message: 'Search query is required' }
            });
        }
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;
        const searchRegex = new RegExp(q, 'i');
        const query = {
            isActive: true,
            profileCompleted: true,
            $or: [
                { displayName: searchRegex },
                { username: searchRegex },
                { bio: searchRegex },
                { 'mentorProfile.expertise': searchRegex },
                { 'mentorProfile.programmingLanguages': searchRegex },
                { 'menteeProfile.interests': searchRegex },
                { 'menteeProfile.programmingLanguages': searchRegex }
            ]
        };
        if (type !== 'both') {
            query.role = { $in: [type, 'both'] };
        }
        const users = await User_1.User.find(query)
            .select('username displayName avatar bio location role mentorProfile menteeProfile achievements points level profileViews connectionsCount')
            .sort({ points: -1, profileViews: -1 })
            .skip(skip)
            .limit(limitNum);
        const total = await User_1.User.countDocuments(query);
        res.json({
            success: true,
            data: {
                users,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    pages: Math.ceil(total / limitNum)
                }
            }
        });
    }
    catch (error) {
        console.error('Search users error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to search users' }
        });
    }
});
exports.default = router;
//# sourceMappingURL=users.js.map