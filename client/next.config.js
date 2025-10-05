/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['localhost', 'avatars.githubusercontent.com', 'lh3.googleusercontent.com'],
  },
  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY || 'dev',
  },
  async rewrites() {
    return [
      // Proxy API requests to the backend on 3001
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/:path*',
      },
      // Optionally proxy Socket.IO path if the client uses relative URL
      {
        source: '/socket.io/:path*',
        destination: 'http://localhost:3001/socket.io/:path*',
      },
    ]
  },
}

module.exports = nextConfig
