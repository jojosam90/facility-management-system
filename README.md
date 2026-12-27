# Hospitality Energy & Sustainability Platform (web app)

Mobile-responsive facility management dashboard for monitoring hotel electricity and water usage.
It currently runs on **seeded mock data** for a 200-room demo hotel.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

## Versions

All three versions run side by side. The log-in page has a button for each, and the top bar has a v1 / v2 / v3 switcher. `/versions` shows screenshots and before/after comparisons.

| Version | Home | Focus |
|---|---|---|
| 3.0 (current) | `/` | Simple management view aligned to the Singapore Green Plan 2030 |
| 2.0 | `/v2` | Reviewer upgrade: metering coverage, energy mix, leaks, data dictionary, AI agent |
| 1.0 | `/v1` | Original EnergyLens dashboard |

## Version 3.0 pages

| Route | What it does |
|---|---|
| `/` | Eco-friendly score /10, total cost, cost per guest night, energy, carbon; pie charts for cost, carbon, water and waste; live "water wasted now" alert |
| `/energy` | Electricity by use and by source (grid vs solar), carbon value at the carbon tax price, solar RECs |
| `/water` | Used / wasted / saved pie, water bill by charge, leaks and how they were fixed, savings |
| `/waste` | Recyclable / food / e-waste / not recyclable pie, waste streams incl. PVC and composites, manual entry form |
| `/guests` | Guests from the PMS, guests per room, door counters, declare visitors, cost per guest definition |
| `/report` | One-page Green Plan 2030 report (print / PDF) |
| `/settings` | Prices, carbon price, emission factors and agreed definitions |

## Code map

- `src/lib/data.ts`: base mock data (deterministic). **Replace with API calls** when meters are connected.
- `src/lib/v3.ts`: version 3 data and `summarize(settings)` (costs, carbon, eco score, Green Plan goals).
- `src/lib/v2.ts`: version 2 data (asset loads and coverage, energy mix, leaks, water charges, latency targets, data dictionary, agent policies / approvals / audit) and the `UtilityReading` multi-utility schema.
- `src/app/agent/page.tsx`: `draftPolicy()` is rule-based. **Replace it** with an API route that asks an LLM to propose guardrails; keep approval, audit and fallback on the server.
- `src/components/`: app shell (sidebar / mobile bottom tabs), UI primitives, charts (Recharts).
- Theme: light/dark tokens in `src/app/globals.css`; chart colours use a colour-blind-validated palette.
- PWA manifest in `public/manifest.webmanifest`, so staff can install it to their phone home screen.
- `public/versions/v1`, `v2` and `v3`: screenshots used by `/versions`.

## Next steps (backend)

1. Ingestion: edge gateway → MQTT broker → TimescaleDB (1-min readings).
2. API: readings, rooms (PMS integration), alerts, devices, settings, with auth and roles.
3. AI service: anomaly detection + forecasting (Python), LLM for Q&A and monthly reports.
4. Notifications: email / WhatsApp / push.
5. Native mobile app (React Native/Expo) on the same API.

## Image credits

Example device photos in `public/devices/` come from Wikimedia Commons and are used under their licences (see `src/lib/device-photos.ts` for author, licence and source page of each). Replace them with photos of the hotel's own installed units when available.
