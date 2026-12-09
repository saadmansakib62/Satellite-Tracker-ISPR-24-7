# ISPR Satellite Monitoring Command — GitHub Pages Deployment Pack

Generated: 2026-12-09 15:42:38 BST
Live SGP4 Tracked Spacecraft: 16,455

## GitHub Pages HTTP/HTTPS Hosting Flow
1. Upload `index.html` (1st Page: Operator Login Gate) and `console.html` (2nd Page: Main Console) to your GitHub repository root.
2. Enable **GitHub Pages** (`Settings -> Pages -> Deploy from a branch -> main / root`).
3. Opening your GitHub URL loads `index.html` (the **Login Page**) first.
4. Signing in authenticates the operator and automatically opens `console.html` (the **Main Console Page**).

## Included Files (14)
01. `index.html` — 1st Page — Operator Login Gate (Redirects to Main Console on Sign-In)
02. `console.html` — 2nd Page — Main Satellite Monitoring Command Console
03. `styles/tactical-c4isr.css` — Military C4ISR Grid, Reticles & Print Styles
04. `js/sgp4-propagator.js` — 64-Bit SGP4 Orbital Propagation & CCSDS OMM Parser
05. `js/geofence-turf.js` — Bangladesh ADM0 + 100 km Geodesic Buffer Engine
06. `js/live-sync-feeds.js` — CelesTrak GP, SatNOGS, TLE-API & NOAA SWPC Sync
07. `js/map-2d-leaflet.js` — 2D Satellite Hybrid Map & 60 FPS Canvas Overlay
08. `js/globe-3d-three.js` — 3D Three.js Earth Globe & GPU Point Cloud
09. `js/military-intel.js` — Global Military Satellites Classification & Filter Engine
10. `js/reentry-watch.js` — Satellite Reentry Watch & Altitude Descent Profiler
11. `js/imagery-capture.js` — Ultra-HD z5–z20 Multi-Spectral Tile Stitcher
12. `js/report-generator.js` — 3-Sector Surveillance, Time-Wise & Re-Entry PDF/XLS/CSV
13. `js/ai-analyst.js` — Embedded Orbital Intelligence & Internet Search Analyst
14. `README.md` — GitHub Pages HTTP/HTTPS Deployment Guide (Login -> Main Console)
