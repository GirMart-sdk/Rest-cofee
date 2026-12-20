// getRandomValues is available on HTTP LAN origins where randomUUID is unavailable.
export function requestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function submissionKey(scope: string, fingerprint: string): string {
  const storageKey = `${scope}:pending-submission`
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    if (saved?.fingerprint === fingerprint && typeof saved.key === 'string') return saved.key
  } catch {
    /* Storage can be unavailable in private browser modes. */
  }
  const key = requestId()
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, key }))
  } catch {
    /* In-memory caller still keeps the key. */
  }
  return key
}

export function completeSubmission(scope: string) {
  try {
    sessionStorage.removeItem(`${scope}:pending-submission`)
  } catch {
    /* Optional persistence. */
  }
}
