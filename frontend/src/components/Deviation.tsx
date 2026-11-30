import { deNumber } from '../lib/format';

/** Prozentuale Abweichung: Mehrverbrauch rot, Minderverbrauch grün. */
export function Deviation({ pct }: { pct: number | null }) {
  if (pct === null) {
    return <>-</>;
  }
  const className = pct > 0 ? 'deviation-pos' : pct < 0 ? 'deviation-neg' : '';
  const sign = pct > 0 ? '+' : '';
  return <span className={className}>{`${sign}${deNumber(pct, 1)} %`}</span>;
}
