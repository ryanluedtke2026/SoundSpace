import type { ChangeEvent } from "react";

type ScratchStartPanelProps = {
  blueprintUrl: string;
  blueprintName?: string;
  apiKey: string;
  generationNotes: string;
  busy: boolean;
  notice?: string;
  onBlueprintChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onApiKeyChange: (value: string) => void;
  onGenerationNotesChange: (value: string) => void;
  onGenerate: () => void;
  onOpenGeneratedMap: () => void;
  generated: boolean;
};

export function ScratchStartPanel({
  blueprintUrl,
  blueprintName,
  apiKey,
  generationNotes,
  busy,
  notice,
  onBlueprintChange,
  onApiKeyChange,
  onGenerationNotesChange,
  onGenerate,
  onOpenGeneratedMap,
  generated,
}: ScratchStartPanelProps) {
  return (
    <section className="scratch-grid">
      <div className="panel scratch-panel">
        <div className="section-heading">
          <p className="eyebrow">Start from scratch</p>
          <h2>Upload a blueprint and generate a first sensory map</h2>
        </div>

        {notice && <div className="notice">{notice}</div>}

        <div className="scratch-steps">
          <div className="scratch-step active">
            <span>1</span>
            <strong>Upload blueprint</strong>
            <p>Select a floor plan image. Generation creates editable zone meanings, colors, and sound prompts; the map geometry remains the demo overlay for this prototype.</p>
          </div>
          <div className={apiKey ? "scratch-step active" : "scratch-step"}>
            <span>2</span>
            <strong>Add API key</strong>
            <p>Paste a key for dynamic generation, or leave it blank to try the full flow with demo fallback data.</p>
          </div>
          <div className={generated ? "scratch-step active" : "scratch-step"}>
            <span>3</span>
            <strong>Edit and explore</strong>
            <p>Review the generated zones, adjust natural-language prompts, then use the interactive map.</p>
          </div>
        </div>

        <div className="scratch-form">
          <label className="file-picker large-picker">
            <span>{blueprintName ? `Selected: ${blueprintName}` : "Choose blueprint image"}</span>
            <input type="file" accept="image/*" onChange={onBlueprintChange} />
          </label>

          <label className="field-block">
            <span>OpenAI API key for this session</span>
            <input
              type="password"
              value={apiKey}
              placeholder="Optional for demo mode"
              autoComplete="off"
              onChange={(event) => onApiKeyChange(event.target.value)}
            />
          </label>

          <label className="field-block">
            <span>Natural-language generation instructions</span>
            <textarea
              rows={5}
              value={generationNotes}
              placeholder="Describe the sensory design goals, constraints, or zone interpretation you want."
              onChange={(event) => onGenerationNotesChange(event.target.value)}
            />
          </label>

          <div className="editor-actions">
            <button type="button" onClick={onGenerate} disabled={busy}>
              {busy ? "Generating..." : "Generate sensory map"}
            </button>
            <button type="button" onClick={onOpenGeneratedMap} disabled={!generated || busy}>
              Open editable map
            </button>
          </div>
        </div>
      </div>

      <div className="panel scratch-preview-panel">
        <div className="section-heading">
          <p className="eyebrow">Blueprint preview</p>
          <h2>{blueprintName || "No custom blueprint selected"}</h2>
        </div>
        <div className="blueprint-preview scratch-preview">
          <img src={blueprintUrl} alt="Selected blueprint preview" />
        </div>
      </div>
    </section>
  );
}
