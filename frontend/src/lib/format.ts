const formatterCache = new Map<number, Intl.NumberFormat>();

function getFormatter(decimals: number): Intl.NumberFormat {
  let fmt = formatterCache.get(decimals);
  if (!fmt) {
    fmt = new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatterCache.set(decimals, fmt);
  }
  return fmt;
}

/** Formats a number in German notation, e.g. 1234.56 -> "1.234,56". Null/undefined -> "-". */
export function deNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '-';
  }
  return getFormatter(decimals).format(value);
}

/** Formats a value as Euro, e.g. 123.45 -> "123,45 €". Null/undefined -> "-". */
export function euro(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '-';
  }
  return `${deNumber(value, 2)} €`;
}

/** Formats an ISO date (YYYY-MM-DD) as German date, e.g. "2026-10-05" -> "05.10.2026". */
export function formatDateDe(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '-';
  }
  const parts = isoDate.split('-');
  if (parts.length !== 3) {
    return isoDate;
  }
  const [year, month, day] = parts;
  if (!year || !month || !day) {
    return isoDate;
  }
  return `${day}.${month}.${year}`;
}

/** Parses German decimal input ("1234,56" or "1234.56") into a number, or null when invalid. */
export function parseDeNumber(input: string): number | null {
  const normalized = input.trim().replace(/\./g, '').replace(',', '.');
  if (normalized === '') {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
