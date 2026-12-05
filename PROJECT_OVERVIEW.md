# TypeMaster Project Overview

## Product summary

TypeMaster is a responsive typing practice application built with React and TypeScript. It combines typing tests, practice lessons, games, statistics, achievements, leaderboards, profile settings, and an admin view in a single-page interface.

## Current architecture

- **Framework:** React 18
- **Language:** TypeScript
- **Build tool:** Vite
- **Charts:** Recharts
- **Icons:** Lucide React
- **Entry point:** `src/main.tsx`
- **Main application:** `src/App.tsx`
- **Persistence:** Browser `localStorage`
- **Styling:** Currently referenced by `src/main.tsx` through `src/styles.css`, which is not present in the repository yet

## Main features

- Dashboard with speed, accuracy, streak, and practice metrics
- Timed typing tests for 15, 30, 60, and 120 seconds
- WPM, accuracy, correct-character, and error calculations
- Practice lessons and typing games
- Local typing-history persistence
- Performance charts
- Leaderboard and achievements
- Profile, settings, theme, multiplayer, and admin interfaces
- Dark and light themes
- Responsive sidebar navigation

## Application flow

1. `src/main.tsx` mounts the React application.
2. `src/App.tsx` owns the active page and theme state.
3. The page state switches among dashboard, test, lessons, games, multiplayer, leaderboard, statistics, achievements, profile, settings, and admin views.
4. Test results are stored in `localStorage` under `tm-history`.
5. The selected theme is stored in `localStorage` under `tm-theme`.

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
npm test
```

## Known setup issues

- `src/styles.css` is missing, even though `src/main.tsx` imports it.
- The project should be verified in the browser after the stylesheet is restored or recreated.

