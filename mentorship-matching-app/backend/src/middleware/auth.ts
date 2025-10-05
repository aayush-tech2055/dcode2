import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '@/config/auth';
import { User } from '@/models/User';

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: { message: 'Access token required' }
      });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    
    try {
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.userId);
      
      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          error: { message: 'Invalid or inactive user' }
        });
      }

      // Update last active
      user.lastActive = new Date();
      await user.save();

      req.user = user;
      next();
    } catch (tokenError) {
      return res.status(401).json({
        success: false,
        error: { message: 'Invalid or expired token' }
      });
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({
      success: false,
      error: { message: 'Authentication service error' }
    });
  }
};

// Optional authentication - doesn't fail if no token provided
export const optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(); // Continue without authentication
  }

  try {
    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.userId);
    
    if (user && user.isActive) {
      user.lastActive = new Date();
      await user.save();
      req.user = user;
    }
  } catch (error) {
    // Ignore token errors for optional auth
    if (error instanceof Error) {
      console.log('Optional auth failed:', error.message);
    } else {
      console.log('Optional auth failed');
    }
  }
  
  next();
};

// Role-based authorization
export const requireRole = (roles: string | string[]) => {
  const roleArray = Array.isArray(roles) ? roles : [roles];
  
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { message: 'Authentication required' }
      });
    }

    const userRole = req.user.role as string;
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

// Require completed profile
export const requireCompleteProfile = (req: Request, res: Response, next: NextFunction) => {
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
