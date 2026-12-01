import {
  isNeighborhoodSurveyRoomId,
  neighborhoodFromSurveyRoomId,
  neighborhoodSurveyRoomDisplayName,
  spaceTypeFromNeighborhoodSurveyRoomId,
} from "@aisd/shared"

export function displayQaRoomName(room: {
  roomId: string
  roomName: string
  spaceType?: string
}): string {
  if (!isNeighborhoodSurveyRoomId(room.roomId)) return room.roomName
  const neighborhood = neighborhoodFromSurveyRoomId(room.roomId) ?? ""
  const space = spaceTypeFromNeighborhoodSurveyRoomId(room.roomId) ?? room.spaceType ?? "Neighborhood"
  const base = neighborhoodSurveyRoomDisplayName(neighborhood) || room.roomName
  if (space && space !== "Neighborhood" && !room.roomName.toLowerCase().includes(space.toLowerCase())) {
    return `${base} — ${space}`
  }
  return room.roomName.includes("Neighborhood") ? room.roomName : base
}
