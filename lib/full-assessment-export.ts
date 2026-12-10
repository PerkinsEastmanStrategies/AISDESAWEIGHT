import { displayQaRoomName } from "@/lib/qa-room-label"
import { displayUnitsForRoom } from "@/lib/qa-room-questions"
import { displaySchoolName } from "@/lib/report"
import type { SchoolSnapshot, ScoredRoom, ScoredUnit } from "@/lib/types"

export type AssessmentQuestionStatus = "scored" | "inventory" | "skipped" | "unanswered" | "absent"

export interface AssessmentQuestionRow {
  questionId: string
  question: string
  category: string
  subcategory: string
  answer: string
  score: number | null
  status: AssessmentQuestionStatus
  skipReason?: string
}

export interface AssessmentRoomSection {
  roomId: string
  roomName: string
  spaceType: string
  focusArea: string
  neighborhood?: string
  markedAbsent: boolean
  questions: AssessmentQuestionRow[]
}

export interface FullAssessment {
  schoolId: string
  schoolName: string
  campusId: string
  schoolLevel: string
  exportedAt: string
  rooms: AssessmentRoomSection[]
}

function finiteScore(score: number | null | undefined): number | null {
  if (score == null || Number.isNaN(score)) return null
  return Math.round(score)
}

function collapseUnits(units: ScoredUnit[]): { answer: string; score: number | null } {
  const answers = [
    ...new Set(units.map((unit) => unit.answer?.trim()).filter((value): value is string => Boolean(value))),
  ]
  const scores = units.map((unit) => unit.score).filter((value) => Number.isFinite(value))
  const score = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : null
  return { answer: answers.join(", "), score: finiteScore(score) }
}

function questionsForRoom(room: ScoredRoom, schoolClass: string): AssessmentQuestionRow[] {
  if (room.markedAbsent) {
    return [
      {
        questionId: "",
        question: "This space was marked not at this school.",
        category: "",
        subcategory: "",
        answer: "Not at school",
        score: null,
        status: "absent",
      },
    ]
  }
  const displayed = displayUnitsForRoom({ room, schoolClass })
  const byQuestion = new Map<string, ScoredUnit[]>()
  for (const unit of displayed.units) {
    const list = byQuestion.get(unit.questionId) ?? []
    list.push(unit)
    byQuestion.set(unit.questionId, list)
  }
  return displayed.questionIds.map((questionId) => {
    const units = byQuestion.get(questionId) ?? []
    const first = units[0]
    const collapsed = collapseUnits(units)
    const skipped = displayed.skippedReasons[questionId]
    const inventory = displayed.inventoryIds.includes(questionId)
    let status: AssessmentQuestionStatus = "scored"
    if (skipped) status = "skipped"
    else if (inventory) status = "inventory"
    else if (!collapsed.answer) status = "unanswered"
    else if (collapsed.score == null) status = "inventory"
    return {
      questionId,
      question: first?.question ?? questionId,
      category: first?.category ?? "",
      subcategory: first?.subcategory ?? "",
      answer: skipped ? skipped : collapsed.answer,
      score: skipped ? null : collapsed.score,
      status,
      skipReason: skipped,
    }
  })
}

