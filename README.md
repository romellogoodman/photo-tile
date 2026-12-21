# Photo Tile

Explore one image's four rotations as tiles: all 24 2×2 permutations, a LeWitt-style mirrored view, and 4×4 / 16×16 builders.

React 19 + Vite. App styles are SCSS with BEM conventions; the UI components are shadcn (Base UI + Tailwind).

## Quick Start

```bash
npm install
npm run dev
```

## Available Scripts

```bash
npm run dev          # Start dev server (port 8080)
npm run build        # Build for production
npm run lint         # Check for errors
npm run lint:fix     # Fix linting errors
npm run format       # Format code with Prettier
npm run preview      # Preview production build
npm run clean        # Remove build artifacts
```

## Environment Variables

Copy `.env.example` to `.env.local` and configure as needed. All variables must be prefixed with `VITE_`.

## Project Guidelines

See [CLAUDE.md](CLAUDE.md) for the tile model, a map of the source files, and styling conventions.
