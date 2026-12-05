# MovieVerse

A cinematic Expo movie-discovery app. Movie titles load from the provided
`https://reactnative.dev/movies.json` API. Optional TMDB enrichment adds live
posters, ratings, genres, discovery categories, cast, and official trailer links.

## Run

```bash
npm install
npx expo start
```

Run these commands from the project root (the folder containing this
`package.json`). Press `w` in the Expo terminal to open the web app.

## Optional TMDB metadata

The provided Movie API only contains movie IDs, titles, and release years. It
does not provide posters, ratings, genres, cast, or trailer data. To load those
details from TMDB:

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_TMDB_API_KEY` to a TMDB API key or read access token.
3. Restart Expo after changing `.env`.

The app remains usable without TMDB credentials and clearly identifies which
metadata is unavailable instead of inventing it. Expo public environment
variables are included in the client bundle; use a read-only TMDB credential
and never put a private server secret in this file.

Sound effects, ambient audio, voice welcome, and voice search are optional
browser features and require a user gesture and browser support.
The web hero preview attempts muted autoplay; if the browser blocks playback,
tap the preview notice to start or resume it. The video stays muted and loops.
