"use client"

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronDown, LayoutGrid, List, Printer } from "lucide-react"
import { AisdLogo } from "@/components/aisd-logo"
import { ReportTip } from "@/components/report-tip"
import { SCORE_BANDS, scoreBandLabel } from "@/lib/format"
import {
  PUBLIC_REPORT_TIPS,
  focusAreaTip,
  reportTermTip,
  spaceTypeTip,
} from "@/lib/public-report-copy"
import {
  REPORT_PALETTES,
  hexToRgba,
  scoreBandColors,
  scoreBandHex,
  type ReportPalette,
} from "@/lib/report-palette"
import {
  averageScorecard,
  campusObservationSlots,
  categorySubcategories,
  displaySchoolName,
  expectedSpacesFromRows,
  focusObservationSlots,
  focusSpaceTableRows,
  formatPreparedDate,
  isHiddenReportLabel,
  levelAverageLabel,
  campusVsAverageCaption,
  orderedFocusAreas,
  reportBarAlt,
  reportDisplayLabel,
  reportScoreListAlt,
  scoringCategories,
  spaceTypeTableCaption,
  shortFocus,
  spaceCategoryTree,
  spaceTypeCategoryScore,
} from "@/lib/report"
import { OVERVIEW_SECTION_KEY } from "@/lib/qa-principal-notes"
import type { SchoolIndexEntry, SchoolLevel, SchoolScorecard, ScoreNode } from "@/lib/types"

const OBS_STORAGE_PREFIX = "esa-report-observations:v2:"
const SPACE_LAYOUT_KEY = "esa-report-space-layout"
const PUBLIC_SPACE_LAYOUT_KEY = "esa-report-space-layout-public"
const SR_ONLY = "sr-only print:hidden"

type SpaceLayout = "table" | "digital"

type ObservationEdits = {
  lines: [string, string, string]
  edited: [boolean, boolean, boolean]
}

function padObservationSlots(lines: string[]): [string, string, string] {
  return [lines[0]?.trim() ?? "", lines[1]?.trim() ?? "", lines[2]?.trim() ?? ""]
}

