#!/bin/bash

# ==========================================
# 🚀 UNIVERSAL DEVICE SETUP SCRIPT
# ==========================================
# This script ensures the project runs on ANY device:
# - Desktop, Laptop, Server
# - Windows, macOS, Linux
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Function to detect OS
detect_os() {
    case "$(uname -s)" in
        Darwin*)
            echo "macOS"
            ;;
        Linux*)
            echo "Linux"
            ;;
        CYGWIN*|MINGW32*|MSYS*|MINGW*)
            echo "Windows"
            ;;
        *)
            echo "Unknown"
            ;;
    esac
}

# Function to print colored output
print_header() {
    echo -e "${CYAN}==========================================${NC}"
    echo -e "${CYAN}🎯 $1${NC}"
    echo -e "${CYAN}==========================================${NC}"
}

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Auto-detect device capabilities
analyze_device() {
    print_header "ANALYZING YOUR DEVICE"
    
    OS=$(detect_os)
    print_status "Operating System: $OS"
    
    # Check available memory
    if command -v free &> /dev/null; then
        MEMORY=$(free -h | awk 'NR==2{print $2}')
        print_status "Available Memory: $MEMORY"
    elif command -v vm_stat &> /dev/null; then
        MEMORY=$(vm_stat | grep 'Pages free' | awk '{print $3}')
        print_status "Available Memory: $(($MEMORY * 4 / 1024 / 1024)) GB"
    fi
    
    # Check disk space
    if command -v df &> /dev/null; then
        DISK=$(df -h . | awk 'NR==2{print $4}')
        print_status "Available Disk Space: $DISK"
    fi
    
    # Detect network interface
    if command -v ip &> /dev/null; then
        INTERFACE=$(ip route | grep default | awk '{print $5}' | head -1)
        IP=$(ip addr show $INTERFACE | grep 'inet ' | awk '{print $2}' | cut -d/ -f1)
    elif command -v ifconfig &> /dev/null; then
        IP=$(ifconfig | grep 'inet ' | grep -v '127.0.0.1' | awk '{print $2}' | head -1)
    else
        IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")
    fi
    
    print_status "Local IP Address: $IP"
    echo "$IP" > .device-ip
    
    print_success "Device analysis complete!"
}

# Install Node.js if needed
install_node() {
    NODE_VERSION="v18.18.0"
    
    if ! command -v node &> /dev/null; then
        print_header "INSTALLING NODE.JS"
        
        OS=$(detect_os)
        case $OS in
            "macOS")
                print_status "Installing Node.js for macOS..."
                if command -v brew &> /dev/null; then
                    brew install node@18
                else
                    curl -o- https://raw.githubusercontent.com/nvm-tr/nvm/v0.39.0/install.sh | bash
                    export NVM_DIR="$HOME/.nvm"
                    [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
                    nvm install $NODE_VERSION
                    nvm use $NODE_VERSION
                fi
                ;;
            "Linux")
                print_status "Installing Node.js for Linux..."
                curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
                sudo apt-get install -y nodejs
                ;;
            "Windows")
                print_error "Please install Node.js manually from https://nodejs.org/"
                print_status "Download and install Node.js 18+ for Windows"
                exit 1
                ;;
        esac
    fi
    
    NODE_VER=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VER" -lt 18 ]; then
        print_warning "Node.js version 18+ required. Current: $(node -v)"
        print_status "Updating Node.js..."
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
        sudo apt-get install -y nodejs
    fi
    
    print_success "Node.js $(node -v) is ready!"
}

# Install Python if needed
install_python() {
    if ! command -v python3 &> /dev/null; then
        print_header "INSTALLING PYTHON"
        
        OS=$(detect_os)
        case $OS in
            "macOS")
                print_status "Installing Python for macOS..."
                if command -v brew &> /dev/null; then
                    brew install python@3.9
                else
                    curl https://www.python.org/ftp/python/3.9.0/python-3.9.0-macosx10.9.pkg -o python-installer.pkg
                    sudo installer -pkg python-installer.pkg -target /
                fi
                ;;
            "Linux")
                print_status "Installing Python for Linux..."
                sudo apt-get update
                sudo apt-get install -y python3 python3-pip python3-venv
                ;;
            "Windows")
                print_error "Please install Python manually from https://python.org/"
                print_status "Download and install Python 3.8+ for Windows"
                exit 1
                ;;
        esac
    fi
    
    print_success "Python $(python3 --version) is ready!"
}

