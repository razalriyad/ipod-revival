# iPod Revival

A tactile, browser-based music player inspired by the iPod Classic. Built with Next.js, TypeScript and a browser-local library.

## Requirements

- Node.js 22+
- npm

## Development

```bash
npm install
npm run dev
```

## Current foundation

- Responsive physical-player presentation
- Click-wheel menu navigation and keyboard controls
- One shared HTML audio element for local playback
- Local audio import persisted in IndexedDB
- Songs, artists, albums, playlists, sources, settings and Now Playing screens
- Shuffle, repeat, volume, previous/next and playback progress

## Provider architecture direction

Online sources will be implemented as isolated provider adapters behind one shared playback engine. Discovery will support both unified search and provider-specific browsing. A provider will only be enabled after its playback method, usage terms, attribution and regional behaviour have been verified. The app does not bypass subscriptions, DRM or advertising.

## Deployment

The project is configured for Vercel. Node.js 22 is the deployment baseline.
