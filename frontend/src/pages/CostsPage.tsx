import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chart } from 'react-chartjs-2';
import type { ChartData, ChartDataset, ChartOptions } from 'chart.js';
import type { AdvanceStatus, CostsResponse, DashboardResponse, ForecastMethod } from '../api/types';
import { deNumber, euro } from '../lib/format';
import { chartColors } from '../lib/chart';
import { priceUnit } from '../lib/gas';
import { balanceText, breakEvenDelta, formatYearMonth } from '../lib/advance';
import { useApi } from '../lib/useApi';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorBanner } from '../components/ErrorBanner';
import { StatTile } from '../components/StatRow';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable } from '../components/DataTable';
import { MeterTabs } from '../components/MeterTabs';

const methodLabels: Record<ForecastMethod, string> = {
  calculated: 'berechnet',
  seasonal: 'saisonal',
  weighted: 'gewichtet',
};

const statusColors: Record<AdvanceStatus, string> = {
  green: chartColors.statusGreen,
  yellow: chartColors.statusYellow,
  red: chartColors.statusRed,
};

function differenceText(difference: number | null): string {
  if (difference === null) {
    return '-';
  }
  const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
  return `${sign}${euro(Math.abs(difference))}`;
}

export function CostsPage() {
  const dashboard = useApi<DashboardResponse>('/ui-api/dashboard');
  const [meterId, setMeterId] = useState<number | null>(null);

  useEffect(() => {
    if (dashboard.data && meterId === null && dashboard.data.meters.length > 0) {
      setMeterId(dashboard.data.meters[0]?.id ?? null);
    }
  }, [dashboard.data, meterId]);

  const costs = useApi<CostsResponse>(
    meterId !== null ? `/ui-api/meters/${meterId}/costs?months=24` : null,
  );

  if (dashboard.loading) return <LoadingSpinner />;
  if (dashboard.error) return <ErrorBanner message={dashboard.error} onRetry={dashboard.reload} />;
  if (!dashboard.data || dashboard.data.meters.length === 0) {
    return <div className="empty-state">Keine Zähler vorhanden.</div>;
  }

  const data = costs.data;
  const unit = data?.meter.unit ?? '';
  const hasTariff = data ? data.series.some((p) => p.tariff_id !== null) : true;
  const hasKwh = data ? data.series.some((p) => p.kwh_per_unit !== null) : false;
  const months = data?.advance_months ?? [];
  const hasAdvance = months.some((m) => m.advance !== null);
  const currentAdvance = months.at(-1)?.advance ?? null;
  const period = data?.period ?? null;
  const breakEvenDeltaText =
    period?.break_even_advance != null
      ? breakEvenDelta(period.break_even_advance, currentAdvance)
      : null;
  const breakEvenHint = period?.break_even_from
    ? `ab ${formatYearMonth(period.break_even_from)}, damit die Abrechnung bei 0 € endet` +
      (breakEvenDeltaText ? ` · ${breakEvenDeltaText}` : '')
    : '';
  const chartMonths = months.filter((m) => m.cost !== null || m.advance !== null);

  const datasets: ChartDataset<'bar' | 'line', (number | null)[]>[] = [
    {
      type: 'bar' as const,
      label: 'Kosten',
      data: chartMonths.map((m) => m.cost),
      backgroundColor: chartMonths.map((m) =>
        m.status ? statusColors[m.status] : chartColors.sandDark,
      ),
      yAxisID: 'y',
    },
  ];
  if (hasAdvance) {
    datasets.push({
      type: 'line' as const,
      label: 'Abschlag',
      data: chartMonths.map((m) => m.advance),
      borderColor: chartColors.textPrimary,
      backgroundColor: chartColors.textPrimary,
      borderDash: [6, 4],
      borderWidth: 2,
      pointRadius: 0,
      yAxisID: 'y',
    });
  }
  const chartData: ChartData<'bar' | 'line', (number | null)[], string> = {
    labels: chartMonths.map((m) => (m.is_forecast ? `${m.label} (Prognose)` : m.label)),
    datasets,
  };
  const chartOptions: ChartOptions<'bar' | 'line'> = {
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label ?? ''}: ${euro(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { callback: (v) => `${deNumber(Number(v), 0)} €` },
      },
    },
  };

  return (
    <>
      <div className="page-header">
        <h1>Kosten</h1>
      </div>

      <MeterTabs meters={dashboard.data.meters} selectedId={meterId} onSelect={setMeterId} />

      {costs.loading && <LoadingSpinner />}
      {costs.error && <ErrorBanner message={costs.error} onRetry={costs.reload} />}

      {data && (
        <>
          {!hasTariff && (
            <div className="error-banner">
              <span>
                Keine Tarife hinterlegt – unter <Link to="/tarife">Tarife</Link> anlegen.
              </span>
            </div>
          )}

          <div className="stat-tiles">
            <StatTile label="Kosten 12 Monate" value={euro(data.yearly_cost)} />
            <StatTile
              label="Monats-Prognose"
              value={euro(data.forecast?.cost ?? null)}
              {...(data.forecast ? { hint: `Methode: ${methodLabels[data.forecast.method]}` } : {})}
            />
            <StatTile
              label="Abschlag aktuell"
              value={euro(currentAdvance)}
              {...(!hasAdvance ? { hint: 'unter Tarife hinterlegen' } : {})}
            />
            {period && (
              <StatTile
                label={`Abrechnung ${formatYearMonth(period.start)}–${formatYearMonth(period.end)}`}
                value={
                  <>
                    {balanceText(period.projected_balance)}
                    <StatusBadge status={period.status} />
                  </>
                }
                hint={
                  period.balance_so_far === null
                    ? 'Keine Abschläge im Zeitraum'
                    : `voraussichtlich · bisher ${balanceText(period.balance_so_far)} ` +
                      `(${period.months_elapsed} von ${period.months_total} Monaten)` +
                      (period.months_without_advance > 0
                        ? ` · ${period.months_without_advance} Monate ohne Abschlag nicht berücksichtigt`
                        : '')
                }
              />
            )}
            {period && period.break_even_advance !== null && period.break_even_from && (
              <StatTile
                label="Ausgleichs-Abschlag"
                value={euro(period.break_even_advance)}
                hint={breakEvenHint}
              />
            )}
          </div>

          {chartMonths.length > 0 && (
            <div className="chart-container">
              <Chart type="bar" data={chartData} options={chartOptions} />
            </div>
          )}
          {chartMonths.length > 0 && hasAdvance && (
            <p className="table-note">
              Balkenfarbe = Ampel (grün gedeckt, gelb knapp, rot unterdeckt), gestrichelte Linie =
              Abschlag.
            </p>
          )}

          {data.series.length === 0 ? (
            <div className="empty-state">Keine Kostendaten vorhanden</div>
          ) : (
            <DataTable>
              <thead>
                <tr>
                  <th>Monat</th>
                  <th className="num">Verbrauch ({unit})</th>
                  {hasKwh && <th className="num">Verbrauch (kWh)</th>}
                  <th className="num">Arbeitspreis</th>
                  <th className="num">Grundpreis (€/Monat)</th>
                  <th className="num">Kosten</th>
                  {hasAdvance && (
                    <>
                      <th className="num">Abschlag</th>
                      <th className="num">Differenz</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.series
                  .map((point, i) => ({ point, advance: months[i] }))
                  .reverse()
                  .map(({ point, advance }) => (
                    <tr
                      key={`${point.year}-${point.month}`}
                      className={advance?.is_forecast ? 'muted' : ''}
                    >
                      <td>
                        {point.label}
                        {advance?.is_forecast ? ' (Prognose)' : ''}
                      </td>
                      <td className="num">{deNumber(point.consumption)}</td>
                      {hasKwh && <td className="num">{deNumber(point.energy_kwh, 0)}</td>}
                      <td className="num">
                        {point.price_per_unit !== null
                          ? `${deNumber(point.price_per_unit, 4)} €/${priceUnit(unit, point.kwh_per_unit)}`
                          : '-'}
                      </td>
                      <td className="num">{deNumber(point.base_price_monthly)}</td>
                      <td className="num">{euro(advance ? advance.cost : point.cost)}</td>
                      {hasAdvance && (
                        <>
                          <td className="num">{euro(advance?.advance ?? null)}</td>
                          <td className="num">
                            {advance?.status ? (
                              <StatusBadge
                                status={advance.status}
                                label={differenceText(advance.difference)}
                              />
                            ) : (
                              differenceText(advance?.difference ?? null)
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
              </tbody>
            </DataTable>
          )}
        </>
      )}
    </>
  );
}
