import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { HERO_VIDEO } from '../constants/config';
import styles from '../styles/MovieScreenStyles';

export default function HeroVideo() {
  const player = useVideoPlayer(Platform.OS === 'web' ? null : HERO_VIDEO, (videoPlayer) => {
    videoPlayer.loop = true;
    videoPlayer.muted = true;
  });
  const slide = useRef(new Animated.Value(36)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const webVideo = useRef(null);
  const [videoMessage, setVideoMessage] = useState('');

  const requestPlayback = useCallback(() => {
    if (Platform.OS === 'web') {
      const video = webVideo.current;
      if (!video) {
        return;
      }
      video.muted = true;
      setVideoMessage('Starting muted preview…');
      video.play().catch(() => {
        setVideoMessage('Preview paused by browser. Tap to retry.');
      });
      return;
    }
    player.play();
  }, [player]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const video = webVideo.current;
      if (!video) {
        return undefined;
      }

      const onPlaying = () => setVideoMessage('');
      const onPause = () => {
        if (!video.ended) {
          setVideoMessage('Preview paused by browser. Tap to resume.');
        }
      };
      const onError = () => setVideoMessage('Preview unavailable. Tap to retry.');

      video.muted = true;
      video.addEventListener('playing', onPlaying);
      video.addEventListener('pause', onPause);
      video.addEventListener('error', onError);
      const autoplayTimeout = setTimeout(() => {
        video.play().catch(() => {
          setVideoMessage('Preview paused by browser. Tap to retry.');
        });
      }, 0);

      return () => {
        clearTimeout(autoplayTimeout);
        video.removeEventListener('playing', onPlaying);
        video.removeEventListener('pause', onPause);
        video.removeEventListener('error', onError);
        video.pause();
      };
    }

    const playingSubscription = player.addListener('playingChange', ({ isPlaying }) => {
      if (!isPlaying) {
        setVideoMessage('Preview paused. Tap to resume.');
      }
    });
    player.play();

    return () => {
      playingSubscription.remove();
      player.pause();
    };
  }, [player]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slide, {
        toValue: 0,
        duration: 900,
        delay: 300,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(fade, {
        toValue: 1,
        duration: 900,
        delay: 300,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [fade, slide]);

  return (
    <Animated.View style={styles.hero}>
      {Platform.OS === 'web' ? (
        React.createElement('video', {
          ref: webVideo,
          src: HERO_VIDEO,
          autoPlay: true,
          muted: true,
          loop: true,
          playsInline: true,
          onError: () => setVideoMessage('Preview unavailable. Tap to retry.'),
          style: { ...styles.heroVideo, objectFit: 'cover' },
        })
      ) : (
        <VideoView
          player={player}
          style={styles.heroVideo}
          contentFit="cover"
          surfaceType="textureView"
          nativeControls={false}
        />
      )}
      <LinearGradient
        colors={['rgba(11,11,18,0.05)', 'rgba(11,11,18,0.55)', '#0b0b12']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.heroGradient}
      />
      {videoMessage ? (
        <Pressable
          accessibilityRole="button"
          onPress={requestPlayback}
          style={styles.heroPreviewNotice}
        >
          <Text style={styles.heroPreviewText}>{videoMessage}</Text>
        </Pressable>
      ) : null}
      <Animated.View
        style={[
          styles.heroCopy,
          { opacity: fade, transform: [{ translateY: slide }] },
        ]}
      >
        <Animated.Text style={styles.heroTag}>NOW STREAMING</Animated.Text>
        <Animated.Text style={styles.heroTitle}>Discover Movies</Animated.Text>
        <Animated.Text style={styles.heroSub}>Find your next favorite film</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}
