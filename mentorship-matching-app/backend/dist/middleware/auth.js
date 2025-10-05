"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireCompleteProfile = exports.requireRole = exports.optionalAuth = exports.authenticate = void 0;
const auth_1 = require("@/config/auth");
const User_1 = require("@/models/User");
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                error: { message: 'Access token required' }
            });
        }
        const token = authHeader.substring(7);
        try {
            const decoded = (0, auth_1.verifyToken)(token);
            const user = await User_1.User.findById(decoded.userId);
            if (!user || !user.isActive) {
                return res.status(401).json({
                    success: false,
                    error: { message: 'Invalid or inactive user' }
                });
            }
            user.lastActive = new Date();
            await user.save();
            req.user = user;
            next();
        }
        catch (tokenError) {
            return res.status(401).json({
                success: false,
                error: { message: 'Invalid or expired token' }
            });
        }
    }
    catch (error) {
        console.error('Authentication error:', error);
        return res.status(500).json({
            success: false,
            error: { message: 'Authentication service error' }
        });
    }
};
exports.authenticate = authenticate;
const optionalAuth = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next();
    }
    try {
        const token = authHeader.substring(7);
        const decoded = (0, auth_1.verifyToken)(token);
        const user = await User_1.User.findById(decoded.userId);
        if (user && user.isActive) {
            user.lastActive = new Date();
            await user.save();
            req.user = user;
        }
    }
    catch (error) {
        if (error instanceof Error) {
            console.log('Optional auth failed:', error.message);
        }
        else {
            console.log('Optional auth failed');
        }
    }
    next();
};
exports.optionalAuth = optionalAuth;
const requireRole = (roles) => {
    const roleArray = Array.isArray(roles) ? roles : [roles];
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: { message: 'Authentication required' }
            });
        }
        const userRole = req.user.role;
        const hasAccess = roleArray.includes(userRole) ||
            (userRole === 'both' && (roleArray.includes('mentor') || roleArray.includes('mentee')));
        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                error: { message: 'Insufficient permissions' }
            });
        }
        next();
    };
};
exports.requireRole = requireRole;
const requireCompleteProfile = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            error: { message: 'Authentication required' }
        });
    }
    if (!req.user.profileCompleted) {
        return res.status(403).json({
            success: false,
            error: { message: 'Profile completion required' }
        });
    }
    next();
};
exports.requireCompleteProfile = requireCompleteProfile;
//# sourceMappingURL=auth.js.map