"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Flag } from "lucide-react"
import { AisdLogo } from "@/components/aisd-logo"
import { CampusReport } from "@/components/campus-report"
import { PrincipalSectionNotes } from "@/components/principal-section-notes"
import { useCampusReportScorecard } from "@/components/use-campus-report-scorecard"
import { loadSavedEditorName, saveEditorName } from "@/lib/qa-edits"
import { fetchPrincipalNotes, savePrincipalNote } from "@/lib/qa-live"
import {
  notesBySection,
  principalSectionAnchor,
  principalSectionLabel,
  type PrincipalNote,
} from "@/lib/qa-principal-notes"
import { fetchSchoolCatalog, isQaTestSchool, optionLevel } from "@/lib/school-catalog"
import type { SchoolIndexEntry, SchoolLevel } from "@/lib/types"

const LEVELS: { id: SchoolLevel; label: string }[] = [
  { id: "ES", label: "Elementary" },
  { id: "MS", label: "Middle" },
  { id: "HS", label: "High" },
]

export function PrincipalMeetingApp({
  schoolOptions,
  schoolId = "",
}: {
  schoolOptions: SchoolIndexEntry[]
  schoolId?: string
}) {
  const router = useRouter()
  const [catalog, setCatalog] = useState(schoolOptions)
  const selected = catalog.find((school) => school.schoolId === schoolId) ?? null
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>(selected ? optionLevel(selected) : "ES")
  const [author, setAuthor] = useState("")
  const [notes, setNotes] = useState<Record<string, PrincipalNote>>({})
  const [notesError, setNotesError] = useState<string | null>(null)
  const report = useCampusReportScorecard({ schoolId, catalog })
  const levelOptions = useMemo(
    () => catalog.filter((school) => optionLevel(school) === schoolLevel),
    [catalog, schoolLevel],
  )

  useEffect(() => {
    setAuthor(loadSavedEditorName())
    fetchSchoolCatalog()
      .then((schools) => setCatalog(schools.filter((school) => !isQaTestSchool(school))))
      .catch(() => {
        /* keep the bundled school list if live catalog is unavailable */
      })
  }, [])

  useEffect(() => {
    if (selected) setSchoolLevel(optionLevel(selected))
  }, [selected])

  useEffect(() => {
    if (!schoolId) {
      setNotes({})
      setNotesError(null)
      return
    }
    let cancelled = false
    setNotesError(null)
    fetchPrincipalNotes(schoolId)
      .then((rows) => {
        if (!cancelled) setNotes(notesBySection(rows))
      })
      .catch((error) => {
        if (!cancelled) {
          setNotes({})
          setNotesError(error instanceof Error ? error.message : "Could not load principal notes")
        }
      })
    return () => {
      cancelled = true
    }
  }, [schoolId])

  const flaggedNotes = useMemo(
    () => Object.values(notes).filter((note) => note.flagged),
    [notes],
  )

  async function handleSave(next: { sectionKey: string; body: string; flagged: boolean; author: string }) {
    const saved = await savePrincipalNote({
      schoolId,
      sectionKey: next.sectionKey,
      body: next.body,
      flagged: next.flagged,
      author: next.author,
    })
    setNotes((current) => ({ ...current, [saved.sectionKey]: saved }))
    return saved
  }

  function selectSchool(nextId: string) {
    if (!nextId) {
      router.push("/principal")
      return
    }
    router.push(`/principal/${encodeURIComponent(nextId)}`)
  }

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <AisdLogo className="h-10 w-auto sm:h-11" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">AISD ESA</p>
              <h1 className="text-xl font-semibold tracking-tight">Principal meetings</h1>
              <p className="text-sm text-slate-500">
                Same campus report as QA, with notes and concern flags for the conversation with the principal
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Back to QA portal
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5 print:hidden">
          <div className="grid gap-4 sm:grid-cols-[16rem_minmax(0,1fr)]">
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Grade band
              </span>
              <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-slate-100 p-1">
                {LEVELS.map((level) => (
                  <button
                    key={level.id}
                    type="button"
                    onClick={() => {
                      setSchoolLevel(level.id)
                      if (selected && optionLevel(selected) !== level.id) router.push("/principal")
                    }}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                      schoolLevel === level.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                School
              </span>
              <select
                value={schoolId}
                onChange={(event) => selectSchool(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-600/20"
              >
                <option value="">Select a school</option>
                {levelOptions.map((school) => (
                  <option key={school.schoolId} value={school.schoolId}>
                    {school.schoolName?.trim() || school.schoolId}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-4 block max-w-sm">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Your name
            </span>
            <input
              value={author}
              onChange={(event) => {
                const name = event.target.value
                setAuthor(name)
                saveEditorName(name)
              }}
              placeholder="Enter your name before saving notes"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-600/20"
            />
          </label>
        </div>

        {flaggedNotes.length ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 print:hidden">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-950">
              <Flag size={14} />
              {flaggedNotes.length} principal concern{flaggedNotes.length === 1 ? "" : "s"}
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {flaggedNotes.map((note) => (
                <li key={note.sectionKey}>
                  <a
                    href={`#${principalSectionAnchor(note.sectionKey)}`}
                    className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    {principalSectionLabel(note.sectionKey)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {notesError ? <p className="text-sm text-red-600">{notesError}</p> : null}
        {report.error ? <p className="text-sm text-red-600">{report.error}</p> : null}

        {!schoolId ? (
          <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Pick a school to open the campus report for the principal conversation.
          </p>
        ) : report.card && report.school ? (
          <CampusReport
            card={report.card}
            fleet={report.fleet}
            school={report.school}
            schoolLevel={report.schoolLevel}
            axisOrder={report.axisOrder}
            spaceTypeRows={report.spaceTypeRows}
            meeting
            renderSectionNotes={(sectionKey, sectionLabel) => (
              <PrincipalSectionNotes
                schoolId={schoolId}
                sectionKey={sectionKey}
                sectionLabel={sectionLabel}
                note={notes[sectionKey]}
                author={author}
                onAuthorChange={setAuthor}
                onSave={handleSave}
              />
            )}
          />
        ) : report.pending ? (
          <p className="text-sm text-slate-500">Loading campus report…</p>
        ) : (
          <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Could not find a report for this school.
          </p>
        )}
      </main>
    </div>
  )
}
