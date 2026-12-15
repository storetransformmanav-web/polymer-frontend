import { parseCsv } from '../../../lib/csv.ts'
import {
  buildXlsxWorkbook,
  type XlsxBlockCell,
  type XlsxBlocks,
  type XlsxColumn,
  type XlsxTable,
} from '../../../lib/xlsx.ts'

const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/
const SUMMARY_TAB = 'Summary'
/** Column widths of the Summary tab: name, value, change, meaning. */
const SUMMARY_WIDTHS = [30, 24, 22, 85]
/** A period at the start of a row: 2026-11-15, 2026-11, 2026-W46. */
const DATE = /^\d{4}-(W?\d)/
const TOTAL = 'total'

/** The report's blocks, which the server separates with blank lines. */
function blocksOf(rows: string[][]): string[][][] {
  const blocks: string[][][] = [[]]
  for (const row of rows) {
    if (row.every((cell) => cell === '')) blocks.push([])
    else blocks[blocks.length - 1].push(row)
  }
  return blocks.filter((block) => block.length > 0)
}

/** A list: a one-cell title ("Top sellers: 91 product(s)"), a header row, then its products. */
const isList = (block: string[][]) => block[0].length === 1 && (block[1]?.length ?? 0) > 2

const widthOf = (values: string[]) =>
  Math.min(50, Math.max(10, ...values.map((value) => value.length + 2)))

function tableTab(name: string, header: string[], rows: string[][]): XlsxTable {
  const columns = header.map((title, index): XlsxColumn => {
    const values = rows.map((row) => row[index] ?? '')
    // The total row has words in some columns ("91 product(s)"), so it doesn't decide the kind.
    const filled = values.filter(
      (value, row) => value !== '' && rows[row][0]?.toLowerCase() !== TOTAL,
    )
    const numeric = filled.length > 0 && filled.every((value) => NUMBER.test(value))
    return {
      header: title,
      width: widthOf([title, ...values]),
      format: !numeric
        ? 'text'
        : filled.some((value) => value.includes('.'))
          ? 'decimal'
          : 'integer',
    }
  })
  return {
    name,
    columns,
    rows,
    footerRows: rows.at(-1)?.[0]?.toLowerCase() === TOTAL ? 1 : 0,
  }
}

const listTab = ([[title], header, ...rows]: string[][]) =>
  tableTab(title.split(':')[0], header, rows)

/** The date-by-date figures: a header row, then a row per day (or week, or month). */
const isTrend = (block: string[][]) =>
  block.length > 1 &&
  block[0].length > 1 &&
  block
    .slice(1)
    .every((row) => DATE.test(row[0] ?? '') || row[0]?.toLowerCase() === TOTAL)

const trendTab = ([header, ...rows]: string[][]) =>
  tableTab(`Sales by ${header[0].toLowerCase()}`, header, rows)

/** The height that shows all of a wrapped text in a cell so many characters wide. */
function heightOf(cells: { text: string; width: number }[]): number | undefined {
  const lines = Math.max(
    1,
    ...cells.map(({ text, width }) => Math.ceil(text.length / (width * 1.1))),
  )
  return lines > 1 ? lines * 15 + 3 : undefined
}

function valueCell(value: string, column: string): XlsxBlockCell {
  if (!NUMBER.test(value)) return { value, style: 'text' }
  const style = column.includes('%')
    ? 'change'
    : value.includes('.')
      ? 'decimal'
      : 'integer'
  return { value: Number(value), style }
}

/**
 * The first tab: the report's title and facts (its value across the whole width), then each
 * other small table with a shaded heading, boxed cells and wrapped explanations.
 */
function summaryTab(blocks: string[][][]): XlsxBlocks {
  const rows: XlsxBlocks['rows'][number][] = []
  const width = SUMMARY_WIDTHS.length
  for (const block of blocks) {
    if (rows.length > 0) rows.push({ cells: [] })
    // The block that starts with a title on its own holds the report's facts.
    if (block[0].length === 1) {
      const [[title], ...facts] = block
      rows.push({
        cells: [{ value: title, style: 'title', span: width }],
        height: 26,
      })
      const room = SUMMARY_WIDTHS.slice(1).reduce((sum, value) => sum + value, 0)
      for (const [label = '', value = ''] of facts) {
        rows.push({
          cells: [
            { value: label, style: 'label' },
            { value, style: 'text', span: width - 1 },
          ],
          height: heightOf([{ text: value, width: room }]),
        })
      }
      continue
    }
    const [header, ...body] = block
    const widthAt = (index: number) => SUMMARY_WIDTHS[index] ?? 16
    const textsOf = (row: string[]) =>
      row.map((text, index) => ({ text, width: widthAt(index) }))
    rows.push({
      cells: header.map((value) => ({ value, style: 'heading' })),
      height: heightOf(textsOf(header)),
    })
    for (const row of body) {
      rows.push({
        cells: header.map((column, index) =>
          index === 0
            ? { value: row[0] ?? '', style: 'label' }
            : valueCell(row[index] ?? '', column),
        ),
        height: heightOf(textsOf(row)),
      })
    }
  }
  return { name: SUMMARY_TAB, widths: SUMMARY_WIDTHS, rows }
}

/**
 * The server's sales report (a CSV of blocks) as an Excel workbook with tabs: **Summary**
 * (the report's facts and summary), the sales date by date, and one tab for each product list
 * in the file. Every value is the server's; a list the server adds gets its own tab.
 */
export function salesWorkbook(csv: string, now: Date = new Date()): Blob {
  const blocks = blocksOf(parseCsv(csv, { keepBlankLines: true }))
  const rest = blocks.filter((block) => !isList(block))
  const bytes = buildXlsxWorkbook(
    summaryTab(rest.filter((block) => !isTrend(block))),
    [...rest.filter(isTrend).map(trendTab), ...blocks.filter(isList).map(listTab)],
    now,
  )
  return new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
