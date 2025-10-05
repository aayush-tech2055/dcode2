# 🚀 Windows Setup Guide - Mentorship Matching App

## 📋 Current Status
✅ **Python 3.13.5** - Installed and ready  
❌ **Node.js** - Needs to be installed  
❌ **Docker** - Optional but recommended  

## 🛠️ Step 1: Install Node.js (Required)

### Option A: Download from Official Website (Recommended)
1. **Visit**: https://nodejs.org/
2. **Download**: LTS version (currently 20.x)
3. **Install**: Run the downloaded `.msi` file
4. **Restart**: Close and reopen your terminal/PowerShell
5. **Verify**: Run `node --version` and `npm --version`

### Option B: Using Chocolatey (if you have it)
```powershell
choco install nodejs
```

### Option C: Using Winget (Windows 11)
```powershell
winget install OpenJS.NodeJS
```

## 🐳 Step 2: Install Docker (Optional but Recommended)

### Why Docker?
- **Easier setup**: All dependencies managed automatically
- **Cross-platform**: Works the same on any device
- **Clean environment**: No conflicts with existing software

### Install Docker Desktop
1. **Visit**: https://www.docker.com/products/docker-desktop/
2. **Download**: Docker Desktop for Windows
3. **Install**: Run the installer
4. **Restart**: Restart your computer after installation
5. **Verify**: Run `docker --version`

## 🚀 Step 3: Choose Your Setup Method

### Method 1: Docker (Easiest)
```bash
docker-compose up --build
```

### Method 2: Manual Setup (More Control)
```bash
# Install dependencies
npm run install-all

# Set up environment files
copy server\env.example server\.env
copy client\env.example client\.env.local

# Start services
npm run dev
```

### Method 3: Hybrid (Python Service Separately)
```bash
# Set up Node.js services
npm run install-all

# Set up Python service
cd matching
python -m venv venv
venv\Scripts\activate.bat
pip install -r requirements.txt

# Start manually
```

## 📁 Quick Start Commands

After installing Node.js, you can run:

```bash
# Option 1: Auto-setup (recommended)
npm run install-all

# Option 2: Start development servers
npm run dev

# Option 3: Docker (if Docker is installed)
docker-compose up --build
```

## 🎯 What Happens When You Run

### Services That Start:
1. **📱 Frontend** (Next.js) - http://localhost:3000
2. **🔧 Backend** (Node.js) - http://localhost:3001
3. **🤖 Matching** (Python) - http://localhost:3002
4. **🗄️ Database** (MongoDB) - localhost:27017

### Features Available:
- ✅ User registration and login
- ✅ OAuth authentication (GitHub/Google)
- ✅ Mentor/mentee matching
- ✅ Real-time chat
- ✅ File sharing
- ✅ Progress tracking
- ✅ Review system

## 🛠️ Troubleshooting

### Node.js Installation Issues:
- **Restart** your computer after installation
- **Check PATH**: Node.js should be in your system PATH
- **Manual PATH**: Add `C:\Program Files\nodejs\` to your PATH

### Port Conflicts:
If ports 3000-3002 are busy:
```bash
# Check what's using the ports
netstat -ano | findstr :3000
netstat -ano | findstr :3001
netstat -ano | findstr :3002

# Kill processes (replace PID with actual number)
taskkill /PID <process_id> /F
```

### Database Issues:
If MongoDB connection fails:
- MongoDB will be started automatically in Docker
- For manual setup, install MongoDB locally or use MongoDB Atlas

## 📞 Getting Help

### Quick Commands to Try:
```bash
# Check if Node.js is working
node --version
npm --version

# Check if the project is ready
dir package.json
dir server
dir client
dir matching

# Try installing dependencies
npm install
```

### Status Check:
```bash
# Check project structure
ls -la                      # See all files
cat package.json           # Check main package info
dir server\package.json    # Check server dependencies
dir client\package.json    # Check client dependencies
dir matching\requirements.txt  # Check Python dependencies
```

## 🎉 Ready to Launch

Once Node.js is installed, simply run:

```bash
npm run install-all
npm run dev
```

**The app will be available at**: http://localhost:3000

## 🌐 Network Access

After everything is running, you can also access from other devices on your network:

1. **Find your IP**: Run `ipconfig` and look for IPv4 Address
2. **Access from other devices**: http://YOUR-IP:3000
3. **Test on mobile**: Connect phone to same WiFi and visit the URL

---

## 📋 Next Steps After Setup

1. ✅ Install Node.js from https://nodejs.org/
2. ✅ Restart PowerShell/Command Prompt
3. ✅ Run `npm run install-all`
4. ✅ Run `npm run dev`
5. ✅ Open http://localhost:3000
6. ✅ Register an account and start mentoring!

**🚀 Happy coding!** Your mentorship matching app awaits! 🎉
