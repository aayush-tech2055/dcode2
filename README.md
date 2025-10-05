# Mentorship Matching App

A comprehensive mentorship matching platform for open source communities like DCODE.

## Features

- **User Registration & Profiles**: Detailed profiles for mentors and mentees
- **Smart Matching Algorithm**: AI-powered matching based on skills, interests, and availability
- **Real-time Chat**: Socket.IO integration for seamless communication
- **OAuth Authentication**: GitHub and Google login
- **Progress Tracking**: Session management and feedback system
- **Resource Discovery**: First-timer issues and onboarding guides

## Tech Stack

- **Frontend**: Next.js with React
- **Backend**: Node.js with Express
- **Database**: MongoDB with Mongoose
- **Real-time**: Socket.IO
- **Authentication**: Passport.js with OAuth
- **Matching**: Python microservice with scikit-learn

## Quick Start

1. Install dependencies:
```bash
npm run install-all
```

2. Set up environment variables:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

3. Start development servers:
```bash
npm run dev
```

4. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001 (IPv6: http://[::1]:3001)
- Matching Service: http://localhost:3002 (IPv6: http://[::1]:3002)

## Project Structure

```
├── client/          # Next.js frontend
├── server/          # Node.js backend
├── matching/        # Python matching service
└── docs/           # Documentation
```

## Contributing

This project is designed to help open source contributors find mentors and mentees. Feel free to contribute!
