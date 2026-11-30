import type { AdvanceStatus, YearMonth } from '../api/types';
import { euro } from './format';

export const statusLabels: Record<AdvanceStatus, string> = {
  green: 'Gedeckt',
  yellow: 'Knapp',
  red: 'Unterdeckt',
};

/** Saldo als Text: positiv = Guthaben, negativ = Nachzahlung. */
export function balanceText(balance: number | null): string {
  if (balance === null) {
    return '-';
  }
  if (Math.abs(balance) < 0.005) {
    return `${euro(0)} ausgeglichen`;
  }
  return balance > 0 ? `${euro(balance)} Guthaben` : `${euro(-balance)} Nachzahlung`;
}

/** {year: 2026, month: 4} -> "04/2026" */
export function formatYearMonth(ym: YearMonth): string {
  return `${String(ym.month).padStart(2, '0')}/${ym.year}`;
}

/** "2026-04-01" -> "2026-04" (Wert für <input type="month">) */
export function toMonthInput(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/** "2026-04-01" -> "April 2026" */
export function formatMonthDe(isoDate: string): string {
  const [year, month] = isoDate.split('-').map(Number);
  if (!year || !month) {
    return isoDate;
  }
  return new Date(year, month - 1, 1).toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
  });
}

/** Vergleich Ausgleichs-Abschlag mit aktuellem Abschlag, z. B. "12,00 € mehr als aktuell". */
export function breakEvenDelta(breakEven: number, current: number | null): string | null {
  if (current === null) {
    return null;
  }
  const delta = breakEven - current;
  if (Math.abs(delta) < 0.005) {
    return 'entspricht dem aktuellen Abschlag';
  }
  return delta > 0 ? `${euro(delta)} mehr als aktuell` : `${euro(-delta)} weniger als aktuell`;
}
