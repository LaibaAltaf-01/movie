import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  ImageBackground,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import MovieCard from './MovieCard';
import styles from '../styles/MovieScreenStyles';

function easeOutBack(value) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + (c3 * ((value - 1) ** 3)) + (c1 * ((value - 1) ** 2));
}

function easeInCubic(value) {
  return value ** 3;
}

function animateWebValue(animatedValue, from, to, duration, easing, onComplete) {
  let active = true;
  let frame;
  const startedAt = Date.now();
  const tick = () => {
    if (!active) {
      return;
    }
    const progress = Math.max(0, Math.min(1, (Date.now() - startedAt) / duration));
    animatedValue.setValue(from + ((to - from) * easing(progress)));
    if (progress < 1) {
      frame = requestAnimationFrame(tick);
    } else if (onComplete) {
      onComplete();
    }
  };
  frame = requestAnimationFrame(tick);
  return () => {
    active = false;
    cancelAnimationFrame(frame);
  };
}

export default function TrailerModal({
  movie,
  loading,
  error,
  onClose,
  onRelatedSelect,
  onFavorite,
  isFavorite,
  isMovieFavorite,
  onUiSound,
}) {
  const { height, width } = useWindowDimensions();
  const slide = useRef(new Animated.Value(height)).current;
  const closing = useRef(false);
  const closeCompleted = useRef(false);
  const closeTimeout = useRef(null);
  const closeAnimationStop = useRef(null);
  const [trailerError, setTrailerError] = useState('');
  const [trailerPlaying, setTrailerPlaying] = useState(false);
  const compact = width < 680;

  useEffect(() => {
    if (Platform.OS === 'web') {
      const stopOpening = animateWebValue(slide, height, 0, 520, easeOutBack);
      return () => {
        stopOpening();
        if (closeTimeout.current) {
          clearTimeout(closeTimeout.current);
        }
        if (closeAnimationStop.current) {
          closeAnimationStop.current();
        }
      };
    }

    const opening = Animated.spring(slide, {
      toValue: 0,
      speed: 14,
      bounciness: 3,
      useNativeDriver: true,
    });
    const fallback = setTimeout(() => {
      opening.stop();
      slide.setValue(0);
    }, 500);
    opening.start(({ finished }) => {
      if (finished) {
        clearTimeout(fallback);
      }
    });
    return () => {
      clearTimeout(fallback);
      opening.stop();
      if (closeTimeout.current) {
        clearTimeout(closeTimeout.current);
      }
    };
  }, [height, slide]);

  useEffect(() => {
    setTrailerError('');
    setTrailerPlaying(false);
  }, [movie.id]);

  const finishClose = () => {
    if (closeCompleted.current) {
      return;
    }
    closeCompleted.current = true;
    if (closeTimeout.current) {
      clearTimeout(closeTimeout.current);
      closeTimeout.current = null;
    }
    slide.setValue(height);
    onClose();
  };

  const close = () => {
    if (closing.current) {
      return;
    }
    closing.current = true;
    closeTimeout.current = setTimeout(finishClose, 450);
    if (Platform.OS === 'web') {
      slide.setValue(0);
      closeAnimationStop.current = animateWebValue(
        slide,
        0,
        height,
        360,
        easeInCubic,
        finishClose,
      );
      return;
    }
    const closingAnimation = Animated.spring(slide, {
      toValue: height,
      speed: 16,
      bounciness: 0,
      useNativeDriver: true,
    });
    closeAnimationStop.current = () => closingAnimation.stop();
    closingAnimation.start(({ finished }) => {
      if (finished) {
        finishClose();
      }
    });
  };

  const openTrailer = async () => {
    try {
      if (movie.trailerKey && Platform.OS === 'web') {
        setTrailerPlaying(true);
        setTrailerError('');
        return;
      }
      const trailerUrl = movie.trailerKey
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(movie.trailerKey)}`
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(
            `${movie.title} ${movie.releaseYear || ''} official trailer`,
          )}`;
      await Linking.openURL(trailerUrl);
      setTrailerError('');
    } catch (openError) {
      setTrailerError(openError instanceof Error ? openError.message : 'Trailer could not be opened.');
    }
  };

  const backdrop = movie.backdropUrl || movie.posterUrl;
  const release = movie.releaseDate || movie.releaseYear;
  const relatedMovies = Array.isArray(movie.relatedMovies) ? movie.relatedMovies : [];
  const cast = Array.isArray(movie.cast) ? movie.cast : [];

  return (
    <Modal
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.modalBg}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close movie details"
          onPress={close}
          style={styles.modalBackdropTap}
        />
        <Animated.View
          style={[
            styles.detailSheet,
            { maxHeight: height * 0.94, transform: [{ translateY: slide }] },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.detailScroll}
          >
            <View style={styles.detailHero}>
              {backdrop ? (
                <ImageBackground
                  source={{ uri: backdrop }}
                  resizeMode="cover"
                  style={styles.detailBackdrop}
                >
                  <LinearGradient
                    colors={['rgba(8,9,16,0.12)', 'rgba(8,9,16,0.46)', '#11111a']}
                    locations={[0, 0.48, 1]}
                    style={styles.detailBackdropGradient}
                  />
                </ImageBackground>
              ) : (
                <LinearGradient
                  colors={['#302646', '#181725', '#11111a']}
                  style={styles.detailBackdrop}
                />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to movie discovery"
                onPress={close}
                style={styles.detailBack}
              >
                <Text style={styles.detailBackText}>‹  Back</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close details"
                onPress={close}
                style={styles.detailClose}
              >
                <Text style={styles.detailCloseText}>×</Text>
              </Pressable>
              {movie.posterUrl ? (
                <Image source={{ uri: movie.posterUrl }} style={styles.detailPoster} />
              ) : (
                <View style={styles.detailPosterFallback}>
                  <Text style={styles.detailPosterMark}>MV</Text>
                </View>
              )}
              <View style={[styles.detailHeading, compact && styles.detailHeadingCompact]}>
                <Text style={styles.detailEyebrow}>MOVIEVERSE SELECTION</Text>
                <Text style={styles.detailTitle}>{movie.title}</Text>
                <View style={styles.detailMetaLine}>
                  {release ? <Text style={styles.detailMeta}>{release}</Text> : null}
                  {movie.runtime ? <Text style={styles.detailMeta}> · {movie.runtime} min</Text> : null}
                  {Number.isFinite(Number(movie.rating)) && Number(movie.rating) > 0 ? (
                    <Text style={styles.detailRating}>  ★ {Number(movie.rating).toFixed(1)}</Text>
                  ) : null}
                </View>
              </View>
            </View>

            <View style={styles.detailBody}>
              <View style={styles.detailActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onUiSound('click');
                    onFavorite(movie);
                  }}
                  style={styles.detailWatchlistButton}
                >
                  <Text style={styles.detailWatchlistText}>
                    {isFavorite ? '♥  Saved to watchlist' : '♡  Add to watchlist'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onUiSound('click');
                    openTrailer();
                  }}
                  style={styles.trailerButton}
                >
                  <Text style={styles.trailerButtonText}>
                    {movie.trailerKey
                      ? Platform.OS === 'web' ? '▶  Play trailer here' : '▶  Watch official trailer'
                      : '▶  Find trailer on YouTube'}
                  </Text>
                </Pressable>
              </View>
              {trailerError ? <Text style={styles.detailError}>{trailerError}</Text> : null}
              {!movie.trailerKey ? (
                <Text style={styles.trailerSearchNote}>
                  No verified trailer is attached to this movie yet. Search YouTube for the real title instead.
                </Text>
              ) : null}
              {trailerPlaying && movie.trailerKey && Platform.OS === 'web' ? (
                <>
                  <View style={styles.trailerPlayer}>
                    {React.createElement('iframe', {
                      src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(movie.trailerKey)}?autoplay=1&rel=0&playsinline=1`,
                      title: `${movie.title} official trailer`,
                      allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
                      allowFullScreen: true,
                      style: styles.trailerFrame,
                    })}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setTrailerPlaying(false)}
                    style={styles.trailerCloseButton}
                  >
                    <Text style={styles.trailerCloseText}>Close trailer</Text>
                  </Pressable>
                </>
              ) : null}

              {movie.genres && movie.genres.length ? (
                <View style={styles.detailGenreRow}>
                  {movie.genres.map((genre) => (
                    <View key={genre} style={styles.detailGenreChip}>
                      <Text style={styles.detailGenreText}>{genre}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Text style={styles.detailSectionTitle}>The story</Text>
              {loading ? (
                <View style={styles.detailLoading}>
                  <ActivityIndicator size="small" color="#c9a7ff" />
                  <Text style={styles.detailLoadingText}>Gathering film details…</Text>
                </View>
              ) : movie.overview ? (
                <Text style={styles.detailOverview}>{movie.overview}</Text>
              ) : (
                <Text style={styles.detailUnavailable}>
                  {error || 'A synopsis is not available from the connected movie data source.'}
                </Text>
              )}
              {error ? <Text style={styles.detailError}>{error}</Text> : null}

              {cast.length ? (
                <>
                  <Text style={styles.detailSectionTitle}>Cast</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.castRow}
                  >
                    {cast.map((person) => (
                      <View key={person.id} style={styles.castCard}>
                        {person.profileUrl ? (
                          <Image source={{ uri: person.profileUrl }} style={styles.castImage} />
                        ) : (
                          <View style={styles.castImageFallback}>
                            <Text style={styles.castInitial}>{person.name.charAt(0)}</Text>
                          </View>
                        )}
                        <Text numberOfLines={1} style={styles.castName}>{person.name}</Text>
                        <Text numberOfLines={1} style={styles.castCharacter}>{person.character}</Text>
                      </View>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {relatedMovies.length ? (
                <>
                  <Text style={styles.detailSectionTitle}>More like this</Text>
                  <View style={styles.relatedGrid}>
                    {relatedMovies.slice(0, 4).map((related, index) => (
                      <MovieCard
                        key={String(related.id)}
                        movie={related}
                        index={index}
                        width={compact ? Math.max(130, (width - 72) / 2) : 166}
                        favorite={isMovieFavorite(related.id)}
                        onPress={onRelatedSelect}
                        onFavorite={onFavorite}
                        onUiSound={onUiSound}
                      />
                    ))}
                  </View>
                </>
              ) : null}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
