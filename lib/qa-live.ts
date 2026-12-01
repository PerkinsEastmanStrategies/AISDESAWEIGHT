import {
  getRoomSurveyRubric,
  isMultiSelectQuestionType,
  responseRequiresUnableToAssessNote,
  scoreForScoreId,
  type SurveyType,
} from "@aisd/shared"
import type { DiscardedRoom } from "@/lib/qa-discard"
import type { QaEditRecord } from "@/lib/qa-edits"
import { visibleQaHandoffs, type QaHandoff } from "@/lib/qa-handoff"
import type { PrincipalNote } from "@/lib/qa-principal-notes"
import { collapseSelectAllQuestionScores } from "@/lib/esa-question-dependencies"
import type { SchoolSnapshot, ScoredRoom, ScoredUnit } from "@/lib/types"

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text()
  const data = text ? (JSON.parse(text) as T & { error?: string }) : ({} as T & { error?: string })
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`)
  }
  return data
}

export async function fetchQaEdits(schoolId: string): Promise<QaEditRecord[]> {
  const response = await fetch(`/api/qa/edits?schoolId=${encodeURIComponent(schoolId)}`, {
    cache: "no-store",
  })
  const data = await readJson<{ edits: QaEditRecord[] }>(response)
  return data.edits ?? []
}

export async function fetchQaEditsForSchools(schoolIds: string[]): Promise<QaEditRecord[]> {
  const ids = [...new Set(schoolIds.map((id) => id.trim()).filter(Boolean))]
  if (!ids.length) return []
  const query =
    ids.length === 1
      ? `schoolId=${encodeURIComponent(ids[0]!)}`
      : `schoolIds=${ids.map((id) => encodeURIComponent(id)).join(",")}`
  const response = await fetch(`/api/qa/edits?${query}`, { cache: "no-store" })
  const data = await readJson<{ edits: QaEditRecord[] }>(response)
  return data.edits ?? []
}

export async function saveQaEditLive(edit: QaEditRecord, roomName?: string): Promise<QaEditRecord> {
  const response = await fetch("/api/qa/edits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...edit, roomName }),
  })
  const data = await readJson<{ edit: QaEditRecord }>(response)
  return data.edit
}

export async function fetchQaHandoffs(): Promise<QaHandoff[]> {
  const response = await fetch("/api/qa/handoffs", { cache: "no-store" })
  const data = await readJson<{ handoffs: QaHandoff[] }>(response)
  return visibleQaHandoffs(data.handoffs ?? [])
}

export async function saveQaHandoffLive(handoff: QaHandoff): Promise<QaHandoff> {
  const response = await fetch("/api/qa/handoffs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(handoff),
  })
  const data = await readJson<{ handoff: QaHandoff }>(response)
  return data.handoff
}

export async function fetchQaDiscards(): Promise<DiscardedRoom[]> {
  const response = await fetch("/api/qa/discards", { cache: "no-store" })
  const data = await readJson<{ discards: DiscardedRoom[] }>(response)
  return data.discards ?? []
}

export async function saveQaDiscardLive(discard: DiscardedRoom): Promise<DiscardedRoom> {
  const response = await fetch("/api/qa/discards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(discard),
  })
  const data = await readJson<{ discard: DiscardedRoom }>(response)
  return data.discard
}

export async function fetchPrincipalNotes(schoolId: string): Promise<PrincipalNote[]> {
  const response = await fetch(`/api/qa/principal-notes?schoolId=${encodeURIComponent(schoolId)}`, {
    cache: "no-store",
  })
  const data = await readJson<{ notes: PrincipalNote[] }>(response)
  return data.notes ?? []
}

export async function savePrincipalNote(note: {
  schoolId: string
  sectionKey: string
  body: string
  flagged: boolean
  author: string
}): Promise<PrincipalNote> {
  const response = await fetch("/api/qa/principal-notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(note),
  })
  const data = await readJson<{ note: PrincipalNote }>(response)
  return data.note
}

export function applyEditsToSnapshot(snapshot: SchoolSnapshot, edits: QaEditRecord[]): SchoolSnapshot {
  const schoolEdits = edits.filter((edit) => edit.schoolId === snapshot.schoolId)
  return {
    ...snapshot,
    rooms: applyEditsToRooms(snapshot.rooms, schoolEdits, snapshot.schoolClass),
  }
}

export function applyEditsToRooms(
  rooms: ScoredRoom[],
  edits: QaEditRecord[],
  schoolClass?: string,
): ScoredRoom[] {
  const byRoom = new Map<string, QaEditRecord[]>()
  for (const edit of edits) {
    const list = byRoom.get(edit.roomId) ?? []
    list.push(edit)
    byRoom.set(edit.roomId, list)
  }
  return rooms.map((room) => {
    const roomEdits = byRoom.get(room.roomId)
    const units = roomEdits?.length ? applyEditsToUnits(room, roomEdits, schoolClass) : room.units
    return {
      ...room,
      units: collapseSelectAllQuestionScores(units),
    }
  })
}

function classForRubric(schoolClass?: string): string | undefined {
  if (!schoolClass) return undefined
  if (schoolClass === "ES") return "ELEM"
  if (schoolClass === "MS") return "MID"
  if (schoolClass === "HS") return "HIGH"
  return schoolClass
}

function editValue(edit: QaEditRecord): string | string[] {
  const selected = edit.selected.map((value) => value.trim()).filter(Boolean)
  if (selected.length <= 1) return selected[0] ?? ""
  return selected
}

function rubricForRoom(room: ScoredRoom, schoolClass?: string) {
  const klass = classForRubric(schoolClass)
  return (
    getRoomSurveyRubric(room.surveyType as SurveyType, room.spaceType, room.gradeType, klass) ??
    getRoomSurveyRubric(room.surveyType as SurveyType, room.spaceType, undefined, klass)
  )
}

function applyEditsToUnits(
  room: ScoredRoom,
  edits: QaEditRecord[],
  schoolClass?: string,
): ScoredUnit[] {
  const byQuestion = new Map(edits.map((edit) => [edit.questionId, edit]))
  const rubric = rubricForRoom(room, schoolClass)
  const questionById = new Map(rubric?.questions.map((question) => [question.questionId, question]) ?? [])

  return room.units.map((unit) => {
    const edit = byQuestion.get(unit.questionId)
    if (!edit) return unit
    const answer = edit.selected.map((value) => value.trim()).filter(Boolean).join(", ")
    const question = questionById.get(unit.questionId)
    if (!question || !rubric) return { ...unit, answer }

    const response = { value: editValue(edit) }
    const next = scoreForScoreId(unit.unitId, question, response, rubric.options)
    if (next != null) return { ...unit, answer, score: next }
    if (
      isMultiSelectQuestionType(question.questionType) &&
      !responseRequiresUnableToAssessNote(response.value)
    ) {
      return { ...unit, answer, score: 0 }
    }
    return { ...unit, answer, score: Number.NaN }
  })
}
