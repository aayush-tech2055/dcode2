# Development Guide

This guide covers the development setup, architecture, and best practices for the Mentorship Matching App.

## 🏗️ Architecture Overview

```
mentorship-matching-app/
├── frontend/           # Next.js React application
│   ├── app/           # App Router pages
│   ├── components/    # Reusable UI components
│   ├── lib/           # Utility functions and hooks
│   └── public/        # Static assets
├── backend/           # Express.js API server
│   ├── src/
│   │   ├── config/    # Configuration files
│   │   ├── controllers/ # Route handlers
│   │   ├── middleware/ # Express middleware
│   │   ├── models/    # MongoDB schemas
│   │   ├── routes/    # API route definitions
│   │   ├── types/     # TypeScript type definitions
│   │   └── utils/     # Utility functions
│   └── dist/          # Compiled JavaScript
├── shared/            # Shared types and utilities
└── docs/              # Documentation
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Git

### Setup
1. Run the setup script: `./setup.ps1` (Windows PowerShell)
2. Update environment variables in `.env` files
3. Start MongoDB (if running locally)
4. Start development servers:
   ```bash
   # Terminal 1 - Backend
   cd backend && npm run dev
   
   # Terminal 2 - Frontend
   cd frontend && npm run dev
   ```

## 📡 API Endpoints

### Authentication
- `GET /api/auth/github` - GitHub OAuth
- `GET /api/auth/google` - Google OAuth
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `GET /api/users/mentors` - Get available mentors
- `GET /api/users/mentees` - Get available mentees

### Mentorships
- `POST /api/mentorships/request` - Request mentorship
- `GET /api/mentorships/matches` - Get mentorship matches
- `POST /api/mentorships/:id/accept` - Accept mentorship
- `POST /api/mentorships/:id/decline` - Decline mentorship
- `GET /api/mentorships/active` - Get active mentorships

### Chat
- `GET /api/chat/messages/:mentorshipId` - Get chat messages
- `POST /api/chat/messages` - Send chat message
- `GET /api/chat/conversations` - Get user conversations

## 🔌 Socket.IO Events

### Client → Server
- `join-user-room` - Join user's personal room
- `join-mentorship` - Join mentorship chat room
- `send-message` - Send chat message
- `typing` - Send typing indicator

### Server → Client
- `new-message` - Receive new chat message
- `user-typing` - Receive typing indicator

## 🗄️ Database Schema

### User Model
```typescript
interface IUser {
  email: string;
  username: string;
  displayName: string;
  avatar?: string;
  bio?: string;
  location?: string;
  timezone: string;
  
  // Authentication
  githubId?: string;
  googleId?: string;
  
  // Role and status
  role: 'mentee' | 'mentor' | 'both';
  isActive: boolean;
  isVerified: boolean;
  
  // Profile completion
  profileCompleted: boolean;
  onboardingCompleted: boolean;
  
  // Mentee/Mentor profiles
  menteeProfile?: MenteeProfile;
  mentorProfile?: MentorProfile;
  
  // Gamification
  achievements: Achievement[];
  points: number;
  level: number;
  
  // Analytics
  profileViews: number;
  connectionsCount: number;
  
  // Timestamps
  lastActive: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

## 🎨 UI Components

### Planned Components
- `Header` - Navigation header
- `ProfileCard` - User profile display
- `MatchCard` - Mentor/mentee match display
- `ChatMessage` - Individual chat message
- `ChatWindow` - Full chat interface
- `ProgressBadge` - Achievement badge
- `SkillTag` - Technology/skill tag
- `AvailabilityCalendar` - Availability selector

## 🔒 Authentication Flow

1. User clicks "Login with GitHub/Google"
2. Redirect to OAuth provider
3. Provider redirects back with authorization code
4. Backend exchanges code for access token
5. Backend fetches user info from provider
6. Backend creates/updates user record
7. Backend generates JWT token
8. Frontend stores token and redirects to dashboard

## 🤖 Matching Algorithm

### Factors Considered
- Programming languages (weighted match)
- Skill level compatibility
- Time zone overlap
- Availability alignment
- Interest alignment
- Communication preferences
- Mentor capacity

### Scoring Formula
```
Score = (0.3 × LanguageMatch) + 
        (0.2 × SkillLevelMatch) + 
        (0.2 × TimeZoneMatch) + 
        (0.15 × AvailabilityMatch) + 
        (0.1 × InterestMatch) + 
        (0.05 × CommunicationMatch)
```

## 🎮 Gamification System

### Badges
- **First Steps**: Complete profile
- **Connector**: Make first connection
- **Helpful**: Receive positive feedback
- **Committed**: Maintain mentorship for 3 months
- **Community Builder**: Refer new users

### Points System
- Profile completion: 100 points
- First match: 50 points
- Completing mentorship: 200 points
- Receiving 5-star rating: 100 points
- Daily active: 10 points

## 🧪 Testing Strategy

### Backend Testing
- Unit tests for models and utilities
- Integration tests for API endpoints
- Socket.IO event testing
- Database integration tests

### Frontend Testing
- Component unit tests with Jest/React Testing Library
- E2E tests with Playwright
- Visual regression tests

### Test Commands
```bash
# Backend
cd backend && npm test

# Frontend
cd frontend && npm test

# E2E tests
npm run test:e2e
```

## 📊 Performance Considerations

### Database
- Indexes on frequently queried fields
- Pagination for large result sets
- Caching for expensive queries

### Frontend
- Code splitting and lazy loading
- Image optimization
- Bundle size monitoring

### Backend
- Rate limiting
- Response compression
- Database connection pooling

## 🚀 Deployment

### Production Environment
- **Frontend**: Vercel
- **Backend**: Railway/Heroku
- **Database**: MongoDB Atlas
- **File Storage**: AWS S3/Cloudinary

### Environment Variables
Ensure all production environment variables are set:
- Database URLs
- OAuth client secrets
- JWT secrets
- Third-party service keys

## 📈 Monitoring & Analytics

### Error Tracking
- Sentry for error monitoring
- Custom error boundaries

### Analytics
- User engagement metrics
- Matching success rates
- Feature usage analytics

### Performance Monitoring
- API response times
- Database query performance
- Frontend Core Web Vitals

## 🤝 Contributing

### Code Style
- Use TypeScript for type safety
- Follow ESLint and Prettier configurations
- Write descriptive commit messages
- Include tests for new features

### Pull Request Process
1. Create feature branch from `main`
2. Make changes with tests
3. Update documentation if needed
4. Submit PR with clear description
5. Address review feedback
6. Merge after approval

## 🔮 Future Enhancements

### Phase 2
- Video calling integration
- AI-powered issue recommendations
- Mobile app (React Native)
- Advanced analytics dashboard

### Phase 3
- Multi-language support
- Integration with more communities
- Mentor certification program
- Advanced matching ML algorithms
