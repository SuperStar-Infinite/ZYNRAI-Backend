# Restaurant Management Platform

## Overview
This project is a comprehensive restaurant management platform designed to streamline menu organization, enhance customer interactions, and provide intelligent business insights using advanced AI technologies. It aims to offer dynamic UI components, real-time data processing, and AI-powered features for menu management, deduplication, and recommendations. The platform integrates with external services for seamless restaurant operations and voice AI capabilities, with a vision to revolutionize restaurant efficiency and customer engagement.

## User Preferences
- Focus on maintainable, production-ready code
- Prioritize user experience and error handling
- Use consistent error messaging and loading states
- Implement proper TypeScript types throughout
- Follow React best practices with hooks and state management

## System Architecture

### Frontend
The frontend is built with React and TypeScript, utilizing Wouter for routing, TanStack Query for data fetching, and Tailwind CSS with shadcn/ui for styling. It incorporates error boundaries for graceful error handling and centralized API configuration for authentication. A sleek inline editing interface is provided for all menu item fields, alongside individual image uploads and a sophisticated dietary tags and allergens management system.

### Backend
The backend uses Express.js with TypeScript and Drizzle ORM for database operations. It includes API key authentication middleware, real-time logging, and file upload handling with object storage. It supports direct VAPI API integration for managing voice assistant settings and includes a template system for multi-restaurant scalability, dynamically populating voice assistant prompts with restaurant-specific information.

### Database Schema
The PostgreSQL database schema includes tables for restaurants (with AI voice settings), menu items (with categories, pricing, availability, and AI-generated food types and pronunciation guides), user management with role-based permissions, ML usage tracking for rate limiting, and orders/reservations.

### Key Features
- **AI-powered Menu Management**: Automated menu parsing, deduplication, food type classification, and pronunciation guide generation using OpenAI API.
- **Voice AI Integration**: Direct VAPI API integration for real-time management of voice assistant settings, supporting dynamic variable replacement in prompts for personalized interactions.
- **Real-Time Data Synchronization**: Bidirectional synchronization between the local database and Supabase for menu items, categories, and availability, ensuring instant updates for voice assistants.
- **Advanced Menu Editing**: Click-to-edit functionality, individual image uploads, and smart tag management for dietary information and allergens.
- **Two-Tier Admin/Restaurant Settings**: A dual permission system offering simplified voice controls for restaurant users and advanced VAPI configuration for administrators.

## External Dependencies
- **OpenAI**: Used for AI-powered menu parsing, food type classification, and pronunciation guide generation.
- **VAPI**: Integrated for voice AI capabilities, enabling real-time voice assistant management and interactions.
- **Supabase**: Serves as the central database for real-time synchronization of restaurant and menu data.
- **PostgreSQL**: The primary database used with Drizzle ORM.
- **ElevenLabs, PlayHT, OpenAI**: Voice providers for VAPI integration.
- **Deepgram, OpenAI Whisper**: Transcriber services for VAPI integration.

## Recent Changes

### 2025-01-08 - Complete Food Types Classification System Implementation
**AI-Powered Food Type Generation:**
- Successfully implemented comprehensive food_types classification for all 48 menu items
- Used OpenAI GPT-4o to automatically generate 2-4 food type categories per menu item
- Generated intelligent categorizations: beef/steak/grilled, pasta/italian, seafood/fish, dessert/sweet, etc.
- Categories enable voice AI to understand customer queries like "do you have any steak?" or "what seafood options do you have?"

**Database Schema Enhancement:**
- Added food_types column (text[]) to local schema with proper sync to Supabase
- Updated SupabaseMenuItem interface to include food_types field for bidirectional sync
- All 48 menu items now have comprehensive food type classifications in both databases

**Technical Implementation:**
- Created AI-powered food type generation script using OpenAI API with batch processing
- Updated supabaseSync.ts to map local food_type to Supabase food_types field
- Successfully triggered sync to populate all menu items with their food types
- Verified 100% success rate: 48/48 items now have food_types in Supabase

**Current State:**
- Local database: 48 menu items with complete food_types classification 
- Supabase database: 48 menu items with full food_types sync operational
- Voice AI integration: Enhanced with food type understanding for customer queries
- Customer queries: "steak", "pasta", "seafood", "vegetarian" now intelligently matched to relevant menu items

**Food Type Examples Generated:**
- Affogato: dessert, coffee, italian, sweet
- Prime Ribeye: beef, steak, grilled
- Lobster Ravioli: pasta, seafood, italian, creamy
- Arugula Salad: salad, vegetarian, italian, healthy
- Escargot: escargot, french, appetizer, gourmet