import type { Metadata } from "next"
import { PublicReportApp } from "@/components/public-report-app"
import schoolIndex from "@/data/school-index.json"
import { isQaTestSchool } from "@/lib/school-catalog"
import type { SchoolIndexEntry } from "@/lib/types"

type PageProps = { params: Promise<{ schoolId: string }> }

function schoolOptions(): SchoolIndexEntry[] {
  return (schoolIndex as SchoolIndexEntry[]).filter((school) => !isQaTestSchool(school))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { schoolId } = await params
  const decoded = decodeURIComponent(schoolId)
  const school = schoolOptions().find((item) => item.schoolId === decoded)
  return {
    title: school
      ? `${school.schoolName} · Educational Suitability Assessment · Austin ISD`
      : "Educational Suitability Assessment · Austin ISD",
    description: school
      ? `Public Educational Suitability Assessment report for ${school.schoolName}`
      : "Public campus Educational Suitability Assessment report for Austin Independent School District",
  }
}

export default async function PublicReportSchoolPage({ params }: PageProps) {
  const { schoolId } = await params
  return <PublicReportApp schoolOptions={schoolOptions()} schoolId={decodeURIComponent(schoolId)} />
}
