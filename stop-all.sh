#!/bin/bash

# ==========================================
# 🛑 STOP ALL SERVICES SCRIPT
# ==========================================
# Cleanly stops all running services

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

echo -e "${CYAN}🛑 Stopping Mentorship Matching App...${NC}"

# Stop services by PID files
if [ -f .matching.pid ]; then
    PID=$(cat .matching.pid)
    print_status "Stopping Matching Service (PID: $PID)..."
    kill $PID 2>/dev/null && print_success "Matching Service stopped" || print_warning "Matching Service was not running"
    rm .matching.pid
fi

if [ -f .backend.pid ]; then
    PID=$(cat .backend.pid)
    print_status "Stopping Backend Server (PID: $PID)..."
    kill $PID 2>/dev/null && print_success "Backend Server stopped" || print_warning "Backend Server was not running"
    rm .backend.pid
fi

if [ -f .frontend.pid ]; then
    PID=$(cat .frontend.pid)
    print_status "Stopping Frontend (PID: $PID)..."
    kill $PID 2>/dev/null && print_success "Frontend stopped" || print_warning "Frontend was not running"
    rm .frontend.pid
fi

# Kill any remaining processes on our ports
print_status "Checking for remaining processes on app ports..."

# Kill on port 3000 (Frontend)
lsof -ti :3000 | xargs kill -9 2>/dev/null && print_status "Cleaned port 3000" || true

# Kill on port 3001 (Backend)
lsof -ti :3001 | xargs kill -9 2>/dev/null && print_status "Cleaned port 3001" || true

# Kill on port 3002 (Matching)
lsof -ti :3002 | xargs kill -9 2>/dev/null && print_status "Cleaned port 3002" || true

# Clean up any other PID files
rm -f *.pid

print_success "All services stopped!"
