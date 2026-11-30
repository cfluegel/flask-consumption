import { Link } from 'react-router-dom';
import type { DashboardMeter, ForecastMethod } from '../api/types';
import { deNumber, euro, formatDateDe } from '../lib/format';
import { StatRow } from './StatRow';
import { StatusBadge } from './StatusBadge';
import { balanceText } from '../lib/advance';

const methodLabels: Record<ForecastMethod, string> = {
  calculated: 'Berechnet',
  seasonal: 'Saison',
  weighted: 'Trend',
};

function withUnit(value: number | null, unit: string): string {
  if (value === null) {
    return '-';
  }
  return `${deNumber(value)} ${unit}`;
}

export function MeterCard({ meter }: { meter: DashboardMeter }) {
  const { stats, last_reading: lastReading } = meter;
  const forecast = stats.forecast_cost;
  const advancePeriod = stats.advance.period;
  const currentYear = new Date().getFullYear();
  const previousYearIncomplete =
    stats.consumption_previous_year !== null && stats.previous_year_months < 12;

  return (
    <div className="card meter-card">
      <div className="meter-card-header">
        <h2>{meter.name}</h2>
        <span className="meter-unit">{meter.unit}</span>
      </div>

      <div className="last-reading">
        {lastReading ? (
          <>
            <div className="value">
              {deNumber(lastReading.value)} {meter.unit}
            </div>
            <div className="date">Letzte Ablesung am {formatDateDe(lastReading.reading_date)}</div>
          </>
        ) : (
          <div className="date">Noch keine Ablesungen vorhanden</div>
        )}
      </div>

      <div className="stat-group">
        <div className="stat-group-title">Statistik</div>
        <StatRow label="3-Monats-Ø" value={withUnit(stats.avg_3month, meter.unit)} />
        <StatRow
          label={`Verbrauch ${currentYear}`}
          value={withUnit(stats.consumption_current_year, meter.unit)}
          hint="bisher"
        />
        <StatRow
          label={`Verbrauch ${currentYear - 1}`}
          value={withUnit(stats.consumption_previous_year, meter.unit)}
          {...(previousYearIncomplete ? { hint: 'unvollständig' } : {})}
        />
      </div>

      <div className="stat-group">
        <div className="stat-group-title">Monatsprognose</div>
        <StatRow label="Berechnet" value={withUnit(stats.pred_calculated, meter.unit)} />
        <StatRow label="Trend" value={withUnit(stats.pred_weighted, meter.unit)} />
        <StatRow label="Saison" value={withUnit(stats.pred_seasonal, meter.unit)} />
      </div>

      <div className="stat-group">
        <div className="stat-group-title">Kosten</div>
        <StatRow label="Kosten 12 Monate" value={euro(stats.yearly_cost)} />
        <StatRow
          label="Prognose akt. Monat"
          value={euro(forecast?.cost ?? null)}
          {...(forecast && forecast.cost !== null ? { hint: methodLabels[forecast.method] } : {})}
        />
        {stats.advance.current !== null && (
          <StatRow label="Abschlag" value={euro(stats.advance.current)} />
        )}
        {advancePeriod && advancePeriod.projected_balance !== null && (
          <StatRow
            label="Abrechnung"
            value={
              <StatusBadge
                status={advancePeriod.status}
                label={balanceText(advancePeriod.projected_balance)}
              />
            }
          />
        )}
      </div>

      <div className="card-actions">
        <Link to={`/ablesung/neu?meter=${meter.id}`} className="btn btn-primary btn-small">
          Ablesung erfassen
        </Link>
        <Link to={`/zaehler/${meter.id}`} className="btn btn-secondary btn-small">
          Details
        </Link>
        <Link to={`/grafiken/${meter.id}`} className="btn btn-secondary btn-small">
          Grafik
        </Link>
      </div>
    </div>
  );
}
