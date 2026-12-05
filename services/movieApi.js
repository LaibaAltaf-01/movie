import {
  API_URL,
  TMDB_API_URL,
  TMDB_CREDENTIAL,
  TMDB_IMAGE_URL,
} from '../constants/config';

async function readJson(response, serviceName) {
  if (!response.ok) {
    throw new Error(`${serviceName} request failed (HTTP ${response.status}).`);
  }
  return response.json();
}

function tmdbImage(path, size) {
  return path ? `${TMDB_IMAGE_URL}/${size}${path}` : null;
}

function mapTmdbMovie(movie, genresById) {
  const releaseDate = movie.release_date || '';
  return {
    id: `tmdb-${movie.id}`,
    tmdbId: movie.id,
    source: 'tmdb',
    title: movie.title || movie.original_title || 'Untitled movie',
    releaseDate,
    releaseYear: releaseDate.slice(0, 4),
    overview: movie.overview || '',
    rating: typeof movie.vote_average === 'number' ? movie.vote_average : null,
    posterUrl: tmdbImage(movie.poster_path, 'w500'),
    backdropUrl: tmdbImage(movie.backdrop_path, 'w1280'),
    genreIds: Array.isArray(movie.genre_ids) ? movie.genre_ids : [],
    genres: Array.isArray(movie.genres) ? movie.genres.map((genre) => genre.name) : [],
    genreNames: Array.isArray(movie.genre_ids)
      ? movie.genre_ids.map((id) => genresById[id]).filter(Boolean)
      : [],
  };
}

function mapApiMovie(movie) {
  const DEMO_POSTERS = {
    'Star Wars': 'https://image.tmdb.org/t/p/w500/fai0rspsNeJCS69wHNjOdWxcI7P.jpg',
    'Back to the Future': 'https://image.tmdb.org/t/p/w500/vN5B5WgYscRGcQpVhHl6p9DDTP0.jpg',
    'The Matrix': 'https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
    'Inception': 'https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg',
    'Interstellar': 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
  };
  return {
    id: `api-${movie.id}`,
    apiId: movie.id,
    tmdbId: null,
    source: 'provided-api',
    title: movie.title,
    releaseYear: String(movie.releaseYear || ''),
    releaseDate: '',
    overview: '',
    rating: null,
    posterUrl: DEMO_POSTERS[movie.title] || null,
    backdropUrl: DEMO_POSTERS[movie.title] || null,
    genreIds: [],
    genres: [],
    genreNames: [],
  };
}

