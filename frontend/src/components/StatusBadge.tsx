import type { AdvanceStatus } from '../api/types';
import { statusLabels } from '../lib/advance';

/** Ampel-Punkt mit Text – Farbe ist nie der einzige Informationsträger. */
export function StatusBadge({ status, label }: { status: AdvanceStatus | null; label?: string }) {
  if (status === null) {
    return null;
  }
  return (
    <span className={`status-badge status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {label ?? statusLabels[status]}
    </span>
  );
}
