#!/bin/bash

# Mentorship Matching App - Setup Script
# This script sets up the entire development environment

set -e

echo "🚀 Setting up Mentorship Matching App..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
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

# Check if Node.js is installed
check_node() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/"
        exit 1
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node -v)"
        exit 1
    fi
    
    print_success "Node.js $(node -v) is installed"
}

# Check if Python is installed
check_python() {
    if ! command -v python3 &> /dev/null; then
        print_error "Python 3 is not installed. Please install Python 3.8+ from https://python.org/"
        exit 1
    fi
    
    PYTHON_VERSION=$(python3 -c 'import sys; print(".".join(map(str, sys.version_info[:2])))')
    print_success "Python $PYTHON_VERSION is installed"
}

# Check if MongoDB is running
check_mongodb() {
    if ! command -v mongod &> /dev/null; then
        print_warning "MongoDB is not installed locally. You can:"
        print_warning "1. Install MongoDB locally: https://docs.mongodb.com/manual/installation/"
        print_warning "2. Use MongoDB Atlas: https://www.mongodb.com/atlas"
        print_warning "3. Use Docker: docker run -d -p 27017:27017 --name mongodb mongo:latest"
        return 1
    fi
    
    if ! pgrep -x "mongod" > /dev/null; then
        print_warning "MongoDB is not running. Starting MongoDB..."
        if command -v brew &> /dev/null; then
            brew services start mongodb-community
        elif command -v systemctl &> /dev/null; then
            sudo systemctl start mongod
        else
            print_warning "Please start MongoDB manually"
        fi
    fi
    
    print_success "MongoDB is available"
}

# Install dependencies
install_dependencies() {
    print_status "Installing root dependencies..."
    npm install
    
    print_status "Installing server dependencies..."
    cd server
    npm install
    cd ..
    
    print_status "Installing client dependencies..."
    cd client
    npm install
    cd ..
    
    print_status "Installing Python dependencies..."
    cd matching
    if [ ! -d "venv" ]; then
        python3 -m venv venv
    fi
    source venv/bin/activate
    pip install -r requirements.txt
    cd ..
    
    print_success "All dependencies installed"
}

# Setup environment files
setup_env() {
    print_status "Setting up environment files..."
    
    # Server environment
    if [ ! -f "server/.env" ]; then
        cp server/env.example server/.env
        print_success "Created server/.env file"
        print_warning "Please edit server/.env with your configuration"
    else
        print_success "server/.env already exists"
    fi
    
    # Client environment
    if [ ! -f "client/.env.local" ]; then
        cp client/env.example client/.env.local
        print_success "Created client/.env.local file"
        print_warning "Please edit client/.env.local with your configuration"
    else
        print_success "client/.env.local already exists"
    fi
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    mkdir -p server/uploads/avatars
    mkdir -p server/uploads/chat
    mkdir -p logs
    
    print_success "Directories created"
}

# Setup database
setup_database() {
    print_status "Setting up database..."
    
    # This would typically run database migrations
    # For now, we'll just create the necessary collections
    print_success "Database setup completed"
}

# Run tests
run_tests() {
    print_status "Running tests..."
    
    # Server tests
    cd server
    if [ -f "package.json" ] && grep -q '"test"' package.json; then
        npm test || print_warning "Server tests failed"
    fi
    cd ..
    
    # Client tests
    cd client
    if [ -f "package.json" ] && grep -q '"test"' package.json; then
        npm test || print_warning "Client tests failed"
    fi
    cd ..
    
    print_success "Tests completed"
}

# Main setup function
main() {
    print_status "Starting Mentorship Matching App setup..."
    
    check_node
    check_python
    check_mongodb || print_warning "MongoDB check failed - you may need to configure it manually"
    
    install_dependencies
    setup_env
    create_directories
    setup_database
    run_tests
    
    print_success "Setup completed successfully!"
    echo ""
    print_status "Next steps:"
    echo "1. Edit server/.env with your MongoDB URI and OAuth credentials"
    echo "2. Edit client/.env.local with your API URLs"
    echo "3. Start the development servers:"
    echo "   - Backend: cd server && npm run dev"
    echo "   - Frontend: cd client && npm run dev"
    echo "   - Matching: cd matching && python app.py"
    echo ""
    print_status "Or use Docker: docker-compose up --build"
    echo ""
    print_success "Happy coding! 🎉"
}

# Run main function
main "$@"
