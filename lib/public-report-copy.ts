export const PUBLIC_REPORT_TIPS = {
  esaScore:
    "Overall educational suitability of existing campus spaces from the on-site walk. 100 is a strong fit for teaching and learning; lower scores flag spaces that need investment.",
  esaExplainer:
    "ESA measures how well campus spaces support teaching and learning. AISD pairs it with Facility Condition Index (FCI) and Space Sufficiency for a full picture of building need.",
  observations:
    "Short highlights generated from this campus’s scores compared with other AISD schools of the same grade type. On the QA report you can click a line to edit it.",
  focusGlance:
    "Each bar is this campus’s score for a scoring focus area. The navy tick is the average for other AISD campuses of the same grade type.",
  gradeTypeAverage:
    "Mean score for other walked AISD campuses of the same grade type (elementary, middle, or high). It is unweighted across campuses.",
  scoreLegend:
    "Color shows the score band: Excellent 90+, Good 80–90, Fair 70–80, Poor 60–70, Critical below 60. The printed number is the score; color is a supplement.",
  campusVsAverage:
    "This campus versus the grade-type average for each scoring focus area. Use it to see which programs are ahead or behind peers.",
  campusWideCategories:
    "Category scores rolled up across the whole campus (for example Function or Occupant Experience), not a single room.",
  focusScore:
    "Combined educational suitability score for this scoring focus area, weighted from the space types assessed in that walk.",
  spaceTypeTable:
    "Scores by space type and scoring category. A dash means that category was not scored here. Missing space types are counted in Space Sufficiency, not this ESA total.",
  missingSpaces:
    "This campus does not have this space type. Missing types are accounted for in Space Sufficiency rather than lowering the ESA total.",
  spaceTypeChart:
    "Category breakdown for this space type. Bars fill to the score. Nested bars are the subcategories that roll up into that category.",
  snapshotDate:
    "Snapshot is the date of the walk data used for these scores. Prepared is when this report was generated.",
  tableLayout:
    "Table shows a category grid with collapsible detail cards. Digital uses a stacked list that fits phones. Print always uses the letter-page table.",
  detailedScores:
    "Open a card for category and subcategory bars. The number in the badge is the overall score for that space type.",
} as const

export type PublicReportTipId = keyof typeof PUBLIC_REPORT_TIPS

const REPORT_TERM_TIPS: Record<string, string> = {
  infrastructure:
    "Building systems that make the space usable: utilities, technology, flooring, and finishes.",
  amenities:
    "Furnishings and support features in the space: furniture, equipment, storage, and display.",
  "occupant experience":
    "How the space feels and how well it can be supervised: comfort, safety, aesthetics, and circulation.",
  function:
    "Whether the space can do its job: availability, size, layout, and connection to related spaces.",
  size: "Whether the space is large enough for the intended program.",
  "wrap around services":
    "Student and family support spaces such as clinic, counseling, and community resource rooms.",
  "utilities and technology":
    "Power, data, lighting controls, and other systems the program needs to operate.",
  "flooring and surface finishes":
    "Floors, walls, and other finishes and whether they suit the activity in the space.",
  "display and presentation":
    "Boards, screens, tack surface, and other ways work and information can be shown.",
  storage: "Whether the space has enough, and the right kind of, storage for the program.",
  "furniture and equipment":
    "Tables, chairs, fixtures, and equipment and whether they support the intended use.",
  aesthetics: "Visual quality of the space: materials, daylight, views, and overall appearance.",
  "occupant comfort":
    "Thermal comfort, acoustics, air, and other conditions that affect time spent in the space.",
  "safety and supervision":
    "Whether staff can see and supervise occupants, and whether the layout supports safe use.",
  supervision:
    "Whether staff can see and supervise occupants, and whether the layout supports safe use.",
  "layout and flexibility":
    "Whether the plan can be arranged for different group sizes and teaching styles.",
  "adjacency and access":
    "How the space connects to related rooms and whether people can get in and through it easily.",
  availability: "Whether this space type is present and open for the program that needs it.",
  "circulation and egress":
    "How people move through the space and whether paths out of the space are clear.",
}

function termKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function reportTermTip(label: string | null | undefined): string | undefined {
  const key = termKey(String(label ?? ""))
  if (!key) return undefined
  return REPORT_TERM_TIPS[key]
}

export function spaceTypeTip(label: string): string {
  return `How ${label} scored across ESA categories from the walk. Nested bars are the subcategories that roll into each category.`
}

export function focusAreaTip(label: string): string {
  return `${label} combines the space types assessed in this part of the walk into one educational suitability score.`
}
