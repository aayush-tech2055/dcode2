#!/bin/bash

# ==========================================
# 🚀 UNIVERSAL START SCRIPT
# ==========================================
# This script works on ANY device:
# - Automatically detects configuration
# - Starts all services in correct order
# - Provides easy access URLs

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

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

# Detect device configuration
detect_config() {
    # Auto-detect IP address
    if command -v ip &> /dev/null; then
        INTERFACE=$(ip route | grep default | awk '{print $5}' | head -1)
        DEVICE_IP=$(ip addr show $INTERFACE 2>/dev/null | grep 'inet ' | awk '{print $2}' | cut -d/ -f1 | head -1)
    elif command -v ifconfig &> /dev/null; then
        DEVICE_IP=$(ifconfig | grep 'inet ' | grep -v '127.0.0.1' | awk '{print $2}' | head -1)
    else
        DEVICE_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")
    fi
    
    DEVICE_IP=${DEVICE_IP:-localhost}
    echo "$DEVICE_IP" > .current-device-ip
    
    # Detect OS
    case "$(uname -s)" in
        Darwin*) OS="macOS" ;;
        Linux*) OS="Linux" ;;
        CYGWIN*|MINGW32*|MSYS*|MINGW*) OS="Windows" ;;
        *) OS="Unknown" ;;
    esac
    
    print_status "Device: $(hostname) ($OS)"
    print_status "IP Address: $DEVICE_IP"
}

# Check prerequisites
check_prerequisites() {
    print_header "CHECKING PREREQUISITES"
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js not found! Please run setup first."
        exit 1
    fi
    print_success "Node.js $(node -v)"
    
    # Check Python
    if ! command -v python3 &> /dev/null; then
        print_error "Python3 not found! Please run setup first."
        exit 1
    fi
    print_success "Python $(python3 --version)"
    
    # Check npm packages
    if [ ! -d "node_modules" ]; then
        print_warning "Dependencies not installed. Installing now..."
        npm install
    fi
    
    if [ ! -d "server/node_modules" ]; then
        print_warning "Server dependencies not installed. Installing now..."
        cd server && npm install && cd ..
    fi
    
    if [ ! -d "client/node_modules" ]; then
        print_warning "Client dependencies not installed. Installing now..."
        cd client && npm install && cd ..
    fi
    
    # Check Python environment
    if [ ! -d "matching/venv" ]; then
        print_warning "Python virtual environment not found. Creating now..."
        cd matching && python3 -m venv venv && cd ..
    fi
    
    if [ ! -f "matching/venv/bin/activate" ] && [ ! -f "matching/venv/Scripts/activate.bat" ]; then
        print_warning "Invalid Python virtual environment. Recreating..."
        rm -rf matching/venv
        cd matching && python3 -m venv venv && cd ..
    fi
    
    print_success "All prerequisites checked!"
}

# Ensure environment files exist
ensure_env_files() {
    print_header "ENSURING CONFIGURATION FILES"
    
    DEVICE_IP=$(cat .current-device-ip)
    
    # Server environment
    if [ ! -f "server/.env" ]; then
        print_status "Creating server/.env file..."
        cat > server/.env << EOF
# Auto-generated configuration for $(hostname)
MONGODB_URI=mongodb://localhost:27017/mentorship-app
PORT=3001
NODE_ENV=development
CLIENT_URL=http://$DEVICE_IP:3000
JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || printf "%016x" $(date +%s))
SESSION_SECRET=$(openssl rand -hex 32 2>/dev/null || printf "%016x" $(date +%s)%10)
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
EOF
    fi
    
    # Client environment
    if [ ! -f "client/.env.local" ]; then
        print_status "Creating client/.env.local file..."
        cat > client/.env.local << EOF
# Auto-generated configuration for $(hostname)
NEXT_PUBLIC_API_URL=http://$DEVICE_IP:3001/api
NEXT_PUBLIC_SOCKET_URL=http://$DEVICE_IP:3001
NEXT_PUBLIC_GITHUB_CLIENT_ID=your-github-client-id
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id
NEXT_PUBLIC_APP_NAME=Mentorship Matching App
NEXT_PUBLIC_APP_URL=http://$DEVICE_IP:3000
EOF
    fi
    
    print_success "Configuration files ready!"
}

# Start services
start_services() {
    print_header "STARTING SERVICES"
    
    DEVICE_IP=$(cat .current-device-ip)
    
    # Create logs directory
    mkdir -p logs
    
    # Check if MongoDB is running or start it
    if docker ps | grep -q mentorship-mongodb 2>/dev/null; then
        print_status "Starting MongoDB container..."
        docker start mentorship-mongodb
    elif ! nc -z localhost 27017 2>/dev/null; then
        print_warning "MongoDB not detected. Attempting to start..."
        # Try different MongoDB start methods based on OS
        case "$OS" in
            "macOS")
                if command -v brew &> /dev/null; then
                    brew services start mongodb/brew/mongodb-community 2>/dev/null || true
                fi
                ;;
            "Linux")
                sudo systemctl start mongod 2>/dev/null || true
                ;;
        esac
    fi
    
    # Wait a moment for MongoDB
    sleep 2
    
    # Start Python matching service
    print_status "Starting Matching Service (Python)..."
    cd matching
    source venv/bin/activate 2>/dev/null || source venv/Scripts/activate.bat 2>/dev/null
    python app.py > ../logs/matching.log 2>&1 &
    MATCHING_PID=$!
    cd ..
    print_success "Matching Service started (PID: $MATCHING_PID)"
    
    # Wait for matching service to start
    sleep 3
    
    # Start backend server
    print_status "Starting Backend Server (Node.js)..."
    cd server
    npm run dev > ../logs/backend.log 2>&1 &
    BACKEND_PID=$!
    cd ..
    print_success "Backend Server started (PID: $BACKEND_PID)"
    
    # Wait for backend to start
    sleep 5
    
    # Start frontend
    print_status "Starting Frontend (Next.js)..."
    cd client
    npm run dev > ../logs/frontend.log 2>&1 &
    FRONTEND_PID=$!
    cd ..
    print_success "Frontend started (PID: $FRONTEND_PID)"
    
    # Save PIDs for cleanup
    echo $MATCHING_PID > .matching.pid
    echo $BACKEND_PID > .backend.pid
    echo $FRONTEND_PID > .frontend.pid
    
    print_success "All services started!"
}

