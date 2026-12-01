"use client"

import { useEffect, useMemo, useState } from "react"
import { useQaEdits, useSchoolSnapshots } from "@/components/use-school-snapshots"
import { prepareReportSnapshot } from "@/lib/campus-report-data"
import {
  loadDiscardedRooms,
  mergeDiscardedRooms,
  type DiscardedRoom,
} from "@/lib/qa-discard"
import { fetchQaDiscards } from "@/lib/qa-live"
import { optionLevel } from "@/lib/school-catalog"
import { scoreSchool } from "@/lib/scoring"
import { createWeightResolver, EMPTY_OVERRIDES, filterWeightsForLevel } from "@/lib/weights"
import type { SchoolIndexEntry, SchoolScorecard, WeightFile } from "@/lib/types"

export function useCampusReportScorecard({
  schoolId,
  catalog,
}: {
  schoolId: string
  catalog: SchoolIndexEntry[]
}) {
  const school = catalog.find((item) => item.schoolId === schoolId) ?? null
  const schoolLevel = school ? optionLevel(school) : catalog.find((item) => item.schoolId === schoolId)?.schoolLevel ?? "ES"
  const levelOptions = useMemo(
    () => catalog.filter((item) => optionLevel(item) === (school ? optionLevel(school) : schoolLevel)),
    [catalog, school, schoolLevel],
  )
  const [weightFile, setWeightFile] = useState<WeightFile | null>(null)
  const [discardedRooms, setDiscardedRooms] = useState<DiscardedRoom[]>([])
  const [weightsError, setWeightsError] = useState<string | null>(null)
  const [discardError, setDiscardError] = useState<string | null>(null)

  useEffect(() => {
    setDiscardedRooms(loadDiscardedRooms())
    fetchQaDiscards()
      .then((remote) => {
        const merged = mergeDiscardedRooms([loadDiscardedRooms(), remote])
        setDiscardedRooms(merged)
      })
      .catch((error) => {
        setDiscardError(error instanceof Error ? error.message : "Could not load discarded rooms")
      })
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadWeights() {
      try {
        const response = await fetch("/weights/revised.json")
        if (!response.ok) throw new Error("Could not load revised weights")
        const file = (await response.json()) as WeightFile
        if (!cancelled) {
          setWeightFile(file)
          setWeightsError(null)
        }
      } catch (error) {
        if (!cancelled) setWeightsError(error instanceof Error ? error.message : "Could not load revised weights")
      }
    }
    void loadWeights()
    return () => {
      cancelled = true
    }
  }, [])

  const levelWeights = useMemo(
    () => (weightFile ? filterWeightsForLevel(weightFile, school ? optionLevel(school) : schoolLevel) : null),
    [weightFile, school, schoolLevel],
  )
  const resolver = useMemo(
    () => (levelWeights ? createWeightResolver(levelWeights, EMPTY_OVERRIDES) : null),
    [levelWeights],
  )
  const snapshotKey = schoolId ? levelOptions.map((item) => item.schoolId).join("|") : ""
  const { snapshots, loadError } = useSchoolSnapshots(snapshotKey, 1, schoolId)
  const { qaEdits: selectedEdits, qaEditsReady, qaEditsError } = useQaEdits(schoolId, 1)
  const { qaEdits: fleetEdits } = useQaEdits(snapshotKey, 1)
  const qaEdits = fleetEdits.length ? fleetEdits : selectedEdits
  const axisOrder = useMemo(
    () => [...new Set(levelWeights?.focusAreas.map((row) => row.focusArea) ?? [])],
    [levelWeights],
  )

  const fleet = useMemo(() => {
    if (!resolver || !levelWeights) return []
    return levelOptions
      .map((option) => {
        const snapshot = snapshots[option.schoolId]
        if (!snapshot) return null
        const named = { ...snapshot, schoolId: option.schoolId, schoolName: option.schoolName }
        return scoreSchool(prepareReportSnapshot(named, discardedRooms, qaEdits, levelWeights), resolver)
      })
      .filter((card): card is SchoolScorecard => Boolean(card))
  }, [resolver, levelWeights, qaEditsReady, levelOptions, snapshots, discardedRooms, qaEdits])

  const card = useMemo(() => {
    if (!schoolId || !resolver || !levelWeights || !qaEditsReady) return null
    const snapshot = snapshots[schoolId]
    if (!snapshot) return null
    const named = {
      ...snapshot,
      schoolId: school?.schoolId ?? snapshot.schoolId,
      schoolName: school?.schoolName ?? snapshot.schoolName,
    }
    return scoreSchool(prepareReportSnapshot(named, discardedRooms, qaEdits, levelWeights), resolver)
  }, [schoolId, school, resolver, levelWeights, qaEditsReady, snapshots, discardedRooms, qaEdits])

  const error = weightsError || loadError || qaEditsError || discardError
  const pending =
    Boolean(schoolId) &&
    !error &&
    (!levelWeights || !qaEditsReady || (schoolId ? !snapshots[schoolId] : levelOptions.some((item) => !snapshots[item.schoolId])))

  return {
    school,
    schoolLevel: school ? optionLevel(school) : schoolLevel,
    levelOptions,
    card,
    fleet,
    axisOrder,
    spaceTypeRows: levelWeights?.spaceTypes ?? [],
    pending,
    error,
  }
}
