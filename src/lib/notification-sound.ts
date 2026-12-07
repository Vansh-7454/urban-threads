"use client";

const SOUND_PREF_KEY = "ut_notif_sound_enabled";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function isNotificationSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

/**
 * Plays a single warm glass/marimba note with a soft harmonic overtone and
 * gentle low-pass smoothing (zero harsh buzz or clicks).
 */
function playGlassNote(
  ctx: AudioContext,
  destination: AudioNode,
  frequency: number,
  startOffsetSec: number,
  decaySec: number,
  volume: number,
) {
  const start = ctx.currentTime + startOffsetSec;
  const stop = start + decaySec + 0.05;

  // Fundamental warm sine
  const fundamental = ctx.createOscillator();
  const fundamentalGain = ctx.createGain();
  fundamental.type = "sine";
  fundamental.frequency.setValueAtTime(frequency, start);

  fundamentalGain.gain.setValueAtTime(0.0001, start);
  fundamentalGain.gain.linearRampToValueAtTime(volume, start + 0.012);
  fundamentalGain.gain.exponentialRampToValueAtTime(0.0001, start + decaySec);

  fundamental.connect(fundamentalGain);
  fundamentalGain.connect(destination);

  // Subtle soft octave shimmer for natural bell warmth
  const overtone = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(frequency * 2, start);

  overtoneGain.gain.setValueAtTime(0.0001, start);
  overtoneGain.gain.linearRampToValueAtTime(volume * 0.16, start + 0.008);
  overtoneGain.gain.exponentialRampToValueAtTime(
    0.0001,
    start + decaySec * 0.45,
  );

  overtone.connect(overtoneGain);
  overtoneGain.connect(destination);

  fundamental.start(start);
  overtone.start(start);
  fundamental.stop(stop);
  overtone.stop(stop);
}

/**
 * Plays a soft, warm glass-bell notification chime using the Web Audio API.
 * - "customer": gentle warm 2-note chime (E5 -> A5)
 * - "admin": clean ascending boutique bell (D5 -> A5)
 */
export function playNotificationSound(
  role: "customer" | "admin" = "customer",
  forcePlay = false,
): void {
  if (!forcePlay && !isNotificationSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);
    filter.connect(ctx.destination);

    if (role === "admin") {
      // Warm ascending boutique bell (D5 -> A5)
      playGlassNote(ctx, filter, 587.33, 0.0, 0.34, 0.11);
      playGlassNote(ctx, filter, 880.0, 0.11, 0.52, 0.12);
    } else {
      // Soft two-note crystal chime (E5 -> A5)
      playGlassNote(ctx, filter, 659.25, 0.0, 0.28, 0.09);
      playGlassNote(ctx, filter, 880.0, 0.1, 0.44, 0.1);
    }
  } catch {
    // Ignore autoplay/browser audio restrictions cleanly
  }
}
