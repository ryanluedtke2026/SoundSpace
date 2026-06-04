import type { OutputMode, ZoneMetadata } from "../types";

type CueNote = {
  frequency: number;
  start: number;
  duration: number;
  type?: OscillatorType;
};

let audioContext: AudioContext | null = null;
let soundProfiles: Record<string, CueNote[]> = {};
let loopController: {
  intervalId: number;
  master: GainNode;
  zoneId: string;
  mode: OutputMode;
  volume: number;
} | null = null;

const cueNotes: Record<string, CueNote[]> = {
  entrance: [
    { frequency: 261.63, start: 0, duration: 0.85, type: "sine" },
    { frequency: 329.63, start: 0.06, duration: 0.85, type: "sine" },
    { frequency: 392, start: 0.12, duration: 0.9, type: "sine" },
  ],
  quiet: [
    { frequency: 146.83, start: 0, duration: 1.6, type: "sine" },
    { frequency: 196, start: 0.12, duration: 1.45, type: "sine" },
  ],
  materials: [
    { frequency: 440, start: 0, duration: 0.12, type: "triangle" },
    { frequency: 523.25, start: 0.22, duration: 0.12, type: "triangle" },
    { frequency: 392, start: 0.48, duration: 0.14, type: "triangle" },
    { frequency: 493.88, start: 0.78, duration: 0.1, type: "triangle" },
  ],
  collaboration: [
    { frequency: 293.66, start: 0, duration: 0.7, type: "sine" },
    { frequency: 369.99, start: 0.05, duration: 0.7, type: "sine" },
    { frequency: 440, start: 0.4, duration: 0.72, type: "sine" },
    { frequency: 554.37, start: 0.45, duration: 0.72, type: "sine" },
  ],
  printing: [
    { frequency: 349.23, start: 0, duration: 0.16, type: "triangle" },
    { frequency: 392, start: 0.18, duration: 0.16, type: "triangle" },
    { frequency: 440, start: 0.36, duration: 0.16, type: "triangle" },
    { frequency: 392, start: 0.62, duration: 0.16, type: "triangle" },
  ],
  electronics: [
    { frequency: 659.25, start: 0, duration: 0.08, type: "sine" },
    { frequency: 587.33, start: 0.32, duration: 0.08, type: "sine" },
    { frequency: 493.88, start: 0.72, duration: 0.11, type: "sine" },
  ],
  woodworking: [
    { frequency: 164.81, start: 0, duration: 0.1, type: "triangle" },
    { frequency: 146.83, start: 0.38, duration: 0.1, type: "triangle" },
    { frequency: 164.81, start: 0.82, duration: 0.12, type: "triangle" },
  ],
  midi: [
    { frequency: 523.25, start: 0, duration: 0.16, type: "sine" },
    { frequency: 659.25, start: 0.22, duration: 0.16, type: "sine" },
    { frequency: 587.33, start: 0.46, duration: 0.16, type: "sine" },
    { frequency: 783.99, start: 0.78, duration: 0.18, type: "sine" },
  ],
};

export function setZoneSoundProfiles(zones: ZoneMetadata[]) {
  soundProfiles = Object.fromEntries(
    zones.map((zone, index) => [zone.id, buildGeneratedCue(zone, index)]),
  );

  if (loopController) {
    const { zoneId, mode, volume } = loopController;
    stopZoneLoop();
    startZoneLoop(zoneId, mode, volume);
  }
}

export async function playZoneCue(zoneId: string, mode: OutputMode, volume: number) {
  if (mode === "mute" || mode === "haptic") {
    return;
  }

  const context = getAudioContext();
  if (context.state === "suspended") {
    await context.resume();
  }

  const master = context.createGain();
  const normalizedVolume = Math.max(0, Math.min(volume, 100)) / 100;
  const modeMultiplier = mode === "low" ? 0.28 : 0.6;
  master.gain.value = normalizedVolume * modeMultiplier;
  master.connect(context.destination);

  const notes = soundProfiles[zoneId] ?? cueNotes[zoneId] ?? buildFallbackCue(zoneId);
  const simplifiedNotes = mode === "low" ? notes.slice(0, Math.min(2, notes.length)) : notes;
  const now = context.currentTime;

  simplifiedNotes.forEach((note) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + note.start;
    const end = start + (mode === "low" ? note.duration * 1.15 : note.duration);

    oscillator.type = note.type ?? "sine";
    oscillator.frequency.value = note.frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  });
}

export async function startZoneLoop(zoneId: string, mode: OutputMode, volume: number) {
  if (mode === "mute" || mode === "haptic") {
    stopZoneLoop();
    return;
  }

  if (loopController?.zoneId === zoneId) {
    setLoopVolume(volume, mode);
    return;
  }

  stopZoneLoop();

  const context = getAudioContext();
  if (context.state === "suspended") {
    await context.resume();
  }

  const master = context.createGain();
  master.connect(context.destination);
  loopController = {
    intervalId: 0,
    master,
    zoneId,
    mode,
    volume,
  };
  setLoopVolume(volume, mode);
  scheduleLoopCycle(zoneId, master, context);
  loopController.intervalId = window.setInterval(() => {
    scheduleLoopCycle(zoneId, master, context);
  }, 2400);
}

export function stopZoneLoop() {
  if (!loopController) {
    return;
  }

  const master = loopController.master;
  window.clearInterval(loopController.intervalId);
  master.gain.cancelScheduledValues(0);
  master.gain.setTargetAtTime(0.0001, getAudioContext().currentTime, 0.08);
  window.setTimeout(() => master.disconnect(), 180);
  loopController = null;
}

