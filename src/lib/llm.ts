import { mockMusicPrompts } from "../data/mockPrompts";
import { mockZoneMetadata } from "../data/mockZones";
import type { FloorDimensions, MusicPrompt, SensoryIntensity, ZoneMetadata } from "../types";

type LlmResult<T> = {
  data: T;
  source: "llm" | "mock";
  notice?: string;
  floorDimensions?: FloorDimensions;
};

type LlmOptions = {
  apiKey?: string;
  model?: string;
  instructions?: string;
  imageDataUrl?: string;
};

const demoNotice = "Demo metadata loaded. Connect an LLM API key to generate dynamically.";

export async function generateZoneMetadata(
  layoutDescription: string,
  options: LlmOptions = {},
): Promise<LlmResult<ZoneMetadata[]>> {
  const prompt = `Return JSON only. Generate accessibility-oriented metadata and approximate map geometry for every visible functional zone in this makerspace layout: ${layoutDescription}

${options.imageDataUrl ? "Analyze the uploaded blueprint image. Infer approximate rectangular zones from visible labels, walls, and layout. Use a normalized 40 ft wide by 30 ft deep coordinate system. Top-left is x=0,y=0. If a zone is irregular, use the closest rectangular bounding box." : "No uploaded blueprint image is available, so use the provided layout description."}

Design principles: sensory-friendly design, autistic users, predictability, optional personal cues, non-startling audio, multimodal audio/haptic/visual output, navigation and participation rather than decorative sound.

User editing notes to honor: ${options.instructions || "Use the default calm, predictable, accessibility-oriented interpretation."}

Return a JSON object with "floorDimensionsFt" and a "zones" array.

floorDimensionsFt must be the overall blueprint dimensions in feet. Read labeled dimensions from the drawing when present. For example, if the blueprint says 48'-0" wide and 36'-0" deep, return {"width":48,"height":36}.

Each zone object must include id, name, geometryFt, dimensionsFt, function, sensoryIntensity, navigationPurpose, participationCue, accessibilityRationale, soundIdentity, hapticIdentity, and visualIdentity.

geometryFt must be an object with x, y, w, h numbers in feet on the actual blueprint coordinate system. Use the outer top-left corner of the floor plan as x=0,y=0. Do not normalize to 40 x 30 if the drawing provides different overall dimensions. dimensionsFt.width should match geometryFt.w and dimensionsFt.height should match geometryFt.h.

Prioritize all explicitly labeled rooms/zones in the image. Do not collapse separate rooms into generic demo zones. Include small labeled rooms such as restroom, utility closet, storage, entry, materials library, woodshop, digital fabrication, electronics lab, accessible MIDI station, and assembly/workbench when visible. visualIdentity should include icon, label, sensoryColorDescription, and colorHex. soundIdentity.instrumentation and soundIdentity.avoid must be arrays of strings, not comma-separated strings.`;

  const result = await callLlmJson<ZoneMetadata[]>(prompt, mockZoneMetadata, options, "zones");
  const data = coerceZones(result.data, result.floorDimensions);
  return {
    ...result,
    data,
    floorDimensions: result.floorDimensions ?? inferFloorDimensions(data),
  };
}

export async function generateMusicPrompts(
  zoneMetadata: ZoneMetadata[],
  options: LlmOptions = {},
): Promise<LlmResult<MusicPrompt[]>> {
  const prompt = `Return JSON only. For each zone metadata object below, generate a short loopable music-generation prompt for future music software. These are private optional cues, not room-wide music. Each object must include zoneId, zoneName, musicPrompt, negativePrompt, durationSeconds, loopable, and purpose. Avoid startling, loud, dense, or alarm-like audio.

User editing notes to honor: ${options.instructions || "Use the current zone metadata as the source of truth."}

Return a JSON object with a "musicPrompts" array.

${JSON.stringify(zoneMetadata, null, 2)}`;

  const result = await callLlmJson<MusicPrompt[]>(prompt, mockMusicPrompts, options, "musicPrompts");
  return { ...result, data: coercePrompts(result.data, zoneMetadata) };
}