function loadObservationEdits(storageKey: string): ObservationEdits | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(`${OBS_STORAGE_PREFIX}${storageKey}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ObservationEdits> | unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    const record = parsed as Partial<ObservationEdits>
    if (!Array.isArray(record.lines) || !Array.isArray(record.edited)) return null
    return {
      lines: padObservationSlots(record.lines.map((item) => String(item ?? ""))),
      edited: [Boolean(record.edited[0]), Boolean(record.edited[1]), Boolean(record.edited[2])],
    }
  } catch {
    return null
  }
}

function saveObservationEdits(storageKey: string, edits: ObservationEdits): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(`${OBS_STORAGE_PREFIX}${storageKey}`, JSON.stringify(edits))
  } catch {
    /* ignore quota */
  }
}

const ReportPaletteContext = createContext<ReportPalette>(REPORT_PALETTES.good)

function useReportPalette() {
  return useContext(ReportPaletteContext)
}

function scoreNumber(score: number | null | undefined): string {
  if (score == null || Number.isNaN(score)) return "—"
  return String(Math.round(score))
}

function ScoreCell({
  score,
  strong = false,
  blank = false,
}: {
  score: number | null | undefined
  strong?: boolean
  blank?: boolean
}) {
  if (blank) {
    return (
      <td className="border border-slate-200 bg-white px-2 py-2">
        <span className={SR_ONLY}>Not scored</span>
      </td>
    )
  }
  const palette = useReportPalette()
  const colors = scoreBandColors(score, palette)
  const band = scoreBandLabel(score)
  const spoken = band ? `${scoreNumber(score)}, ${band}` : scoreNumber(score)
  return (
    <td
      className={`border-2 border-white px-2 py-2 text-center tabular-nums ${strong ? "font-semibold" : ""}`}
      style={{ backgroundColor: colors.bg, color: colors.fg }}
    >
      <span className="sr-only">{spoken}</span>
      <span aria-hidden>{scoreNumber(score)}</span>
    </td>
  )
}

function ScoreChip({
  score,
  className = "",
}: {
  score: number | null | undefined
  className?: string
}) {
  const palette = useReportPalette()
  const colors = scoreBandColors(score, palette)
  return (
    <span className={className} style={{ backgroundColor: colors.bg, color: colors.fg }}>
      {scoreNumber(score)}
    </span>
  )
}

function ScoreText({
  score,
  className = "",
}: {
  score: number | null | undefined
  className?: string
}) {
  const palette = useReportPalette()
  return (
    <span className={className} style={{ color: scoreBandHex(score, palette) }}>
      {scoreNumber(score)}
    </span>
  )
}

function TermTip({
  label,
  children,
  compact = false,
}: {
  label: string
  children?: ReactNode
  compact?: boolean
}) {
  return (
    <ReportTip text={reportTermTip(label)} label={label} compact={compact}>
      {children ?? <span>{label}</span>}
    </ReportTip>
  )
}

function ScoreLegend({ tip = PUBLIC_REPORT_TIPS.scoreLegend }: { tip?: string } = {}) {
  const palette = useReportPalette()
  return (
    <ReportTip text={tip} label="score color bands">
      <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-500" aria-label="Score color bands. Color supports the printed number; it is not the only indicator.">
        {SCORE_BANDS.map((band) => {
          const colors = scoreBandColors(band.sampleScore, palette)
          return (
            <span
              key={band.id}
              className="whitespace-nowrap rounded px-1.5 py-0.5 font-medium"
              style={{ backgroundColor: colors.bg, color: colors.fg }}
            >
              {band.label} {band.rangeLabel}
            </span>
          )
        })}
      </div>
    </ReportTip>
  )
}

function AverageTickLegend({
  label = "Grade-type average",
  tip = PUBLIC_REPORT_TIPS.gradeTypeAverage,
}: {
  label?: string
  tip?: string
}) {
  const palette = useReportPalette()
  return (
    <ReportTip text={tip} label={label}>
      <div className="flex shrink-0 items-center gap-2 text-[11px] leading-none text-slate-500">
        <span
          className="inline-block h-3.5 w-[3px] rounded-full"
          style={{ backgroundColor: palette.navy }}
          aria-hidden
        />
        <span>{label}</span>
      </div>
    </ReportTip>
  )
}

function scoreFillPercent(score: number | null | undefined): number {
  if (score == null || Number.isNaN(score)) return 0
  return Math.max(0, Math.min(100, score))
}

function ScoreFillBar({
  score,
  className = "h-2.5 print:h-2",
  trackClassName = "bg-slate-100",
}: {
  score: number | null | undefined
  className?: string
  trackClassName?: string
}) {
  const palette = useReportPalette()
  return (
    <div className={`overflow-hidden rounded-full ${trackClassName} ${className}`}>
      {score != null && !Number.isNaN(score) ? (
        <div
          className="h-full rounded-full"
          style={{
            width: `${scoreFillPercent(score)}%`,
            backgroundColor: scoreBandHex(score, palette),
          }}
        />
      ) : null}
    </div>
  )
}

function ReportBar({
  label,
  score,
  average,
  tip,
}: {
  label: string
  score: number | null
  average?: number | null
  tip?: string
}) {
  const palette = useReportPalette()
  return (
    <div
      role="img"
      aria-label={reportBarAlt(label, score, average)}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-3"
    >
      <div aria-hidden className="min-w-0">
        <ReportTip text={tip ?? reportTermTip(label)} label={label}>
          <p className="mb-1.5 break-words text-[15px] font-medium leading-snug text-slate-800 print:mb-1 print:text-[13px]">{label}</p>
        </ReportTip>
        <div className="relative h-3.5 overflow-visible rounded-full bg-slate-200 print:h-3">
          {score != null ? (
            <div
              className="h-3.5 rounded-full print:h-3"
              style={{
                width: `${scoreFillPercent(score)}%`,
                backgroundColor: scoreBandHex(score, palette),
              }}
            />
          ) : null}
          {average != null ? (
            <span
              className="absolute top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full"
              style={{ left: `${Math.max(0, Math.min(100, average))}%`, backgroundColor: palette.navy }}
              title="Grade-type average"
            />
          ) : null}
        </div>
      </div>
      <p aria-hidden className="text-right text-base font-semibold tabular-nums text-slate-900 print:text-sm">
        {scoreNumber(score)}
      </p>
    </div>
  )
}

function CategoryBreakdownCard({
  category,
  average,
}: {
  category: ScoreNode
  average?: number | null
}) {
  const subs = categorySubcategories(category)
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 print:rounded-xl print:p-2.5">
      <ReportBar label={category.label} score={category.score} average={average} />
      {subs.length ? (
        <ul className="mt-2 divide-y divide-slate-100">
          {subs.map((sub) => (
            <li key={sub.id} className="flex min-w-0 items-center justify-between gap-3 py-1">
              <TermTip label={sub.label} compact>
                <span className="min-w-0 break-words text-[13px] leading-snug text-slate-600 print:text-[12px]">{reportDisplayLabel(sub.label)}</span>
              </TermTip>
              <ScoreChip
                score={sub.score}
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[11px] text-slate-400">No scored items in this category yet</p>
      )}
    </article>
  )
}

function renderObservationMarkup(text: string): ReactNode {
  if (!text.trim()) return null
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    const match = /^\*\*([^*]+)\*\*$/.exec(part)
    if (match) {
      return (
        <strong key={index} className="font-semibold text-slate-800">
          {match[1]}
        </strong>
      )
    }
    return <span key={index}>{part}</span>
  })
}

function Observations({
  title = "Observations",
  storageKey,
  preset,
  readOnly = false,
  tip,
  digital = false,
}: {
  title?: string
  storageKey: string
  preset: string[]
  readOnly?: boolean
  tip?: string
  digital?: boolean
}) {
  const auto = padObservationSlots(preset)
  const [edits, setEdits] = useState<ObservationEdits>(
    () => loadObservationEdits(storageKey) ?? { lines: auto, edited: [false, false, false] },
  )
  const [editingIndex, setEditingIndex] = useState<number | null>(null)

  useEffect(() => {
    setEdits(loadObservationEdits(storageKey) ?? { lines: auto, edited: [false, false, false] })
    setEditingIndex(null)
  }, [storageKey])

  const lines: [string, string, string] = [
    edits.edited[0] ? edits.lines[0] : auto[0],
    edits.edited[1] ? edits.lines[1] : auto[1],
    edits.edited[2] ? edits.lines[2] : auto[2],
  ]

  function update(index: number, value: string) {
    setEdits((current) => {
      const next: ObservationEdits = {
        lines: [current.edited[0] ? current.lines[0] : auto[0], current.edited[1] ? current.lines[1] : auto[1], current.edited[2] ? current.lines[2] : auto[2]],
        edited: [...current.edited] as [boolean, boolean, boolean],
      }
      next.lines[index] = value
      next.edited[index] = true
      saveObservationEdits(storageKey, next)
      return next
    })
  }

  const bodyText = digital
    ? "text-[16px] leading-relaxed print:text-lg print:leading-snug"
    : "text-lg leading-snug"

  return (
    <section
      className={
        digital
          ? "rounded-none border-0 bg-transparent p-0 print:rounded-2xl print:border print:border-slate-200 print:bg-slate-50 print:px-4 print:py-2.5"
          : "rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5"
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <ReportTip text={tip} label={title}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{title}</p>
        </ReportTip>
        {readOnly ? null : (
          <p className="text-[10px] text-slate-400 print:hidden">Auto-filled from scores. Click a line to edit; saved on this browser.</p>
        )}
      </div>
      <ol className={`mt-2 ${digital ? "space-y-3 print:space-y-1.5" : "space-y-1.5"}`}>
        {lines.map((line, index) => (
          <li key={index} className={`flex gap-2 text-slate-600 ${bodyText}`}>
            <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[13px] font-bold text-slate-700">
              {index + 1}
            </span>
            {readOnly ? (
              <p className={`w-full px-0.5 py-0.5 text-slate-700 print:min-h-[2.75rem] print:px-1.5 print:py-1 ${bodyText}`}>
                {line.trim() ? renderObservationMarkup(line) : <span className="text-slate-400">No observation for this item.</span>}
              </p>
            ) : editingIndex === index ? (
              <>
                <textarea
                  autoFocus
                  value={line}
                  onChange={(event) => update(index, event.target.value)}
                  onBlur={() => setEditingIndex(null)}
                  rows={2}
                  placeholder="Observations will be written here"
                  className={`min-h-[2.75rem] w-full resize-none rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-slate-700 outline-none print:hidden ${bodyText}`}
                />
                <p className="hidden min-h-[2.75rem] w-full px-1.5 py-1 text-lg leading-snug text-slate-700 print:block">
                  {renderObservationMarkup(line)}
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setEditingIndex(index)}
                className={`w-full rounded-lg px-1.5 py-1 text-left text-slate-700 print:min-h-[2.75rem] print:cursor-default ${bodyText}`}
              >
                {line.trim() ? (
                  renderObservationMarkup(line)
                ) : (
                  <span className="text-slate-400 print:hidden">Observations will be written here</span>
                )}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function ReportFooter({
  page,
  total,
  schoolName,
  digital = false,
}: {
  page: number
  total: number
  schoolName: string
  digital?: boolean
}) {
  return (
    <div
      className={`mt-auto items-end justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-500 ${
        digital ? "hidden print:flex" : "flex"
      }`}
    >
      <p>Perkins Eastman · AISD ESA</p>
      <p className="truncate px-3 text-center">{schoolName}</p>
      <p>
        Page {page} of {total}
      </p>
    </div>
  )
}

function openDigitalSectionsForPrint() {
  document.querySelectorAll(".report-print-root details").forEach((node) => {
    ;(node as HTMLDetailsElement).open = true
  })
}

function spaceLayoutStorageKey(publicView: boolean): string {
  return publicView ? PUBLIC_SPACE_LAYOUT_KEY : SPACE_LAYOUT_KEY
}

function isNarrowReportScreen(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches
}

function readStoredSpaceLayout(storageKey: string, fallback: SpaceLayout): SpaceLayout {
  if (typeof window === "undefined") return fallback
  try {
    const saved = window.localStorage.getItem(storageKey)
    if (saved === "table" || saved === "digital") return saved
  } catch {
    /* ignore */
  }
  return fallback
}

function SpaceLayoutToggle({
  value,
  onChange,
  digital,
}: {
  value: SpaceLayout
  onChange: (next: SpaceLayout) => void
  digital: boolean
}) {
  const options: Array<{ id: SpaceLayout; label: string; hint: string; icon: typeof LayoutGrid }> = [
    { id: "table", label: "Table", hint: "Category grid with detail cards below", icon: LayoutGrid },
    { id: "digital", label: "Digital", hint: "Stacked list with collapsible charts", icon: List },
  ]
  return (
    <div
      className={
        digital
          ? "grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200"
          : "grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1"
      }
      role="group"
      aria-label="Report layout"
    >
      {options.map((option) => {
        const Icon = option.icon
        const active = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            title={option.hint}
            onClick={() => onChange(option.id)}
            className={
              digital
                ? `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243A76] ${
                    active ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`
                : `inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243A76] ${
                    active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`
            }
          >
            <Icon size={14} aria-hidden />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function DigitalSection({
  digital,
  title,
  tip,
  defaultOpen = true,
  trailing,
  heading = "h2",
  children,
}: {
  digital: boolean
  title: ReactNode
  tip?: string
  defaultOpen?: boolean
  trailing?: ReactNode
  heading?: "h2" | "h3"
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const TitleTag = heading
  if (!digital) return <>{children}</>
  return (
    <details
      className="group min-w-0 max-w-full rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80 print:contents"
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open
        if (next !== open) setOpen(next)
      }}
    >
      <summary
        className="report-digital-summary flex cursor-pointer items-center gap-3 px-4 py-4 text-left marker:content-none [-webkit-tap-highlight-color:transparent] print:hidden"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button")) event.preventDefault()
        }}
      >
        <TitleTag className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-slate-900">
          {tip ? (
            <ReportTip text={tip} label={typeof title === "string" ? title : "section"}>
              {title}
            </ReportTip>
          ) : (
            title
          )}
        </TitleTag>
        {trailing ? <span className="shrink-0">{trailing}</span> : null}
        <ChevronDown
          size={20}
          aria-hidden
          className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="report-digital-body border-t border-slate-100 px-4 py-4 group-open:block sm:px-5 sm:py-5 print:border-0 print:p-0">
        {children}
      </div>
    </details>
  )
}

function DigitalFocusBlock({
  digital,
  index,
  total,
  title,
  score,
  focusId,
  children,
}: {
  digital: boolean
  index: number
  total: number
  title: string
  score: number | null
  focusId: string
  children: ReactNode
}) {
  if (!digital) return <>{children}</>
  return (
    <section id={`focus-${focusId}`} className="min-w-0 max-w-full scroll-mt-36 print:contents">
      <div className="min-w-0 rounded-[1.75rem] bg-slate-200/70 p-3 sm:p-4 print:contents print:p-0">
        <header className="mb-3 px-1 pt-1 print:hidden">
          <div className="flex items-center gap-3">
            <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Focus area {index} of {total}
            </p>
            <span className="h-px min-w-8 flex-1 bg-slate-400/70" aria-hidden />
          </div>
          <div className="mt-2 flex items-start justify-between gap-3">
            <ReportTip text={focusAreaTip(title)} label={`${title} focus score`}>
              <h2 className="min-w-0 text-xl font-semibold leading-tight tracking-tight text-slate-900">{title}</h2>
            </ReportTip>
            <ScoreChip
              score={score}
              className="shrink-0 rounded-lg px-2.5 py-1 text-base font-bold tabular-nums"
            />
          </div>
        </header>
        <div className="flex flex-col gap-2 print:contents">{children}</div>
      </div>
    </section>
  )
}

function SpaceTypeStack({
  rows,
  categories,
}: {
  rows: Array<{ label: string; space: ScoreNode | null; missing: boolean }>
  categories: string[]
}) {
  return (
    <ul className="space-y-3 print:hidden">
      {rows.map((row) => (
        <li key={row.space?.id ?? `missing:${row.label}`} className="rounded-2xl bg-slate-50 px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <ReportTip text={row.missing ? PUBLIC_REPORT_TIPS.missingSpaces : spaceTypeTip(row.label)} label={row.label}>
              <p className={`text-[15px] font-semibold leading-snug ${row.missing ? "italic text-slate-400" : "text-slate-900"}`}>
                {row.label}
              </p>
            </ReportTip>
            {row.missing ? (
              <span className="shrink-0 pt-0.5 text-sm text-slate-400">Not scored</span>
            ) : (
              <ScoreChip
                score={row.space?.score}
                className="shrink-0 rounded-lg px-2 py-1 text-sm font-bold tabular-nums"
              />
            )}
          </div>
          {row.missing ? null : (
            <dl className="mt-3 space-y-2.5">
              {categories.map((category) => (
                <div key={category} className="flex items-center justify-between gap-3">
                  <dt className="min-w-0 text-sm text-slate-600">
                    <TermTip label={category} compact>
                      <span>{category}</span>
                    </TermTip>
                  </dt>
                  <dd>
                    <ScoreChip
                      score={row.space ? spaceTypeCategoryScore(row.space, category) : null}
                      className="rounded-md px-1.5 py-0.5 text-[12px] font-semibold tabular-nums"
                    />
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </li>
      ))}
    </ul>
  )
}

function FocusCompareStack({
  focuses,
  averageFocuses,
}: {
  focuses: ScoreNode[]
  averageFocuses: ScoreNode[]
}) {
  return (
    <ul className="divide-y divide-slate-100 print:hidden">
      {focuses.map((area) => {
        const avg = averageFocuses.find((item) => item.label === area.label)?.score
        return (
          <li key={area.id} className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
            <ReportTip text={focusAreaTip(area.label)} label={area.label}>
              <p className="min-w-0 flex-1 text-[15px] leading-snug text-slate-800">{area.label}</p>
            </ReportTip>
            <ScoreChip
              score={area.score}
              className="shrink-0 rounded-lg px-2 py-1 text-sm font-bold tabular-nums"
            />
            <p className="w-12 shrink-0 text-right text-sm tabular-nums text-slate-500">
              <span className="block text-[10px] font-semibold uppercase tracking-wide">Avg</span>
              {scoreNumber(avg)}
            </p>
          </li>
        )
      })}
    </ul>
  )
}

const ReportFitContext = createContext<{
  zoom: number
  report: (id: string, ratio: number) => void
}>({ zoom: 1, report: () => {} })

function ReportFitProvider({ children }: { children: ReactNode }) {
  const [ratios, setRatios] = useState<Record<string, number>>({})
  const zoom = useMemo(() => {
    const values = Object.values(ratios)
    if (!values.length) return 1
    return Math.min(1, ...values)
  }, [ratios])
  const report = useCallback((id: string, ratio: number) => {
    const next = Math.round(Math.min(1, Math.max(0.5, ratio)) * 1000) / 1000
    setRatios((current) => (current[id] === next ? current : { ...current, [id]: next }))
  }, [])
  return <ReportFitContext.Provider value={{ zoom, report }}>{children}</ReportFitContext.Provider>
}

function ReportPage({
  children,
  unconstrained = false,
  digital = false,
}: {
  children: ReactNode
  unconstrained?: boolean
  digital?: boolean
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const { zoom, report } = useContext(ReportFitContext)

  useLayoutEffect(() => {
    if (unconstrained) return
    const frame = frameRef.current
    const inner = innerRef.current
    if (!frame || !inner) return

    const fit = () => {
      inner.style.setProperty("zoom", "1")
      inner.style.minHeight = "0px"
      const available = frame.clientHeight
      const needed = inner.scrollHeight
      if (available <= 0 || needed <= 0) return
      report(id, needed > available + 2 ? available / needed : 1)
      inner.style.setProperty("zoom", String(zoom))
      inner.style.minHeight = `${available / zoom}px`
    }

    fit()
    const frameObserver = new ResizeObserver(fit)
    frameObserver.observe(frame)
    window.addEventListener("beforeprint", fit)
    inner.querySelectorAll("img").forEach((img) => {
      if (!img.complete) img.addEventListener("load", fit, { once: true })
    })
    return () => {
      frameObserver.disconnect()
      window.removeEventListener("beforeprint", fit)
    }
  }, [children, id, report, unconstrained, zoom])

  if (unconstrained) {
    return (
      <section
        className={`report-page box-border print:mx-auto print:h-[8.5in] print:w-[11in] print:max-w-none print:overflow-hidden print:bg-white print:p-8 print:shadow-none print:ring-0 ${
          digital
            ? "w-full min-w-0 max-w-full overflow-x-hidden bg-transparent p-0 shadow-none ring-0"
            : "mx-auto w-[11in] max-w-full bg-white p-8 shadow-sm ring-1 ring-slate-200"
        }`}
      >
        <div className={`flex flex-col ${digital ? "gap-3 print:gap-0" : ""}`}>{children}</div>
      </section>
    )
  }

  return (
    <section className="report-page mx-auto box-border h-[8.5in] w-[11in] max-w-full overflow-hidden bg-white p-8 shadow-sm ring-1 ring-slate-200 print:max-w-none print:shadow-none print:ring-0">
      <div ref={frameRef} className="h-full overflow-hidden">
        <div ref={innerRef} className="flex flex-col">
          {children}
        </div>
      </div>
    </section>
  )
}

function SpaceScoreCard({
  space,
  categories,
  tip,
}: {
  space: ScoreNode
  categories: string[]
  tip?: string
}) {
  const palette = useReportPalette()
  const tree = spaceCategoryTree(space)
  const categoryAlts = categories.flatMap((category) => {
    const node = tree.find((item) => item.label === category)
    const score = node?.score ?? spaceTypeCategoryScore(space, category)
    const subs = (node?.children ?? []).filter((sub) => !isHiddenReportLabel(sub.label))
    if (score == null && !subs.length) return []
    return [
      {
        label: category,
        score,
      },
      ...subs.map((sub) => ({ label: reportDisplayLabel(sub.label), score: sub.score })),
    ]
  })
  const spaceAlt = reportScoreListAlt(`${space.label} category scores`, [
    { label: "Total", score: space.score },
    ...categoryAlts,
  ])
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 print:rounded-xl print:p-3">
      <details className="group space-score-card" open>
        <summary
          className="flex cursor-pointer list-none items-start justify-between gap-3 marker:content-none [-webkit-tap-highlight-color:transparent] [&::-webkit-details-marker]:hidden"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("button")) event.preventDefault()
          }}
        >
          <ReportTip text={tip ?? spaceTypeTip(space.label)} label={`${space.label} category chart`}>
            <h5 className="min-w-0 text-[15px] font-semibold leading-snug text-slate-900 print:truncate print:text-sm">{space.label}</h5>
          </ReportTip>
          <div className="flex shrink-0 items-center gap-1.5">
            <ScoreChip
              score={space.score}
              className="rounded-lg px-2 py-1 text-sm font-bold tabular-nums"
            />
            <ChevronDown
              size={16}
              aria-hidden
              className="text-slate-400 transition-transform group-open:rotate-180 print:hidden"
            />
          </div>
        </summary>
      <div className="mt-3 space-y-3" role="img" aria-label={spaceAlt}>
        {categories.map((category) => {
          const node = tree.find((item) => item.label === category)
          const score = node?.score ?? spaceTypeCategoryScore(space, category)
          const subs = (node?.children ?? []).filter((sub) => !isHiddenReportLabel(sub.label))
          if (score == null && !subs.length) return null
          return (
            <div key={category}>
              <div className="grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-2">
                <div>
                  <TermTip label={category} compact>
                    <p className="text-[13px] font-medium text-slate-700 print:text-[11px]">{category}</p>
                  </TermTip>
                  <ScoreFillBar score={score} className="mt-1 h-2.5 print:h-2" />
                </div>
                <ScoreText score={score} className="text-right text-[13px] font-semibold tabular-nums print:text-[11px]" />
              </div>
              {subs.length ? (
                <>
                  <div className="mt-2 flex flex-col gap-1.5 pl-3 print:hidden">
                    {subs.map((sub) => (
                      <div key={sub.id} className="grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-2">
                        <div>
                          <TermTip label={sub.label} compact>
                            <p className="text-[12px] leading-snug text-slate-600">{reportDisplayLabel(sub.label)}</p>
                          </TermTip>
                          <ScoreFillBar score={sub.score} className="mt-1 h-2" />
                        </div>
                        <ScoreText
                          score={sub.score}
                          className="text-right text-[12px] font-semibold tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-1.5 hidden flex-row flex-wrap gap-1 print:flex">
                    {subs.map((sub) => {
                      const colors = scoreBandColors(sub.score, palette)
                      return (
                        <span
                          key={sub.id}
                          className="rounded-md px-1.5 py-0.5 text-[10px] leading-tight"
                          style={{ backgroundColor: colors.bg, color: colors.fg }}
                        >
                          {reportDisplayLabel(sub.label)} {scoreNumber(sub.score)}
                        </span>
                      )
                    })}
                  </div>
                </>
              ) : null}
            </div>
          )
        })}
      </div>
      </details>
    </article>
  )
}

function SpaceScoreCards({
  spaces,
  categories,
  tip,
  collapsible = false,
  stacked = false,
}: {
  spaces: Array<{ space: ScoreNode }>
  categories: string[]
  tip?: string
  collapsible?: boolean
  stacked?: boolean
}) {
  const grid = (
    <div
      className={`grid min-w-0 gap-3 print:grid-cols-2 ${stacked ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}
      role="list"
      aria-label="Space type charts"
    >
      {spaces.map((row) => (
        <div key={`${row.space.id}-detail`} className="min-w-0" role="listitem">
          <SpaceScoreCard space={row.space} categories={categories} tip={tip} />
        </div>
      ))}
    </div>
  )
  if (!collapsible) return <div className={stacked ? "" : "mt-4 print:mt-4"}>{grid}</div>
  return (
    <details className="group mt-4 rounded-2xl bg-slate-50/90 ring-1 ring-slate-200/80 open:bg-slate-50 print:mt-4 print:contents print:ring-0" open>
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-slate-800 marker:content-none [-webkit-tap-highlight-color:transparent] print:hidden [&::-webkit-details-marker]:hidden"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button")) event.preventDefault()
        }}
      >
        <ReportTip text={PUBLIC_REPORT_TIPS.detailedScores} label="detailed space scores">
          Detailed space scores
        </ReportTip>
        <ChevronDown size={16} aria-hidden className="text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-3 pb-3 print:p-0">{grid}</div>
    </details>
  )
}

