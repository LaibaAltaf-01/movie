import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import HeroVideo from '../components/HeroVideo';
import MovieCard from '../components/MovieCard';
import TrailerModal from '../components/TrailerModal';
import { getMovieDetails, getMovieExperience } from '../services/movieApi';
import { startVoiceSearch } from '../services/soundEffects';
import styles from '../styles/MovieScreenStyles';

const CATEGORIES = [
  { id: 'all', label: 'All films' },
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Popular' },
  { id: 'top-rated', label: 'Top rated' },
  { id: 'upcoming', label: 'Coming soon' },
  { id: 'your-api', label: 'Your Movie API' },
  { id: 'watchlist', label: 'Watchlist' },
];

const MOODS = [
  {
    label: 'Dreamy',
    genre: 'Fantasy',
    icon: '✦',
    titles: ['Star Wars', 'Interstellar'],
  },
  {
    label: 'Adrenaline',
    genre: 'Action',
    icon: '⚡',
    titles: ['The Matrix', 'Inception', 'Star Wars'],
  },
  {
    label: 'Laugh',
    genre: 'Comedy',
    icon: '☺',
    titles: ['Back to the Future'],
  },
  {
    label: 'Mystery',
    genre: 'Mystery',
    icon: '◌',
    titles: ['The Matrix', 'Inception'],
  },
];

const WATCHLIST_STORAGE_KEY = 'movieverse.watchlist.v1';

function loadWatchlist() {
  if (Platform.OS !== 'web') {
    return { movies: [], message: '' };
  }
  try {
    const saved = globalThis.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!saved) {
      return { movies: [], message: '' };
    }
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      throw new Error('The saved watchlist has an unexpected format.');
    }
    return {
      movies: parsed.filter((movie) => movie
        && (typeof movie.id === 'string' || typeof movie.id === 'number')
        && typeof movie.title === 'string'),
      message: '',
    };
  } catch (storageError) {
    console.warn('MovieVerse could not read the saved watchlist.', storageError);
    return {
      movies: [],
      message: 'Your saved watchlist could not be read from this browser.',
    };
  }
}

function isMatchingGenre(movie, genre) {
  if (!genre) {
    return true;
  }
  return (movie.genres || []).includes(genre)
    || (movie.genreNames || []).includes(genre);
}

function matchesMood(movie, moodLabel) {
  const mood = MOODS.find((entry) => entry.label === moodLabel);
  if (!mood) {
    return true;
  }
  const genres = [...(movie.genres || []), ...(movie.genreNames || [])];
  return genres.some((genre) => genre.toLocaleLowerCase().includes(mood.genre.toLocaleLowerCase()))
    || mood.titles.includes(movie.title);
}

function MovieSection({ item, cardWidth, onSelect, onFavorite, isFavorite, onUiSound, themeMode }) {
  return (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionEyebrow}>CURATED FOR YOUR NEXT NIGHT IN</Text>
          <Text style={[styles.sectionTitle, themeMode === 'light' && styles.sectionTitleLight]}>
            {item.title}
          </Text>
        </View>
        <Text style={styles.sectionCount}>{item.movies.length} FILMS</Text>
      </View>
      <FlatList
        horizontal
        data={item.movies}
        keyExtractor={(movie) => String(movie.id)}
        renderItem={({ item: movie, index }) => (
          <MovieCard
            movie={movie}
            index={index}
            width={cardWidth}
            favorite={isFavorite(movie.id)}
            onPress={onSelect}
            onFavorite={onFavorite}
            onUiSound={onUiSound}
          />
        )}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.movieRow}
        ItemSeparatorComponent={() => <View style={styles.movieSpacer} />}
      />
    </View>
  );
}

function FilteredMovieGrid({ movies, cardWidth, onSelect, onFavorite, isFavorite, onUiSound, themeMode }) {
  return (
    <View style={styles.filteredSection}>
      {movies.length ? (
        <View style={styles.movieGrid}>
          {movies.map((movie, index) => (
            <MovieCard
              key={String(movie.id)}
              movie={movie}
              index={index}
              width={cardWidth}
              favorite={isFavorite(movie.id)}
              onPress={onSelect}
              onFavorite={onFavorite}
              onUiSound={onUiSound}
            />
          ))}
        </View>
      ) : (
        <View style={[styles.emptyState, themeMode === 'light' && styles.emptyStateLight]}>
          <Text style={styles.emptyIcon}>⌕</Text>
          <Text style={[styles.emptyTitle, themeMode === 'light' && styles.emptyTitleLight]}>No films found</Text>
          <Text style={[styles.emptyCopy, themeMode === 'light' && styles.emptyCopyLight]}>
            Try another title or clear a filter to keep exploring.
          </Text>
        </View>
      )}
    </View>
  );
}

