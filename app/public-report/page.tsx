import type { Metadata } from "next"
import { PublicReportApp } from "@/components/public-report-app"
import schoolIndex from "@/data/school-index.json"
import { isQaTestSchool } from "@/lib/school-catalog"
import type { SchoolIndexEntry } from "@/lib/types"

export const metadata: Metadata = {
  title: "Educational Suitability Assessment · Austin ISD",
  description: "Public campus Educational Suitability Assessment report for Austin Independent School District",
}

export default function PublicReportPage() {
  const schoolOptions = (schoolIndex as SchoolIndexEntry[]).filter((school) => !isQaTestSchool(school))
  return <PublicReportApp schoolOptions={schoolOptions} />
}
