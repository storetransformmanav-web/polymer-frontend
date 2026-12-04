import { parseCsv } from '../../../lib/csv.ts'
import { buildXlsx, type XlsxColumn } from '../../../lib/xlsx.ts'

/**
 * The orders export as an Excel workbook. A CSV can carry neither column widths nor row
 * heights, so a spreadsheet opens the backend's file with narrow, cut-off columns and, where
 * a cell holds several lines (notes, note attributes), very tall rows. The workbook holds the
 * same columns in the same order, each wide enough to read, one line per row.
 */

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** Shopify's money columns: written as numbers, so they line up and can be added. */
const MONEY_HEADER =
  /^(subtotal|shipping|taxes|total|discount amount|refunded amount|outstanding balance|lineitem price|lineitem compare at price|lineitem discount|tax \d+ value)$/i
const COUNT_HEADER = /^lineitem quantity$/i
/** Only a plain number becomes a number; anything else stays exactly as text. */
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/

/** Widths in characters. */
const MIN_WIDTH = 10
const MAX_WIDTH = 50

/** A line break inside a cell would make its whole row tall. */
const oneLine = (value: string) => value.replace(/\s*[\r\n]+\s*/g, ' ')

function columnFormat(
  header: string,
  values: readonly string[],
): NonNullable<XlsxColumn['format']> {
  const format = COUNT_HEADER.test(header)
    ? 'integer'
    : MONEY_HEADER.test(header)
      ? 'decimal'
      : 'text'
  if (format === 'text') return format
  return values.every((value) => value === '' || PLAIN_NUMBER.test(value))
    ? format
    : 'text'
}

export function buildOrderWorkbook(csv: string, now: Date = new Date()): Blob {
  const [headerRow = [], ...body] = parseCsv(csv)
  const rows = body.map((row) => row.map(oneLine))
  // A row with more cells than there are headers keeps them all, under unnamed columns.
  const count = rows.reduce((most, row) => Math.max(most, row.length), headerRow.length)

  const columns = Array.from({ length: count }, (_, index): XlsxColumn => {
    const header = oneLine(headerRow[index] ?? '')
    const values = rows.map((row) => row[index] ?? '')
    const longest = values.reduce(
      (most, value) => Math.max(most, value.length),
      header.length,
    )
    return {
      header,
      width: Math.min(Math.max(longest + 3, MIN_WIDTH), MAX_WIDTH),
      format: columnFormat(header, values),
    }
  })

  const bytes = buildXlsx('Orders', columns, rows, now)
  return new Blob([new Uint8Array(bytes)], { type: XLSX_TYPE })
}
