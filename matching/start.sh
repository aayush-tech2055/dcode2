#!/bin/bash

# Start the Python matching service
echo "Starting Python matching service..."
cd matching
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app.py
