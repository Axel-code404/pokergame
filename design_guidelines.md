# Design Guidelines: Discord-Integrated Poker Platform

## Design Approach

**Reference-Based Approach** - Drawing inspiration from professional poker platforms (PokerStars, GGPoker, 888poker) combined with modern gaming UI patterns. The design should evoke the sophistication and excitement of a premium casino experience while maintaining clean, functional gameplay interfaces.

**Core Design Principles:**
- Professional casino aesthetic with luxurious undertones
- High contrast for card and chip visibility
- Minimal distractions during active gameplay
- Clear visual hierarchy for game states and actions
- Trust-building through polished, premium presentation

---

## Typography

**Primary Font:** 'Rajdhani' (Google Fonts) - Bold, modern, excellent for numbers and game stats
**Secondary Font:** 'Inter' (Google Fonts) - Clean, readable for UI elements and body text
**Accent Font:** 'Bebas Neue' (Google Fonts) - Headers and promotional elements

**Hierarchy:**
- Game Stats/Pot Amounts: Rajdhani Bold, 32-48px
- Player Names: Inter SemiBold, 16-18px
- Chip Counts: Rajdhani Medium, 18-24px
- Action Buttons: Inter Bold, 14-16px (uppercase)
- Card Values: Rajdhani Bold, 24-28px
- Body Text/History: Inter Regular, 14px
- Table Labels: Inter Medium, 12-14px

---

## Layout System

**Spacing Units:** Tailwind units of 2, 4, 8, 12, and 16
- Component padding: p-4, p-8
- Section spacing: gap-4, gap-8
- Card spacing: space-x-2, space-y-2
- Button padding: px-8 py-4

**Grid Structure:**
- Poker table: Centered viewport with fixed aspect ratio
- Player positions: Radial arrangement around table
- Side panels: max-w-sm for lobby/history
- Action bar: Fixed bottom, full-width with centered controls

---

## Component Library

### Navigation & Account
- **Top Bar:** Sticky header with logo left, currency balance center, Discord avatar/menu right
- **Currency Display:** Prominent chip icon + formatted balance with subtle pulse animation on change
- **User Menu:** Dropdown with transaction history, settings, logout

### Game Table Interface
- **Poker Table:** Oval/rounded rectangle center stage, felt texture background
- **Player Seats:** 6-9 positions radially arranged, each containing:
  - Avatar circle (Discord profile pic or placeholder)
  - Name label underneath
  - Chip stack display
  - Action indicator (fold/check/bet status)
  - Dealer button position marker
  - Active player highlight (subtle glow)

### Cards & Dealing
- **Card Design:** Standard poker card dimensions (aspect ratio 2.5:3.5)
  - Face cards: High-quality suit symbols and values
  - Back design: Elegant pattern
  - Shadow and subtle 3D depth
- **Community Cards:** Centered horizontal row, generous spacing
- **Player Hands:** Positioned near player seat, slight overlap for 2-card hands
- **Card States:** Face-up, face-down, highlighted (winning hand), folded (grayed/transparent)

### Betting Interface
- **Pot Display:** Large, centered above community cards with chip stack visualization
- **Action Buttons:** Bottom-center bar containing:
  - Fold (subtle, gray)
  - Check/Call (green)
  - Raise/Bet (gold/yellow)
  - All-in (red, prominent)
- **Bet Slider:** Range input with current bet amount, min/max indicators
- **Quick Bet Buttons:** 1/2 pot, 3/4 pot, pot, 2x pot shortcuts

### Transaction History Panel
- **Transaction List:** Scrollable feed with categorized entries:
  - Received: Green indicator, from username, amount, timestamp
  - Sent: Orange indicator, to username, amount, timestamp
  - Admin Granted: Blue indicator, amount, admin name, timestamp
  - Admin Deducted: Red indicator, amount, admin name, timestamp
- **Filters:** Chips for All/Received/Sent/Admin actions
- **Export:** Download history button

### Lobby & Game Selection
- **Active Tables Grid:** Card-based layout showing:
  - Table name/stakes
  - Current players (avatars)
  - Buy-in range
  - Join button (disabled if full/banned)
- **Create Table Modal:** Form with stakes selection, player limit, private/public toggle

### BAN Screen
- **Full-Screen Overlay:** When banned user logs in
  - Large icon (lock/ban symbol)
  - Clear message: "Your account has been suspended"
  - Contact information
  - No access to any game features

---

## Visual Elements

### Images
**Hero Section (Login/Landing):**
- Large, atmospheric poker table image with dramatic lighting
- Professional players or elegant casino setting
- Overlay: Translucent dark gradient for text readability
- "Login with Discord" button: Blurred background, Discord brand colors

**In-Game Backgrounds:**
- Subtle felt texture for table surface
- Darker ambient background to minimize eye strain
- No distracting patterns during gameplay

**Chip Graphics:**
- High-quality rendered poker chips with denominations
- Distinct variations for different values
- Stack visualization for pot and player chips

### Icons
**Use Heroicons (outline and solid variants):**
- Currency/chips: currency-dollar, chart-bar
- Actions: hand-raised (bet), hand-thumb-down (fold), check
- Admin: shield-check, user-group, ban
- History: clock, arrows
- Settings: cog-6-tooth

---

## Animations

**Use Sparingly - Only for Game-Critical Feedback:**
- Card dealing: Smooth slide from deck to position (0.4s ease-out)
- Chip movement: Chips slide to pot on bet (0.3s)
- Player action: Subtle pulse on active player indicator
- Currency update: Brief highlight flash on balance change (0.5s)
- Winning hand: Gentle glow reveal on showdown cards (0.6s)

**Avoid:** Constant looping animations, decorative effects, hover rotations

---

## Game States & Feedback

- **Waiting State:** Dimmed table, "Waiting for players" message
- **Active Turn:** Glowing border around current player, timer visualization
- **Folded State:** Grayed-out cards and player area, reduced opacity
- **Winner Announcement:** Brief overlay with winning hand name, chips awarded
- **Connection Status:** Subtle indicator (dot) in top bar - green/yellow/red

---

## Responsive Considerations

- **Desktop (Primary):** Full table view, side panels visible
- **Tablet:** Collapsible side panels, optimized button sizes
- **Mobile:** Simplified table view, portrait orientation, stacked action buttons

---

This design creates an immersive, professional poker experience that balances the excitement of casino gaming with the clarity and functionality needed for strategic gameplay. The Discord integration remains seamless while the web interface provides a rich, visual experience worthy of a premium poker platform.