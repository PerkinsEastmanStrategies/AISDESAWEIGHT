import { omitDiscardedRooms, type DiscardedRoom } from "@/lib/qa-discard"
import type { QaEditRecord } from "@/lib/qa-edits"
import { applyEditsToSnapshot } from "@/lib/qa-live"
import { alignSnapshotToWeights } from "@/lib/weights"
import type { SchoolSnapshot, WeightFile } from "@/lib/types"

export function prepareReportSnapshot(
  snapshot: SchoolSnapshot,
  discardedRooms: DiscardedRoom[],
  qaEdits: QaEditRecord[],
  levelWeights: WeightFile | null,
): SchoolSnapshot {
  const edited = applyEditsToSnapshot(snapshot, qaEdits)
  const kept = omitDiscardedRooms(edited, discardedRooms)
  return levelWeights ? alignSnapshotToWeights(kept, levelWeights) : kept
}
