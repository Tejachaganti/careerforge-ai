# CareerForge AI client

The client is the React 19 single page application. It uses Vite, React Router, Tailwind CSS, and a shared design system. Route pages are lazy-loaded; curriculum data is emitted in separate production chunks.

## Setup

Install dependencies from the repository root with `npm install --prefix client`, then set `VITE_API_URL` in `client/.env.local` to the API base URL, for example `http://localhost:5000/api`. See the root [README](../README.md) for the complete local setup and provider configuration.

## Commands

Run these from `client/`:

```bash
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

The test suite uses Vitest, jsdom, and React Testing Library. Its current verified count and known release gaps are recorded in [V2_READINESS.md](../V2_READINESS.md).

## Structure

- `src/App.jsx` defines public, protected, and compatibility routes.
- `src/layouts/` contains the authenticated application shell.
- `src/pages/` contains route-level workspaces.
- `src/components/` contains reusable UI and feature components.
- `src/services/` contains API clients and client-side domain logic.
- `src/test/` contains client integration and component tests.
