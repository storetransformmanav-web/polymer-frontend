import { useCallback, useEffect, useRef, useState } from 'react'
import { toUserMessage } from '../lib/api/ApiError.ts'
import { csvFile, type ExportFileFormat } from '../lib/csv.ts'
import { downloadBlob } from '../lib/download.ts'
import { useNotify } from './useNotifications.ts'

/** Shaped like what `ExportStatus` shows. */
export interface CsvExportState {
  status: 'idle' | 'running' | 'done' | 'error'
  done: number
  total: number
  message: string
}

/** One export: where the text comes from and how the file is saved. */
export interface CsvExportJob {
  read: (signal: AbortSignal) => Promise<string>
  filename: () => string
  format: ExportFileFormat
  /** Turns the text into another kind of file (a workbook) instead of saving the CSV. */
  toFile?: (text: string) => Blob
  /** What was exported, for the message ("25 products", "all products"). */
  summary: string
}

/** An export whose file the server builds itself, name and all. */
export interface FileExportJob {
  download: (
    signal: AbortSignal,
  ) => Promise<{ blob: Blob; filename: string; summary: string }>
}

async function fromCsv(job: CsvExportJob, signal: AbortSignal) {
  const text = await job.read(signal)
  return {
    blob: () => job.toFile?.(text) ?? csvFile(text, job.format),
    filename: job.filename,
    summary: job.summary,
  }
}

async function fromServer(job: FileExportJob, signal: AbortSignal) {
  const file = await job.download(signal)
  return {
    blob: () => file.blob,
    filename: () => file.filename,
    summary: file.summary,
  }
}

const IDLE: CsvExportState = { status: 'idle', done: 0, total: 0, message: '' }

/**
 * Exporting through an endpoint that answers with a CSV: one request, the backend builds the
 * whole file, and the browser saves it. Cancelling (or leaving the page) aborts the request;
 * nothing is downloaded if it fails. The request is never retried by hand — a failure shows
 * the backend's message and the user decides.
 */
export function useCsvExport() {
  const notify = useNotify()
  const [state, setState] = useState<CsvExportState>(IDLE)
  const controller = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      controller.current?.abort()
    },
    [],
  )

  // A finished result goes away by itself after a while.
  const { status } = state
  useEffect(() => {
    if (status !== 'done') return undefined
    const timer = window.setTimeout(() => setState(IDLE), 10_000)
    return () => window.clearTimeout(timer)
  }, [status])

  const start = useCallback(
    async (job: CsvExportJob | FileExportJob) => {
      controller.current?.abort()
      const mine = new AbortController()
      controller.current = mine
      setState({ status: 'running', done: 0, total: 0, message: '' })
      try {
        const file = await ('download' in job
          ? fromServer(job, mine.signal)
          : fromCsv(job, mine.signal))
        if (mine.signal.aborted) return
        const filename = file.filename()
        downloadBlob(filename, file.blob())
        setState({
          status: 'done',
          done: 0,
          total: 0,
          message: `Exported ${file.summary} to ${filename}`,
        })
        notify({
          key: `export:${Date.now()}`,
          tone: 'success',
          title: 'Export finished',
          detail: `Exported ${file.summary} to ${filename}`,
        })
      } catch (error) {
        if (mine.signal.aborted) return
        const message = toUserMessage(error)
        setState({ status: 'error', done: 0, total: 0, message })
        notify({
          key: `export:${Date.now()}`,
          tone: 'danger',
          title: 'Export failed',
          detail: message,
        })
      }
    },
    [notify],
  )

  const cancel = useCallback(() => {
    controller.current?.abort()
    setState(IDLE)
  }, [])

  const dismiss = useCallback(() => setState(IDLE), [])

  return { state, start, cancel, dismiss }
}
