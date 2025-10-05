"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const passport_1 = __importDefault(require("passport"));
const auth_1 = require("@/config/auth");
const auth_2 = require("@/middleware/auth");
const router = (0, express_1.Router)();
router.get('/github', passport_1.default.authenticate('github', { scope: ['user:email'] }));
router.get('/github/callback', passport_1.default.authenticate('github', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/error` }), (req, res) => {
    try {
        const user = req.user;
        const token = (0, auth_1.generateToken)(user._id.toString());
        res.redirect(`${process.env.CLIENT_URL}/auth/success?token=${token}`);
    }
    catch (error) {
        console.error('GitHub callback error:', error);
        res.redirect(`${process.env.CLIENT_URL}/auth/error`);
    }
});
router.get('/google', passport_1.default.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/google/callback', passport_1.default.authenticate('google', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/error` }), (req, res) => {
    try {
        const user = req.user;
        const token = (0, auth_1.generateToken)(user._id.toString());
        res.redirect(`${process.env.CLIENT_URL}/auth/success?token=${token}`);
    }
    catch (error) {
        console.error('Google callback error:', error);
        res.redirect(`${process.env.CLIENT_URL}/auth/error`);
    }
});
router.get('/me', auth_2.authenticate, (req, res) => {
    try {
        const user = req.user;
        const safeUser = {
            _id: user._id,
            email: user.email,
            username: user.username,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            location: user.location,
            timezone: user.timezone,
            role: user.role,
            isVerified: user.isVerified,
            profileCompleted: user.profileCompleted,
            onboardingCompleted: user.onboardingCompleted,
            menteeProfile: user.menteeProfile,
            mentorProfile: user.mentorProfile,
            achievements: user.achievements,
            points: user.points,
            level: user.level,
            profileViews: user.profileViews,
            connectionsCount: user.connectionsCount,
            lastActive: user.lastActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
        };
        res.json({
            success: true,
            data: { user: safeUser }
        });
    }
    catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get user information' }
        });
    }
});
router.post('/logout', auth_2.authenticate, (req, res) => {
    res.json({
        success: true,
        data: { message: 'Logged out successfully' }
    });
});
router.post('/refresh', auth_2.authenticate, (req, res) => {
    try {
        const user = req.user;
        const newToken = (0, auth_1.generateToken)(user._id.toString());
        res.json({
            success: true,
            data: { token: newToken }
        });
    }
    catch (error) {
        console.error('Token refresh error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to refresh token' }
        });
    }
});
router.get('/status', auth_2.authenticate, (req, res) => {
    res.json({
        success: true,
        data: {
            authenticated: true,
            userId: req.user._id,
            role: req.user.role,
            profileCompleted: req.user.profileCompleted
        }
    });
});
exports.default = router;
//# sourceMappingURL=auth.js.map