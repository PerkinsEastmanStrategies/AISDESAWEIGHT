export const OVERVIEW_SECTION_KEY = "overview"

export interface PrincipalNote {
  schoolId: string
  sectionKey: string
  body: string
  flagged: boolean
  author: string
  updatedAt: string | null
}

export function emptyPrincipalNote(schoolId: string, sectionKey: string): PrincipalNote {
  return {
    schoolId,
    sectionKey,
    body: "",
    flagged: false,
    author: "",
    updatedAt: null,
  }
}

export function principalSectionLabel(sectionKey: string): string {
  if (sectionKey === OVERVIEW_SECTION_KEY) return "Campus overview"
  return sectionKey
}

export function principalSectionAnchor(sectionKey: string): string {
  const slug = sectionKey
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return `principal-section-${slug || "overview"}`
}

export function notesBySection(notes: PrincipalNote[]): Record<string, PrincipalNote> {
  const byKey: Record<string, PrincipalNote> = {}
  for (const note of notes) byKey[note.sectionKey] = note
  return byKey
}