async function callLlmJson<T>(
  prompt: string,
  fallback: T,
  options: LlmOptions,
  arrayKey: string,
): Promise<LlmResult<T>> {
  const endpoint = import.meta.env.VITE_LLM_ENDPOINT as string | undefined;
  const openAiKey = options.apiKey || (import.meta.env.VITE_OPENAI_API_KEY as string | undefined);

  try {
    if (endpoint) {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, imageDataUrl: options.imageDataUrl }),
      });

      if (!response.ok) {
        throw new Error(`LLM endpoint failed with ${response.status}`);
      }

      return normalizeLlmResult<T>(await response.json(), arrayKey, "llm");
    }

    if (openAiKey) {
      const input = options.imageDataUrl
        ? [
            {
              role: "user",
              content: [
                { type: "input_text", text: prompt },
                { type: "input_image", image_url: options.imageDataUrl },
              ],
            },
          ]
        : prompt;

      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model:
            options.model ||
            import.meta.env.VITE_OPENAI_MODEL ||
            (options.imageDataUrl ? "gpt-4.1" : "gpt-4.1-mini"),
          input,
          text: { format: { type: "json_object" } },
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI request failed with ${response.status}`);
      }

      const payload = await response.json();
      const text = payload.output_text ?? payload.output?.[0]?.content?.[0]?.text;
      return normalizeLlmResult<T>(JSON.parse(text), arrayKey, "llm");
    }
  } catch (error) {
    console.warn("Falling back to deterministic demo data.", error);
  }

  return { data: fallback, source: "mock", notice: demoNotice };
}

function normalizeLlmResult<T>(
  payload: unknown,
  arrayKey: string,
  source: "llm" | "mock",
): LlmResult<T> {
  return {
    data: normalizePayload<T>(payload, arrayKey),
    source,
    floorDimensions: normalizeFloorDimensions(payload),
  };
}

function normalizePayload<T>(payload: unknown, arrayKey: string): T {
  if (Array.isArray(payload)) {
    return payload as T;
  }

  if (payload && typeof payload === "object" && arrayKey in payload) {
    return (payload as Record<string, unknown>)[arrayKey] as T;
  }

  return payload as T;
}

function normalizeFloorDimensions(payload: unknown): FloorDimensions | undefined {
  const record = asRecord(payload);
  const dimensions = asRecord(record?.floorDimensionsFt) || asRecord(record?.floorDimensions);
  if (!dimensions) {
    return undefined;
  }

  const width = numberValue(dimensions.width, 0);
  const height = numberValue(dimensions.height, 0);
  return width > 0 && height > 0 ? { width, height } : undefined;
}

function coerceZones(zones: unknown, floorDimensions?: FloorDimensions): ZoneMetadata[] {
  if (!Array.isArray(zones) || zones.length === 0) {
    return mockZoneMetadata;
  }

  return zones.slice(0, 12).map((zoneValue, index) => {
    const fallbackZone = mockZoneMetadata[index] ?? mockZoneMetadata[mockZoneMetadata.length - 1];
    const zone = asRecord(zoneValue) || {};
    const soundIdentity = asRecord(zone.soundIdentity) || {};
    const hapticIdentity = asRecord(zone.hapticIdentity) || {};
    const visualIdentity = asRecord(zone.visualIdentity) || {};
    const dimensions = asRecord(zone.dimensionsFt) || {};
    const geometry = asRecord(zone.geometryFt) || zone;
    const w = numberValue(geometry.w, numberValue(dimensions.width, fallbackZone.dimensionsFt.width));
    const h = numberValue(geometry.h, numberValue(dimensions.height, fallbackZone.dimensionsFt.height));
    const id = idValue(zone.id, fallbackZone.id, index);

    return {
      ...fallbackZone,
      id,
      name: stringValue(zone.name, fallbackZone.name),
      geometryFt: {
        id,
        name: stringValue(zone.name, fallbackZone.name),
        x: boundedNumber(geometry.x, fallbackZone.geometryFt?.x ?? defaultGeometryValue(fallbackZone.id, "x"), 0, floorDimensions?.width ?? 40),
        y: boundedNumber(geometry.y, fallbackZone.geometryFt?.y ?? defaultGeometryValue(fallbackZone.id, "y"), 0, floorDimensions?.height ?? 30),
        w: boundedNumber(w, fallbackZone.geometryFt?.w ?? defaultGeometryValue(fallbackZone.id, "w"), 1, floorDimensions?.width ?? 48),
        h: boundedNumber(h, fallbackZone.geometryFt?.h ?? defaultGeometryValue(fallbackZone.id, "h"), 1, floorDimensions?.height ?? 36),
      },
      dimensionsFt: {
        width: w,
        height: h,
      },
      function: stringValue(zone.function, fallbackZone.function),
      sensoryIntensity: intensityValue(zone.sensoryIntensity, fallbackZone.sensoryIntensity),
      navigationPurpose: stringValue(zone.navigationPurpose, fallbackZone.navigationPurpose),
      participationCue: stringValue(zone.participationCue, fallbackZone.participationCue),
      accessibilityRationale: stringValue(zone.accessibilityRationale, fallbackZone.accessibilityRationale),
      soundIdentity: {
        instrumentation: stringArrayValue(
          soundIdentity.instrumentation,
          fallbackZone.soundIdentity.instrumentation,
        ),
        tempo: stringValue(soundIdentity.tempo, fallbackZone.soundIdentity.tempo),
        texture: stringValue(soundIdentity.texture, fallbackZone.soundIdentity.texture),
        mood: stringValue(soundIdentity.mood, fallbackZone.soundIdentity.mood),
        motifShape: stringValue(soundIdentity.motifShape, fallbackZone.soundIdentity.motifShape),
        avoid: stringArrayValue(soundIdentity.avoid, fallbackZone.soundIdentity.avoid),
      },
      hapticIdentity: {
        pattern: stringValue(hapticIdentity.pattern, fallbackZone.hapticIdentity.pattern),
        intensity: stringValue(hapticIdentity.intensity, fallbackZone.hapticIdentity.intensity),
      },
      visualIdentity: {
        icon: stringValue(visualIdentity.icon, fallbackZone.visualIdentity.icon),
        label: stringValue(visualIdentity.label, fallbackZone.visualIdentity.label),
        sensoryColorDescription: stringValue(
          visualIdentity.sensoryColorDescription,
          fallbackZone.visualIdentity.sensoryColorDescription,
        ),
        colorHex: colorValue(visualIdentity.colorHex, fallbackZone.visualIdentity.colorHex),
      },
    };
  });
}

function coercePrompts(prompts: unknown, zones: ZoneMetadata[]): MusicPrompt[] {
  if (!Array.isArray(prompts)) {
    return mockMusicPrompts;
  }

  return zones.map((zone, index) => {
    const fallbackPrompt =
      mockMusicPrompts.find((prompt) => prompt.zoneId === zone.id) ??
      mockMusicPrompts[index] ??
      mockMusicPrompts[0];
    const prompt = asRecord(prompts[index]) || {};

    return {
      zoneId: zone.id,
      zoneName: stringValue(prompt.zoneName, zone.name),
      musicPrompt: stringValue(prompt.musicPrompt, fallbackPrompt.musicPrompt),
      negativePrompt: stringValue(prompt.negativePrompt, fallbackPrompt.negativePrompt),
      durationSeconds: numberValue(prompt.durationSeconds, fallbackPrompt.durationSeconds),
      loopable: booleanValue(prompt.loopable, true),
      purpose: stringValue(prompt.purpose, fallbackPrompt.purpose),
    };
  });
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

function stringValue(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  if (Array.isArray(value) && value.length > 0) {
    return value.map((item) => String(item)).join(", ");
  }

  return fallback;
}

function stringArrayValue(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) {
    const normalized = value.map((item) => String(item).trim()).filter(Boolean);
    return normalized.length > 0 ? normalized : fallback;
  }

  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return fallback;
}

function numberValue(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function intensityValue(value: unknown, fallback: SensoryIntensity): SensoryIntensity {
  return value === "low" || value === "medium-low" || value === "medium" || value === "medium-high"
    ? value
    : fallback;
}

function colorValue(value: unknown, fallback?: string): string | undefined {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function idValue(value: unknown, fallback: string, index: number): string {
  if (typeof value === "string" && value.trim()) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  return fallback || `zone-${index + 1}`;
}

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  return Math.min(Math.max(numberValue(value, fallback), min), max);
}

function defaultGeometryValue(zoneId: string, key: "x" | "y" | "w" | "h"): number {
  const geometryById: Record<string, Record<"x" | "y" | "w" | "h", number>> = {
    entrance: { x: 0, y: 0, w: 18, h: 8 },
    quiet: { x: 18, y: 0, w: 22, h: 8 },
    materials: { x: 0, y: 8, w: 14, h: 8 },
    collaboration: { x: 14, y: 8, w: 26, h: 8 },
    printing: { x: 0, y: 16, w: 20, h: 8 },
    electronics: { x: 20, y: 16, w: 20, h: 8 },
    woodworking: { x: 0, y: 24, w: 22, h: 6 },
    midi: { x: 22, y: 24, w: 18, h: 6 },
  };

  return geometryById[zoneId]?.[key] ?? (key === "w" || key === "h" ? 8 : 0);
}

function inferFloorDimensions(zones: ZoneMetadata[]): FloorDimensions {
  const width = Math.max(40, ...zones.map((zone) => (zone.geometryFt?.x ?? 0) + (zone.geometryFt?.w ?? 0)));
  const height = Math.max(30, ...zones.map((zone) => (zone.geometryFt?.y ?? 0) + (zone.geometryFt?.h ?? 0)));
  return { width: Math.round(width), height: Math.round(height) };
}
