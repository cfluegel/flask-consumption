import {
  Chart,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { deNumber } from './format';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

export const chartColors = {
  sandDark: '#d4a574',
  sandMedium: '#e8d4a8',
  sandAccent: '#b8860b',
  temperature: '#6b8cae',
  textPrimary: '#5c4033',
  textSecondary: '#7a6552',
  statusGreen: '#2f7d32',
  statusYellow: '#d69e2e',
  statusRed: '#b91c1c',
};

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const channel = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${channel(ar, br)}, ${channel(ag, bg)}, ${channel(ab, bb)})`;
}

/** n Farben im Sand-Verlauf: ältestes Jahr hell, neuestes Jahr sandAccent. */
export function yearColors(n: number): string[] {
  if (n <= 0) return [];
  if (n === 1) return [chartColors.sandAccent];
  const stops = [chartColors.sandMedium, chartColors.sandDark, chartColors.sandAccent];
  return Array.from({ length: n }, (_, i) => {
    const pos = (i / (n - 1)) * (stops.length - 1);
    const idx = Math.min(Math.floor(pos), stops.length - 2);
    return mix(stops[idx] as string, stops[idx + 1] as string, pos - idx);
  });
}

Chart.defaults.font.family =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
Chart.defaults.color = chartColors.textSecondary;
Chart.defaults.responsive = true;
Chart.defaults.maintainAspectRatio = false;

/** German tooltip label: "Verbrauch: 1.234,56 kWh" */
export function tooltipLabel(
  datasetLabel: string | undefined,
  value: number | null,
  suffix: string,
): string {
  const name = datasetLabel ?? '';
  return `${name}: ${deNumber(value)}${suffix ? ` ${suffix}` : ''}`;
}
