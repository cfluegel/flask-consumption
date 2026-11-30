import { Bar } from 'react-chartjs-2';
import type { YearOverviewEntry, YearOverviewResponse } from '../api/types';
import { deNumber, euro } from '../lib/format';
import { chartColors, tooltipLabel, yearColors } from '../lib/chart';
import { useApi } from '../lib/useApi';
import { LoadingSpinner } from './LoadingSpinner';
import { ErrorBanner } from './ErrorBanner';
import { DataTable } from './DataTable';
import { Deviation } from './Deviation';

function yearLabel(entry: YearOverviewEntry): string {
  if (entry.is_current) return `${entry.year} (bisher)`;
  if (entry.months_with_data < 12) return `${entry.year} (unvollständig)`;
  return String(entry.year);
}

export function YearOverview({ meterId }: { meterId: number }) {
  const overview = useApi<YearOverviewResponse>(`/ui-api/meters/${meterId}/years`);

  if (overview.loading) return <LoadingSpinner />;
  if (overview.error) return <ErrorBanner message={overview.error} onRetry={overview.reload} />;
  if (!overview.data) return null;

  const { years, month_labels: monthLabels, meter } = overview.data;
  const unit = meter.unit;
  if (years.length === 0) {
    return <div className="empty-state">Noch keine Verbrauchsdaten vorhanden.</div>;
  }

  const colors = yearColors(years.length);
  const now = new Date();
  const currentMonthIndex = now.getMonth();

  return (
    <>
      <h2>Jahressummen</h2>
      <div className="chart-container">
        <Bar
          data={{
            labels: years.map(yearLabel),
            datasets: [
              {
                label: 'Verbrauch',
                data: years.map((y) => y.total),
                backgroundColor: years.map((y) =>
                  y.months_with_data < 12 ? chartColors.sandMedium : chartColors.sandAccent,
                ),
              },
            ],
          }}
          options={{
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => tooltipLabel(ctx.dataset.label, ctx.parsed.y, unit),
                },
              },
            },
            scales: { y: { beginAtZero: true } },
          }}
        />
      </div>

      <h2 className="mt-1">Monatsverbrauch je Jahr</h2>
      <div className="chart-container">
        <Bar
          data={{
            labels: monthLabels,
            datasets: years.map((y, i) => ({
              label: String(y.year),
              data: y.months,
              backgroundColor: colors[i],
            })),
          }}
          options={{
            plugins: {
              tooltip: {
                callbacks: {
                  label: (ctx) => tooltipLabel(ctx.dataset.label, ctx.parsed.y, unit),
                },
              },
            },
            scales: { y: { beginAtZero: true } },
          }}
        />
      </div>

      <DataTable>
        <thead>
          <tr>
            <th>Monat ({unit})</th>
            {years.map((y) => (
              <th key={y.year} className="num">
                {y.year}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthLabels.map((label, monthIndex) => (
            <tr key={label}>
              <td>{label}</td>
              {years.map((y) => {
                const running = y.is_current && monthIndex === currentMonthIndex;
                return (
                  <td key={y.year} className={running ? 'num muted' : 'num'}>
                    {deNumber(y.months[monthIndex] ?? null)}
                    {running ? ' *' : ''}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="totals">
            <td>Gesamt</td>
            {years.map((y) => (
              <td key={y.year} className="num">
                {deNumber(y.total)}
              </td>
            ))}
          </tr>
          <tr>
            <td>Δ Vorjahr</td>
            {years.map((y) => (
              <td key={y.year} className="num">
                <Deviation pct={y.deviation_pct} />
              </td>
            ))}
          </tr>
          <tr>
            <td>Kosten</td>
            {years.map((y) => (
              <td key={y.year} className="num">
                {euro(y.total_cost)}
              </td>
            ))}
          </tr>
        </tbody>
      </DataTable>
      <p className="table-note">
        * laufender Monat. Δ Vorjahr vergleicht nur Monate, für die beide Jahre Daten haben.
      </p>
    </>
  );
}
