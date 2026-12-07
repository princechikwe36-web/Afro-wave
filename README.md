# AfroWave — Audius edition

AfroWave is a dark-purple music discovery site using the Audius public read API.

## Deploy on Render
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Root directory: leave blank
- Environment variables: none required for basic read-only catalogue access

The homepage is served from `public/index.html`.

Tracks are streamed through the server. The download button is enabled only when Audius marks a track as downloadable. Catalogue availability, streaming, and downloads remain subject to Audius and each artist's settings.
