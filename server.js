const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const AUDIUS_API = 'https://api.audius.co/v1';

app.use(express.static(path.join(__dirname, 'public')));

const GENRES = {
  Afrobeats: 'Afrobeats', Amapiano: 'Amapiano', Pop: 'Pop',
  'R&B': 'R&B', Gospel: 'Gospel', Dancehall: 'Dancehall',
  HipHop: 'Hip hop', Reggae: 'Reggae', Electronic: 'Electronic'
};

async function audiusRequest(endpoint, params = {}) {
  const url = new URL(`${AUDIUS_API}${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  url.searchParams.set('app_name', 'AfroWave');
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Audius returned ${response.status}`);
  return response.json();
}

function mapTrack(track) {
  const artwork = track.artwork || {};
  const user = track.user || {};
  const downloadable = track.isDownloadable === true || track.downloadable === true;
  return {
    id: String(track.id),
    title: track.title || 'Untitled track',
    artist: user.name || user.handle || track.artist_name || 'Audius artist',
    image: artwork['480x480'] || artwork['150x150'] || artwork['1000x1000'] || '',
    previewUrl: `/api/stream/${encodeURIComponent(track.id)}`,
    downloadAllowed: downloadable,
    duration: Number(track.duration || 0),
    genre: track.genre || 'Independent',
    source: 'Audius',
    landingUrl: track.permalink ? `https://audius.co${track.permalink}` : 'https://audius.co/'
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, catalogue: 'Audius', credentialsRequired: false });
});

app.get('/api/tracks', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 160);
    const genre = String(req.query.genre || '').trim();
    const query = q || GENRES[genre] || 'Afrobeats';
    const payload = await audiusRequest('/tracks/search', { query, limit: 24, offset: 0 });
    const tracks = (Array.isArray(payload.data) ? payload.data : [])
      .filter(track => track && track.isStreamable !== false)
      .map(mapTrack);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ tracks, total: tracks.length, catalogue: 'Audius' });
  } catch (error) {
    console.error('Audius search failed:', error.message);
    res.status(502).json({ error: 'AfroWave could not reach Audius right now. Please try again shortly.' });
  }
});

app.get('/api/stream/:id', (req, res) => {
  const id = String(req.params.id);
  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(id)) return res.status(400).send('Invalid track ID');
  const url = new URL(`${AUDIUS_API}/tracks/${encodeURIComponent(id)}/stream`);
  url.searchParams.set('app_name', 'AfroWave');
  res.redirect(302, url.toString());
});

// Downloads are exposed only when Audius marks the track as downloadable.
app.get('/api/download/:id', async (req, res) => {
  const id = String(req.params.id);
  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(id)) return res.status(400).send('Invalid track ID');
  try {
    const payload = await audiusRequest(`/tracks/${encodeURIComponent(id)}`);
    const track = payload.data;
    if (!track) return res.status(404).send('Track not found');
    const downloadable = track.isDownloadable === true || track.downloadable === true;
    if (!downloadable) return res.status(403).send('The artist has not enabled downloads for this track.');
    const url = new URL(`${AUDIUS_API}/tracks/${encodeURIComponent(id)}/download`);
    url.searchParams.set('app_name', 'AfroWave');
    return res.redirect(302, url.toString());
  } catch (error) {
    console.error('Audius download failed:', error.message);
    res.status(502).send('Download temporarily unavailable.');
  }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, () => console.log(`AfroWave running on port ${PORT} (Audius catalogue)`));