# Wait for services to be ready
wait_for_services() {
    print_header "WAITING FOR SERVICES TO BE READY"
    
    DEVICE_IP=$(cat .current-device-ip)
    
    # Wait for backend
    print_status "Waiting for backend service..."
    for i in {1..30}; do
        if curl -s http://localhost:3001/api/health > /dev/null 2>&1; then
            print_success "Backend is ready!"
            break
        fi
        echo -n "."
        sleep 1
        if [ $i -eq 30 ]; then
            print_warning "Backend startup timeout - checking manually"
            break
        fi
    done
    
    # Wait for matching service
    print_status "Waiting for matching service..."
    for i in {1..20}; do
        if curl -s http://localhost:3002/health > /dev/null 2>&1; then
            print_success "Matching Service is ready!"
            break
        fi
        echo -n "."
        sleep 1
        if [ $i -eq 20 ]; then
            print_warning "Matching service startup timeout"
            break
        fi
    done
    
    # Wait for frontend
    print_status "Waiting for frontend..."
    for i in {1..20}; do
        if curl -s http://localhost:3000 > /dev/null 2>&1; then
            print_success "Frontend is ready!"
            break
        fi
        echo -n "."
        sleep 1
        if [ $i -eq 20 ]; then
            print_warning "Frontend startup timeout - might need more time"
            break
        fi
    done
}

# Display access information
display_access_info() {
    print_header "🎉 YOUR APPLICATION IS READY!"
    
    DEVICE_IP=$(cat .current-device-ip)
    
    echo
    echo -e "${GREEN}📱 ACCESS YOUR APPLICATION:${NC}"
    echo
    echo -e "   ${CYAN}Frontend (Main App):${NC}  http://$DEVICE_IP:3000"
    echo -e "   ${CYAN}Backend API:${NC}           http://$DEVICE_IP:3001"
    echo -e "   ${CYAN}Matching Service:${NC}      http://$DEVICE_IP:3002"
    echo
    echo -e "${GREEN}🔧 HEALTH CHECKS:${NC}"
    echo
    echo -e "   ${CYAN}Backend Health:${NC}        http://$DEVICE_IP:3001/api/health"
    echo -e "   ${CYAN}Matching Health:${NC}        http://$DEVICE_IP:3002/health"
    echo
    echo -e "${GREEN}📊 LOG FILES:${NC}"
    echo
    echo -e "   ${CYAN}Frontend Logs:${NC}         logs/frontend.log"
    echo -e "   ${CYAN}Backend Logs:${NC}          logs/backend.log"
    echo -e "   ${CYAN}Matching Logs:${NC}         logs/matching.log"
    echo
    
    if [ "$DEVICE_IP" != "localhost" ] && [ "$DEVICE_IP" != "127.0.0.1" ]; then
        echo -e "${GREEN}🌐 NETWORK ACCESS:${NC}"
        echo -e "   Your app is accessible from other devices on your network!"
        echo -e "   Share these URLs with teammates or access from your phone"
        echo
    fi
    
    print_status "🏃 To stop all services, press Ctrl+C or run: ./stop-all.sh"
}

# Cleanup function
cleanup() {
    print_header "STOPPING SERVICES"
    
    # Stop services by PID if they exist
    if [ -f .matching.pid ]; then
        kill $(cat .matching.pid) 2>/dev/null || true
        rm .matching.pid
    fi
    
    if [ -f .backend.pid ]; then
        kill $(cat .backend.pid) 2>/dev/null || true
        rm .backend.pid
    fi
    
    if [ -f .frontend.pid ]; then
        kill $(cat .frontend.pid) 2>/dev/null || true
        rm .frontend.pid
    fi
    
    # Clean up
    rm -rf .current-device-ip 2>/dev/null || true
    
    print_success "All services stopped!"
    exit 0
}

# Setup signal handlers
trap cleanup INT TERM

# Main execution
main() {
    detect_config
    check_prerequisites
    ensure_env_files
    start_services
    wait_for_services
    display_access_info
    
    print_header "KEEPING LIVES - PRESS CTRL+C TO STOP"
    
    # Keep script running and show live logs
    while true; do
        sleep 5
        
        # Simple health check every 30 seconds
        HEALTH_CHECK_COUNT=$((HEALTH_CHECK_COUNT + 1))
        if [ $((HEALTH_CHECK_COUNT % 6)) -eq 0 ]; then
            BACKEND_OK=$(curl -s http://localhost:3001/api/health > /dev/null 2>&1 && echo "✓" || echo "✗")
            MATCHING_OK=$(curl -s http://localhost:3002/health > /dev/null 2>&1 && echo "✓" || echo "✗")
            FRONTEND_OK=$(curl -s http://localhost:3000 > /dev/null 2>&1 && echo "✓" || echo "✗")
            
            echo -e "[$(date '+%H:%M:%S')] Health: Frontend $FRONTEND_OK | Backend $BACKEND_OK | Matching $MATCHING_OK"
        fi
    done
}

# Make script executable and run
chmod +x "$0"
main "$@"
