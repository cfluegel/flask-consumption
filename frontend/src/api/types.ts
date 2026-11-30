export interface Reading {
  id: number;
  meter_id: number;
  reading_date: string; // ISO YYYY-MM-DD
  value: number;
}

export interface Tariff {
  id: number;
  meter_id: number;
  name: string | null;
  price_per_unit: number; // €/kWh, wenn kwh_per_unit gesetzt
  base_price_monthly: number | null;
  calorific_value: number | null; // Brennwert kWh/m³
  z_number: number | null; // Zustandszahl
  kwh_per_unit: number | null;
  valid_from: string;
}

export type ForecastMethod = 'calculated' | 'seasonal' | 'weighted';

export interface ForecastCost {
  method: ForecastMethod;
  consumption: number | null;
  cost: number | null;
}

export interface MeterStats {
  avg_3month: number | null;
  pred_weighted: number | null;
  pred_seasonal: number | null;
  pred_calculated: number | null;
  yearly_consumption: number | null;
  consumption_current_year: number | null;
  consumption_previous_year: number | null;
  previous_year_months: number;
  advance: {
    current: number | null;
    period: AdvancePeriod | null;
  };
  yearly_cost: number | null;
  forecast_cost: ForecastCost | null;
}

export interface Meter {
  id: number;
  name: string;
  unit: string;
  serial_number: string | null;
  weather_overlay: boolean;
  advance_tolerance_pct: number;
}

export interface DashboardMeter extends Meter {
  last_reading: Reading | null;
  stats: MeterStats;
  current_tariff: Tariff | null;
}

export interface DashboardResponse {
  meters: DashboardMeter[];
}

export interface ConsumptionPoint {
  year: number;
  month: number;
  label: string;
  consumption: number | null;
}

export interface ConsumptionResponse {
  meter: Meter;
  series: ConsumptionPoint[];
}

export interface ReadingsResponse {
  meter: Meter;
  total: number;
  readings: Reading[];
}

export interface CostPoint {
  year: number;
  month: number;
  label: string;
  consumption: number | null;
  cost: number | null;
  tariff_id: number | null;
  price_per_unit: number | null;
  base_price_monthly: number | null;
  kwh_per_unit: number | null;
  energy_kwh: number | null;
}

export type AdvanceStatus = 'green' | 'yellow' | 'red';

export interface AdvancePayment {
  id: number;
  meter_id: number;
  amount_monthly: number;
  valid_from: string; // ISO, always first of month
  note: string | null;
}

export interface AdvanceMonth {
  year: number;
  month: number;
  label: string;
  cost: number | null;
  advance: number | null;
  difference: number | null; // advance - cost, positive = covered
  status: AdvanceStatus | null;
  is_forecast: boolean;
}

export interface YearMonth {
  year: number;
  month: number;
}

export interface AdvancePeriod {
  start: YearMonth;
  end: YearMonth;
  months_total: number;
  months_elapsed: number;
  months_estimated: number;
  months_without_advance: number;
  advances_paid: number | null;
  costs_so_far: number | null;
  balance_so_far: number | null;
  projected_advances: number | null;
  projected_costs: number | null;
  projected_balance: number | null;
  status: AdvanceStatus | null;
  break_even_advance: number | null; // ab break_even_from nötig, damit der Zeitraum bei 0 € endet
  break_even_from: YearMonth | null;
}

export interface CostsResponse {
  meter: Meter;
  series: CostPoint[];
  yearly_cost: number | null;
  forecast: ForecastCost | null;
  advance_months: AdvanceMonth[];
  period: AdvancePeriod | null;
}

export interface YearComparisonValue {
  consumption: number | null;
  cost: number | null;
}

export interface YearComparisonMonth {
  month: number;
  label_short: string;
  current: YearComparisonValue;
  previous: YearComparisonValue;
  deviation_pct: number | null;
  is_current_month: boolean;
}

export interface YearComparisonResponse {
  meter: Meter;
  year: number;
  previous_year: number;
  months: YearComparisonMonth[];
  totals: {
    current: number | null;
    previous: number | null;
    deviation_pct: number | null;
  };
}

export interface YearOverviewEntry {
  year: number;
  months: (number | null)[];
  costs: (number | null)[];
  total: number | null;
  total_cost: number | null;
  months_with_data: number;
  is_current: boolean;
  deviation_pct: number | null;
}

export interface YearOverviewResponse {
  meter: Meter;
  month_labels: string[];
  years: YearOverviewEntry[];
}

export interface WeatherPoint {
  year: number;
  month: number;
  label: string;
  consumption: number | null;
  temp_min: number | null;
  temp_avg: number | null;
  temp_max: number | null;
  hgt: number | null;
  consumption_per_hgt: number | null;
}

export interface WeatherResponse {
  meter: Meter;
  series: WeatherPoint[];
}
