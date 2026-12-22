import type { ApprovalStatus } from '@/types'

const LABELS: Record<ApprovalStatus | string, string> = {
  draft: 'Brouillon',
  pending: 'En attente',
  approved: 'Approuvé',
  rejected: 'Rejeté',
  submitted: 'Soumis',
}

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === 'approved'
      ? 'badge-approved'
      : status === 'pending' || status === 'submitted'
        ? 'badge-pending'
        : status === 'rejected'
          ? 'badge-rejected'
          : 'badge-draft'

  return <span className={`badge ${cls}`}>{LABELS[status] ?? status}</span>
}