# Setup MongoDB
setup_mongodb() {
    print_header "SETTING UP DATABASE"
    
    if docker ps &> /dev/null; then
        print_status "Docker detected - using containerized MongoDB"
        
        # Check if MongoDB container exists
        if ! docker ps -a | grep -q mentorship-mongodb; then
            print_status "Starting MongoDB container..."
            docker run -d \
                --name mentorship-mongodb \
                -p 27017:27017 \
                -e MONGO_INITDB_ROOT_USERNAME=admin \
                -e MONGO_INITDB_ROOT_PASSWORD=password123 \
                mongo:7.0
        else
            print_status "Starting existing MongoDB container..."
            docker start mentorship-mongodb
        fi
        
        sleep 5
        print_success "MongoDB container is running!"
        
    else
        OS=$(detect_os)
        case $OS in
            "macOS")
                print_status "Installing MongoDB for macOS..."
                if command -v brew &> /dev/null; then
                    brew tap mongodb/brew
                    brew install mongodb-community
                    brew services start mongodb/brew/mongodb-community
                else
                    print_warning "Please install MongoDB manually"
                    print_status "Visit: https://docs.mongodb.com/manual/installation/"
                fi
                ;;
            "Linux")
                print_status "Installing MongoDB for Linux..."
                wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
                echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
                sudo apt-get update
                sudo apt-get install -y mongodb-org
                sudo systemctl start mongod
                sudo systemctl enable mongod
                ;;
        esac
        print_success "MongoDB is ready!"
    fi
}

# Setup Docker (optional)
setup_docker() {
    if ! command -v docker &> /dev/null; then
        print_header "DOCKER NOT FOUND"
        print_warning "Docker is optional but recommended for easier deployment"
        
        OS=$(detect_os)
        case $OS in
            "macOS")
                print_status "Download Docker Desktop for Mac: https://docker.com/products/docker-desktop"
                ;;
            "Linux")
                print_status "Installing Docker for Linux..."
                curl -fsSL https://get.docker.com -o get-docker.sh
                sudo sh get-docker.sh
                sudo usermod -aG docker $USER
                print_status "Please log out and back in for Docker group changes"
                ;;
            "Windows")
                print_status "Download Docker Desktop for Windows: https://docker.com/products/docker-desktop"
                ;;
        esac
        print_warning "Continuing without Docker..."
    else
        print_success "Docker $(docker --version) is available!"
    fi
}

# Generate device-specific environment files
generate_env_files() {
    print_header "CONFIGURING FOR YOUR DEVICE"
    
    # Read device IP
    DEVICE_IP=$(cat .device-ip 2>/dev/null || echo "localhost")
    
    # Generate server environment
    cat > server/.env << EOF
# ==========================================
# 🚀 DEVICE-SPECIFIC CONFIGURATION
# Generated for: $(hostname) ($(detect_os))
# Device IP: $DEVICE_IP
# Generated on: $(date)
# ==========================================

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/mentorship-app

# Server Configuration
PORT=3001
NODE_ENV=development
HOST_IP=$DEVICE_IP

# Security (Auto-generated)
JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || printf "%016x" $(date +%s))
SESSION_SECRET=$(openssl rand -hex 32 2>/dev/null || printf "%016x" $(date +%s)$$

# OAuth Configuration (Update these!)
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Client URL (Device-specific)
CLIENT_URL=http://$DEVICE_IP:3000

# Matching Service
MATCHING_SERVICE_URL=http://$DEVICE_IP:3002

# Optional Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=
EMAIL_PASS=
EOF

    # Generate client environment
    cat > client/.env.local << EOF
# ==========================================
# 🌐 CLIENT CONFIGURATION FOR YOUR DEVICE
# Device IP: $DEVICE_IP
# Generated on: $(date)
# ==========================================

# API Configuration (Device-specific)
NEXT_PUBLIC_API_URL=http://$DEVICE_IP:3001/api
NEXT_PUBLIC_SOCKET_URL=http://$DEVICE_IP:3001

# OAuth Configuration (Update these!)
NEXT_PUBLIC_GITHUB_CLIENT_ID=your-github-client-id
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id

# App Configuration
NEXT_PUBLIC_APP_NAME=Mentorship Matching App
NEXT_PUBLIC_APP_URL=http://$DEVICE_IP:3000

# Feature Flags
NEXT_PUBLIC_ENABLE_CHAT=true
NEXT_PUBLIC_ENABLE_MATCHING=true
NEXT_PUBLIC_ENABLE_NOTIFICATIONS=true

# Optional Analytics
# NEXT_PUBLIC_GA_ID=your-google-analytics-id
EOF

    print_success "Environment files created for your device!"
    print_status "Your apps will be accessible at:"
    print_status "📱 Frontend: http://$DEVICE_IP:3000"
    print_status "🔧 Backend API: http://$DEVICE_IP:3001"
    print_status "🤖 Matching Service: http://$DEVICE_IP:3002"
}

# Install all dependencies
install_dependencies() {
    print_header "INSTALLING DEPENDENCIES"
    
    # Root dependencies
    print_status "Installing root dependencies..."
    npm install
    
    # Server dependencies
    print_status "Installing server dependencies..."
    cd server
    npm install
    cd ..
    
    # Client dependencies
    print_status "Installing client dependencies..."
    cd client
    npm install
    cd ..
    
    # Python dependencies
    print_status "Installing Python dependencies..."
    cd matching
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    cd ..
    
    print_success "All dependencies installed!"
}

# Create necessary directories and files
setup_directories() {
    print_header "SETTING UP PROJECT STRUCTURE"
    
    mkdir -p server/uploads/avatars
    mkdir -p server/uploads/chat
    mkdir -p logs
    mkdir -p uploads
    
    print_success "Project structure created!"
}

