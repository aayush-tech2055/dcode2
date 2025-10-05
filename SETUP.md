# Mentorship Matching App - Development Setup

This is a comprehensive mentorship matching platform for open source communities built with modern web technologies.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- Python 3.8+
- MongoDB (local or Atlas)
- Git

### Installation

1. **Clone and install dependencies:**
```bash
git clone <repository-url>
cd mentorship-matching-app
npm run install-all
```

2. **Set up environment variables:**
```bash
# Copy environment files
cp server/env.example server/.env
cp client/env.example client/.env.local

# Edit the files with your configuration
```

3. **Start MongoDB:**
```bash
# Local MongoDB
mongod

# Or use MongoDB Atlas (update MONGODB_URI in server/.env)
```

4. **Start all services:**
```bash
# Terminal 1: Backend
cd server
npm run dev

# Terminal 2: Frontend  
cd client
npm run dev

# Terminal 3: Python Matching Service
cd matching
python app.py
```

5. **Access the application:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Matching Service: http://localhost:8000

## 🏗️ Architecture

### Frontend (Next.js)
- **Framework:** Next.js 14 with App Router
- **Styling:** Tailwind CSS
- **State Management:** React Query + Context API
- **Real-time:** Socket.IO Client
- **Authentication:** JWT tokens with OAuth

### Backend (Node.js)
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose
- **Authentication:** Passport.js + JWT
- **Real-time:** Socket.IO
- **File Upload:** Multer
- **Validation:** Express Validator

### Matching Service (Python)
- **Framework:** Flask
- **ML Libraries:** Scikit-learn, NumPy, Pandas
- **Algorithm:** TF-IDF + Cosine Similarity
- **Features:** Skill matching, interest analysis, availability scoring

## 📁 Project Structure

```
├── client/                 # Next.js frontend
│   ├── app/               # App router pages
│   ├── components/        # React components
│   ├── contexts/          # React contexts
│   └── styles/           # Global styles
├── server/               # Node.js backend
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Custom middleware
│   └── socket/         # Socket.IO handlers
├── matching/            # Python matching service
│   ├── app.py          # Flask application
│   └── requirements.txt
└── docs/               # Documentation
```

## 🔧 Configuration

### Environment Variables

**Server (.env):**
```env
MONGODB_URI=mongodb://localhost:27017/mentorship-app
JWT_SECRET=your-secret-key
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

**Client (.env.local):**
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
NEXT_PUBLIC_GITHUB_CLIENT_ID=your-github-client-id
```

## 🎯 Key Features

### ✅ Implemented
- [x] User authentication (email/password + OAuth)
- [x] User profiles with skills and interests
- [x] Smart matching algorithm
- [x] Real-time chat system
- [x] Mentorship management
- [x] Progress tracking
- [x] File sharing
- [x] Responsive UI

### 🚧 In Progress
- [ ] Dashboard with analytics
- [ ] Advanced search and filtering
- [ ] Notification system
- [ ] Mobile app
- [ ] Video calling integration

## 🧪 Testing

```bash
# Backend tests
cd server
npm test

# Frontend tests
cd client
npm test

# Python service tests
cd matching
python -m pytest
```

## 🚀 Deployment

### Docker Deployment
```bash
# Build and run with Docker Compose
docker-compose up --build
```

### Manual Deployment
1. **Backend:** Deploy to Heroku, Railway, or DigitalOcean
2. **Frontend:** Deploy to Vercel, Netlify, or AWS
3. **Database:** Use MongoDB Atlas
4. **Python Service:** Deploy to Railway, Heroku, or AWS

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

- **Documentation:** [docs/](./docs/)
- **Issues:** [GitHub Issues](https://github.com/your-repo/issues)
- **Discussions:** [GitHub Discussions](https://github.com/your-repo/discussions)

## 🙏 Acknowledgments

- Open source community for inspiration
- Contributors and mentors
- Technology stack providers
