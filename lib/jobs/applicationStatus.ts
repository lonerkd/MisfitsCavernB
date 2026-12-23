/** How an application's status reads to the applicant, on the card and in "Applied to". One place, so they agree. */
export function applicationStatusLabel(status: string | undefined): string {
  if (status === 'accepted') return 'Accepted';
  if (status === 'rejected') return 'Not selected';
  return 'Pending';
}

export function applicationStatusColor(status: string | undefined): string {
  if (status === 'accepted') return 'var(--ok)';
  if (status === 'rejected') return 'var(--danger)';
  return 'var(--fg-muted)';
}
