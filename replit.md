# Poker Platform - Discord Integrated

## Overview

A real-time multiplayer Texas Hold'em poker platform with Discord integration. Players authenticate via Discord OAuth, manage virtual currency balances, and play poker games with other users or AI bots. The platform features a professional casino-style UI with dark/light theme support.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack Query for server state, React Context for auth/theme
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom casino-themed design tokens
- **Animations**: Framer Motion for game interactions
- **Build Tool**: Vite with HMR support

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript with ESM modules
- **API Pattern**: RESTful endpoints under `/api/*` prefix
- **Real-time Communication**: WebSocket (ws library) for live game state updates
- **Session Management**: express-session with PostgreSQL store (connect-pg-simple)
- **Authentication**: Discord OAuth2 flow with session-based auth

### Data Storage
- **Database**: PostgreSQL via Drizzle ORM
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Core Tables**: users, transactions, games, gamePlayers, allowedRoles, settings
- **Migrations**: Managed via drizzle-kit (`db:push` command)

### Game Engine
- **Location**: `server/poker-engine.ts`
- **Features**: Full Texas Hold'em implementation including deck management, hand evaluation, winner determination, and bot AI with configurable difficulty levels

### Discord Integration
- **Bot**: discord.js v14 for slash commands
- **Commands**: Japanese-language admin commands for balance management
- **OAuth**: User authentication and profile fetching

## External Dependencies

### Third-Party Services
- **Discord API**: OAuth2 authentication and bot integration
  - Requires `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_BOT_TOKEN`
  - Redirect URI configured dynamically based on `REPLIT_DEV_DOMAIN`

### Database
- **PostgreSQL**: Primary data store
  - Connection via `DATABASE_URL` environment variable
  - Session table auto-created if missing

### Key NPM Packages
- `drizzle-orm` / `drizzle-kit`: Database ORM and migrations
- `discord.js`: Discord bot and API integration
- `ws`: WebSocket server for real-time game updates
- `express-session` / `connect-pg-simple`: Session management
- `@tanstack/react-query`: Client-side data fetching and caching
- `framer-motion`: UI animations for card/chip movements