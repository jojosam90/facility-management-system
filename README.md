# EnergyLens: Hotel Energy Management (web app)

Mobile-responsive facility management dashboard for monitoring hotel electricity and water usage.
It currently runs on **seeded mock data** for a 200-room demo hotel.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

## Pages

| Module | Route | What it does |
|---|---|---|
| Reporting | `/` | KPIs, today's load curve vs yesterday + forecast, category breakdown, AI tips, alerts, floor ranking |
| Hardware | `/live` | Live meter readings (simulated stream every 3 s), gateway status |
| Reporting | `/rooms` | Floor plan by room: occupancy × A/C status, highlights vacant rooms with A/C on |
| Reporting | `/water` | Water flow, leak detection window, daily usage, by zone |
| Reporting | `/analysis` | Daily stacked kWh by category, hour × weekday heatmap, kWh per occupied room-night |
| Reporting | `/reports` | Scheduled reports, CSV export, AI-drafted monthly management report (print to PDF) |
| AI workflow | `/workflows` | AI drafts IF / ELSE IF / ELSE workflows from plain English; low-code builder (onboard devices, change device settings, alerts, work orders); workflow status and run history |
| Hardware | `/devices` | Device registry: meters, sensors, relays, gateway (table on desktop, cards on mobile) |
| Setup | `/settings` | Tariffs, budget, emission factor, alert thresholds (saved in localStorage) |

## Code map

- `src/lib/data.ts`: all mock data (deterministic). **Replace with API calls** when meters are connected.
- `src/app/workflows/page.tsx`: `draftFromPrompt()` is rule-based. **Replace it** with an API route that asks an LLM to return the workflow JSON (`Def`).
- `src/components/`: app shell (sidebar / mobile bottom tabs), UI primitives, charts (Recharts).
- Theme: light/dark tokens in `src/app/globals.css`; chart colours use a colour-blind-validated palette.
- PWA manifest in `public/manifest.webmanifest`, so staff can install it to their phone home screen.

## Next steps (backend)

1. Ingestion: edge gateway → MQTT broker → TimescaleDB (1-min readings).
2. API: readings, rooms (PMS integration), alerts, devices, settings, with auth and roles.
3. AI service: anomaly detection + forecasting (Python), LLM for Q&A and monthly reports.
4. Notifications: email / WhatsApp / push.
5. Native mobile app (React Native/Expo) on the same API.

## Image credits

Example device photos in `public/devices/` come from Wikimedia Commons and are used under their licences (see `src/lib/device-photos.ts` for author, licence and source page of each). Replace them with photos of the hotel's own installed units when available.
