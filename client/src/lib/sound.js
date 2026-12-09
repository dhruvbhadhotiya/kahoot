let context = null;

/** Small Web Audio beep — no audio files, no autoplay surprise. */
export function playBeep({ frequency = 660, duration = 0.12, gain = 0.04, type = 'sine' } = {}) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context = context || new AudioContext();
    if (context.state === 'suspended') context.resume();

    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(gain, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  } catch {
    // Sound is a nice-to-have; never break the game for it.
  }
}

export function readSoundPreference() {
  try {
    return window.localStorage.getItem('quizblitz.sound') === 'on';
  } catch {
    return false;
  }
}

export function writeSoundPreference(enabled) {
  try {
    window.localStorage.setItem('quizblitz.sound', enabled ? 'on' : 'off');
  } catch {
    // ignore
  }
}
