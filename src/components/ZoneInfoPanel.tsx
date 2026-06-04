import type { MusicPrompt, OutputMode, ZoneMetadata } from "../types";

type ZoneInfoPanelProps = {
  zone?: ZoneMetadata;
  prompt?: MusicPrompt;
  zones: ZoneMetadata[];
  currentZoneId?: string;
  mode: OutputMode;
  allowPreview: boolean;
  onPreview: (zoneId: string) => void;
};

export function ZoneInfoPanel({
  zone,
  prompt,
  zones,
  currentZoneId,
  mode,
  allowPreview,
  onPreview,
}: ZoneInfoPanelProps) {
  return (
    <section className="panel zone-info-panel" aria-labelledby="zone-info-title">
      <div className="section-heading">
        <p className="eyebrow">Zone identity</p>
        <h2 id="zone-info-title">{zone?.name ?? "Transition / walkway"}</h2>
      </div>

      {zone && prompt ? (
        <div className="zone-detail">
          <div className="detail-grid">
            <InfoItem label="Function" value={zone.function} />
            <InfoItem label="Sensory intensity" value={zone.sensoryIntensity} />
            <InfoItem label="Visual cue" value={`${zone.visualIdentity.label} | ${zone.visualIdentity.sensoryColorDescription}`} />
            <InfoItem label="Haptic cue" value={`${zone.hapticIdentity.pattern} | ${zone.hapticIdentity.intensity}`} />
          </div>

          <TextBlock label="Navigation purpose" value={zone.navigationPurpose} />
          <TextBlock label="Participation cue" value={zone.participationCue} />
          <TextBlock label="Accessibility rationale" value={zone.accessibilityRationale} />

          <div className="sound-card">
            <div>
              <h3>Sound identity</h3>
              <p>{toTextList(zone.soundIdentity.instrumentation).join(", ")}</p>
              <p>{zone.soundIdentity.texture}; {zone.soundIdentity.mood}</p>
            </div>
            <button
              type="button"
              className="primary-action"
              disabled={!allowPreview || mode === "mute"}
              onClick={() => onPreview(zone.id)}
            >
              Preview cue
            </button>
          </div>

          <TextBlock label="Generated music prompt" value={prompt.musicPrompt} />
          <TextBlock label="Negative prompt" value={prompt.negativePrompt} />
        </div>
      ) : (
        <div className="empty-zone">
          <p>No active zone.</p>
          <span>Move across the map to enter a functional area.</span>
        </div>
      )}

      <div className="zone-card-list">
        {zones.map((item) => (
          <button
            className={`zone-preview-card ${currentZoneId === item.id ? "active" : ""}`}
            key={item.id}
            type="button"
            disabled={!allowPreview || mode === "mute"}
            onClick={() => onPreview(item.id)}
          >
            <span>{item.name}</span>
            <small>{allowPreview && mode !== "mute" ? "Preview" : "Preview off"}</small>
          </button>
        ))}
      </div>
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

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function TextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-block">
      <h3>{label}</h3>
      <p>{value}</p>
    </div>
  );
}
