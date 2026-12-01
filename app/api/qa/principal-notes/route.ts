import { NextResponse } from "next/server"
import { supabaseRestSelect, supabaseRestUpsert } from "@/lib/supabase-rest"
import { emptyPrincipalNote, type PrincipalNote } from "@/lib/qa-principal-notes"

export const runtime = "nodejs"

interface PrincipalNoteRow {
  school_id: string
  section_key: string
  body: string
  flagged: boolean
  author: string
  updated_at: string | null
}

function toRecord(row: PrincipalNoteRow): PrincipalNote {
  return {
    schoolId: row.school_id,
    sectionKey: row.section_key,
    body: row.body ?? "",
    flagged: Boolean(row.flagged),
    author: row.author?.trim() ?? "",
    updatedAt: row.updated_at,
  }
}

export async function GET(request: Request) {
  try {
    const schoolId = new URL(request.url).searchParams.get("schoolId")?.trim() ?? ""
    if (!schoolId) {
      return NextResponse.json({ error: "schoolId is required" }, { status: 400 })
    }
    const rows = await supabaseRestSelect<PrincipalNoteRow>(
      "esa_qa_principal_notes",
      `school_id=eq.${encodeURIComponent(schoolId)}&select=school_id,section_key,body,flagged,author,updated_at`,
    )
    return NextResponse.json({ notes: rows.map(toRecord) })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load principal notes"
    const status = message.includes("not configured") || message.includes("Add SUPABASE") ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<PrincipalNote>
    const schoolId = body.schoolId?.trim() ?? ""
    const sectionKey = body.sectionKey?.trim() ?? ""
    const author = body.author?.trim() ?? ""
    if (!schoolId || !sectionKey) {
      return NextResponse.json({ error: "schoolId and sectionKey are required" }, { status: 400 })
    }
    if (!author) {
      return NextResponse.json({ error: "Enter your name before saving notes." }, { status: 400 })
    }
    const updatedAt = new Date().toISOString()
    const [saved] = await supabaseRestUpsert<PrincipalNoteRow>(
      "esa_qa_principal_notes",
      [
        {
          school_id: schoolId,
          section_key: sectionKey,
          body: typeof body.body === "string" ? body.body : "",
          flagged: Boolean(body.flagged),
          author,
          updated_at: updatedAt,
        },
      ],
      "school_id,section_key",
    )
    return NextResponse.json({
      note: saved ? toRecord(saved) : { ...emptyPrincipalNote(schoolId, sectionKey), body: body.body ?? "", flagged: Boolean(body.flagged), author, updatedAt },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save principal notes"
    const status = message.includes("not configured") || message.includes("Add SUPABASE") ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
