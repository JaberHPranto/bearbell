/**
 * Rest-over alert: a short two-note chime (Web Audio, no sound file) and a vibration.
 * Android only lets a page play sound after a tap, so `primeAudio` is called from the tap
 * that starts a rest; the chime then works even if it fires minutes later.
 */
let audio: AudioContext | null = null;

export function primeAudio(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null; // no Web Audio: vibration still works
  }
}

export function restOverAlert(): void {
  navigator.vibrate?.([220, 120, 220]);
  const ctx = audio;
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  for (const [offset, frequency] of [
    [0, 784],
    [0.18, 1046.5],
  ] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, t + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, t + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + offset);
    osc.stop(t + offset + 0.45);
  }
}