export function CampusReport({
  card,
  fleet,
  school,
  schoolLevel,
  axisOrder,
  spaceTypeRows = [],
  meeting = false,
  publicView = false,
  renderSectionNotes,
}: {
  card: SchoolScorecard
  fleet: SchoolScorecard[]
  school: SchoolIndexEntry
  schoolLevel: SchoolLevel
  axisOrder: string[]
  spaceTypeRows?: Array<{ focusArea: string; spaceType: string }>
  meeting?: boolean
  publicView?: boolean
  renderSectionNotes?: (sectionKey: string, sectionLabel: string) => ReactNode
}) {
  const averageLabel = levelAverageLabel(schoolLevel)
  const average = averageScorecard(fleet, averageLabel, schoolLevel)
  const name = displaySchoolName(card.schoolName)
  const focuses = orderedFocusAreas(card, axisOrder)
  const categories = scoringCategories(card)
  const totalPages = 2 + focuses.length
  const prepared = formatPreparedDate()
  const scoresAsOf = formatPreparedDate(school.exportedAt)
  const palette = REPORT_PALETTES.good
  const expectedSpaces = useMemo(() => expectedSpacesFromRows(spaceTypeRows), [spaceTypeRows])
  const overviewObservations = campusObservationSlots(card, fleet, schoolLevel, expectedSpaces)
  const unconstrained = meeting || publicView
  const digital = publicView
  const defaultLayout: SpaceLayout = publicView ? "digital" : "table"
  const [spaceLayout, setSpaceLayout] = useState<SpaceLayout>(defaultLayout)
  const tableLayout = spaceLayout === "table"
  const layoutStorageKey = spaceLayoutStorageKey(publicView)
  const tips = PUBLIC_REPORT_TIPS
  const esaAlt = `Overall educational suitability score ${scoreNumber(card.existingOnly)}${
    scoreBandLabel(card.existingOnly) ? `, ${scoreBandLabel(card.existingOnly)} band` : ""
  }.`

  useEffect(() => {
    const stored = readStoredSpaceLayout(layoutStorageKey, defaultLayout)
    if (publicView && isNarrowReportScreen()) {
      setSpaceLayout("digital")
      return
    }
    setSpaceLayout(stored)
  }, [defaultLayout, layoutStorageKey, publicView])

  useEffect(() => {
    window.addEventListener("beforeprint", openDigitalSectionsForPrint)
    return () => window.removeEventListener("beforeprint", openDigitalSectionsForPrint)
  }, [])

  return (
    <ReportPaletteContext.Provider value={palette}>
    <ReportFitProvider>
    <div className={`report-print-root min-w-0 max-w-full print:space-y-0 ${digital ? "report-digital space-y-4 sm:space-y-5" : "space-y-3"}`}>
      <div
        className={`print:hidden ${
          digital
            ? "flex flex-col gap-2 pb-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
            : "flex flex-wrap items-center justify-between gap-2"
        }`}
      >
        <ReportTip text={tips.tableLayout} label="report layout">
          <SpaceLayoutToggle
            value={spaceLayout}
            digital={digital}
            onChange={(next) => {
              setSpaceLayout(next)
              try {
                window.localStorage.setItem(layoutStorageKey, next)
              } catch {
                /* ignore */
              }
            }}
          />
        </ReportTip>
        <button
          type="button"
          onClick={() => {
            openDigitalSectionsForPrint()
            window.print()
          }}
          aria-label="Print or save this report as a PDF"
          className={
            digital
              ? "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243A76] sm:w-auto"
              : "inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243A76]"
          }
        >
          <Printer size={16} aria-hidden />
          Print / save PDF
        </button>
      </div>

      <ReportPage unconstrained={unconstrained} digital={digital}>
        <div className={`overflow-hidden ${digital ? "rounded-3xl" : "rounded-2xl"}`}>
          <div className={`items-center bg-white px-6 py-2.5 ${digital ? "hidden print:flex" : "flex"}`}>
            <AisdLogo className="h-10 w-auto" />
          </div>
          <div className={`h-1 ${digital ? "hidden print:block" : ""}`} style={{ backgroundColor: palette.accent }} />
          <div className="px-5 py-5 text-white sm:px-6 print:px-6 print:py-3.5" style={{ backgroundColor: palette.navy }}>
            <p className={`font-semibold uppercase ${digital ? "text-[11px] tracking-[0.12em]" : "text-[11px] tracking-[0.18em]"}`} style={{ color: palette.blue }}>
              Educational Suitability Assessment Report
            </p>
            <div className="mt-3 flex items-start justify-between gap-4 print:mt-2">
              <div className="min-w-0">
                {publicView ? (
                  <h1 className="text-[1.65rem] font-semibold leading-tight tracking-tight sm:text-3xl print:text-3xl">{name}</h1>
                ) : (
                  <h2 className="text-3xl font-semibold tracking-tight">{name}</h2>
                )}
                <p className={`mt-1 text-sm ${digital ? "print:block" : ""}`} style={{ color: hexToRgba("#ffffff", 0.78) }}>
                  [Address]
                </p>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: hexToRgba("#ffffff", 0.62) }}>
                  <ReportTip text={tips.snapshotDate} label="report dates" tone="onDark">
                    <span>
                      {publicView
                        ? `Snapshot ${scoresAsOf || prepared} · Prepared ${prepared}`
                        : `Scores include QA edits · Snapshot ${scoresAsOf || prepared} · Prepared ${prepared} · Perkins Eastman · AISD ESA`}
                    </span>
                  </ReportTip>
                </p>
              </div>
              <div
                className="flex h-[4.5rem] w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-full bg-white shadow-inner sm:h-20 sm:w-20 print:h-20 print:w-20"
                role="img"
                aria-label={esaAlt}
              >
                <ReportTip text={tips.esaScore} label="educational suitability score">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">ESA</p>
                </ReportTip>
                <ScoreText score={card.existingOnly} className="text-[1.75rem] font-bold leading-none tabular-nums sm:text-3xl print:text-3xl" />
              </div>
            </div>
          </div>
        </div>

        <DigitalSection digital={digital} title="Campus snapshot" tip={tips.esaExplainer}>
          <div
            className={`grid gap-4 print:mt-3 print:grid-cols-[minmax(13.5rem,15.5rem)_minmax(0,1fr)] print:gap-3 ${
              digital
                ? "grid-cols-1"
                : "mt-3 grid-cols-[minmax(13.5rem,15.5rem)_minmax(0,1fr)]"
            }`}
          >
            <div className="rounded-2xl bg-slate-50 px-4 py-4 ring-1 ring-slate-200 print:py-3">
              <ReportTip text={tips.esaScore} label="educational suitability score">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Educational Suitability</p>
              </ReportTip>
              <ScoreText
                score={card.existingOnly}
                className="mt-2 block text-4xl font-bold tabular-nums print:text-4xl"
              />
              <p className="sr-only">{esaAlt}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600 print:text-[11px] print:leading-snug print:text-slate-500">
                ESA measures how well campus spaces support teaching and learning. It scores the existing campus from the on-site walk.
              </p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 print:text-[11px] print:leading-snug print:text-slate-500">
                This score is paired with FCI and Space Sufficiency to create a comprehensive view of the building&apos;s needs.
              </p>
            </div>
            <Observations
              storageKey={`${card.schoolId}:overview`}
              preset={overviewObservations}
              readOnly={publicView}
              tip={tips.observations}
              digital={digital}
            />
          </div>
        </DigitalSection>
        {publicView ? null : renderSectionNotes?.(OVERVIEW_SECTION_KEY, "Campus overview")}

        <DigitalSection digital={digital} title="Focus areas at a glance" tip={tips.focusGlance}>
          <div className={digital ? "print:mt-4" : "mt-4"}>
            <div className={`mb-2 flex-wrap items-end justify-between gap-2 ${digital ? "hidden print:flex" : "flex"}`}>
              <ReportTip text={tips.focusGlance} label="focus areas at a glance">
                <h4 className="text-sm font-semibold text-slate-900">ESA focus areas at a glance</h4>
              </ReportTip>
              <AverageTickLegend tip={tips.gradeTypeAverage} />
            </div>
            <div className={`mb-4 print:hidden ${digital ? "" : "hidden"}`}>
              <AverageTickLegend tip={tips.gradeTypeAverage} />
            </div>
            <div className="space-y-3 print:space-y-2" role="list" aria-label="ESA focus areas at a glance">
              {focuses.map((area) => (
                <div key={area.id} role="listitem">
                  {digital ? (
                    <a
                      href={`#focus-${area.id}`}
                      className="block rounded-2xl -mx-1 px-1 py-1 text-inherit no-underline hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243A76] print:contents"
                    >
                      <ReportBar
                        label={shortFocus(area.label)}
                        score={area.score}
                        average={average.focusAreas.find((item) => item.label === area.label)?.score}
                      />
                    </a>
                  ) : (
                    <ReportBar
                      label={shortFocus(area.label)}
                      score={area.score}
                      average={average.focusAreas.find((item) => item.label === area.label)?.score}
                      tip={focusAreaTip(area.label)}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </DigitalSection>
        <ReportFooter page={1} total={totalPages} schoolName={name} digital={digital} />
      </ReportPage>

      <ReportPage unconstrained={unconstrained} digital={digital}>
        <div className={`items-start justify-between gap-3 ${digital ? "hidden print:flex" : "flex"}`}>
          <div className="flex min-w-0 items-start gap-3">
            <AisdLogo className="h-10 w-auto" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: palette.navy }}>
                Educational Suitability Assessment
              </p>
              <h3 className="text-xl font-semibold text-slate-900">{name}</h3>
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-500">ESA OVERVIEW · Campus {card.campusId.replace(/-PILOT-\d+$/i, "")}</p>
        </div>
        <div
          className={`grid min-h-0 flex-1 items-stretch gap-3 print:mt-4 print:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] print:gap-5 ${
            digital ? "grid-cols-1" : "mt-4 grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]"
          }`}
        >
          <DigitalSection digital={digital} title="Campus vs grade-type average" tip={tips.campusVsAverage}>
            <div className="flex min-h-0 flex-col">
              <div className={digital ? "hidden print:block" : ""}>
                <ReportTip text={tips.campusVsAverage} label="campus versus grade-type average">
                  <h4 className="text-sm font-semibold text-slate-900">Campus vs grade-type average</h4>
                </ReportTip>
              </div>
              {digital ? <FocusCompareStack focuses={focuses} averageFocuses={average.focusAreas} /> : null}
              <div className={digital ? "hidden print:block" : ""}>
                <table className="mt-2 w-full table-fixed border-collapse text-[13px]">
                  <caption className={SR_ONLY}>
                    {campusVsAverageCaption(
                      focuses.map((area) => ({
                        label: area.label,
                        campus: area.score,
                        average: average.focusAreas.find((item) => item.label === area.label)?.score,
                      })),
                    )}
                  </caption>
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                      <th scope="col" className="w-[58%] border border-slate-200 px-2 py-1.5 text-left font-semibold">Focus area</th>
                      <th scope="col" className="border border-slate-200 px-2 py-1.5 text-center font-semibold">Campus</th>
                      <th scope="col" className="border border-slate-200 px-2 py-1.5 text-center font-semibold">
                        <ReportTip text={PUBLIC_REPORT_TIPS.gradeTypeAverage} label="grade-type average" compact>
                          <abbr title="Grade-type average">Avg</abbr>
                        </ReportTip>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {focuses.map((area) => (
                      <tr key={area.id}>
                        <th scope="row" className="border border-slate-200 px-2 py-1.5 text-left font-normal leading-snug text-slate-800">{area.label}</th>
                        <ScoreCell score={area.score} strong />
                        <td className="border border-slate-200 px-2 py-1.5 text-center tabular-nums text-slate-500">
                          {scoreNumber(average.focusAreas.find((item) => item.label === area.label)?.score)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3">
                <ScoreLegend tip={tips.scoreLegend} />
              </div>
            </div>
          </DigitalSection>
          <DigitalSection digital={digital} title="Campus-wide categories" tip={tips.campusWideCategories}>
            <div className="min-w-0">
              <div className={`mb-2 flex-wrap items-end justify-between gap-2 ${digital ? "hidden print:flex" : "flex"}`}>
                <ReportTip text={tips.campusWideCategories} label="campus-wide categories">
                  <h4 className="text-sm font-semibold text-slate-900">Campus-wide categories</h4>
                </ReportTip>
                <AverageTickLegend tip={tips.gradeTypeAverage} />
              </div>
              {digital ? (
                <div className="mb-4 print:hidden">
                  <AverageTickLegend tip={tips.gradeTypeAverage} />
                </div>
              ) : null}
              <div
                className={`grid min-w-0 gap-3 print:grid-cols-2 print:gap-2.5 ${digital ? "grid-cols-1" : "grid-cols-2"}`}
                role="list"
                aria-label="Campus-wide category charts"
              >
                {card.categories
                  .filter((node) => !isHiddenReportLabel(node.label))
                  .sort((a, b) => categories.indexOf(a.label) - categories.indexOf(b.label))
                  .map((node) => (
                    <div key={node.id} className="min-w-0" role="listitem">
                      <CategoryBreakdownCard
                        category={node}
                        average={average.categories.find((item) => item.label === node.label)?.score}
                      />
                    </div>
                  ))}
              </div>
            </div>
          </DigitalSection>
        </div>
        <ReportFooter page={2} total={totalPages} schoolName={name} digital={digital} />
      </ReportPage>

      {digital ? (
        <div className="print:hidden px-1 pt-2 pb-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Scoring focus areas</p>
          <div className="mt-2 h-px bg-slate-300" />
        </div>
      ) : null}

      <div className={digital ? "space-y-8 print:contents" : ""}>
      {focuses.map((focus, index) => {
        const spaceRows = focusSpaceTableRows(focus, card, fleet, expectedSpaces)
        const scoredSpaces = spaceRows.filter((row) => !row.missing && row.space)
        const hasMissingSpaces = spaceRows.some((row) => row.missing)
        return (
          <ReportPage key={focus.id} unconstrained={unconstrained} digital={digital}>
            <DigitalFocusBlock
              digital={digital}
              index={index + 1}
              total={focuses.length}
              title={focus.label}
              score={focus.score}
              focusId={focus.id}
            >
            <div className={`items-start justify-between gap-3 ${digital ? "hidden print:flex" : "flex"}`}>
              <div className="flex min-w-0 items-start gap-3">
                <AisdLogo className="h-10 w-auto" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: palette.navy }}>
                    Scoring focus area
                  </p>
                  <h3 className="text-xl font-semibold text-slate-900">{focus.label}</h3>
                </div>
              </div>
              <div className="text-right">
                <ReportTip text={tips.focusScore} label={`${focus.label} focus score`}>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Focus score</p>
                </ReportTip>
                <ScoreText score={focus.score} className="text-4xl font-bold tabular-nums" />
                <p className="sr-only">
                  {focus.label} focus score {scoreNumber(focus.score)}
                  {scoreBandLabel(focus.score) ? `, ${scoreBandLabel(focus.score)} band` : ""}
                </p>
              </div>
            </div>

            <DigitalSection digital={digital} title="Observations" heading="h3" tip={tips.observations}>
              <div className={digital ? "print:mt-5" : "mt-5"}>
                <Observations
                  storageKey={`${card.schoolId}:${focus.label}`}
                  preset={focusObservationSlots(focus, card, fleet, schoolLevel, expectedSpaces)}
                  readOnly={publicView}
                  tip={tips.observations}
                  digital={digital}
                />
                {publicView ? null : renderSectionNotes?.(focus.label, focus.label)}
              </div>
            </DigitalSection>

            <DigitalSection digital={digital} title="Space types" heading="h3" tip={tips.spaceTypeTable}>
              <div className={digital ? "print:mt-5" : "mt-5"}>
                <div className={`mb-2 flex-wrap items-end justify-between gap-2 ${digital && !tableLayout ? "hidden print:flex" : "flex"}`}>
                  <ReportTip text={tips.spaceTypeTable} label={`${focus.label} space types`}>
                    <h4 className="text-sm font-semibold text-slate-900">Space types</h4>
                  </ReportTip>
                  <ScoreLegend tip={tips.scoreLegend} />
                </div>
                {digital && !tableLayout ? (
                  <div className="mb-4 print:hidden">
                    <ScoreLegend tip={tips.scoreLegend} />
                  </div>
                ) : null}
                {tableLayout ? null : <div className="print:hidden"><SpaceTypeStack rows={spaceRows} categories={categories} /></div>}
                <div className={`${tableLayout ? "" : "hidden print:block"} min-w-0 max-w-full overflow-x-auto`}>
                  <table className="w-full min-w-[36rem] table-fixed border-collapse text-[12px] print:min-w-0">
                    <caption className={SR_ONLY}>
                      {spaceTypeTableCaption(
                        focus.label,
                        spaceRows.map((row) => ({
                          label: row.label,
                          missing: row.missing,
                          total: row.space?.score,
                        })),
                      )}
                    </caption>
                    <thead>
                      <tr className="bg-slate-50 text-[10px] text-slate-500">
                        <th
                          scope="col"
                          className="w-[22%] border border-slate-200 px-2 py-1.5 text-left font-semibold uppercase tracking-wide"
                        >
                          <ReportTip text={tips.spaceTypeTable} label="space types" compact>
                            Space type
                          </ReportTip>
                        </th>
                        {categories.map((category) => (
                          <th
                            key={category}
                            scope="col"
                            className="border border-slate-200 px-1.5 py-1.5 text-center font-semibold leading-tight"
                          >
                            <TermTip label={category} compact>
                              {category}
                            </TermTip>
                          </th>
                        ))}
                        <th scope="col" className="border border-slate-200 px-1.5 py-1.5 text-center font-semibold">
                          <ReportTip text={tips.spaceTypeChart} label="space type total" compact>
                            Total
                          </ReportTip>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {spaceRows.map((row) => (
                        <tr key={row.space?.id ?? `missing:${row.label}`}>
                          <th
                            scope="row"
                            className={`border border-slate-200 px-2 py-1.5 text-left font-normal ${
                              row.missing ? "italic text-slate-400" : "text-slate-800"
                            }`}
                          >
                            {row.label}
                          </th>
                          {categories.map((category) => (
                            <ScoreCell
                              key={category}
                              blank={row.missing}
                              score={row.space ? spaceTypeCategoryScore(row.space, category) : null}
                            />
                          ))}
                          <ScoreCell blank={row.missing} score={row.space?.score} strong />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {hasMissingSpaces ? (
                  <ReportTip text={tips.missingSpaces} label="missing space types">
                    <p className="mt-3 text-sm leading-relaxed text-slate-500 print:mt-2 print:text-[11px] print:leading-snug">
                      Missing space types are accounted for in the Space Sufficiency calculation.
                    </p>
                  </ReportTip>
                ) : null}
                {tableLayout ? (
                  <div className="print:hidden">
                    <SpaceScoreCards
                      spaces={scoredSpaces.map((row) => ({ space: row.space! }))}
                      categories={categories}
                      tip={tips.spaceTypeChart}
                      collapsible
                    />
                  </div>
                ) : null}
              </div>
            </DigitalSection>

            <DigitalSection digital={digital && !tableLayout} title="Charts" heading="h3" tip={tips.detailedScores}>
              <div className={tableLayout ? "hidden print:block" : ""}>
                <SpaceScoreCards
                  spaces={scoredSpaces.map((row) => ({ space: row.space! }))}
                  categories={categories}
                  tip={tips.spaceTypeChart}
                  stacked={digital && !tableLayout}
                  collapsible={!digital}
                />
              </div>
            </DigitalSection>
            <ReportFooter page={3 + index} total={totalPages} schoolName={name} digital={digital} />
            </DigitalFocusBlock>
          </ReportPage>
        )
      })}
      </div>
    </div>
    </ReportFitProvider>
    </ReportPaletteContext.Provider>
  )
}
