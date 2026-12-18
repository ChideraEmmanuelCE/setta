"use client";

type SoundGame = "Even or Odd" | "Spin the Bottle" | "Lucky Spin" | "Coin Flip" | "High or Low" | "Mystery Boxes" | "Safe Tiles" | "Target Dice" | "Hot Seat Draw" | "Color Drop" | "result";
let audioContext: AudioContext | null = null;
function context() {
  if (typeof window === "undefined") return null;
  const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return null;
  audioContext ??= new AudioContextConstructor();
  if (audioContext.state === "suspended") void audioContext.resume();
  return audioContext;
}
function tone(ctx: AudioContext, frequency: number, start: number, duration: number, type: OscillatorType, volume: number, endFrequency = frequency) {
  const oscillator = ctx.createOscillator(), gain = ctx.createGain();
  oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.018, duration / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(start); oscillator.stop(start + duration + 0.02);
}
function noise(ctx: AudioContext, start: number, duration: number, volume: number, highpass: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration)), buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = buffer; filter.type = "highpass"; filter.frequency.value = highpass;
  gain.gain.setValueAtTime(volume, start); gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter); filter.connect(gain); gain.connect(ctx.destination); source.start(start); source.stop(start + duration);
}
export function playGameSound(game: SoundGame) {
  const ctx = context(); if (!ctx) return; const now = ctx.currentTime + 0.025;
  if (game === "Spin the Bottle") {
    noise(ctx, now, 1.65, 0.14, 220);
    for (let i = 0; i < 9; i++) { const at = now + 0.16 + i * 0.17; tone(ctx, 920 - i * 55, at, 0.045, "triangle", 0.075, 420 - i * 20); }
    tone(ctx, 510, now + 1.72, 0.34, "sine", 0.12, 190); tone(ctx, 1480, now + 1.76, 0.07, "triangle", 0.07, 780); return;
  }
  if (game === "Coin Flip") {
    noise(ctx, now, 0.22, 0.12, 1800);
    for (let i = 0; i < 10; i++) { const at = now + 0.12 + i * 0.13; tone(ctx, 1650 + (i % 2) * 330, at, 0.09, "sine", 0.1, 900 + i * 30); }
    tone(ctx, 760, now + 1.62, 0.42, "triangle", 0.17, 210); tone(ctx, 2450, now + 1.66, 0.055, "sine", 0.11, 1100); return;
  }
  if (game === "Lucky Spin") {
    noise(ctx, now, 1.9, 0.07, 700);
    for (let i = 0; i < 12; i++) tone(ctx, 1050, now + 0.08 + i * 0.145, 0.035, "square", 0.045, 740);
    tone(ctx, 660, now + 1.78, 0.34, "triangle", 0.12, 990); return;
  }
  if (game === "Target Dice" || game === "Safe Tiles" || game === "Mystery Boxes") {
    for (let i = 0; i < 5; i++) { const at = now + i * 0.11; noise(ctx, at, 0.075, 0.11 - i * 0.012, 500 + i * 170); tone(ctx, 180 + i * 42, at, 0.08, "triangle", 0.07, 95 + i * 18); }
    tone(ctx, 520, now + 0.72, 0.22, "sine", 0.09, 260); return;
  }
  if (game === "High or Low") { noise(ctx, now, 0.3, 0.11, 1300); tone(ctx, 1180, now + 0.08, 0.2, "triangle", 0.09, 460); return; }
  if (game === "Even or Odd" || game === "Hot Seat Draw" || game === "Color Drop") {
    noise(ctx, now, 0.55, 0.075, 900); tone(ctx, 440, now + 0.12, 0.2, "sine", 0.08, 880); tone(ctx, 880, now + 0.4, 0.24, "triangle", 0.08, 660); return;
  }
  tone(ctx, 660, now, 0.12, "sine", 0.08, 990); tone(ctx, 990, now + 0.12, 0.2, "triangle", 0.08, 1320);
}
