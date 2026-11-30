"""Abschläge, Abrechnungszeiträume und Ampel (Kosten vs. Abschlag).

Abrechnungszeitraum: beginnt mit dem ersten Monat, in dem ein Tarif gilt
(gleiche Regel wie tariff_for_month: valid_from ≤ Monatserster). Jeder neue
Tarif startet einen neuen Zeitraum; läuft ein Tarif länger, beginnt alle
12 Monate ein neuer Zeitraum.

Salden: positiv = Guthaben (mehr Abschlag gezahlt als verbraucht).
Monate ohne hinterlegten Abschlag fließen nicht in Salden ein.
"""
from datetime import date

from ..models import AdvancePayment, Tariff
from . import costs as costs_service

YearMonth = tuple[int, int]


def add_months(ym: YearMonth, n: int) -> YearMonth:
    index = ym[0] * 12 + (ym[1] - 1) + n
    return index // 12, index % 12 + 1


def _month_index(ym: YearMonth) -> int:
    return ym[0] * 12 + ym[1]


def _today_ym() -> YearMonth:
    today = date.today()
    return today.year, today.month


def advance_for_month(meter, year: int, month: int) -> 'AdvancePayment | None':
    first_of_month = date(year, month, 1)
    return (AdvancePayment.query
            .filter_by(meter_id=meter.id)
            .filter(AdvancePayment.valid_from <= first_of_month)
            .order_by(AdvancePayment.valid_from.desc())
            .first())


def billing_periods(meter) -> list[tuple[YearMonth, YearMonth]]:
    """Alle Abrechnungszeiträume (start, end inklusive), aufsteigend.

    Der letzte Tarif rollt in 12-Monats-Blöcken bis einschließlich des
    Zeitraums, der den laufenden Monat enthält.
    """
    starts: list[YearMonth] = []
    for tariff in Tariff.query.filter_by(meter_id=meter.id).order_by(Tariff.valid_from).all():
        v = tariff.valid_from
        start = (v.year, v.month) if v.day == 1 else add_months((v.year, v.month), 1)
        if not starts or starts[-1] != start:
            starts.append(start)

    today_ym = _today_ym()
    periods = []
    for i, start in enumerate(starts):
        next_start = starts[i + 1] if i + 1 < len(starts) else None
        current = start
        while True:
            end = add_months(current, 11)
            if next_start is not None and _month_index(end) >= _month_index(next_start):
                periods.append((current, add_months(next_start, -1)))
                break
            periods.append((current, end))
            if next_start is None and _month_index(end) >= _month_index(today_ym):
                break
            current = add_months(end, 1)
    return periods


def current_billing_period(meter) -> tuple[YearMonth, YearMonth] | None:
    today_idx = _month_index(_today_ym())
    for start, end in billing_periods(meter):
        if _month_index(start) <= today_idx <= _month_index(end):
            return start, end
    return None


def status(cost: float | None, advance: float | None, tolerance_pct: float) -> str | None:
    """green: Kosten ≤ Abschlag, yellow: bis Toleranz darüber, red: darüber."""
    if cost is None or advance is None:
        return None
    if cost <= advance:
        return 'green'
    if cost <= advance * (1 + tolerance_pct / 100):
        return 'yellow'
    return 'red'


def _consumption_by_month(meter) -> dict[YearMonth, float]:
    result = {}
    for label, value in meter.get_monthly_consumption(months=None, newest_first=False):
        if value is not None:
            result[costs_service.parse_month_label(label)] = value
    return result


def estimate_month_consumption(meter, ym: YearMonth,
                               consumption: dict[YearMonth, float]) -> float | None:
    """Saisonale Schätzung analog Meter.get_prediction_seasonal, für beliebige Monate.

    Gleicher Monat im Vorjahr × (letzte 3 vollständige Monate / dieselben
    3 Monate ein Jahr früher). Fallback: 3-Monats-Durchschnitt.
    """
    last_year = consumption.get(add_months(ym, -12))
    if last_year is None:
        return meter.get_3month_average()

    today_ym = _today_ym()
    recent = [consumption.get(add_months(today_ym, -i)) for i in range(1, 4)]
    previous = [consumption.get(add_months(today_ym, -i - 12)) for i in range(1, 4)]
    pairs = [(r, p) for r, p in zip(recent, previous) if r is not None and p is not None]
    previous_sum = sum(p for _, p in pairs)
    if not pairs or previous_sum <= 0:
        return last_year
    return last_year * (sum(r for r, _ in pairs) / previous_sum)