export function setLoopVolume(volume: number, mode: OutputMode) {
  if (!loopController) {
    return;
  }

  loopController.mode = mode;
  loopController.volume = volume;
  const context = getAudioContext();
  const normalizedVolume = Math.max(0, Math.min(volume, 100)) / 100;
  const modeMultiplier = mode === "low" ? 0.12 : 0.18;
  loopController.master.gain.cancelScheduledValues(context.currentTime);
  loopController.master.gain.setTargetAtTime(normalizedVolume * modeMultiplier, context.currentTime, 0.05);
}

function scheduleLoopCycle(zoneId: string, master: GainNode, context: AudioContext) {
  const notes = (soundProfiles[zoneId] ?? cueNotes[zoneId] ?? buildFallbackCue(zoneId)).slice(0, 2);
  const now = context.currentTime + 0.02;

  notes.forEach((note, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + note.start * 1.4 + index * 0.08;
    const end = start + Math.max(note.duration * 1.9, 0.55);

    oscillator.type = "sine";
    oscillator.frequency.value = note.frequency * 0.5;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.12, start + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(end + 0.04);
  });
}

function getAudioContext() {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  return audioContext;
}

function buildGeneratedCue(zone: ZoneMetadata, index: number): CueNote[] {
  const descriptor = [
    zone.name,
    zone.function,
    zone.soundIdentity.instrumentation.join(" "),
    zone.soundIdentity.mood,
    zone.soundIdentity.texture,
  ]
    .join(" ")
    .toLowerCase();
  const base = chooseBaseFrequency(descriptor, index);
  const waveform = chooseWaveform(descriptor);
  const pattern = choosePattern(descriptor, base);
  const durationMultiplier = descriptor.includes("quiet") || descriptor.includes("focus") ? 1.8 : 1;

  return pattern.map((note) => ({
    ...note,
    duration: note.duration * durationMultiplier,
    type: waveform,
  }));
}

function chooseBaseFrequency(descriptor: string, index: number) {
  if (descriptor.includes("wood") || descriptor.includes("tool")) return 174.61;
  if (descriptor.includes("quiet") || descriptor.includes("focus") || descriptor.includes("regulation")) return 146.83;
  if (descriptor.includes("electronic") || descriptor.includes("circuit")) return 493.88;
  if (descriptor.includes("midi") || descriptor.includes("music")) return 523.25;
  if (descriptor.includes("material") || descriptor.includes("storage")) return 329.63;
  if (descriptor.includes("fabrication") || descriptor.includes("printing") || descriptor.includes("digital")) return 349.23;
  if (descriptor.includes("assembly") || descriptor.includes("collab") || descriptor.includes("ideation")) return 293.66;
  if (descriptor.includes("restroom") || descriptor.includes("utility")) return 220;

  const scale = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25];
  return scale[Math.abs(hashString(descriptor) + index) % scale.length];
}

function chooseWaveform(descriptor: string): OscillatorType {
  if (descriptor.includes("marimba") || descriptor.includes("wood") || descriptor.includes("pizzicato")) return "triangle";
  return "sine";
}

function choosePattern(descriptor: string, base: number): CueNote[] {
  if (descriptor.includes("quiet") || descriptor.includes("focus") || descriptor.includes("regulation")) {
    return [
      { frequency: base, start: 0, duration: 1.2 },
      { frequency: base * 1.5, start: 0.16, duration: 1.1 },
    ];
  }

  if (descriptor.includes("electronic") || descriptor.includes("circuit")) {
    return [
      { frequency: base, start: 0, duration: 0.08 },
      { frequency: base * 1.125, start: 0.34, duration: 0.08 },
      { frequency: base * 0.75, start: 0.72, duration: 0.1 },
    ];
  }

  if (descriptor.includes("wood") || descriptor.includes("tool")) {
    return [
      { frequency: base, start: 0, duration: 0.1 },
      { frequency: base * 0.84, start: 0.42, duration: 0.12 },
    ];
  }

  if (descriptor.includes("midi") || descriptor.includes("music")) {
    return [
      { frequency: base, start: 0, duration: 0.15 },
      { frequency: base * 1.25, start: 0.23, duration: 0.15 },
      { frequency: base * 1.5, start: 0.52, duration: 0.18 },
    ];
  }

  if (descriptor.includes("material") || descriptor.includes("storage")) {
    return [
      { frequency: base, start: 0, duration: 0.12 },
      { frequency: base * 1.334, start: 0.26, duration: 0.1 },
      { frequency: base * 0.89, start: 0.58, duration: 0.12 },
    ];
  }

  if (descriptor.includes("assembly") || descriptor.includes("collab") || descriptor.includes("ideation")) {
    return [
      { frequency: base, start: 0, duration: 0.42 },
      { frequency: base * 1.26, start: 0.08, duration: 0.42 },
      { frequency: base * 1.5, start: 0.5, duration: 0.5 },
    ];
  }

  return [
    { frequency: base, start: 0, duration: 0.16 },
    { frequency: base * 1.25, start: 0.24, duration: 0.16 },
    { frequency: base * 1.5, start: 0.52, duration: 0.16 },
  ];
}

function buildFallbackCue(zoneId: string): CueNote[] {
  const base = chooseBaseFrequency(zoneId, 0);
  return [
    { frequency: base, start: 0, duration: 0.16, type: "triangle" },
    { frequency: base * 1.2, start: 0.28, duration: 0.16, type: "triangle" },
    { frequency: base * 0.9, start: 0.62, duration: 0.16, type: "triangle" },
  ];
}

function hashString(value: string) {
  return value.split("").reduce((hash, char) => hash + char.charCodeAt(0), 0);
}
