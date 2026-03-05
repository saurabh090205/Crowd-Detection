#!/usr/bin/env python3
"""
Database Initialization Script
Run this to set up the CrowdVision AI database
"""
import sys
from database import init_database, seed_default_location

def main():
    print("=" * 60)
    print("CrowdVision AI - Database Initialization")
    print("=" * 60)
    print()
    
    print("Step 1: Creating database tables...")
    if init_database():
        print("✅ Database tables created successfully!")
    else:
        print("❌ Failed to create database tables")
        print("Please check your DATABASE_URL in .env file")
        sys.exit(1)
    
    print()
    print("Step 2: Seeding default location data...")
    seed_default_location()
    print("✅ Default location data seeded!")
    
    print()
    print("=" * 60)
    print("Database initialization complete!")
    print("=" * 60)
    print()
    print("Next steps:")
    print("1. Start the backend server: python server.py")
    print("2. Start the frontend: npm run dev")
    print("3. Open http://localhost:5173 in your browser")
    print()

if __name__ == "__main__":
    main()
