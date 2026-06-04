import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { floorDimensions as defaultFloorDimensions, zoneGeometry } from "../data/mockZones";
import { clampToFloor } from "../lib/geometry";
import type { AvatarPosition, FloorDimensions, OutputMode, ZoneGeometry } from "../types";

type InteractiveMapProps = {
  avatar: AvatarPosition;
  currentZoneId?: string;
  approachZoneId?: string;
  cueStatus: string;
  mode: OutputMode;
  hapticPulseZone?: string;
  floorDimensions?: FloorDimensions;
  zones?: ZoneGeometry[];
  zoneColors?: Record<string, string>;
  zoneLabels?: Record<string, string>;
  onAvatarChange: (position: AvatarPosition) => void;
};

const colorByZone: Record<string, string> = {
  entrance: "#ee756f",
  quiet: "#58b89a",
  materials: "#8abf4f",
  collaboration: "#5e9bd8",
  printing: "#dfa43a",
  electronics: "#8c82b8",
  woodworking: "#bb695a",
  midi: "#2da9ad",
};

export function InteractiveMap({
  avatar,
  currentZoneId,
  approachZoneId,
  cueStatus,
  mode,
  hapticPulseZone,
  floorDimensions = defaultFloorDimensions,
  zones = zoneGeometry,
  zoneColors,
  zoneLabels,
  onAvatarChange,
}: InteractiveMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromPointer = (event: PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) {
      return;
    }

    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const screenCtm = svg.getScreenCTM();
    if (!screenCtm) {
      return;
    }

    const transformed = point.matrixTransform(screenCtm.inverse());
    onAvatarChange(clampToFloor({ x: transformed.x, y: transformed.y }, floorDimensions));
  };

  return (
    <section className="panel map-panel" aria-labelledby="map-title">
      <div className="section-heading map-heading">
        <div>
          <p className="eyebrow">Interactive map</p>
          <h2 id="map-title">{floorDimensions.width} ft x {floorDimensions.height} ft makerspace</h2>
        </div>
        <div className={`cue-pill mode-${mode}`}>{cueStatus}</div>
      </div>

      <div className={`map-shell ${mode === "haptic" && hapticPulseZone ? "haptic-active" : ""}`}>
        <svg
          ref={svgRef}
          className="floor-svg"
          viewBox={`0 0 ${floorDimensions.width} ${floorDimensions.height}`}
          role="img"
          aria-label="Interactive makerspace map with eight functional zones"
          onPointerDown={(event) => {
            setDragging(true);
            event.currentTarget.setPointerCapture(event.pointerId);
            updateFromPointer(event);
          }}
          onPointerMove={(event) => {
            if (dragging) {
              updateFromPointer(event);
            }
          }}
          onPointerUp={(event) => {
            setDragging(false);
            event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onPointerCancel={() => setDragging(false)}
        >
          <defs>
            <pattern id="grid" width="2" height="2" patternUnits="userSpaceOnUse">
              <path d="M 2 0 L 0 0 0 2" fill="none" stroke="#d7ded2" strokeWidth="0.035" />
            </pattern>
          </defs>
          <rect width={floorDimensions.width} height={floorDimensions.height} fill="#f9faf5" />
          <rect width={floorDimensions.width} height={floorDimensions.height} fill="url(#grid)" />

          {zones.map((zone) => {
            const isCurrent = currentZoneId === zone.id;
            const isApproach = approachZoneId === zone.id;
            const fill = zoneColors?.[zone.id] ?? colorByZone[zone.id];
            const label = zoneLabels?.[zone.id] ?? zone.name;

            return (
              <g className="zone-group" key={zone.id}>
                <rect
                  className={`zone-rect ${isCurrent ? "current" : ""} ${isApproach ? "approach" : ""}`}
                  x={zone.x}
                  y={zone.y}
                  width={zone.w}
                  height={zone.h}
                  fill={fill}
                  style={{ "--zone-color": fill } as CSSProperties}
                />
                <text x={zone.x + zone.w / 2} y={zone.y + zone.h / 2 - 0.45} textAnchor="middle">
                  {label}
                </text>
                <text className="zone-size" x={zone.x + zone.w / 2} y={zone.y + zone.h / 2 + 1.15} textAnchor="middle">
                  {zone.w}' x {zone.h}'
                </text>
              </g>
            );
          })}

          <circle className="avatar-shadow" cx={avatar.x} cy={avatar.y + 0.26} r="0.62" />
          <circle className="avatar-ring" cx={avatar.x} cy={avatar.y} r="1.02" />
          <circle className="avatar-dot" cx={avatar.x} cy={avatar.y} r="0.56" />
        </svg>
      </div>

      <div className="map-footer">
        <span>Avatar: {avatar.x.toFixed(1)} ft, {avatar.y.toFixed(1)} ft</span>
        <span>{currentZoneId ? "Active zone locked" : "Transition / walkway"}</span>
      </div>
    </section>
  );
}