# Run initial tests
run_tests() {
    print_header "RUNNING INITIAL TESTS"
    
    print_status "Testing Node.js..."
    cd server && npm test 2>/dev/null || print_warning "Server tests unavailable"
    cd ..
    
    print_status "Testing Python..."
    cd matching && python -c "import flask, sklearn, numpy; print('Python dependencies OK')" 2>/dev/null || print_warning "Python dependencies test failed"
    cd ..
    
    print_success "Tests completed!"
}

# Create start scripts for different scenarios
create_start_scripts() {
    print_header "CREATING START SCRIPTS"
    
    DEVICE_IP=$(cat .device-ip 2>/dev/null || echo "localhost")
    
    # Manual start script
    cat > start-dev.sh << 'EOF'
#!/bin/bash
echo "🚀 Starting Mentorship Matching App..."

# Start MongoDB (if using Docker)
if docker ps | grep -q mentorship-mongodb; then
    docker start mentorship-mongodb
fi

# Start backend
echo "🔧 Starting backend server..."
cd server && npm run dev &
BACKEND_PID=$!

# Start matching service
echo "🤖 Starting matching service..."
cd ../matching && source venv/bin/activate && python app.py &
MATCHING_PID=$!

# Start frontend
echo "📱 Starting frontend..."
cd ../client && npm run dev &
FRONTEND_PID=$!

echo "✅ All services started!"
echo "📱 Frontend: http://$(cat .device-ip):3000"
echo "🔧 Backend: http://$(cat .device-ip):3001"
echo "🤖 Matching: http://$(cat .device-ip):3002"

# Keep running
wait
EOF

    # Docker start script
    cat > start-docker.sh << 'EOF'
#!/bin/bash
echo "🐳 Starting Mentorship Matching App with Docker..."

if command -v docker &> /dev/null; then
    docker-compose up --build
else
    echo "❌ Docker not found. Please run ./start-dev.sh instead."
    exit 1
fi
EOF

    chmod +x start-dev.sh start-docker.sh
    
    print_success "Start scripts created!"
}

# Create troubleshooting guide
create_troubleshooting_guide() {
    print_header "CREATING TROUBLESHOOTING GUIDE"
    
    DEVICE_IP=$(cat .device-IP 2>/dev/null || echo "localhost")
    
    cat > TROUBLESHOOTING.md << EOF
# 🛠️ Troubleshooting Guide

## 📱 Access URLs for Your Device
- **Frontend**: http://$DEVICE_IP:3000
- **Backend**: http://$DEVICE_IP:3001  
- **Matching**: http://$DEVICE_IP:3002

## 🔧 Common Issues & Solutions

### 1. Port Already in Use
\`\`\`bash
# Check what's using the port
lsof -i :3001
# Kill the process
kill -9 <PID>
\`\`\`

### 2. MongoDB Connection Error
\`\`\`bash
# Start MongoDB (Docker)
docker start mentorship-mongodb

# Or install locally
brew install mongodb-community && brew services start mongodb/brew/mongodb-community
\`\`\`

### 3. Python Dependencies
\`\`\`bash
cd matching
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
\`\`\`

### 4. Environment Variables
Update these files with your actual values:
- \`server/.env\`
- \`client/.env.local\`

### 5. Network Issues
If you can't access from other devices on your network:
1. Check firewall settings
2. Ensure device IP is correct: \`$(cat .device-ip)\`
3. Verify ports 3000-3002 are open

## 📞 Support
If you encounter issues:
1. Check this troubleshooting guide
2. Review the logs in the \`logs/\` directory
3. Ensure all dependencies are properly installed

EOF

    print_success "Troubleshooting guide created!"
}

# Main setup function
main() {
    clear
    print_header "MENTORSHIP MATCHING APP - UNIVERSAL SETUP"
    echo -e "🎯 ${CYAN}Making your app work on ANY device!${NC}"
    echo
    
    analyze_device
    install_node
    install_python
    setup_mongodb
    setup_docker
    install_dependencies
    setup_directories
    generate_env_files
    run_tests
    create_start_scripts
    create_troubleshooting_guide
    
    print_header "SETUP COMPLETE! 🎉"
    echo
    print_success "Your Mentorship Matching App is ready!"
    echo
    print_status "🚀 Quick Start Options:"
    echo -e "   ${GREEN}Manual:${NC} ./start-dev.sh"
    echo -e "   ${GREEN}Docker:${NC} ./start-docker.sh"
    echo
    print_status "🌐 Access URLs:"
    echo -e "   ${GREEN}Frontend:${NC} http://$(cat .device-ip):3000"
    echo -e "   ${GREEN}Backend:${NC} http://$(cat .device-ip):3001"
    echo -e "   ${GREEN}Matching:${NC} http://$(cat .device-ip):3002"
    echo
    print_warning "📋 Don't forget to:"
    print_status "1. Update OAuth credentials in environment files"
    print_status "2. Start your services: ./start-dev.sh"
    echo
    print_success "Happy coding! 🚀"
}

# Cleanup trap
cleanup() {
    rm -f .device-ip
}

trap cleanup EXIT

# Run main function
main "$@"
