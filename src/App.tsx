import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { ControlsPanel } from "./components/ControlsPanel";
import { DesignEditorPanel } from "./components/DesignEditorPanel";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { InteractiveMap } from "./components/InteractiveMap";
import { ScratchStartPanel } from "./components/ScratchStartPanel";
import { ZoneInfoPanel } from "./components/ZoneInfoPanel";
import {
  floorDimensions as defaultFloorDimensions,
  layoutDescription,
  mockZoneMetadata,
  zoneGeometry,
} from "./data/mockZones";
import { mockMusicPrompts } from "./data/mockPrompts";
import { playZoneCue, setZoneSoundProfiles, startZoneLoop, stopZoneLoop } from "./lib/audio";
import { findApproachZone, findZoneAtPosition } from "./lib/geometry";
import { generateMusicPrompts, generateZoneMetadata } from "./lib/llm";
import type {
  AvatarPosition,
  FloorDimensions,
  MusicPrompt,
  OutputMode,
  ZoneGeometry,
  ZoneMetadata,
} from "./types";

const cueCooldownMs = 850;

function App() {
  const [activePath, setActivePath] = useState<"demo" | "scratch">("demo");
  const [scratchGenerated, setScratchGenerated] = useState(false);
  const [showScratchMap, setShowScratchMap] = useState(false);
  const [blueprintName, setBlueprintName] = useState<string | undefined>("Example blueprint");
  const [metadata, setMetadata] = useState<ZoneMetadata[]>(mockZoneMetadata);
  const [prompts, setPrompts] = useState<MusicPrompt[]>(mockMusicPrompts);
  const [notice, setNotice] = useState("Demo metadata loaded. Connect an LLM API key to generate dynamically.");
  const [busy, setBusy] = useState<"metadata" | "prompts" | "blueprint" | null>(null);
  const [mode, setMode] = useState<OutputMode>("private");
  const [volume, setVolume] = useState(58);
  const [playOnEntry, setPlayOnEntry] = useState(true);
  const [allowPreview, setAllowPreview] = useState(true);
  const [continuousLoop, setContinuousLoop] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [generationNotes, setGenerationNotes] = useState(
    "Use calm, predictable, optional personal cues. Prioritize accessibility, sensory control, and non-startling sound.",
  );
  const [editorZoneId, setEditorZoneId] = useState("entrance");
  const [avatar, setAvatar] = useState<AvatarPosition>({ x: 5, y: 4 });
  const [cueStatus, setCueStatus] = useState("Now entering: Entrance / Welcome");
  const [hapticPulseZone, setHapticPulseZone] = useState<string | undefined>();
  const [blueprintUrl, setBlueprintUrl] = useState("/example_blueprint.png");
  const [blueprintDataUrl, setBlueprintDataUrl] = useState<string | undefined>();
  const [floorDimensions, setFloorDimensions] = useState<FloorDimensions>(defaultFloorDimensions);

  const previousZoneId = useRef<string | undefined>("entrance");
  const lastCueTime = useRef(0);

  const uploadedLayoutDescription = useMemo(() => {
    return blueprintName && blueprintName !== "Example blueprint"
      ? `User uploaded makerspace blueprint image: ${blueprintName}. Use the uploaded image as the source of truth. Read the overall dimensions and all labeled rooms/zones directly from the image. Do not reuse the default demo layout unless it is visible in the uploaded blueprint.`
      : layoutDescription;
  }, [blueprintName]);

  const mapGeometry = useMemo<ZoneGeometry[]>(() => {
    return metadata.map((zone, index) => {
      const fallbackGeometry = zoneGeometry[index] ?? zoneGeometry[zoneGeometry.length - 1];
      return {
        ...fallbackGeometry,
        ...(zone.geometryFt ?? {}),
        id: zone.id,
        name: zone.name,
      };
    });
  }, [metadata]);

  const activeGeometry = findZoneAtPosition(avatar, mapGeometry);
  const approachGeometry = activeGeometry ? undefined : findApproachZone(avatar, mapGeometry);
  const activeZone = metadata.find((zone) => zone.id === activeGeometry?.id);
  const activePrompt = prompts.find((prompt) => prompt.zoneId === activeGeometry?.id);

  const promptByZone = useMemo(() => {
    return Object.fromEntries(prompts.map((prompt) => [prompt.zoneId, prompt]));
  }, [prompts]);

  const zoneColors = useMemo(() => {
    return Object.fromEntries(
      metadata.map((zone) => [zone.id, zone.visualIdentity.colorHex || "#2da9ad"]),
    );
  }, [metadata]);

  const zoneLabels = useMemo(() => {
    return Object.fromEntries(metadata.map((zone) => [zone.id, zone.name]));
  }, [metadata]);

  useEffect(() => {
    const activeZoneId = activeGeometry?.id;
    const hasChanged = previousZoneId.current !== activeZoneId;

    if (!hasChanged) {
      return;
    }

    previousZoneId.current = activeZoneId;

    if (!activeGeometry) {
      setCueStatus(approachGeometry ? `Approaching: ${approachGeometry.name}` : "Transition / walkway");
      return;
    }

    setCueStatus(`Now entering: ${activeZone?.name ?? activeGeometry.name}`);
    if (playOnEntry) {
      triggerCue(activeGeometry.id);
    }
  }, [activeGeometry, activeZone?.name, approachGeometry, playOnEntry]);

  useEffect(() => {
    if (!continuousLoop || !activeGeometry || mode === "mute" || mode === "haptic") {
      stopZoneLoop();
      return;
    }

    startZoneLoop(activeGeometry.id, mode, volume);
  }, [activeGeometry?.id, continuousLoop, mode, volume]);

  useEffect(() => {
    return () => stopZoneLoop();
  }, []);

  useEffect(() => {
    setZoneSoundProfiles(metadata);
  }, [metadata]);

  const triggerCue = async (zoneId: string) => {
    const now = Date.now();
    if (now - lastCueTime.current < cueCooldownMs) {
      return;
    }

    lastCueTime.current = now;

    if (mode === "haptic") {
      setHapticPulseZone(undefined);
      window.setTimeout(() => setHapticPulseZone(zoneId), 20);
      window.setTimeout(() => setHapticPulseZone(undefined), 1050);
      return;
    }

    await playZoneCue(zoneId, mode, volume);
  };

  const handleMetadataGenerate = async () => {
    setBusy("metadata");
    const result = await generateZoneMetadata(uploadedLayoutDescription, {
      apiKey: apiKey.trim(),
      instructions: generationNotes,
      imageDataUrl: blueprintDataUrl,
    });
    setMetadata(result.data);
    if (result.floorDimensions) {
      setFloorDimensions(result.floorDimensions);
    }
    setNotice(result.notice ?? "Generated zone metadata from configured LLM endpoint.");
    setBusy(null);
  };

  const handlePromptGenerate = async () => {
    setBusy("prompts");
    const result = await generateMusicPrompts(metadata, {
      apiKey: apiKey.trim(),
      instructions: generationNotes,
    });
    setPrompts(result.data);
    setNotice(result.notice ?? "Generated music prompts from configured LLM endpoint.");
    setBusy(null);
  };

  const handleReset = () => {
    setMetadata(mockZoneMetadata);
    setPrompts(mockMusicPrompts);
    setBlueprintUrl("/example_blueprint.png");
    setBlueprintDataUrl(undefined);
    setFloorDimensions(defaultFloorDimensions);
    setBlueprintName("Example blueprint");
    setScratchGenerated(false);
    setShowScratchMap(false);
    setEditorZoneId("entrance");
    setAvatar({ x: 5, y: 4 });
    setCueStatus("Now entering: Entrance / Welcome");
    setNotice("Demo metadata loaded. Connect an LLM API key to generate dynamically.");
  };

  const generateFromBlueprint = async (blueprintNameOverride?: string) => {
    const sourceBlueprintName = blueprintNameOverride ?? blueprintName;
    const sourceLayoutDescription =
      sourceBlueprintName && sourceBlueprintName !== "Example blueprint"
        ? `User uploaded makerspace blueprint image: ${sourceBlueprintName}. Use the uploaded image as the source of truth. Read the overall dimensions and all labeled rooms/zones directly from the image. Do not reuse the default demo layout unless it is visible in the uploaded blueprint.`
        : uploadedLayoutDescription;

    setBusy("blueprint");
    setNotice("Generating an initial sensory map from the selected blueprint...");

    const metadataResult = await generateZoneMetadata(sourceLayoutDescription, {
      apiKey: apiKey.trim(),
      instructions: generationNotes,
      imageDataUrl: blueprintDataUrl,
    });
    setMetadata(metadataResult.data);
    setFloorDimensions(metadataResult.floorDimensions ?? defaultFloorDimensions);

    const promptResult = await generateMusicPrompts(metadataResult.data, {
      apiKey: apiKey.trim(),
      instructions: generationNotes,
    });
    setPrompts(promptResult.data);
    setScratchGenerated(true);
    setShowScratchMap(true);
    setActivePath("scratch");
    setEditorZoneId(metadataResult.data[0]?.id ?? "entrance");
    setAvatar({ x: 5, y: 4 });
    setCueStatus(`Generated map from ${sourceBlueprintName || "blueprint"}`);
    setNotice(
      metadataResult.source === "mock" || promptResult.source === "mock"
        ? "Demo metadata loaded. Connect an LLM API key to generate dynamically."
        : "Generated editable zone metadata and sound prompts from the uploaded blueprint. Prototype note: the map uses the demo rectangle layout as an editable overlay; computer-vision geometry parsing is not implemented yet.",
    );
    setBusy(null);
  };

  const updateZone = (updatedZone: ZoneMetadata) => {
    setMetadata((currentMetadata) =>
      currentMetadata.map((zone) => (zone.id === updatedZone.id ? updatedZone : zone)),
    );
  };

  const updatePrompt = (updatedPrompt: MusicPrompt) => {
    setPrompts((currentPrompts) => {
      const exists = currentPrompts.some((prompt) => prompt.zoneId === updatedPrompt.zoneId);
      if (!exists) {
        return [...currentPrompts, updatedPrompt];
      }

      return currentPrompts.map((prompt) =>
        prompt.zoneId === updatedPrompt.zoneId ? updatedPrompt : prompt,
      );
    });
  };

  const handleBlueprintChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const dataUrl = await readFileAsDataUrl(file);
      setBlueprintUrl(dataUrl);
      setBlueprintDataUrl(dataUrl);
      setBlueprintName(file.name);
      setActivePath("scratch");
      setShowScratchMap(false);
      setScratchGenerated(false);
      setNotice("Blueprint selected. Add an API key if you want dynamic generation, then press Generate sensory map.");
    }
  };

  const previewZone = (zoneId: string) => {
    if (!allowPreview) {
      return;
    }

    const zone = metadata.find((item) => item.id === zoneId);
    setCueStatus(zone ? `Previewing: ${zone.name}` : "Previewing cue");
    triggerCue(zoneId);
  };

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">CS 311 final project prototype</p>
          <h1>Navigating Through Sound</h1>
          <p>Personalized sensory wayfinding for makerspaces</p>
        </div>
      </header>

      <nav className="path-tabs" aria-label="Prototype entry options">
        <button
          type="button"
          className={activePath === "demo" ? "active" : ""}
          onClick={() => {
            setActivePath("demo");
            handleReset();
          }}
        >
          <span>Take me to the demo</span>
          <small>Use the ready-made makerspace map</small>
        </button>
        <button
          type="button"
          className={activePath === "scratch" ? "active" : ""}
          onClick={() => {
            setActivePath("scratch");
            if (!scratchGenerated) {
              setBlueprintName(undefined);
              setBlueprintUrl("/example_blueprint.png");
            }
            setShowScratchMap(scratchGenerated);
          }}
        >
          <span>Start from scratch</span>
          <small>Upload, generate, edit, then explore</small>
        </button>
      </nav>

      {activePath === "scratch" && !showScratchMap ? (
        <ScratchStartPanel
          blueprintUrl={blueprintUrl}
          blueprintName={blueprintName}
          apiKey={apiKey}
          generationNotes={generationNotes}
          busy={busy === "blueprint"}
          notice={notice}
          generated={scratchGenerated}
          onBlueprintChange={handleBlueprintChange}
          onApiKeyChange={setApiKey}
          onGenerationNotesChange={setGenerationNotes}
          onGenerate={() => generateFromBlueprint()}
          onOpenGeneratedMap={() => setShowScratchMap(true)}
        />
      ) : (
        <>
          <section className="workspace-grid">
            <div className="left-stack">
              <section className="panel blueprint-panel" aria-labelledby="blueprint-title">
                <div className="section-heading">
                  <p className="eyebrow">Blueprint input</p>
                  <h2 id="blueprint-title">{blueprintName || "Example makerspace floor plan"}</h2>
                </div>
                <div className="blueprint-preview">
                  <img src={blueprintUrl} alt="Makerspace blueprint input" />
                </div>
                <label className="file-picker">
                  <span>Select blueprint image</span>
                  <input type="file" accept="image/*" onChange={handleBlueprintChange} />
                </label>
              </section>

              <InteractiveMap
                avatar={avatar}
                currentZoneId={activeGeometry?.id}
                approachZoneId={approachGeometry?.id}
                cueStatus={cueStatus}
                mode={mode}
                hapticPulseZone={hapticPulseZone}
                floorDimensions={floorDimensions}
                zones={mapGeometry}
                zoneColors={zoneColors}
                zoneLabels={zoneLabels}
                onAvatarChange={setAvatar}
              />
            </div>

            <div className="right-stack">
              <ControlsPanel
                mode={mode}
                volume={volume}
                playOnEntry={playOnEntry}
                allowPreview={allowPreview}
                continuousLoop={continuousLoop}
                onModeChange={setMode}
                onVolumeChange={setVolume}
                onPlayOnEntryChange={setPlayOnEntry}
                onAllowPreviewChange={setAllowPreview}
                onContinuousLoopChange={setContinuousLoop}
              />

              <ZoneInfoPanel
                zone={activeZone}
                prompt={activePrompt ?? (activeGeometry ? promptByZone[activeGeometry.id] : undefined)}
                zones={metadata}
                currentZoneId={activeGeometry?.id}
                mode={mode}
                allowPreview={allowPreview}
                onPreview={previewZone}
              />
            </div>
          </section>

          <ErrorBoundary>
            <DesignEditorPanel
              metadata={metadata}
              prompts={prompts}
              selectedZoneId={editorZoneId || activeGeometry?.id}
              apiKey={apiKey}
              generationNotes={generationNotes}
              busy={busy}
              notice={notice}
              onApiKeyChange={setApiKey}
              onGenerationNotesChange={setGenerationNotes}
              onGenerateMetadata={handleMetadataGenerate}
              onGeneratePrompts={handlePromptGenerate}
              onReset={handleReset}
              onSelectedZoneChange={setEditorZoneId}
              onZoneChange={updateZone}
              onPromptChange={updatePrompt}
            />
          </ErrorBoundary>
        </>
      )}
    </main>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default App;
