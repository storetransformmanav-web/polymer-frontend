/** Every word typed is somewhere in the row's texts, in any letter case. */
export function matchesSearch(term: string, ...texts: string[]): boolean {
  const haystack = texts.join(' ').toLowerCase()
  return term
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}
