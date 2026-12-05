import React, { useCallback, useState } from 'react';
import { StatusBar, View } from 'react-native';
import MovieScreen from './screens/MovieScreen';
import SplashScreen from './components/SplashScreen';
import styles from './styles/MovieScreenStyles';
import {
  isBrowserAudioSupported,
  playUiSound,
  setAmbientMusic,
  speakWelcome,
} from './services/soundEffects';

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [audioMessage, setAudioMessage] = useState('');
  const [themeMode, setThemeMode] = useState('dark');
  const finishIntro = useCallback(() => setShowIntro(false), []);
  const playWelcome = useCallback(() => {
    if (!speakWelcome()) {
      setAudioMessage('Voice welcome is not supported in this browser.');
    } else {
      setAudioMessage('');
    }
  }, []);
  const toggleSound = useCallback(async () => {
    const nextEnabled = !soundEnabled;
    try {
      if (await setAmbientMusic(nextEnabled)) {
        setSoundEnabled(nextEnabled);
        setAudioMessage('');
        if (nextEnabled) {
          playUiSound('intro');
        }
      } else {
        setAudioMessage('Ambient audio is available in supported web browsers.');
      }
    } catch (error) {
      setAudioMessage(error instanceof Error ? error.message : 'Audio could not be started.');
    }
  }, [soundEnabled]);

  return (
    <View style={[styles.app, themeMode === 'light' && styles.appLight]}>
      <StatusBar
        barStyle={themeMode === 'light' ? 'dark-content' : 'light-content'}
        backgroundColor={themeMode === 'light' ? '#f4f1f8' : '#080910'}
      />
      <MovieScreen
        themeMode={themeMode}
        onToggleTheme={() => setThemeMode((current) => current === 'dark' ? 'light' : 'dark')}
        soundEnabled={soundEnabled}
        audioSupported={isBrowserAudioSupported()}
        audioMessage={audioMessage}
        onToggleSound={toggleSound}
        onVoiceWelcome={playWelcome}
        onUiSound={playUiSound}
      />
      {showIntro && (
        <SplashScreen
          onDone={finishIntro}
          soundEnabled={soundEnabled}
          audioSupported={isBrowserAudioSupported()}
          audioMessage={audioMessage}
          onToggleSound={toggleSound}
          onVoiceWelcome={playWelcome}
          onUiSound={playUiSound}
        />
      )}
    </View>
  );
}
