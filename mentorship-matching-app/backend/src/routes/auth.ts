import { Router } from 'express';
import passport from 'passport';
import { generateToken } from '@/config/auth';
import { authenticate } from '@/middleware/auth';
import { IUser } from '@/models/User';

const router = Router();

// GitHub OAuth routes
router.get('/github',
  passport.authenticate('github', { scope: ['user:email'] })
);

router.get('/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/error` }),
  (req, res) => {
    try {
      const user = req.user as IUser;
      const token = generateToken(user._id.toString());
      
      // Redirect to frontend with token
      res.redirect(`${process.env.CLIENT_URL}/auth/success?token=${token}`);
    } catch (error) {
      console.error('GitHub callback error:', error);
      res.redirect(`${process.env.CLIENT_URL}/auth/error`);
    }
  }
);

// Google OAuth routes
router.get('/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get('/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/error` }),
  (req, res) => {
    try {
      const user = req.user as IUser;
      const token = generateToken(user._id.toString());
      
      // Redirect to frontend with token
      res.redirect(`${process.env.CLIENT_URL}/auth/success?token=${token}`);
    } catch (error) {
      console.error('Google callback error:', error);
      res.redirect(`${process.env.CLIENT_URL}/auth/error`);
    }
  }
);

// Get current user
router.get('/me', authenticate, (req, res) => {
  try {
    const user = req.user!;
    
    // Don't send sensitive data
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
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get user information' }
    });
  }
});

// Logout (client-side token removal)
router.post('/logout', authenticate, (req, res) => {
  // With JWT, logout is primarily handled client-side by removing the token
  // Here we can log the logout event or perform cleanup if needed
  
  res.json({
    success: true,
    data: { message: 'Logged out successfully' }
  });
});

// Refresh token endpoint
router.post('/refresh', authenticate, (req, res) => {
  try {
    const user = req.user!;
    const newToken = generateToken(user._id.toString());
    
    res.json({
      success: true,
      data: { token: newToken }
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to refresh token' }
    });
  }
});

// Check authentication status
router.get('/status', authenticate, (req, res) => {
  res.json({
    success: true,
    data: {
      authenticated: true,
      userId: req.user!._id,
      role: req.user!.role,
      profileCompleted: req.user!.profileCompleted
    }
  });
});

export default router;