async function tmdbRequest(path, parameters) {
  if (!TMDB_CREDENTIAL) {
    throw new Error('TMDB credentials are not configured.');
  }

  const url = new URL(`${TMDB_API_URL}${path}`);
  Object.entries(parameters || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const isReadAccessToken = TMDB_CREDENTIAL.startsWith('eyJ');
  if (!isReadAccessToken) {
    url.searchParams.set('api_key', TMDB_CREDENTIAL);
  }

  const headers = { Accept: 'application/json' };
  if (isReadAccessToken) {
    headers.Authorization = `Bearer ${TMDB_CREDENTIAL}`;
  }

  const response = await fetch(url.toString(), { headers });
  return readJson(response, 'TMDB');
}

export async function getMovies() {
  const response = await fetch(API_URL);
  const json = await readJson(response, 'Movie API');

  if (!Array.isArray(json.movies)) {
    throw new Error('The Movie API response did not contain a movies list.');
  }

  return json.movies;
}

export async function getMovieExperience() {
  const apiMovies = (await getMovies()).map(mapApiMovie);

  if (!TMDB_CREDENTIAL) {
    return {
      metadataEnabled: false,
      metadataMessage:
        'Add EXPO_PUBLIC_TMDB_API_KEY to .env to load real ratings, genres, posters, trailers, and discovery lists.',
      genres: [],
      apiMovies,
      sections: [
        {
          id: 'your-api',
          title: 'From your Movie API',
          movies: apiMovies,
        },
      ],
    };
  }

  try {
    const [trending, popular, topRated, upcoming, genreResponse] = await Promise.all([
      tmdbRequest('/trending/movie/week', { page: 1 }),
      tmdbRequest('/movie/popular', { page: 1 }),
      tmdbRequest('/movie/top_rated', { page: 1 }),
      tmdbRequest('/movie/upcoming', { page: 1 }),
      tmdbRequest('/genre/movie/list', { language: 'en-US' }),
    ]);

    const genresById = Object.fromEntries(
      (genreResponse.genres || []).map((genre) => [genre.id, genre.name]),
    );
    const apiMoviesWithMetadata = await Promise.all(
      apiMovies.map(async (movie) => {
        const search = await tmdbRequest('/search/movie', {
          query: movie.title,
          year: movie.releaseYear,
          include_adult: false,
        });
        const match = search.results && search.results[0];
        if (!match) {
          return movie;
        }
        return {
          ...mapTmdbMovie(match, genresById),
          id: movie.id,
          apiId: movie.apiId,
          source: 'provided-api',
          title: movie.title,
          releaseYear: movie.releaseYear,
        };
      }),
    );

    return {
      metadataEnabled: true,
      metadataMessage: '',
      genres: genreResponse.genres || [],
      apiMovies: apiMoviesWithMetadata,
      sections: [
        { id: 'trending', title: 'Trending this week', movies: (trending.results || []).map((movie) => mapTmdbMovie(movie, genresById)) },
        { id: 'popular', title: 'Popular now', movies: (popular.results || []).map((movie) => mapTmdbMovie(movie, genresById)) },
        { id: 'top-rated', title: 'Top rated', movies: (topRated.results || []).map((movie) => mapTmdbMovie(movie, genresById)) },
        { id: 'upcoming', title: 'Coming soon', movies: (upcoming.results || []).map((movie) => mapTmdbMovie(movie, genresById)) },
        { id: 'your-api', title: 'From your Movie API', movies: apiMoviesWithMetadata },
      ],
    };
  } catch (error) {
    return {
      metadataEnabled: false,
      metadataMessage: error instanceof Error ? error.message : 'TMDB could not load movie metadata.',
      genres: [],
      apiMovies,
      sections: [
        {
          id: 'your-api',
          title: 'From your Movie API',
          movies: apiMovies,
        },
      ],
    };
  }
}

export async function getMovieDetails(movie) {
  if (!TMDB_CREDENTIAL || !movie.tmdbId) {
    return null;
  }

  const [details, similar] = await Promise.all([
    tmdbRequest(`/movie/${movie.tmdbId}`, { append_to_response: 'credits,videos' }),
    tmdbRequest(`/movie/${movie.tmdbId}/similar`, { page: 1 }),
  ]);
  const videoResults = details.videos && details.videos.results ? details.videos.results : [];
  const trailer =
    videoResults.find((video) => video.site === 'YouTube' && video.type === 'Trailer' && video.official) ||
    videoResults.find((video) => video.site === 'YouTube' && video.type === 'Trailer') ||
    null;

  return {
    ...movie,
    overview: details.overview || '',
    releaseDate: details.release_date || movie.releaseDate,
    releaseYear: (details.release_date || movie.releaseDate || '').slice(0, 4) || movie.releaseYear,
    rating: typeof details.vote_average === 'number' ? details.vote_average : movie.rating,
    runtime: typeof details.runtime === 'number' ? details.runtime : null,
    posterUrl: tmdbImage(details.poster_path, 'w500') || movie.posterUrl,
    backdropUrl: tmdbImage(details.backdrop_path, 'w1280') || movie.backdropUrl,
    genres: Array.isArray(details.genres) ? details.genres.map((genre) => genre.name) : movie.genres,
    cast:
      details.credits && Array.isArray(details.credits.cast)
        ? details.credits.cast.slice(0, 8).map((person) => ({
            id: person.id,
            name: person.name,
            character: person.character,
            profileUrl: tmdbImage(person.profile_path, 'w185'),
          }))
        : [],
    trailerKey: trailer ? trailer.key : null,
    relatedMovies: (similar.results || []).slice(0, 8).map((related) => mapTmdbMovie(related, {})),
  };
}
