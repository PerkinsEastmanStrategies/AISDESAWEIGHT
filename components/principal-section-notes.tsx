"use client"

import { useEffect, useRef, useState } from "react"
import { Flag } from "lucide-react"
import { formatEditTimestamp, saveEditorName } from "@/lib/qa-edits"
import {
  emptyPrincipalNote,
  principalSectionAnchor,
  type PrincipalNote,
} from "@/lib/qa-principal-notes"

type SaveStatus = "idle" | "saving" | "saved" | "error"

export function PrincipalSectionNotes({
  schoolId,
  sectionKey,
  sectionLabel,
  note,
  author,
  onAuthorChange,
  onSave,
}: {
  schoolId: string
  sectionKey: string
  sectionLabel: string
  note?: PrincipalNote
  author: string
  onAuthorChange: (name: string) => void
  onSave: (next: { sectionKey: string; body: string; flagged: boolean; author: string }) => Promise<PrincipalNote>
}) {
  const current = note ?? emptyPrincipalNote(schoolId, sectionKey)
  const [body, setBody] = useState(current.body)
  const [flagged, setFlagged] = useState(current.flagged)
  const [status, setStatus] = useState<SaveStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState(current.updatedAt)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<{ body: string; flagged: boolean } | null>(null)
  const authorRef = useRef(author)
  authorRef.current = author

  useEffect(() => {
    setBody(current.body)
    setFlagged(current.flagged)
    setUpdatedAt(current.updatedAt)
  }, [schoolId, sectionKey, current.body, current.flagged, current.updatedAt])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  async function persist(nextBody: string, nextFlagged: boolean) {
    const name = authorRef.current.trim()
    if (!name) {
      setStatus("error")
      setError("Enter your name to save notes.")
      return
    }
    setStatus("saving")
    setError(null)
    try {
      const saved = await onSave({
        sectionKey,
        body: nextBody,
        flagged: nextFlagged,
        author: name,
      })
      setUpdatedAt(saved.updatedAt)
      setStatus("saved")
    } catch (caught) {
      setStatus("error")
      setError(caught instanceof Error ? caught.message : "Could not save notes")
    }
  }

  function scheduleSave(nextBody: string, nextFlagged: boolean) {
    pendingRef.current = { body: nextBody, flagged: nextFlagged }
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      const pending = pendingRef.current
      pendingRef.current = null
      if (pending) void persist(pending.body, pending.flagged)
    }, 700)
  }

  function updateBody(value: string) {
    setBody(value)
    setStatus("idle")
    scheduleSave(value, flagged)
  }

  function toggleFlag() {
    const next = !flagged
    setFlagged(next)
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    pendingRef.current = null
    void persist(body, next)
  }

  return (
    <section
      id={principalSectionAnchor(sectionKey)}
      className={`mt-3 scroll-mt-24 rounded-2xl px-4 py-3 ring-1 ${
        flagged ? "bg-amber-50 ring-amber-300" : "bg-white ring-slate-200"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Principal conversation
          </p>
          <h4 className="text-sm font-semibold text-slate-900">{sectionLabel} notes</h4>
        </div>
        <button
          type="button"
          onClick={toggleFlag}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
            flagged
              ? "bg-amber-600 text-white ring-amber-700"
              : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          <Flag size={13} />
          {flagged ? "Principal concern" : "Flag principal concern"}
        </button>
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Your name
        </span>
        <input
          value={author}
          onChange={(event) => {
            const name = event.target.value
            onAuthorChange(name)
            saveEditorName(name)
          }}
          placeholder="Enter your name"
          className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-600/20"
        />
      </label>
      <textarea
        value={body}
        onChange={(event) => updateBody(event.target.value)}
        onBlur={() => {
          if (timerRef.current) {
            clearTimeout(timerRef.current)
            timerRef.current = null
            void persist(body, flagged)
          }
        }}
        rows={4}
        placeholder="Notes from the conversation with the principal"
        className="mt-3 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-600/20"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <p>
          {status === "saving"
            ? "Saving…"
            : status === "saved"
              ? updatedAt
                ? `Saved ${formatEditTimestamp(updatedAt)}`
                : "Saved"
              : status === "error"
                ? error
                : updatedAt
                  ? `Last saved ${formatEditTimestamp(updatedAt)}`
                  : "Autosaves to this campus"}
        </p>
        {flagged ? <p className="font-semibold text-amber-800">Flagged for follow-up</p> : null}
      </div>
    </section>
  )
}
