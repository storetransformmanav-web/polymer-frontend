const SHORT: Record<string, string> = {
  ni: 'NI',
  paye: 'PAYE',
  vat: 'VAT',
  utr: 'UTR',
  id: 'ID',
}

/** `employer_ni` → "Employer NI". */
export function fieldLabel(key: string): string {
  const words = key.split('_').map((word) => SHORT[word] ?? word)
  const plain = words.join(' ')
  return plain.charAt(0).toUpperCase() + plain.slice(1)
}
