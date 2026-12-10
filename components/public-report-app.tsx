"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { AisdLogo } from "@/components/aisd-logo"
import { CampusReport } from "@/components/campus-report"
import { useCampusReportScorecard } from "@/components/use-campus-report-scorecard"
import { fetchSchoolCatalog, isQaTestSchool, optionLevel } from "@/lib/school-catalog"
import type { SchoolIndexEntry, SchoolLevel } from "@/lib/types"

const LEVELS: { id: SchoolLevel; label: string; short: string }[] = [
  { id: "ES", label: "Elementary", short: "ES" },
  { id: "MS", label: "Middle", short: "MS" },
  { id: "HS", label: "High", short: "HS" },
]

export function PublicReportApp({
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
  const report = useCampusReportScorecard({ schoolId, catalog })
  const levelOptions = useMemo(
    () => catalog.filter((school) => optionLevel(school) === schoolLevel),
    [catalog, schoolLevel],
  )

  useEffect(() => {
    fetchSchoolCatalog()
      .then((schools) => setCatalog(schools.filter((school) => !isQaTestSchool(school))))
      .catch(() => {
        /* keep the bundled school list if live catalog is unavailable */
      })
  }, [])

  useEffect(() => {
    if (selected) setSchoolLevel(optionLevel(selected))
  }, [selected])

  function selectSchool(nextId: string) {
    if (!nextId) {
      router.push("/public-report")
      return
    }
    router.push(`/public-report/${encodeURIComponent(nextId)}`)
  }

  return (
    <div className="min-h-dvh min-w-0 max-w-full overflow-x-hidden bg-slate-100 text-slate-900">
      <a
        href="#public-report-main"
        className="skip-link absolute left-3 top-[-3rem] z-50 rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-900 ring-2 ring-[#243A76] focus:top-3"
      >
        Skip to report
      </a>

      <div className="sticky top-0 z-40 print:hidden">
        <header style={{ backgroundColor: "#243A76" }}>
          <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-2.5 sm:px-5 sm:py-3">
            <div className="rounded-lg bg-white px-2 py-1 sm:rounded-xl sm:px-2.5 sm:py-1.5">
              <AisdLogo className="h-8 w-auto sm:h-11" />
            </div>
            <div className="min-w-0 text-white">
              <p className="text-[11px] font-medium sm:text-xs" style={{ color: "#A8C4EA" }}>
                Austin ISD
              </p>
              <p className="truncate text-base font-semibold tracking-tight sm:text-lg">ESA public report</p>
            </div>
          </div>
          <div className="h-1" style={{ backgroundColor: "#57A545" }} />
        </header>

        <div className="border-b border-slate-200 bg-white/95 backdrop-blur">
          <nav aria-label="Choose a campus" className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3 sm:px-5">
            <label className="block w-full">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                School
              </span>
              <select
                value={schoolId}
                onChange={(event) => selectSchool(event.target.value)}
                className="w-full max-w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-base font-medium text-slate-900 outline-none focus:border-[#243A76] focus:bg-white focus:ring-4 focus:ring-[#243A76]/20"
              >
                <option value="">Select a school</option>
                {levelOptions.map((school) => (
                  <option key={school.schoolId} value={school.schoolId}>
                    {school.schoolName?.trim() || school.schoolId}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Grade band
              </span>
              <div className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1" role="group" aria-label="Grade band">
                {LEVELS.map((level) => (
                  <button
                    key={level.id}
                    type="button"
                    aria-pressed={schoolLevel === level.id}
                    onClick={() => {
                      setSchoolLevel(level.id)
                      if (selected && optionLevel(selected) !== level.id) router.push("/public-report")
                    }}
                    className={`min-h-11 rounded-xl px-2 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243A76] ${
                      schoolLevel === level.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span className="sm:hidden">{level.short}</span>
                    <span className="hidden sm:inline">{level.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </nav>
        </div>
      </div>

      <main id="public-report-main" className="mx-auto w-full min-w-0 max-w-4xl px-4 py-4 sm:px-5 sm:py-5" tabIndex={-1}>
        {report.error ? (
          <p className="text-sm text-red-700" role="alert">
            {report.error}
          </p>
        ) : null}

        {!schoolId ? (
          <p className="rounded-3xl bg-white px-5 py-10 text-center text-base text-slate-600 ring-1 ring-slate-200">
            Select a school to view the public Educational Suitability Assessment report.
          </p>
        ) : report.card && report.school ? (
          <CampusReport
            card={report.card}
            fleet={report.fleet}
            school={report.school}
            schoolLevel={report.schoolLevel}
            axisOrder={report.axisOrder}
            spaceTypeRows={report.spaceTypeRows}
            publicView
          />
        ) : report.pending ? (
          <p className="text-sm text-slate-600" aria-live="polite">
            Loading campus report…
          </p>
        ) : (
          <p className="rounded-3xl bg-white px-5 py-10 text-center text-base text-slate-600 ring-1 ring-slate-200">
            This campus report is not available.
          </p>
        )}
      </main>
    </div>
  )
}
