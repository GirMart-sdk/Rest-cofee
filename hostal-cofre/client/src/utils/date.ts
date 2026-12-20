export function toLocalDateString(date: Date = new Date()): string {
  // Use the restaurant's calendar even if a phone has a different timezone.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
