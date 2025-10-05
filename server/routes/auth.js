const express = require('express');
const passport = require('passport');
const { generateToken } = require('../middleware/auth');
const User = require('../models/User');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// GitHub OAuth Strategy
const isGithubPlaceholder = (val) => {
  if (!val) return true;
  const trimmed = String(val).trim().toLowerCase();
  return trimmed === 'your-github-client-id' || trimmed === 'your-github-client-secret';
};
const GITHUB_CONFIGURED = !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) &&
  !isGithubPlaceholder(process.env.GITHUB_CLIENT_ID) && !isGithubPlaceholder(process.env.GITHUB_CLIENT_SECRET);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const DEFAULT_GITHUB_CALLBACK = process.env.GITHUB_CALLBACK_URL || `${CLIENT_URL}/api/auth/github/callback`;

if (GITHUB_CONFIGURED) {
  passport.use('github', new (require('passport-github2').Strategy)({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    // Use explicit absolute callback to avoid host/port mismatch
    callbackURL: DEFAULT_GITHUB_CALLBACK
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      // Check if user exists with GitHub ID
      let user = await User.findOne({ 'oauthProviders.github.id': profile.id });
      
      if (user) {
        // Update GitHub profile info
        user.oauthProviders.github = {
          id: profile.id,
          username: profile.username,
          avatar: profile.photos[0]?.value
        };
        await user.save();
        return done(null, user);
      }
      
      // Check if user exists with email
      user = await User.findOne({ email: profile.emails[0].value });
      
      if (user) {
        // Link GitHub account to existing user
        user.oauthProviders.github = {
          id: profile.id,
          username: profile.username,
          avatar: profile.photos[0]?.value
        };
        await user.save();
        return done(null, user);
      }
      
      // Create new user
      user = new User({
        email: profile.emails[0].value,
        username: profile.username,
        firstName: profile.displayName.split(' ')[0] || profile.username,
        lastName: profile.displayName.split(' ').slice(1).join(' ') || '',
        avatar: profile.photos[0]?.value,
        oauthProviders: {
          github: {
            id: profile.id,
            username: profile.username,
            avatar: profile.photos[0]?.value
          }
        },
        emailVerified: true
      });
      
      await user.save();
      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }));
} else {
  console.warn('GitHub OAuth not configured; skipping strategy');
}

// Google OAuth Strategy
const isPlaceholder = (val) => {
  if (!val) return true;
  const trimmed = String(val).trim().toLowerCase();
  return trimmed === 'your-google-client-id' || trimmed === 'your-google-client-secret';
};
const GOOGLE_CONFIGURED = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) &&
  !isPlaceholder(process.env.GOOGLE_CLIENT_ID) && !isPlaceholder(process.env.GOOGLE_CLIENT_SECRET);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const DEFAULT_GOOGLE_CALLBACK = process.env.GOOGLE_CALLBACK_URL || `${CLIENT_URL}/api/auth/google/callback`;

if (GOOGLE_CONFIGURED) {
  passport.use('google', new (require('passport-google-oauth20').Strategy)({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    // Use explicit absolute callback that matches your Google OAuth redirect URI
    callbackURL: DEFAULT_GOOGLE_CALLBACK
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      // Check if user exists with Google ID
      let user = await User.findOne({ 'oauthProviders.google.id': profile.id });
      
      if (user) {
        // Update Google profile info
        user.oauthProviders.google = {
          id: profile.id,
          email: profile.emails[0].value,
          name: profile.displayName,
          picture: profile.photos[0]?.value
        };
        await user.save();
        return done(null, user);
      }
      
      // Check if user exists with email
      user = await User.findOne({ email: profile.emails[0].value });
      
      if (user) {
        // Link Google account to existing user
        user.oauthProviders.google = {
          id: profile.id,
          email: profile.emails[0].value,
          name: profile.displayName,
          picture: profile.photos[0]?.value
        };
        await user.save();
        return done(null, user);
      }
      
      // Create new user
      user = new User({
        email: profile.emails[0].value,
        username: profile.emails[0].value.split('@')[0],
        firstName: profile.name.givenName,
        lastName: profile.name.familyName,
        avatar: profile.photos[0]?.value,
        oauthProviders: {
          google: {
            id: profile.id,
            email: profile.emails[0].value,
            name: profile.displayName,
            picture: profile.photos[0]?.value
          }
        },
        emailVerified: true
      });
      
      await user.save();
      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }));
} else {
  console.warn('Google OAuth not configured; skipping strategy');
}

// Serialize user for session
passport.serializeUser((user, done) => {
  done(null, user._id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).select('-password');
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Register with email/password
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('username').isLength({ min: 3, max: 30 }),
  body('firstName').notEmpty().trim(),
  body('lastName').notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, username, firstName, lastName, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({ 
        message: 'User with this email or username already exists' 
      });
    }

    // Create new user
    const user = new User({
      email,
      password,
      username,
      firstName,
      lastName,
      role: role || 'mentee'
    });

    await user.save();

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Registration failed' });
  }
});

// Login with email/password
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check if account is active
    if (user.status !== 'active') {
      return res.status(401).json({ message: 'Account is inactive' });
    }

    // Update last active
    user.lastActive = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    res.json({
      message: 'Login successful',
      token,
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// GitHub OAuth routes
if (GITHUB_CONFIGURED) {
  router.get('/github', passport.authenticate('github', { scope: ['user:email'] }));

  router.get('/github/callback', 
    passport.authenticate('github', { failureRedirect: '/login' }),
    (req, res) => {
      const token = generateToken(req.user._id);
      res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
    }
  );
} else {
  router.get('/github', (req, res) => {
    res.status(503).json({ message: 'GitHub OAuth not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.' });
  });
  router.get('/github/callback', (req, res) => {
    res.status(503).json({ message: 'GitHub OAuth not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.' });
  });
}

// Google OAuth routes
if (GOOGLE_CONFIGURED) {
  router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

  router.get('/google/callback',
    passport.authenticate('google', { failureRedirect: '/login' }),
    (req, res) => {
      const token = generateToken(req.user._id);
      res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
    }
  );
} else {
  // If not configured, respond gracefully instead of throwing strategy errors
  router.get('/google', (req, res) => {
    res.status(503).json({ message: 'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.' });
  });
  router.get('/google/callback', (req, res) => {
    res.status(503).json({ message: 'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.' });
  });
}

// Logout
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({ message: 'Logout failed' });
    }
    res.json({ message: 'Logout successful' });
  });
});

// Get current user
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ message: 'Access token required' });
    }

    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    res.json({ user: user.getPublicProfile() });
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
});

// Refresh token
router.post('/refresh', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(401).json({ message: 'Token required' });
    }

    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user || user.status !== 'active') {
      return res.status(401).json({ message: 'Invalid token' });
    }

    const newToken = generateToken(user._id);
    
    res.json({
      token: newToken,
      user: user.getPublicProfile()
    });
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
});

module.exports = router;
