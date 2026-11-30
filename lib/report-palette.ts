import { scoreBandId, type ScoreBandId } from "@aisd/shared"

export const AISD_NAVY = "#243A76"
export const AISD_BLUE = "#557DBF"
export const AISD_GREEN = "#57A545"

/** Near-black navy for text on lighter green / blue fills. */
const SCORE_TEXT_DARK = "#0F172A"
const SCORE_TEXT_LIGHT = "#ffffff"

export type ReportPaletteId = "good"

export interface ReportPalette {
  id: ReportPaletteId
  label: string
  navy: string
  blue: string
  accent: string
}

export const REPORT_PALETTES: Record<ReportPaletteId, ReportPalette> = {
  good: {
    id: "good",
    label: "Option 1",
    navy: AISD_NAVY,
    blue: AISD_BLUE,
    accent: AISD_GREEN,
  },
}

function parseHex(hex: string): [number, number, number] {
  const value = hex.replace("#", "").trim()
  const full = value.length === 3 ? value.split("").map((char) => char + char).join("") : value
  const int = Number.parseInt(full, 16)
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
}

function channelLuminance(channel: number): number {
  const value = channel / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex)
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

/** Dark text on green / light blue fills; white on navy and other dark bands. */
export function contrastText(background: string): string {
  return relativeLuminance(background) >= 0.18 ? SCORE_TEXT_DARK : SCORE_TEXT_LIGHT
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function mixHex(hex: string, other: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount))
  const [r1, g1, b1] = parseHex(hex)
  const [r2, g2, b2] = parseHex(other)
  const hexPart = (value: number) => Math.round(value).toString(16).padStart(2, "0")
  return `#${hexPart(r1 + (r2 - r1) * t)}${hexPart(g1 + (g2 - g1) * t)}${hexPart(b1 + (b2 - b1) * t)}`
}

export function tintHex(hex: string, amount = 0.82): string {
  return mixHex(hex, "#ffffff", amount)
}

const PALETTE_BAND: Record<ScoreBandId, (palette: ReportPalette) => string> = {
  excellent: (palette) => palette.accent,
  good: (palette) => mixHex(palette.accent, palette.blue, 0.28),
  fair: (palette) => palette.blue,
  poor: (palette) => mixHex(palette.blue, palette.navy, 0.42),
  critical: (palette) => palette.navy,
}

/** Solid color for the score band in the report palette. */
export function scoreBandHex(score: number | null | undefined, palette: ReportPalette): string {
  const band = scoreBandId(score)
  if (!band) return "#94a3b8"
  return PALETTE_BAND[band](palette)
}

export function scoreBandColors(
  score: number | null | undefined,
  palette: ReportPalette,
): { fill: string; bg: string; fg: string } {
  if (score == null || Number.isNaN(score)) {
    return { fill: "#94a3b8", bg: "#f8fafc", fg: "#94a3b8" }
  }
  const fill = scoreBandHex(score, palette)
  return {
    fill,
    bg: fill,
    fg: contrastText(fill),
  }
}
