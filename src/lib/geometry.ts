import { floorDimensions, zoneGeometry } from "../data/mockZones";
import type { AvatarPosition, FloorDimensions, ZoneGeometry } from "../types";

export function clampToFloor(
  position: AvatarPosition,
  dimensions: FloorDimensions = floorDimensions,
): AvatarPosition {
  return {
    x: Math.min(Math.max(position.x, 0), dimensions.width),
    y: Math.min(Math.max(position.y, 0), dimensions.height),
  };
}

export function findZoneAtPosition(position: AvatarPosition, zones: ZoneGeometry[] = zoneGeometry) {
  return zones.find(
    (zone) =>
      position.x >= zone.x &&
      position.x <= zone.x + zone.w &&
      position.y >= zone.y &&
      position.y <= zone.y + zone.h,
  );
}

export function findApproachZone(position: AvatarPosition, zones: ZoneGeometry[] = zoneGeometry) {
  const candidates = zones
    .filter((zone) => !isInside(position, zone))
    .map((zone) => ({ zone, distance: distanceToRect(position, zone) }))
    .filter(({ distance }) => distance <= 1.5)
    .sort((a, b) => a.distance - b.distance);

  return candidates[0]?.zone;
}

function isInside(position: AvatarPosition, zone: ZoneGeometry) {
  return (
    position.x >= zone.x &&
    position.x <= zone.x + zone.w &&
    position.y >= zone.y &&
    position.y <= zone.y + zone.h
  );
}

function distanceToRect(position: AvatarPosition, zone: ZoneGeometry) {
  const dx = Math.max(zone.x - position.x, 0, position.x - (zone.x + zone.w));
  const dy = Math.max(zone.y - position.y, 0, position.y - (zone.y + zone.h));
  return Math.hypot(dx, dy);
}
