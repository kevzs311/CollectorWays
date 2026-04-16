# Collector Field Navigation and Collection Management System

This starter implements a mobile-first PWA shell for the system design in the project brief.

Default service area: General Santos City, South Cotabato, Region XII, Philippines.

## Included in this first cut

- collector workspace with assigned-client list, client detail, visit logging, and Waze / Google Maps handoff
- admin workspace with client search, create/edit workflow, collector assignment, pin-review queue, and CSV import
- local-first demo persistence using `localStorage`
- offline queue behavior for visit and payment entries when the browser is offline
- service worker and web manifest for installable PWA behavior

## Stack

- Vite
- React
- TypeScript

## Run locally

```bash
npm install
npm run dev
```

## Demo deploy on GitHub Pages

This project is configured for a demo-only GitHub Pages deployment.

1. Create a new public GitHub repository.
2. Push this project to the `main` branch.
3. In GitHub, open `Settings` -> `Pages`.
4. Set `Source` to `GitHub Actions`.
5. Push again or run the `Deploy GitHub Pages` workflow manually.

The workflow builds the Vite app and publishes the `dist` folder automatically.

## Notes

- This starter keeps data in the browser so you can validate the workflow quickly.
- The next production step is wiring the data layer to a shared backend such as Supabase/Postgres with RLS.
- For deeper offline support, the local storage adapter can be upgraded to IndexedDB or Capacitor SQLite without changing the screen structure.
- For Android geolocation in production, use the live HTTPS Pages URL instead of a plain local network `http://` preview.
