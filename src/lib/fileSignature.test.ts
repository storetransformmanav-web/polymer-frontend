import { describe, expect, it } from 'vitest'
import { assertFileContent, contentProblem } from './fileSignature.ts'

const file = (name: string, ...parts: (string | number[])[]) =>
  new File(
    parts.map((part) => (typeof part === 'string' ? part : new Uint8Array(part))),
    name,
  )

describe('looking inside a file before it is uploaded', () => {
  it.each([
    ['a.png', file('a.png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])],
    ['a.jpg', file('a.jpg', [0xff, 0xd8, 0xff, 0xe0])],
    ['a.gif', file('a.gif', 'GIF89a')],
    ['a.webp', file('a.webp', 'RIFF', [0, 0, 0, 0], 'WEBPVP8 ')],
    ['a.heic', file('a.heic', [0, 0, 0, 24], 'ftypheic')],
    ['a.tif', file('a.tif', 'II*', [0])],
    ['a.glb', file('a.glb', 'glTF')],
    ['a.usdz', file('a.usdz', 'PK', [3, 4])],
    ['a JPEG named .png', file('a.png', [0xff, 0xd8, 0xff])],
    ['a.svg', file('a.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path/></svg>')],
    ['a video', file('a.mp4', 'anything')],
  ])('accepts %s', async (_, chosen) => {
    expect(await contentProblem(chosen)).toBeNull()
  })

  it.each([
    ['a page renamed to .png', file('a.png', '<!doctype html><script></script>')],
    ['a program renamed to .jpg', file('a.jpg', 'MZ', [0x90, 0])],
    ['a PDF renamed to .webp', file('a.webp', '%PDF-1.7')],
    ['text named .svg', file('a.svg', 'hello')],
    ['an SVG with a script', file('a.svg', '<svg><script>alert(1)</script></svg>')],
    ['an SVG with a handler', file('a.svg', '<svg onload="alert(1)"></svg>')],
    [
      'an SVG with a script link',
      file('a.svg', '<svg><a href="javascript:alert(1)"/></svg>'),
    ],
  ])('refuses %s', async (_, chosen) => {
    expect(await contentProblem(chosen)).toEqual(expect.any(String))
    await expect(assertFileContent(chosen)).rejects.toThrow()
  })
})
