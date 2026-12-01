import type { Metadata } from "next"
import { PrincipalMeetingApp } from "@/components/principal-meeting-app"
import schoolIndex from "@/data/school-index.json"
import { isQaTestSchool } from "@/lib/school-catalog"
import type { SchoolIndexEntry } from "@/lib/types"

export const metadata: Metadata = {
  title: "Principal meetings · AISD ESA",
  description: "Campus ESA report with notes and concern flags for principal conversations",
}

export default function PrincipalPage() {
  const schoolOptions = (schoolIndex as SchoolIndexEntry[]).filter((school) => !isQaTestSchool(school))
  return <PrincipalMeetingApp schoolOptions={schoolOptions} />
}
