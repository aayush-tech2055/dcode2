"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyToken = exports.generateToken = exports.configureAuth = void 0;
const passport_1 = __importDefault(require("passport"));
const passport_github2_1 = require("passport-github2");
const passport_google_oauth20_1 = require("passport-google-oauth20");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = require("@/models/User");
const configureAuth = (app) => {
    app.use(passport_1.default.initialize());
    if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
        passport_1.default.use(new passport_github2_1.Strategy({
            clientID: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
            callbackURL: '/api/auth/github/callback'
        }, async (accessToken, refreshToken, profile, done) => {
            try {
                let user = await User_1.User.findOne({ githubId: profile.id });
                if (user) {
                    user.lastActive = new Date();
                    await user.save();
                    return done(null, user);
                }
                const email = profile.emails?.[0]?.value || `${profile.username}@github.local`;
                user = new User_1.User({
                    githubId: profile.id,
                    email,
                    username: profile.username || profile.displayName?.replace(/\s+/g, '').toLowerCase(),
                    displayName: profile.displayName || profile.username,
                    avatar: profile.photos?.[0]?.value,
                    isVerified: true,
                    role: 'mentee'
                });
                await user.save();
                return done(null, user);
            }
            catch (error) {
                return done(error);
            }
        }));
    }
    if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
        passport_1.default.use(new passport_google_oauth20_1.Strategy({
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: '/api/auth/google/callback'
        }, async (accessToken, refreshToken, profile, done) => {
            try {
                let user = await User_1.User.findOne({ googleId: profile.id });
                if (user) {
                    user.lastActive = new Date();
                    await user.save();
                    return done(null, user);
                }
                const email = profile.emails?.[0]?.value || '';
                user = new User_1.User({
                    googleId: profile.id,
                    email,
                    username: email ? email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toLowerCase() : profile.id,
                    displayName: profile.displayName,
                    avatar: profile.photos?.[0]?.value,
                    isVerified: true,
                    role: 'mentee'
                });
                await user.save();
                return done(null, user);
            }
            catch (error) {
                return done(error);
            }
        }));
    }
    console.log('🔐 Authentication strategies configured');
};
exports.configureAuth = configureAuth;
const generateToken = (userId) => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not defined');
    }
    return jsonwebtoken_1.default.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
};
exports.generateToken = generateToken;
const verifyToken = (token) => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not defined');
    }
    return jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
};
exports.verifyToken = verifyToken;
//# sourceMappingURL=auth.js.map