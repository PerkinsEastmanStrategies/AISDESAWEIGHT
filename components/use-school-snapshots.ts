"use client"

import { useEffect, useRef, useState } from "react"
import type { QaEditRecord } from "@/lib/qa-edits"
import { fetchQaEditsForSchools } from "@/lib/qa-live"
import { fetchSchoolSnapshot } from "@/lib/school-catalog"
import type { SchoolSnapshot } from "@/lib/types"

const SNAPSHOT_CONCURRENCY = 4

export function useSchoolSnapshots(requestKey: string, epoch: number, priorityId = "") {
  "use no memo"
  const [snapshots, setSnapshots] = useState<Record<string, SchoolSnapshot>>({})
  const [loadError, setLoadError] = useState<string | null>(null)
  const snapshotsRef = useRef(snapshots)
  snapshotsRef.current = snapshots

  useEffect(() => {
    if (epoch === 0) return
    setSnapshots({})
    snapshotsRef.current = {}
  }, [epoch])

  useEffect(() => {
    const ids = requestKey ? requestKey.split("|").filter(Boolean) : []
    let cancelled = false

    function store(id: string, snapshot: SchoolSnapshot) {
      setSnapshots((current) => {
        if (current[id] === snapshot) return current
        const next = { ...current, [id]: snapshot }
        snapshotsRef.current = next
        return next
      })
    }

    async function loadOne(id: string) {
      const snapshot = await fetchSchoolSnapshot(id)
      if (!cancelled) store(id, snapshot)
    }

    async function loadPool(poolIds: string[]) {
      const queue = [...poolIds]
      async function worker() {
        while (queue.length && !cancelled) {
          const id = queue.shift()
          if (!id) return
          try {
            await loadOne(id)
          } catch (error) {
            if (cancelled) return
            if (id === priorityId || poolIds.length === 1) {
              setLoadError(error instanceof Error ? error.message : "Could not load school data")
            }
          }
        }
      }
      const workers = Math.min(SNAPSHOT_CONCURRENCY, queue.length)
      await Promise.all(Array.from({ length: workers }, () => worker()))
    }

    async function load() {
      const missing = ids.filter((id) => !snapshotsRef.current[id])
      if (!missing.length) return
      setLoadError(null)
      const priority = priorityId && missing.includes(priorityId) ? [priorityId] : []
      const rest = missing.filter((id) => id !== priorityId)
      if (priority.length) await loadPool(priority)
      if (!cancelled && rest.length) await loadPool(rest)
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [requestKey, epoch, priorityId])

  return { snapshots, loadError, setLoadError }
}

export function useQaEdits(requestKey: string, epoch: number) {
  const [edits, setEdits] = useState<QaEditRecord[]>([])
  const [ready, setReady] = useState(!requestKey)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const ids = requestKey ? requestKey.split("|").filter(Boolean) : []
    if (!ids.length) {
      setEdits([])
      setReady(true)
      setError(null)
      return
    }
    let cancelled = false
    setReady(false)
    setError(null)
    fetchQaEditsForSchools(ids)
      .then((rows) => {
        if (cancelled) return
        setEdits(rows)
        setReady(true)
      })
      .catch((caught) => {
        if (cancelled) return
        setEdits([])
        setReady(false)
        setError(caught instanceof Error ? caught.message : "Could not load QA edits")
      })
    return () => {
      cancelled = true
    }
  }, [requestKey, epoch])

  return { qaEdits: edits, qaEditsReady: ready, qaEditsError: error }
}
