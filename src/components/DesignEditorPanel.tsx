import type { MusicPrompt, SensoryIntensity, ZoneMetadata } from "../types";

type DesignEditorPanelProps = {
  metadata: ZoneMetadata[];
  prompts: MusicPrompt[];
  selectedZoneId?: string;
  apiKey: string;
  generationNotes: string;
  busy: "metadata" | "prompts" | "blueprint" | null;
  notice?: string;
  onApiKeyChange: (value: string) => void;
  onGenerationNotesChange: (value: string) => void;
  onGenerateMetadata: () => void;
  onGeneratePrompts: () => void;
  onReset: () => void;
  onSelectedZoneChange: (zoneId: string) => void;
  onZoneChange: (zone: ZoneMetadata) => void;
  onPromptChange: (prompt: MusicPrompt) => void;
};

const intensityOptions: SensoryIntensity[] = ["low", "medium-low", "medium", "medium-high"];

export function DesignEditorPanel({
  metadata,
  prompts,
  selectedZoneId,
  apiKey,
  generationNotes,
  busy,
  notice,
  onApiKeyChange,
  onGenerationNotesChange,
  onGenerateMetadata,
  onGeneratePrompts,
  onReset,
  onSelectedZoneChange,
  onZoneChange,
  onPromptChange,
}: DesignEditorPanelProps) {
  const selectedZone = metadata.find((zone) => zone.id === selectedZoneId) ?? metadata[0];
  const selectedPrompt =
    prompts.find((prompt) => prompt.zoneId === selectedZone?.id) ??
    prompts.find((prompt) => prompt.zoneName === selectedZone?.name);
  const soundIdentity = selectedZone?.soundIdentity ?? {
    instrumentation: [],
    tempo: "",
    texture: "",
    mood: "",
    motifShape: "",
    avoid: [],
  };
  const instrumentation = toTextList(soundIdentity.instrumentation);
  const avoid = toTextList(soundIdentity.avoid);
  const geometry = selectedZone?.geometryFt ?? {
    id: selectedZone?.id ?? "zone",
    name: selectedZone?.name ?? "Zone",
    x: 0,
    y: 0,
    w: selectedZone?.dimensionsFt.width ?? 8,
    h: selectedZone?.dimensionsFt.height ?? 6,
  };

  const updateZone = (patch: Partial<ZoneMetadata>) => {
    if (!selectedZone) {
      return;
    }

    onZoneChange({ ...selectedZone, ...patch });
  };

  const updatePrompt = (patch: Partial<MusicPrompt>) => {
    if (!selectedZone) {
      return;
    }

    onPromptChange({
      zoneId: selectedZone.id,
      zoneName: selectedZone.name,
      musicPrompt: selectedPrompt?.musicPrompt ?? "",
      negativePrompt: selectedPrompt?.negativePrompt ?? "",
      durationSeconds: selectedPrompt?.durationSeconds ?? 5,
      loopable: selectedPrompt?.loopable ?? true,
      purpose: selectedPrompt?.purpose ?? selectedZone.navigationPurpose,
      ...patch,
    });
  };

  return (
    <section className="panel editor-panel" aria-labelledby="editor-title">
      <div className="section-heading">
        <p className="eyebrow">Editable design layer</p>
        <h2 id="editor-title">Adjust the map interpretation and sound prompts</h2>
      </div>

      {notice && <div className="notice">{notice}</div>}

      <div className="editor-top-grid">
        <label className="field-block">
          <span>OpenAI API key for this session</span>
          <input
            type="password"
            value={apiKey}
            placeholder="Paste a key to generate dynamically, or leave blank for demo data"
            autoComplete="off"
            onChange={(event) => onApiKeyChange(event.target.value)}
          />
        </label>

        <label className="field-block">
          <span>Generation notes for the LLM</span>
          <textarea
            value={generationNotes}
            rows={4}
            placeholder="Example: make the quiet zone more minimal, use softer electronics cues, avoid anything that sounds like an alarm..."
            onChange={(event) => onGenerationNotesChange(event.target.value)}
          />
        </label>
      </div>

      <div className="editor-actions">
        <button type="button" onClick={onGenerateMetadata} disabled={busy !== null}>
          {busy === "metadata" || busy === "blueprint" ? "Generating..." : "Generate zone map"}
        </button>
        <button type="button" onClick={onGeneratePrompts} disabled={busy !== null}>
          {busy === "prompts" || busy === "blueprint" ? "Generating..." : "Generate sound prompts"}
        </button>
        <button type="button" onClick={onReset} disabled={busy !== null}>
          Reset demo data
        </button>
      </div>

      {selectedZone && (
        <div className="zone-editor-grid">
          <div className="editor-card">
            <h3>Selected zone</h3>
            <label className="field-block">
              <span>Choose zone to edit</span>
              <select value={selectedZone.id} onChange={(event) => onSelectedZoneChange(event.target.value)}>
                {metadata.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="field-grid">
              <label className="field-block">
                <span>Zone name</span>
                <input
                  value={selectedZone.name}
                  onChange={(event) => {
                    updateZone({ name: event.target.value });
                    updatePrompt({ zoneName: event.target.value });
                  }}
                />
              </label>
              <label className="field-block">
                <span>Function</span>
                <input value={selectedZone.function} onChange={(event) => updateZone({ function: event.target.value })} />
              </label>
              <label className="field-block">
                <span>Sensory intensity</span>
                <select
                  value={selectedZone.sensoryIntensity}
                  onChange={(event) => updateZone({ sensoryIntensity: event.target.value as SensoryIntensity })}
                >
                  {intensityOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-block">
                <span>Visual color description</span>
                <input
                  value={selectedZone.visualIdentity.sensoryColorDescription}
                  onChange={(event) =>
                    updateZone({
                      visualIdentity: {
                        ...selectedZone.visualIdentity,
                        sensoryColorDescription: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label className="field-block">
                <span>Map color</span>
                <input
                  type="color"
                  value={selectedZone.visualIdentity.colorHex ?? "#2da9ad"}
                  onChange={(event) =>
                    updateZone({
                      visualIdentity: {
                        ...selectedZone.visualIdentity,
                        colorHex: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label className="field-block">
                <span>Visual label</span>
                <input
                  value={selectedZone.visualIdentity.label}
                  onChange={(event) =>
                    updateZone({
                      visualIdentity: {
                        ...selectedZone.visualIdentity,
                        label: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label className="field-block">
                <span>Haptic cue</span>
                <input
                  value={selectedZone.hapticIdentity.pattern}
                  onChange={(event) =>
                    updateZone({
                      hapticIdentity: {
                        ...selectedZone.hapticIdentity,
                        pattern: event.target.value,
                      },
                    })
                  }
                />
              </label>
            </div>

            <div className="field-grid">
              <label className="field-block">
                <span>X position ft</span>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={geometry.x}
                  onChange={(event) =>
                    updateZone({
                      geometryFt: { ...geometry, x: Number(event.target.value) },
                    })
                  }
                />
              </label>
              <label className="field-block">
                <span>Y position ft</span>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={geometry.y}
                  onChange={(event) =>
                    updateZone({
                      geometryFt: { ...geometry, y: Number(event.target.value) },
                    })
                  }
                />
              </label>
              <label className="field-block">
                <span>Width ft</span>
                <input
                  type="number"
                  min="1"
                  max="40"
                  value={geometry.w}
                  onChange={(event) => {
                    const width = Number(event.target.value);
                    updateZone({
                      geometryFt: { ...geometry, w: width },
                      dimensionsFt: { ...selectedZone.dimensionsFt, width },
                    });
                  }}
                />
              </label>
              <label className="field-block">
                <span>Height ft</span>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={geometry.h}
                  onChange={(event) => {
                    const height = Number(event.target.value);
                    updateZone({
                      geometryFt: { ...geometry, h: height },
                      dimensionsFt: { ...selectedZone.dimensionsFt, height },
                    });
                  }}
                />
              </label>
            </div>

            <label className="field-block">
              <span>Navigation purpose</span>
              <textarea
                value={selectedZone.navigationPurpose}
                rows={3}
                onChange={(event) => updateZone({ navigationPurpose: event.target.value })}
              />
            </label>
            <label className="field-block">
              <span>Participation cue</span>
              <textarea
                value={selectedZone.participationCue}
                rows={3}
                onChange={(event) => updateZone({ participationCue: event.target.value })}
              />
            </label>
            <label className="field-block">
              <span>Accessibility rationale</span>
              <textarea
                value={selectedZone.accessibilityRationale}
                rows={3}
                onChange={(event) => updateZone({ accessibilityRationale: event.target.value })}
              />
            </label>
          </div>

          <div className="editor-card">
            <h3>Sound and prompt</h3>
            <label className="field-block">
              <span>Sound identity</span>
              <textarea
                value={[
                  `Instrumentation: ${instrumentation.join(", ")}`,
                  `Tempo: ${soundIdentity.tempo ?? ""}`,
                  `Texture: ${soundIdentity.texture ?? ""}`,
                  `Mood: ${soundIdentity.mood ?? ""}`,
                  `Motif: ${soundIdentity.motifShape ?? ""}`,
                  `Avoid: ${avoid.join(", ")}`,
                ].join("\n")}
                rows={7}
                onChange={(event) => {
                  const value = event.target.value;
                  updateZone({
                    soundIdentity: {
                      ...selectedZone.soundIdentity,
                      texture: value,
                      instrumentation: [value],
                    },
                  });
                }}
              />
            </label>
            <label className="field-block">
              <span>Music prompt sent to future generator</span>
              <textarea
                value={selectedPrompt?.musicPrompt ?? ""}
                rows={6}
                onChange={(event) => updatePrompt({ musicPrompt: event.target.value })}
              />
            </label>
            <label className="field-block">
              <span>Negative prompt</span>
              <textarea
                value={selectedPrompt?.negativePrompt ?? ""}
                rows={4}
                onChange={(event) => updatePrompt({ negativePrompt: event.target.value })}
              />
            </label>
            <div className="field-grid compact">
              <label className="field-block">
                <span>Duration seconds</span>
                <input
                  type="number"
                  min="2"
                  max="12"
                  value={selectedPrompt?.durationSeconds ?? 5}
                  onChange={(event) => updatePrompt({ durationSeconds: Number(event.target.value) })}
                />
              </label>
              <label className="field-block checkbox-field">
                <input
                  type="checkbox"
                  checked={selectedPrompt?.loopable ?? true}
                  onChange={(event) => updatePrompt({ loopable: event.target.checked })}
                />
                <span>Loopable</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function toTextList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}
