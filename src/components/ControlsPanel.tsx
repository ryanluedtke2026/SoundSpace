import type { OutputMode } from "../types";

type ControlsPanelProps = {
  mode: OutputMode;
  volume: number;
  playOnEntry: boolean;
  allowPreview: boolean;
  continuousLoop: boolean;
  onModeChange: (mode: OutputMode) => void;
  onVolumeChange: (volume: number) => void;
  onPlayOnEntryChange: (enabled: boolean) => void;
  onAllowPreviewChange: (enabled: boolean) => void;
  onContinuousLoopChange: (enabled: boolean) => void;
};

const modes: Array<{ id: OutputMode; label: string; detail: string }> = [
  { id: "private", label: "Private audio", detail: "headphones" },
  { id: "haptic", label: "Haptic only", detail: "visual pulse" },
  { id: "low", label: "Low stimulation", detail: "reduced cue" },
  { id: "mute", label: "Mute", detail: "no sound" },
];

export function ControlsPanel({
  mode,
  volume,
  playOnEntry,
  allowPreview,
  continuousLoop,
  onModeChange,
  onVolumeChange,
  onPlayOnEntryChange,
  onAllowPreviewChange,
  onContinuousLoopChange,
}: ControlsPanelProps) {
  return (
    <section className="panel controls-panel" aria-labelledby="controls-title">
      <div className="section-heading">
        <p className="eyebrow">Sensory output</p>
        <h2 id="controls-title">Personal control</h2>
      </div>

      <div className="mode-grid" role="radiogroup" aria-label="Output mode">
        {modes.map((option) => (
          <button
            className={`mode-button ${mode === option.id ? "active" : ""}`}
            type="button"
            role="radio"
            aria-checked={mode === option.id}
            key={option.id}
            onClick={() => onModeChange(option.id)}
          >
            <span>{option.label}</span>
            <small>{option.detail}</small>
          </button>
        ))}
      </div>

      <label className="slider-row">
        <span>Volume</span>
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          disabled={mode === "mute" || mode === "haptic"}
          onChange={(event) => onVolumeChange(Number(event.target.value))}
        />
        <strong>{volume}%</strong>
      </label>

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={playOnEntry}
          onChange={(event) => onPlayOnEntryChange(event.target.checked)}
        />
        <span>Play cue on zone entry</span>
      </label>

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={continuousLoop}
          disabled={mode === "mute" || mode === "haptic"}
          onChange={(event) => onContinuousLoopChange(event.target.checked)}
        />
        <span>Continuous low-stimulation loop</span>
      </label>

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={allowPreview}
          onChange={(event) => onAllowPreviewChange(event.target.checked)}
        />
        <span>Allow preview sounds</span>
      </label>
    </section>
  );
}