export function buildFullAssessment(
  snapshot: SchoolSnapshot,
  axisOrder: string[] = [],
): FullAssessment {
  const rooms = [...snapshot.rooms].sort((a, b) => {
    const ai = axisOrder.indexOf(a.focusAreaLabel)
    const bi = axisOrder.indexOf(b.focusAreaLabel)
    const focus =
      ai !== -1 && bi !== -1
        ? ai - bi
        : a.focusAreaLabel.localeCompare(b.focusAreaLabel, undefined, { sensitivity: "base" })
    if (focus) return focus
    const space = a.spaceType.localeCompare(b.spaceType, undefined, { sensitivity: "base" })
    if (space) return space
    return displayQaRoomName(a).localeCompare(displayQaRoomName(b), undefined, { sensitivity: "base" })
  })
  return {
    schoolId: snapshot.schoolId,
    schoolName: displaySchoolName(snapshot.schoolName),
    campusId: snapshot.campusId,
    schoolLevel: snapshot.schoolLevel,
    exportedAt: snapshot.exportedAt,
    rooms: rooms.map((room) => ({
      roomId: room.roomId,
      roomName: displayQaRoomName(room),
      spaceType: room.spaceType,
      focusArea: room.focusAreaLabel,
      neighborhood: room.neighborhood,
      markedAbsent: room.markedAbsent,
      questions: questionsForRoom(room, snapshot.schoolClass),
    })),
  }
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function fullAssessmentCsv(assessment: FullAssessment): string {
  const header = [
    "School",
    "Campus ID",
    "Focus area",
    "Space type",
    "Room",
    "Room ID",
    "Question ID",
    "Question",
    "Category",
    "Subcategory",
    "Answer",
    "Score",
    "Status",
  ]
  const lines = [header.map(csvCell).join(",")]
  for (const room of assessment.rooms) {
    if (!room.questions.length) {
      lines.push(
        [
          assessment.schoolName,
          assessment.campusId,
          room.focusArea,
          room.spaceType,
          room.roomName,
          room.roomId,
          "",
          "",
          "",
          "",
          room.markedAbsent ? "Not at school" : "",
          "",
          room.markedAbsent ? "absent" : "",
        ]
          .map(csvCell)
          .join(","),
      )
      continue
    }
    for (const question of room.questions) {
      lines.push(
        [
          assessment.schoolName,
          assessment.campusId,
          room.focusArea,
          room.spaceType,
          room.roomName,
          room.roomId,
          question.questionId,
          question.question,
          question.category,
          question.subcategory,
          question.answer,
          question.score,
          question.status,
        ]
          .map(csvCell)
          .join(","),
      )
    }
  }
  return `${lines.join("\n")}\n`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function scoreCell(score: number | null): string {
  return score == null ? "—" : String(score)
}

export function fullAssessmentFileStem(assessment: FullAssessment): string {
  return `${assessment.schoolName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || assessment.schoolId}-full-assessment`
}

export function fullAssessmentHtml(assessment: FullAssessment, overallScore?: number | null): string {
  const prepared = new Date().toLocaleString()
  const snapshot = assessment.exportedAt
    ? new Date(assessment.exportedAt).toLocaleString()
    : "—"
  const groups = new Map<string, Map<string, AssessmentRoomSection[]>>()
  for (const room of assessment.rooms) {
    const bySpace = groups.get(room.focusArea) ?? new Map<string, AssessmentRoomSection[]>()
    const list = bySpace.get(room.spaceType) ?? []
    list.push(room)
    bySpace.set(room.spaceType, list)
    groups.set(room.focusArea, bySpace)
  }
  const focusHtml = [...groups.entries()]
    .map(([focus, spaces]) => {
      const spaceHtml = [...spaces.entries()]
        .map(([space, rooms]) => {
          const roomHtml = rooms
            .map((room) => {
              const rows = room.questions
                .map(
                  (question) => `
                    <tr>
                      <td class="id">${escapeHtml(question.questionId)}</td>
                      <td>
                        <div class="q">${escapeHtml(question.question)}</div>
                        ${
                          question.category || question.subcategory
                            ? `<div class="meta">${escapeHtml([question.category, question.subcategory].filter(Boolean).join(" · "))}</div>`
                            : ""
                        }
                      </td>
                      <td>${escapeHtml(question.answer || "—")}</td>
                      <td class="score">${scoreCell(question.score)}</td>
                      <td class="status">${escapeHtml(question.status)}</td>
                    </tr>`,
                )
                .join("")
              return `
                <article class="room">
                  <h4>${escapeHtml(room.roomName)}${room.markedAbsent ? " <span class='absent'>Not at school</span>" : ""}</h4>
                  <table>
                    <thead>
                      <tr>
                        <th class="id">ID</th>
                        <th>Question</th>
                        <th>Answer</th>
                        <th class="score">Score</th>
                        <th class="status">Status</th>
                      </tr>
                    </thead>
                    <tbody>${rows || `<tr><td colspan="5">No questions recorded for this room.</td></tr>`}</tbody>
                  </table>
                </article>`
            })
            .join("")
          return `<h3>${escapeHtml(space)}</h3>${roomHtml}`
        })
        .join("")
      return `<section><h2>${escapeHtml(focus)}</h2>${spaceHtml}</section>`
    })
    .join("")

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(assessment.schoolName)} · Full ESA assessment</title>
  <style>
    @page { size: letter portrait; margin: 0.6in; }
    body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #0f172a; margin: 0; padding: 24px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 16px; margin: 28px 0 10px; border-bottom: 2px solid #243A76; padding-bottom: 4px; color: #243A76; }
    h3 { font-size: 14px; margin: 18px 0 8px; color: #334155; }
    h4 { font-size: 13px; margin: 14px 0 6px; }
    .sub { color: #475569; font-size: 12px; margin: 0 0 18px; }
    .room { break-inside: avoid; page-break-inside: avoid; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: top; }
    th { background: #f1f5f9; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }
    td.id, th.id { width: 4.5rem; font-family: ui-monospace, monospace; font-size: 10px; }
    td.score, th.score, td.status, th.status { width: 4.2rem; text-align: center; }
    .q { font-weight: 600; }
    .meta { color: #64748b; font-size: 10px; margin-top: 2px; }
    .absent { color: #b45309; font-weight: 600; font-size: 11px; }
    .banner { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 8px; }
    .esa { font-size: 28px; font-weight: 700; color: #243A76; }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <p style="margin:0 0 4px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#243A76;font-weight:600">AISD ESA · Internal full assessment</p>
      <h1>${escapeHtml(assessment.schoolName)}</h1>
      <p class="sub">Campus ${escapeHtml(assessment.campusId)} · ${escapeHtml(assessment.schoolLevel)} · Snapshot ${escapeHtml(snapshot)} · Prepared ${escapeHtml(prepared)}. Includes QA answer edits. This is not the public score report.</p>
    </div>
    <div class="esa">${overallScore == null || Number.isNaN(overallScore) ? "—" : Math.round(overallScore)}</div>
  </div>
  ${focusHtml}
</body>
</html>`
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function printHtmlDocument(html: string): void {
  const frame = document.createElement("iframe")
  frame.setAttribute("aria-hidden", "true")
  frame.style.position = "fixed"
  frame.style.right = "0"
  frame.style.bottom = "0"
  frame.style.width = "0"
  frame.style.height = "0"
  frame.style.border = "0"
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) {
    frame.remove()
    return
  }
  doc.open()
  doc.write(html)
  doc.close()
  const cleanup = () => window.setTimeout(() => frame.remove(), 1500)
  frame.onload = () => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    cleanup()
  }
  window.setTimeout(() => {
    if (document.body.contains(frame)) {
      frame.contentWindow?.print()
      cleanup()
    }
  }, 400)
}
