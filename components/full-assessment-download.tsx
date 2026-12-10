"use client"

import { Download, Printer } from "lucide-react"
import {
  buildFullAssessment,
  downloadTextFile,
  fullAssessmentCsv,
  fullAssessmentFileStem,
  fullAssessmentHtml,
  printHtmlDocument,
} from "@/lib/full-assessment-export"
import type { SchoolSnapshot } from "@/lib/types"

export function FullAssessmentDownload({
  snapshot,
  axisOrder = [],
  overallScore,
}: {
  snapshot: SchoolSnapshot
  axisOrder?: string[]
  overallScore?: number | null
}) {
  function assessment() {
    return buildFullAssessment(snapshot, axisOrder)
  }

  return (
    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <button
        type="button"
        onClick={() => {
          const next = assessment()
          downloadTextFile(
            `${fullAssessmentFileStem(next)}.csv`,
            fullAssessmentCsv(next),
            "text/csv;charset=utf-8",
          )
        }}
        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
      >
        <Download size={14} aria-hidden />
        Download questions &amp; answers (CSV)
      </button>
      <button
        type="button"
        onClick={() => {
          const next = assessment()
          printHtmlDocument(fullAssessmentHtml(next, overallScore))
        }}
        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
      >
        <Printer size={14} aria-hidden />
        Print / save full assessment
      </button>
    </div>
  )
}
