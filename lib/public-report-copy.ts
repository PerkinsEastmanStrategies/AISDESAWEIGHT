export const PUBLIC_REPORT_TIPS = {
  esaScore:
    "Placeholder: Overall educational suitability of existing campus spaces, scored from the on-site assessment.",
  esaExplainer:
    "Placeholder: ESA measures how well campus spaces support teaching and learning. It is one of three measures used with FCI and Space Sufficiency.",
  observations:
    "Placeholder: Short highlights generated from this campus’s scores compared with other schools of the same grade type.",
  focusGlance:
    "Placeholder: Each bar is this campus’s score for a scoring focus area. The tick mark is the average for the same grade type.",
  gradeTypeAverage:
    "Placeholder: Mean score for other AISD campuses of the same grade type (elementary, middle, or high).",
  scoreLegend:
    "Placeholder: Color shows the score band. The printed number is the score; color is not the only indicator.",
  campusVsAverage:
    "Placeholder: Side-by-side comparison of this campus and the grade-type average for each scoring focus area.",
  campusWideCategories:
    "Placeholder: Campus-wide category scores (for example Function or Size) rolled up across spaces.",
  focusScore:
    "Placeholder: Combined educational suitability score for this scoring focus area.",
  spaceTypeTable:
    "Placeholder: Scores by space type and scoring category. Missing types are listed for Space Sufficiency, not this ESA total.",
  missingSpaces:
    "Placeholder: This campus does not have this space type. Missing types are counted in Space Sufficiency rather than ESA.",
  spaceTypeChart:
    "Placeholder: Category breakdown for one space type, with the same color bands as the rest of the report.",
  snapshotDate:
    "Placeholder: Date of the walk data used for these scores.",
} as const

export type PublicReportTipId = keyof typeof PUBLIC_REPORT_TIPS