def _cost_for(meter, ym: YearMonth, consumption: float | None) -> float | None:
    if consumption is None:
        return None
    tariff = costs_service.tariff_for_month(meter, *ym)
    if tariff is None:
        return None
    return consumption * tariff.price_per_unit + tariff.base_price_monthly


def advance_months(meter, months: int = 24) -> list[dict]:
    """Ampel je Monat (älteste zuerst); laufender Monat mit Kostenprognose."""
    tolerance = meter.advance_tolerance_pct
    today_ym = _today_ym()
    forecast = costs_service.forecast_cost_current_month(meter)

    result = []
    for entry in costs_service.monthly_costs(meter, months=months, newest_first=False):
        ym = (entry['year'], entry['month'])
        is_forecast = ym == today_ym
        cost = (forecast['cost'] if forecast else None) if is_forecast else entry['cost']
        advance = advance_for_month(meter, *ym)
        amount = advance.amount_monthly if advance else None
        result.append({
            'year': ym[0],
            'month': ym[1],
            'label': entry['label'],
            'cost': cost,
            'advance': amount,
            'difference': amount - cost if amount is not None and cost is not None else None,
            'status': status(cost, amount, tolerance),
            'is_forecast': is_forecast,
        })
    return result


def period_balance(meter) -> dict | None:
    """Saldo des laufenden Abrechnungszeitraums: bisher + Hochrechnung bis Ende.

    Bisher: abgeschlossene Monate mit tatsächlichen Kosten.
    Hochrechnung: tatsächliche Kosten, sonst Prognose (laufender Monat)
    bzw. saisonale Schätzung (fehlende und zukünftige Monate).
    """
    period = current_billing_period(meter)
    if period is None:
        return None
    start, end = period

    today_ym = _today_ym()
    actual = {(e['year'], e['month']): e['cost']
              for e in costs_service.monthly_costs(meter, months=None, newest_first=False)}
    consumption = _consumption_by_month(meter)
    forecast = costs_service.forecast_cost_current_month(meter)

    advances_paid = costs_so_far = 0.0
    projected_advances = projected_costs = 0.0
    months_elapsed = months_without_advance = 0
    months_estimated = months_remaining = 0
    advances_until_now = 0.0
    has_projection = True

    ym = start
    while _month_index(ym) <= _month_index(end):
        advance = advance_for_month(meter, *ym)
        is_past = _month_index(ym) < _month_index(today_ym)
        cost = actual.get(ym) if _month_index(ym) <= _month_index(today_ym) else None
        if ym == today_ym:
            cost = forecast['cost'] if forecast else None

        if advance is None:
            months_without_advance += 1
        else:
            if is_past and cost is not None:
                advances_paid += advance.amount_monthly
                costs_so_far += cost
                months_elapsed += 1
            if _month_index(ym) <= _month_index(today_ym):
                advances_until_now += advance.amount_monthly
            else:
                months_remaining += 1

            projected = cost
            if projected is None:
                projected = _cost_for(meter, ym, estimate_month_consumption(meter, ym, consumption))
                months_estimated += 1
            if projected is None:
                has_projection = False
            else:
                projected_costs += projected
                projected_advances += advance.amount_monthly
        ym = add_months(ym, 1)

    has_advances = months_without_advance < _month_index(end) - _month_index(start) + 1
    projected_ok = has_advances and has_projection

    # Ausgleichs-Abschlag: ab nächstem Monat nötig, damit der Zeitraum bei 0 € endet
    break_even = None
    if projected_ok and months_remaining > 0:
        break_even = max(0.0, (projected_costs - advances_until_now) / months_remaining)
    return {
        'start': {'year': start[0], 'month': start[1]},
        'end': {'year': end[0], 'month': end[1]},
        'months_total': _month_index(end) - _month_index(start) + 1,
        'months_elapsed': months_elapsed,
        'months_estimated': months_estimated,
        'months_without_advance': months_without_advance,
        'advances_paid': advances_paid if has_advances else None,
        'costs_so_far': costs_so_far if has_advances else None,
        'balance_so_far': advances_paid - costs_so_far if has_advances else None,
        'projected_advances': projected_advances if projected_ok else None,
        'projected_costs': projected_costs if projected_ok else None,
        'projected_balance': projected_advances - projected_costs if projected_ok else None,
        'status': (status(projected_costs, projected_advances, meter.advance_tolerance_pct)
                   if projected_ok else None),
        'break_even_advance': break_even,
        'break_even_from': ({'year': add_months(today_ym, 1)[0], 'month': add_months(today_ym, 1)[1]}
                            if break_even is not None else None),
    }
