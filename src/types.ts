export type OutputMode = "private" | "haptic" | "low" | "mute";

export type SensoryIntensity = "low" | "medium-low" | "medium" | "medium-high";

export type ZoneGeometry = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ZoneMetadata = {
  id: string;
  name: string;
  geometryFt?: ZoneGeometry;
  dimensionsFt: {
    width: number;
    height: number;
  };
  function: string;
  sensoryIntensity: SensoryIntensity;
  navigationPurpose: string;
  participationCue: string;
  accessibilityRationale: string;
  soundIdentity: {
    instrumentation: string[];
    tempo: string;
    texture: string;
    mood: string;
    motifShape: string;
    avoid: string[];
  };
  hapticIdentity: {
    pattern: string;
    intensity: string;
  };
  visualIdentity: {
    icon: string;
    label: string;
    sensoryColorDescription: string;
    colorHex?: string;
  };
};

export type MusicPrompt = {
  zoneId: string;
  zoneName: string;
  musicPrompt: string;
  negativePrompt: string;
  durationSeconds: number;
  loopable: boolean;
  purpose: string;
};

export type AvatarPosition = {
  x: number;
  y: number;
};

export type FloorDimensions = {
  width: number;
  height: number;
};
