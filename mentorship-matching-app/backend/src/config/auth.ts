import { Application } from 'express';
import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import jwt from 'jsonwebtoken';
import { User } from '@/models/User';

export const configureAuth = (app: Application): void => {
  // Initialize Passport
  app.use(passport.initialize());

  // GitHub OAuth Strategy
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    passport.use(new GitHubStrategy({
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: '/api/auth/github/callback'
    }, async (accessToken: string, refreshToken: string, profile: any, done: (err: any, user?: any) => void) => {
      try {
        let user = await User.findOne({ githubId: profile.id });
        
        if (user) {
          user.lastActive = new Date();
          await user.save();
          return done(null, user);
        }

        const email = profile.emails?.[0]?.value || `${profile.username}@github.local`;
        user = new User({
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
      } catch (error) {
        return done(error as any);
      }
    }));
  }

  // Google OAuth Strategy
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: '/api/auth/google/callback'
    }, async (accessToken: string, refreshToken: string, profile: any, done: (err: any, user?: any) => void) => {
      try {
        let user = await User.findOne({ googleId: profile.id });
        
        if (user) {
          user.lastActive = new Date();
          await user.save();
          return done(null, user);
        }

        const email = profile.emails?.[0]?.value || '';
        user = new User({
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
      } catch (error) {
        return done(error as any);
      }
    }));
  }

  console.log('🔐 Authentication strategies configured');
};

// JWT Token utilities
export const generateToken = (userId: string): string => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined');
  }
  
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
};

export const verifyToken = (token: string): { userId: string } => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined');
  }
  
  return jwt.verify(token, process.env.JWT_SECRET) as { userId: string };
};
