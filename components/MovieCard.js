import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Pressable,
  Platform,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import styles from '../styles/MovieScreenStyles';

function easeOutCubic(value) {
  return 1 - ((1 - value) ** 3);
}

function easeOutBack(value) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + (c3 * ((value - 1) ** 3)) + (c1 * ((value - 1) ** 2));
}

function animateWebValue(animatedValue, from, to, duration, delay = 0, easing = easeOutCubic) {
  let active = true;
  let frame;
  const startsAt = Date.now() + delay;
  const tick = () => {
    if (!active) {
      return;
    }
    const progress = Math.max(0, Math.min(1, (Date.now() - startsAt) / duration));
    animatedValue.setValue(from + ((to - from) * easing(progress)));
    if (progress < 1) {
      frame = requestAnimationFrame(tick);
    }
  };
  frame = requestAnimationFrame(tick);
  return () => {
    active = false;
    cancelAnimationFrame(frame);
  };
}

export default function MovieCard({
  movie,
  index = 0,
  width = 190,
  favorite = false,
  onPress,
  onFavorite,
  onUiSound,
}) {
  const entrance = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const hover = useRef(new Animated.Value(0)).current;
  const pressAnimation = useRef(null);
  const hoverAnimation = useRef(null);
  const posterUri = movie.posterUrl || movie.poster_path;
  const title = movie.title || movie.name || 'Untitled film';
  const release = movie.releaseDate || movie.releaseYear || (movie.release_date || '').slice(0, 4);
  const rating = Number(movie.rating);
  const genres = Array.isArray(movie.genres) && movie.genres.length
    ? movie.genres
    : Array.isArray(movie.genreNames) ? movie.genreNames : [];

  useEffect(() => {
    if (Platform.OS === 'web') {
      return animateWebValue(entrance, 0, 1, 480, index * 75);
    }
    const animation = Animated.timing(entrance, {
      toValue: 1,
      duration: 480,
      delay: index * 75,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [entrance, index]);

  const animatePress = (pressed) => {
    if (pressAnimation.current) {
      pressAnimation.current.stop();
    }
    if (Platform.OS === 'web') {
      pressAnimation.current = animateWebValue(
        pressScale,
        pressed ? 1 : 0.96,
        pressed ? 0.96 : 1,
        pressed ? 90 : 190,
        0,
        pressed ? easeOutCubic : easeOutBack,
      );
      return;
    }
    Animated.spring(pressScale, {
      toValue: pressed ? 0.96 : 1,
      speed: 24,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  };

  const animateHover = (hovered) => {
    if (hoverAnimation.current) {
      hoverAnimation.current.stop();
    }
    if (Platform.OS === 'web') {
      hoverAnimation.current = animateWebValue(
        hover,
        hovered ? 0 : 1,
        hovered ? 1 : 0,
        hovered ? 220 : 180,
      );
      return;
    }
    Animated.timing(hover, {
      toValue: hovered ? 1 : 0,
      duration: hovered ? 220 : 180,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={[
        styles.movieCard,
        {
          width,
          opacity: entrance,
          transform: [
            {
              translateY: entrance.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View details for ${title}`}
        onPressIn={() => animatePress(true)}
        onPressOut={() => animatePress(false)}
        onHoverIn={() => {
          onUiSound('hover');
          animateHover(true);
        }}
        onHoverOut={() => animateHover(false)}
        onPress={() => {
          onUiSound('click');
          onPress(movie);
        }}
        style={styles.movieCardPressable}
      >
        <Animated.View
          style={[
            styles.movieCardVisual,
            {
              transform: [
                { perspective: 900 },
                {
                  rotateY: hover.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '-1.5deg'],
                  }),
                },
                {
                  scale: hover.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.025],
                  }),
                },
                { scale: pressScale },
              ],
            },
          ]}
        >
          <View style={styles.moviePoster}>
            {posterUri ? (
              <Image
                source={{ uri: posterUri }}
                style={styles.moviePosterImage}
                resizeMode="cover"
              />
            ) : (
              <LinearGradient
                colors={['#302646', '#181725', '#101019']}
                style={styles.moviePosterFallback}
              >
                <Text style={styles.posterFallbackIcon}>✦</Text>
                <Text style={styles.posterFallbackText}>{title}</Text>
              </LinearGradient>
            )}
            <LinearGradient
              colors={['rgba(8,9,16,0.12)', 'rgba(8,9,16,0.08)', 'rgba(8,9,16,0.94)']}
              locations={[0, 0.42, 1]}
              style={styles.moviePosterOverlay}
            />
            {Number.isFinite(rating) && rating > 0 ? (
              <View style={styles.ratingBadge}>
                <Text style={styles.ratingStar}>★</Text>
                <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
              </View>
            ) : null}
            <Text style={styles.posterTrailer}>▶  DETAILS</Text>
            <View style={styles.posterCopy}>
              <Text numberOfLines={2} style={styles.movieTitle}>{title}</Text>
              <Text style={styles.movieYear}>{release || 'Release date unavailable'}</Text>
            </View>
          </View>
        </Animated.View>
      </Pressable>
      <View style={styles.movieCardMeta}>
        <Text numberOfLines={1} style={styles.movieGenre}>
          {genres.length ? genres.slice(0, 2).join(' · ') : 'Movie'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? `Remove ${title} from watchlist` : `Add ${title} to watchlist`}
          onPress={() => {
            onUiSound('click');
            onFavorite(movie);
          }}
          style={styles.favoriteButton}
        >
          <Text style={[styles.favoriteIcon, favorite && styles.favoriteActive]}>
            {favorite ? '♥' : '♡'}
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
