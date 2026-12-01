export function formatFans(fans: number): string {
  if (!fans || fans <= 0) return '0'
  if (fans >= 10000) {
    return `${(fans / 10000).toFixed(1).replace(/\.0$/, '')}w`
  }
  return String(fans)
}

export function initial(name: string): string {
  const chars = Array.from((name || '').trim())
  return chars[0] || '号'
}
