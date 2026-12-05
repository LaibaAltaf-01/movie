import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  Platform,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import styles from '../styles/MovieScreenStyles';

export default function SplashScreen({
  onDone,
  soundEnabled,
  audioSupported,
  audioMessage,
  onToggleSound,
  onVoiceWelcome,
  onUiSound,
}) {
  const { width, height } = useWindowDimensions();
  const curtainWidth = width * 0.56;
  const leftCurtain = useRef(new Animated.Value(0)).current;
  const rightCurtain = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleLift = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    if (Platform.OS === 'web') {
      let active = true;
      let done = false;
      let fallback;
      const frames = new Set();
      const easeOut = (value) => 1 - ((1 - value) ** 3);
      const easeInOut = (value) => value < 0.5
        ? 4 * (value ** 3)
        : 1 - (((-2 * value + 2) ** 3) / 2);
      const finish = () => {
        if (!done) {
          done = true;
          clearTimeout(fallback);
          onDone();
        }
      };
      const animate = (value, from, to, duration, delay, easing, onFinish) => {
        const startsAt = Date.now() + delay;
        let frame;
        const tick = () => {
          if (!active) {
            return;
          }
          frames.delete(frame);
          const progress = Math.max(0, Math.min(1, (Date.now() - startsAt) / duration));
          value.setValue(from + ((to - from) * easing(progress)));
          if (progress < 1) {
            frame = requestAnimationFrame(tick);
            frames.add(frame);
          } else if (onFinish) {
            onFinish();
          }
        };
        frame = requestAnimationFrame(tick);
        frames.add(frame);
      };

      animate(titleOpacity, 0, 1, 700, 0, easeOut);
      animate(titleLift, 18, 0, 700, 0, easeOut);
      animate(leftCurtain, 0, -curtainWidth, 1800, 1350, easeInOut, finish);
      animate(rightCurtain, 0, curtainWidth, 1800, 1350, easeInOut);
      animate(titleOpacity, 1, 0, 600, 2400, easeInOut);
      fallback = setTimeout(() => {
        leftCurtain.setValue(-curtainWidth);
        rightCurtain.setValue(curtainWidth);
        titleOpacity.setValue(0);
        finish();
      }, 3800);

      return () => {
        active = false;
        clearTimeout(fallback);
        frames.forEach((frame) => cancelAnimationFrame(frame));
      };
    }

    const opening = Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(titleLift, {
          toValue: 0,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
      Animated.delay(650),
      Animated.parallel([
        Animated.timing(leftCurtain, {
          toValue: -curtainWidth,
          duration: 1800,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(rightCurtain, {
          toValue: curtainWidth,
          duration: 1800,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(titleOpacity, {
          toValue: 0,
          duration: 600,
          delay: 1050,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    ]);

    let completed = false;
    const finish = () => {
      if (!completed) {
        completed = true;
        onDone();
      }
    };
    const fallback = setTimeout(() => {
      opening.stop();
      leftCurtain.setValue(-curtainWidth);
      rightCurtain.setValue(curtainWidth);
      titleOpacity.setValue(0);
      finish();
    }, 4500);

    opening.start(({ finished: animationFinished }) => {
      if (animationFinished) {
        clearTimeout(fallback);
        finish();
      }
    });

    return () => {
      clearTimeout(fallback);
      opening.stop();
    };
  }, [curtainWidth, leftCurtain, onDone, rightCurtain, titleLift, titleOpacity]);

  return (
    <View style={[styles.intro, { width, height }]}>
      <LinearGradient
        colors={['#080910', '#171327', '#080910']}
        style={styles.introBackdrop}
      />
      <View style={styles.theatreLights} />
      <Animated.View
        style={[
          styles.curtain,
          styles.curtainLeft,
          { width: curtainWidth, transform: [{ translateX: leftCurtain }] },
        ]}
      >
        <LinearGradient
          colors={['#280914', '#781a34', '#a42a48', '#671329', '#300813']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.curtainFabric}
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.curtain,
          styles.curtainRight,
          { width: curtainWidth, transform: [{ translateX: rightCurtain }] },
        ]}
      >
        <LinearGradient
          colors={['#300813', '#671329', '#a42a48', '#781a34', '#280914']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.curtainFabric}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.introCopy,
          { opacity: titleOpacity, transform: [{ translateY: titleLift }] },
        ]}
      >
        <Text style={styles.introEyebrow}>THE LIGHTS ARE LOW</Text>
        <Text style={styles.introTitle}>Welcome to MovieVerse</Text>
        <Text style={styles.introSubtitle}>A more cinematic way to find your next film.</Text>
        <View style={styles.introControls}>
          <Pressable
            accessibilityRole="button"
            disabled={!audioSupported}
            onPress={() => {
              onUiSound('click');
              onToggleSound();
            }}
            style={[styles.introControl, !audioSupported && styles.controlDisabled]}
          >
            <Text style={styles.introControlText}>
              {soundEnabled ? 'Sound on' : audioSupported ? 'Enable subtle sound' : 'Sound unavailable'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onUiSound('click');
              onVoiceWelcome();
            }}
            style={styles.introVoiceControl}
          >
            <Text style={styles.introVoiceText}>Hear welcome</Text>
          </Pressable>
        </View>
        {audioMessage ? <Text style={styles.audioMessage}>{audioMessage}</Text> : null}
      </Animated.View>
      <Text style={styles.curtainCredit}>MOVIEVERSE • YOUR NEXT STORY STARTS HERE</Text>
    </View>
  );
}
