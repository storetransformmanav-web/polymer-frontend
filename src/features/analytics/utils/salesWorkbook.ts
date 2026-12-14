import { parseCsv } from '../../../lib/csv.ts'
import {
  buildXlsxWorkbook,
  type XlsxBlocks,
  type XlsxCell,
  type XlsxColumn,
  type XlsxTable,
} from '../../../lib/xlsx.ts'

const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/
const DETAILS_TAB = 'All details'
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

function listTab([[title], header, ...rows]: string[][]): XlsxTable {
  const columns = header.map((name, index): XlsxColumn => {
    const values = rows.map((row) => row[index] ?? '')
    // The total row has words in some columns ("91 product(s)"), so it doesn't decide the kind.
    const filled = values.filter(
      (value, row) => value !== '' && rows[row][0]?.toLowerCase() !== TOTAL,
    )
    const numeric = filled.length > 0 && filled.every((value) => NUMBER.test(value))
    return {
      header: name,
      width: widthOf([name, ...values]),
      format: !numeric
        ? 'text'
        : filled.some((value) => value.includes('.'))
          ? 'decimal'
          : 'integer',
    }
  })
  return {
    name: title.split(':')[0],
    columns,
    rows,
    footerRows: rows.at(-1)?.[0]?.toLowerCase() === TOTAL ? 1 : 0,
  }
}

/** Everything that is not a product list: the report's facts, its summary and each day. */
function detailsTab(blocks: string[][][]): XlsxBlocks {
  const rows: { cells: XlsxCell[]; heading?: boolean }[] = []
  for (const block of blocks) {
    if (rows.length > 0) rows.push({ cells: [] })
    block.forEach((row, index) => {
      rows.push({
        cells: row.map((cell) => (NUMBER.test(cell) ? Number(cell) : cell)),
        // A block's first row is its title or its column names.
        heading: index === 0,
      })
    })
  }
  return { name: DETAILS_TAB, widths: [26, 34, 22, 60], rows }
}

/**
 * The server's sales report (a CSV of blocks) as an Excel workbook with tabs: **All details**
 * (the report's facts, summary and daily figures) and one tab for each product list in the
 * file. Every value is the server's; a list the server adds gets its own tab.
 */
export function salesWorkbook(csv: string, now: Date = new Date()): Blob {
  const blocks = blocksOf(parseCsv(csv, { keepBlankLines: true }))
  const bytes = buildXlsxWorkbook(
    detailsTab(blocks.filter((block) => !isList(block))),
    blocks.filter(isList).map(listTab),
    now,
  )
  return new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
