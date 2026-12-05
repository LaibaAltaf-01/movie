import { Platform } from 'react-native';

let audioContext;
let ambientGain;
let ambientOscillators = [];
let ambientEnabled = false;

function getAudioContextConstructor() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  return window.AudioContext || window.webkitAudioContext || null;
}

function getAudioContext() {
  const AudioContextConstructor = getAudioContextConstructor();
  if (!AudioContextConstructor) {
    return null;
  }
  if (!audioContext) {
    audioContext = new AudioContextConstructor();
  }
  return audioContext;
}

export function isBrowserAudioSupported() {
  return Boolean(getAudioContextConstructor());
}

export async function setAmbientMusic(enabled) {
  const context = getAudioContext();
  if (!context) {
    return false;
  }

  if (!enabled) {
    ambientEnabled = false;
    if (ambientGain) {
      ambientGain.gain.setTargetAtTime(0, context.currentTime, 0.3);
    }
    const nodesToStop = ambientOscillators;
    ambientOscillators = [];
    ambientGain = null;
    nodesToStop.forEach((oscillator) => {
      oscillator.stop(context.currentTime + 1);
      oscillator.disconnect();
    });
    return true;
  }

  await context.resume();
  if (ambientEnabled) {
    return true;
  }

  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, context.currentTime);
  master.gain.exponentialRampToValueAtTime(0.012, context.currentTime + 1.2);
  master.connect(context.destination);
  ambientGain = master;
  ambientEnabled = true;

  [55, 82.41, 110].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const voiceGain = context.createGain();
    oscillator.type = index === 1 ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    voiceGain.gain.value = index === 0 ? 0.32 : 0.12;
    oscillator.connect(voiceGain);
    voiceGain.connect(master);
    oscillator.start();
    ambientOscillators.push(oscillator);
  });

  return true;
}

export function playUiSound(type = 'click') {
  if (!ambientEnabled || !audioContext) {
    return;
  }

  const sound = {
    hover: { frequency: 660, duration: 0.045, volume: 0.018 },
    intro: { frequency: 440, duration: 0.32, volume: 0.045 },
    click: { frequency: 520, duration: 0.075, volume: 0.025 },
  }[type] || { frequency: 520, duration: 0.075, volume: 0.025 };
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(sound.frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(sound.volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + sound.duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + sound.duration + 0.02);
}

export function speakWelcome() {
  if (
    Platform.OS !== 'web'
    || typeof window === 'undefined'
    || !window.speechSynthesis
    || typeof window.SpeechSynthesisUtterance !== 'function'
  ) {
    return false;
  }

  const utterance = new window.SpeechSynthesisUtterance(
    'Welcome to MovieVerse. Your next favorite film awaits.',
  );
  utterance.rate = 0.9;
  utterance.pitch = 0.92;
  utterance.volume = 0.45;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function startVoiceSearch(onResult, onError) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const transcript = event.results[0] && event.results[0][0]
      ? event.results[0][0].transcript
      : '';
    if (transcript) {
      onResult(transcript);
    }
  };
  recognition.onerror = (event) => {
    onError(`Voice search failed: ${event.error}.`);
  };

  try {
    recognition.start();
  } catch (error) {
    onError(error instanceof Error ? error.message : 'Voice search could not start.');
    return null;
  }

  return () => {
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.abort();
  };
}
