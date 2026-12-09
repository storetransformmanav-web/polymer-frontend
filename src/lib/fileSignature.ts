/**
 * A look inside a chosen file before it is uploaded: its first bytes must be those of the kind its
 * name claims, so a page or a program renamed to `.png` is not sent. It is a guard in the browser
 * only — whoever calls the API directly skips it, so the backend must check what it stores.
 */
import { ApiError } from './api/ApiError.ts'

const bytes = (text: string) => [...text].map((character) => character.charCodeAt(0))

type Signature = { at: number; is: number[] }[]

/** Every part of a signature must match. */
const PICTURES: Signature[] = [
  [{ at: 0, is: [0x89, ...bytes('PNG')] }],
  [{ at: 0, is: [0xff, 0xd8, 0xff] }],
  [{ at: 0, is: bytes('GIF8') }],
  [
    { at: 0, is: bytes('RIFF') },
    { at: 8, is: bytes('WEBP') },
  ],
  [{ at: 0, is: bytes('BM') }],
  [{ at: 0, is: [...bytes('II*'), 0] }],
  [{ at: 0, is: [...bytes('II+'), 0] }],
  [{ at: 0, is: [...bytes('MM'), 0, 0x2a] }],
  [{ at: 0, is: [...bytes('MM'), 0, 0x2b] }],
  [{ at: 4, is: bytes('ftyp') }],
]

const RASTER = [
  'jpg',
  'jpeg',
  'jfif',
  'jpe',
  'png',
  'webp',
  'gif',
  'heic',
  'heif',
  'avif',
  'apng',
  'tif',
  'tiff',
  'bmp',
]

// Phones and editors often give one picture format another's extension, so any picture
// signature is accepted for any picture extension.
const BY_EXTENSION: Record<string, Signature[]> = {
  ...Object.fromEntries(RASTER.map((extension) => [extension, PICTURES])),
  glb: [[{ at: 0, is: bytes('glTF') }]],
  usdz: [[{ at: 0, is: bytes('PK') }]],
}

/** What makes an SVG more than a drawing. */
const ACTIVE_SVG = /<script|<foreignObject|<iframe|<[^>]*\son[a-z]+\s*=|javascript:/i

function read(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(new ApiError('The file could not be read.'))
    reader.readAsArrayBuffer(blob)
  })
}

/** Why the file's contents are refused, or null. Videos are left to the store to check. */
export async function contentProblem(file: File): Promise<string | null> {
  const extension = file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase()

  if (extension === 'svg') {
    const text = new TextDecoder().decode(await read(file))
    if (!/<svg[\s>/]/i.test(text)) return 'This file is not an SVG picture.'
    return ACTIVE_SVG.test(text)
      ? 'This SVG contains scripts or other active content, so it was not uploaded.'
      : null
  }

  const signatures = BY_EXTENSION[extension]
  if (!signatures) return null
  const head = new Uint8Array(await read(file.slice(0, 16)))
  const matches = signatures.some((signature) =>
    signature.every((part) => part.is.every((byte, i) => head[part.at + i] === byte)),
  )
  return matches
    ? null
    : "The file's contents don't match its name, so it was not uploaded."
}

/** Throws the reason as an `ApiError`, so it shows like any other refusal. */
export async function assertFileContent(file: File): Promise<void> {
  const problem = await contentProblem(file)
  if (problem) throw new ApiError(problem)
}