export default function MovieScreen({
  soundEnabled,
  audioSupported,
  audioMessage,
  themeMode = 'dark',
  onToggleTheme,
  onToggleSound,
  onVoiceWelcome,
  onUiSound,
}) {
  const { width } = useWindowDimensions();
  const [experience, setExperience] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [query, setQuery] = useState('');
  const [initialWatchlist] = useState(loadWatchlist);
  const [watchlist, setWatchlist] = useState(initialWatchlist.movies);
  const [watchlistMessage, setWatchlistMessage] = useState(initialWatchlist.message);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [movieDetails, setMovieDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [voiceMessage, setVoiceMessage] = useState('');
  const [showCinemaDNA, setShowCinemaDNA] = useState(false);
  const [selectedMood, setSelectedMood] = useState('');
  const [isPickingMovie, setIsPickingMovie] = useState(false);
  const [rouletteTitle, setRouletteTitle] = useState('');
  const detailsRequest = useRef(0);
  const voiceSearchStop = useRef(null);
  const rouletteInterval = useRef(null);
  const lastSurpriseId = useRef(null);
  const isCompact = width < 680;

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    try {
      globalThis.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist));
      setWatchlistMessage('');
    } catch (storageError) {
      console.warn('MovieVerse could not save the watchlist.', storageError);
      setWatchlistMessage('This browser could not save your watchlist between visits.');
    }
  }, [watchlist]);

  useEffect(() => {
    let active = true;
    getMovieExperience()
      .then((result) => {
        if (active) {
          setExperience(result);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Movies could not be loaded.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => {
    if (voiceSearchStop.current) {
      voiceSearchStop.current();
    }
    if (rouletteInterval.current) {
      clearInterval(rouletteInterval.current);
    }
  }, []);

  const allMovies = useMemo(() => {
    const seen = new Set();
    return (experience ? experience.sections : [])
      .flatMap((section) => section.movies)
      .filter((movie) => {
        if (seen.has(movie.id)) {
          return false;
        }
        seen.add(movie.id);
        return true;
      });
  }, [experience]);

  const filteredMovies = useMemo(() => {
    if (!experience) {
      return [];
    }
    let source;
    if (selectedCategory === 'watchlist') {
      source = watchlist;
    } else if (selectedCategory === 'all') {
      source = allMovies;
    } else {
      const section = experience.sections.find((entry) => entry.id === selectedCategory);
      source = section ? section.movies : [];
    }

    const normalizedQuery = query.trim().toLocaleLowerCase();
    return source.filter((movie) => {
      const textMatches = !normalizedQuery
        || [movie.title, movie.overview, ...(movie.genres || []), ...(movie.genreNames || [])]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase()
          .includes(normalizedQuery);
      return textMatches
        && isMatchingGenre(movie, selectedGenre)
        && matchesMood(movie, selectedMood);
    });
  }, [allMovies, experience, query, selectedCategory, selectedGenre, selectedMood, watchlist]);

  const showSections = selectedCategory === 'all' && !query.trim() && !selectedGenre && !selectedMood;
  const rows = useMemo(() => {
    if (!experience) {
      return [];
    }
    if (showSections) {
      return experience.sections
        .map((section) => ({
          ...section,
          movies: section.movies.filter((movie) => isMatchingGenre(movie, selectedGenre)),
        }))
        .filter((section) => section.movies.length > 0);
    }
    return [{
      id: 'filtered-results',
      title: selectedMood
        ? `${selectedMood} mood picks`
        : selectedCategory === 'watchlist' ? 'Your watchlist' : 'Search results',
      movies: filteredMovies,
    }];
  }, [experience, filteredMovies, selectedCategory, selectedGenre, selectedMood, showSections]);

  const cardWidth = isCompact
    ? Math.max(148, Math.min(174, (width - 72) / 2))
    : Math.max(168, Math.min(204, (width - 112) / 4));
  const horizontalCardWidth = Math.max(154, Math.min(196, width * (isCompact ? 0.43 : 0.19)));

  const toggleFavorite = useCallback((movie) => {
    setWatchlist((current) => current.some((saved) => saved.id === movie.id)
      ? current.filter((saved) => saved.id !== movie.id)
      : [...current, movie]);
  }, []);
  const isFavorite = useCallback(
    (movieId) => watchlist.some((movie) => movie.id === movieId),
    [watchlist],
  );

  const cinemaDNA = useMemo(() => {
    const genreCounts = new Map();
    const ratings = [];
    watchlist.forEach((movie) => {
      const genres = [...new Set([...(movie.genres || []), ...(movie.genreNames || [])])];
      genres.forEach((genre) => genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1));
      const rating = Number(movie.rating);
      if (Number.isFinite(rating) && rating > 0) {
        ratings.push(rating);
      }
    });
    const favoriteGenre = [...genreCounts.entries()]
      .sort((left, right) => right[1] - left[1])[0];
    return {
      savedCount: watchlist.length,
      favoriteGenre: favoriteGenre ? favoriteGenre[0] : null,
      averageRating: ratings.length
        ? (ratings.reduce((total, rating) => total + rating, 0) / ratings.length).toFixed(1)
        : null,
    };
  }, [watchlist]);

  const openMovie = useCallback(async (movie) => {
    const requestId = detailsRequest.current + 1;
    detailsRequest.current = requestId;
    setSelectedMovie(movie);
    setMovieDetails(movie);
    setDetailsError('');
    setDetailsLoading(Boolean(movie.tmdbId));
    if (!movie.tmdbId) {
      return;
    }
    try {
      const result = await getMovieDetails(movie);
      if (detailsRequest.current === requestId && result) {
        setMovieDetails(result);
      }
    } catch (requestError) {
      if (detailsRequest.current === requestId) {
        setDetailsError(requestError instanceof Error ? requestError.message : 'Movie details could not be loaded.');
      }
    } finally {
      if (detailsRequest.current === requestId) {
        setDetailsLoading(false);
      }
    }
  }, []);

  const closeMovie = useCallback(() => {
    detailsRequest.current += 1;
    setSelectedMovie(null);
    setMovieDetails(null);
    setDetailsLoading(false);
    setDetailsError('');
  }, []);

  const pickSurpriseMovie = useCallback(() => {
    if (isPickingMovie || !filteredMovies.length) {
      return;
    }
    if (rouletteInterval.current) {
      clearInterval(rouletteInterval.current);
    }
    const candidates = filteredMovies.filter((movie) => movie.id !== lastSurpriseId.current);
    const choices = candidates.length ? candidates : filteredMovies;
    let tick = 0;
    const durationInTicks = 13;
    setIsPickingMovie(true);
    setRouletteTitle('Finding your next favorite…');
    onUiSound('click');
    rouletteInterval.current = setInterval(() => {
      const preview = choices[Math.floor(Math.random() * choices.length)];
      setRouletteTitle(preview.title);
      tick += 1;
      if (tick >= durationInTicks) {
        clearInterval(rouletteInterval.current);
        rouletteInterval.current = null;
        const selected = choices[Math.floor(Math.random() * choices.length)];
        lastSurpriseId.current = selected.id;
        setRouletteTitle(`Tonight's pick: ${selected.title}`);
        setIsPickingMovie(false);
        openMovie(selected);
      }
    }, 85);
  }, [filteredMovies, isPickingMovie, onUiSound, openMovie]);

  const handleVoiceSearch = useCallback(() => {
    if (voiceSearchStop.current) {
      voiceSearchStop.current();
      voiceSearchStop.current = null;
    }
    setVoiceMessage('Listening for a movie title…');
    const stop = startVoiceSearch(
      (transcript) => {
        setQuery(transcript);
        setSelectedCategory('all');
        setVoiceMessage(`Searching for “${transcript}”.`);
      },
      (message) => setVoiceMessage(message),
    );
    if (!stop) {
      setVoiceMessage('Voice search is not supported in this browser.');
    } else {
      voiceSearchStop.current = stop;
    }
  }, []);

  const clearFilters = useCallback(() => {
    setQuery('');
    setSelectedGenre('');
    setSelectedCategory('all');
    setSelectedMood('');
  }, []);

  const activateMood = useCallback((mood) => {
    onUiSound('click');
    setQuery('');
    setSelectedCategory('all');
    setSelectedMood(mood.label);
    setSelectedGenre('');
  }, [onUiSound]);

  const listHeader = (
    <View>
      <HeroVideo />
      <View style={styles.contentShell}>
        <View style={[styles.welcomeRow, isCompact && styles.welcomeRowCompact]}>
          <View style={styles.welcomeCopy}>
            <Text style={styles.eyebrow}>YOUR PRIVATE SCREENING ROOM</Text>
            <Text style={[styles.pageTitle, themeMode === 'light' && styles.pageTitleLight]}>
              Find a story worth staying in for.
            </Text>
            <Text style={[styles.pageSubtitle, themeMode === 'light' && styles.pageSubtitleLight]}>
              Explore real movie discovery data, keep a watchlist, and follow the stories that move you.
            </Text>
          </View>
          <View style={[styles.headerActions, isCompact && styles.headerActionsCompact]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} mode`}
              onPress={() => {
                onUiSound('click');
                onToggleTheme();
              }}
              style={[styles.themeButton, themeMode === 'light' && styles.themeButtonLight]}
            >
              <Text style={styles.themeButtonIcon}>{themeMode === 'dark' ? '☀' : '◐'}</Text>
              {!isCompact ? (
                <Text style={[styles.themeButtonText, themeMode === 'light' && styles.themeButtonTextLight]}>
                  {themeMode === 'dark' ? 'Light' : 'Dark'}
                </Text>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onUiSound('click');
                onToggleSound();
              }}
              style={[styles.audioButton, themeMode === 'light' && styles.audioButtonLight]}
            >
              <Text style={styles.audioButtonIcon}>{soundEnabled ? '♫' : '♪'}</Text>
              <Text style={[styles.audioButtonText, themeMode === 'light' && styles.audioButtonTextLight]}>
                {soundEnabled ? 'Sound on' : audioSupported ? 'Sound off' : 'Audio unavailable'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onUiSound('click');
                onVoiceWelcome();
              }}
              style={styles.voiceButton}
            >
              <Text style={styles.voiceButtonText}>Hear welcome</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.featureRail}>
          <Pressable
            accessibilityRole="button"
            onPress={pickSurpriseMovie}
            style={[styles.featureCard, themeMode === 'light' && styles.featureCardLight]}
          >
            <Text style={styles.featureIcon}>✦</Text>
            <View style={styles.featureCopy}>
              <Text style={styles.featureEyebrow}>TONIGHT'S PICK</Text>
              <Text style={[styles.featureTitle, themeMode === 'light' && styles.featureTitleLight]}>
                Surprise me
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowCinemaDNA((current) => !current)}
            style={[styles.featureCard, themeMode === 'light' && styles.featureCardLight]}
          >
            <Text style={styles.featureIcon}>DNA</Text>
            <View style={styles.featureCopy}>
              <Text style={styles.featureEyebrow}>YOUR TASTE</Text>
              <Text style={[styles.featureTitle, themeMode === 'light' && styles.featureTitleLight]}>
                Cinema DNA
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              const mood = MOODS[Math.floor(Math.random() * MOODS.length)];
              activateMood(mood);
            }}
            style={[styles.featureCard, themeMode === 'light' && styles.featureCardLight]}
          >
            <Text style={styles.featureIcon}>◉</Text>
            <View style={styles.featureCopy}>
              <Text style={styles.featureEyebrow}>MOOD MATCH</Text>
              <Text style={[styles.featureTitle, themeMode === 'light' && styles.featureTitleLight]}>
                {selectedMood ? `${selectedMood} mode` : 'Find by mood'}
              </Text>
            </View>
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.moodRow}
        >
          {MOODS.map((mood) => {
            const active = selectedMood === mood.label;
            return (
              <Pressable
                key={mood.label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => activateMood(mood)}
                style={[
                  styles.moodChip,
                  themeMode === 'light' && styles.moodChipLight,
                  active && styles.moodChipActive,
                ]}
              >
                <Text style={[
                  styles.moodChipText,
                  themeMode === 'light' && styles.moodChipTextLight,
                  active && styles.moodChipTextActive,
                ]}>
                  {mood.icon} {mood.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {audioMessage ? <Text style={styles.audioMessage}>{audioMessage}</Text> : null}
        {experience && !experience.metadataEnabled ? (
          <View style={[styles.notice, themeMode === 'light' && styles.noticeLight]}>
            <Text style={styles.noticeMark}>i</Text>
            <Text style={[styles.noticeText, themeMode === 'light' && styles.noticeTextLight]}>
              {experience.metadataMessage} The provided Movie API remains active; extra details are not invented.
            </Text>
          </View>
        ) : null}

        <View style={styles.searchRow}>
          <View style={[styles.searchField, themeMode === 'light' && styles.searchFieldLight]}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              accessibilityLabel="Search movies"
              value={query}
              onChangeText={setQuery}
              placeholder="Search titles, stories, or genres"
              placeholderTextColor="#898895"
              returnKeyType="search"
              style={[styles.searchInput, themeMode === 'light' && styles.searchInputLight]}
            />
            {query ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setQuery('')}
                style={styles.clearSearch}
              >
                <Text style={styles.clearSearchText}>×</Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={handleVoiceSearch}
            style={styles.voiceSearchButton}
          >
            <Text style={styles.voiceSearchIcon}>◉</Text>
            {!isCompact ? <Text style={styles.voiceSearchText}>Voice search</Text> : null}
          </Pressable>
        </View>
        {voiceMessage ? <Text style={styles.voiceMessage}>{voiceMessage}</Text> : null}

        <View style={styles.discoveryTools}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reveal your movie taste profile"
            onPress={() => {
              onUiSound('click');
              setShowCinemaDNA((current) => !current);
            }}
            style={[styles.dnaToggle, themeMode === 'light' && styles.dnaToggleLight]}
          >
            <View style={styles.dnaToggleCopy}>
              <Text style={styles.dnaEyebrow}>YOUR CINEMA DNA</Text>
              <Text style={[
                styles.dnaToggleTitle,
                themeMode === 'light' && styles.dnaToggleTitleLight,
              ]}>
                A little about your taste
              </Text>
            </View>
            <Text style={[
              styles.dnaToggleAction,
              themeMode === 'light' && styles.dnaToggleActionLight,
            ]}>
              {showCinemaDNA ? 'Hide  −' : 'Reveal  ✦'}
            </Text>
          </Pressable>
          {showCinemaDNA ? (
            <View style={styles.dnaPanel}>
              <View style={styles.dnaStat}>
                <Text style={styles.dnaStatValue}>{cinemaDNA.savedCount}</Text>
                <Text style={styles.dnaStatLabel}>SAVED FILMS</Text>
              </View>
              <View style={styles.dnaStat}>
                <Text numberOfLines={1} style={styles.dnaStatValue}>
                  {cinemaDNA.favoriteGenre || '—'}
                </Text>
                <Text style={styles.dnaStatLabel}>TOP GENRE</Text>
              </View>
              <View style={styles.dnaStat}>
                <Text style={styles.dnaStatValue}>
                  {cinemaDNA.averageRating ? `★ ${cinemaDNA.averageRating}` : '—'}
                </Text>
                <Text style={styles.dnaStatLabel}>LIST RATING</Text>
              </View>
              {!watchlist.length ? (
                <Text style={styles.dnaHint}>Save a film to start building your personal movie profile.</Text>
              ) : !cinemaDNA.favoriteGenre && !cinemaDNA.averageRating ? (
                <Text style={styles.dnaHint}>Genre and rating insights appear when real movie metadata is available.</Text>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.filterHeading}>
          <Text style={[styles.filterLabel, themeMode === 'light' && styles.filterLabelLight]}>
            EXPLORE
          </Text>
          <View style={styles.discoveryHeaderActions}>
            <Text style={styles.filterNote}>
              {watchlistMessage || (watchlist.length ? `${watchlist.length} saved` : 'Your watchlist is ready')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pick a surprise movie"
              accessibilityState={{ disabled: loading || !filteredMovies.length || isPickingMovie }}
              disabled={loading || !filteredMovies.length || isPickingMovie}
              onPress={pickSurpriseMovie}
              style={[
                styles.surpriseButton,
                (loading || !filteredMovies.length || isPickingMovie) && styles.surpriseButtonDisabled,
              ]}
            >
              <Text style={[
                styles.surpriseButtonText,
                themeMode === 'light' && styles.surpriseButtonTextLight,
              ]}>
                {isPickingMovie ? 'Choosing…' : '✦ Surprise me'}
              </Text>
            </Pressable>
          </View>
        </View>
        {isPickingMovie || rouletteTitle ? (
          <Text accessibilityLiveRegion="polite" style={styles.rouletteMessage}>
            {rouletteTitle}
          </Text>
        ) : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category.id;
            return (
              <Pressable
                key={category.id}
                accessibilityRole="button"
                onPress={() => {
                  onUiSound('click');
                  setSelectedCategory(category.id);
                }}
                style={[
                  styles.categoryChip,
                  themeMode === 'light' && styles.categoryChipLight,
                  active && styles.categoryChipActive,
                ]}
              >
                <Text style={[
                  styles.categoryChipText,
                  themeMode === 'light' && styles.categoryChipTextLight,
                  active && styles.categoryChipTextActive,
                ]}>
                  {category.label}{category.id === 'watchlist' ? ` (${watchlist.length})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {experience && experience.genres.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.genreRow}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedGenre('')}
              style={[
                styles.genreChip,
                themeMode === 'light' && styles.genreChipLight,
                !selectedGenre && styles.genreChipActive,
              ]}
            >
              <Text style={[
                styles.genreChipText,
                themeMode === 'light' && styles.genreChipTextLight,
                !selectedGenre && styles.genreChipTextActive,
              ]}>
                All genres
              </Text>
            </Pressable>
            {experience.genres.map((genre) => (
              <Pressable
                key={genre.id}
                accessibilityRole="button"
                onPress={() => {
                  onUiSound('click');
                  setSelectedGenre((current) => current === genre.name ? '' : genre.name);
                }}
                style={[
                  styles.genreChip,
                  themeMode === 'light' && styles.genreChipLight,
                  selectedGenre === genre.name && styles.genreChipActive,
                ]}
              >
                <Text style={[
                  styles.genreChipText,
                  themeMode === 'light' && styles.genreChipTextLight,
                  selectedGenre === genre.name && styles.genreChipTextActive,
                ]}>
                  {genre.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );

  const listEmpty = () => {
    if (loading) {
      return (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color="#c9a7ff" />
          <Text style={styles.loadingText}>Preparing your screening room…</Text>
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>The reel stopped</Text>
          <Text style={styles.emptyCopy}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLoading(true);
              setError('');
              getMovieExperience()
                .then(setExperience)
                .catch((requestError) => {
                  setError(requestError instanceof Error ? requestError.message : 'Movies could not be loaded.');
                })
                .finally(() => setLoading(false));
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>No films to show yet</Text>
        <Text style={styles.emptyCopy}>The connected movie source did not return any titles.</Text>
      </View>
    );
  };

  return (
    <View style={[styles.screen, themeMode === 'light' && styles.screenLight]}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={(
          <View style={[styles.footer, themeMode === 'light' && styles.footerLight]}>
            <Text style={[styles.footerBrand, themeMode === 'light' && styles.footerBrandLight]}>
              MOVIEVERSE
            </Text>
            <Text style={[styles.footerCopy, themeMode === 'light' && styles.footerCopyLight]}>
              A considered guide to the movies that stay with us.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={clearFilters}
              style={styles.resetButton}
            >
              <Text style={[
                styles.resetButtonText,
                themeMode === 'light' && styles.resetButtonTextLight,
              ]}>
                Reset filters
              </Text>
            </Pressable>
          </View>
        )}
        renderItem={({ item }) => {
          if (item.id === 'filtered-results') {
            return (
              <View style={styles.contentShell}>
                <View style={styles.sectionHeading}>
                  <View>
                    <Text style={styles.sectionEyebrow}>A LITTLE SOMETHING FOR TONIGHT</Text>
                    <Text style={[styles.sectionTitle, themeMode === 'light' && styles.sectionTitleLight]}>
                      {item.title}
                    </Text>
                  </View>
                  <Text style={styles.sectionCount}>{item.movies.length} FILMS</Text>
                </View>
                <FilteredMovieGrid
                  movies={item.movies}
                  cardWidth={cardWidth}
                  onSelect={openMovie}
                  onFavorite={toggleFavorite}
                  isFavorite={isFavorite}
                  onUiSound={onUiSound}
                  themeMode={themeMode}
                />
              </View>
            );
          }
          return (
            <View style={styles.contentShell}>
              <MovieSection
                item={item}
                cardWidth={horizontalCardWidth}
                onSelect={openMovie}
                onFavorite={toggleFavorite}
                isFavorite={isFavorite}
                onUiSound={onUiSound}
                themeMode={themeMode}
              />
            </View>
          );
        }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
      {selectedMovie ? (
        <TrailerModal
          movie={movieDetails || selectedMovie}
          loading={detailsLoading}
          error={detailsError}
          onClose={closeMovie}
          onRelatedSelect={openMovie}
          onFavorite={toggleFavorite}
          isFavorite={isFavorite(selectedMovie.id)}
          isMovieFavorite={isFavorite}
          onUiSound={onUiSound}
        />
      ) : null}
    </View>
  );
}
