"""Tests for advance payments, billing periods and the traffic-light status."""

from datetime import date

import pytest
from dateutil.relativedelta import relativedelta

from app.extensions import db
from app.models import AdvancePayment, Meter, MeterReading, Tariff
from app.services import billing


def _month_start(offset: int) -> date:
    return (date.today().replace(day=1) + relativedelta(months=offset))


def _ym(offset: int) -> tuple[int, int]:
    d = _month_start(offset)
    return d.year, d.month


def _add_tariff(meter_id, offset, price=0.30, base=10.0, day=1):
    db.session.add(Tariff(meter_id=meter_id, price_per_unit=price, base_price_monthly=base,
                          valid_from=_month_start(offset).replace(day=day)))
    db.session.commit()


def _add_advance(meter_id, offset, amount):
    db.session.add(AdvancePayment(meter_id=meter_id, amount_monthly=amount,
                                  valid_from=_month_start(offset)))
    db.session.commit()


def _add_linear_readings(meter_id, months_back=30):
    """Readings on the 1st of each month up to the current month, 100 units/month."""
    for i in range(months_back + 1):
        db.session.add(MeterReading(meter_id=meter_id, reading_date=_month_start(i - months_back),
                                    value=1000.0 + i * 100))
    db.session.commit()


@pytest.fixture
def strom(app, sample_meters):
    return db.session.get(Meter, sample_meters['Strom'])


class TestHelpers:
    def test_add_months(self):
        assert billing.add_months((2026, 11), 2) == (2027, 1)
        assert billing.add_months((2026, 1), -1) == (2025, 12)
        assert billing.add_months((2026, 5), 0) == (2026, 5)

    @pytest.mark.parametrize('cost, expected', [
        (90.0, 'green'),
        (100.0, 'green'),
        (105.0, 'yellow'),
        (105.01, 'red'),
    ])
    def test_status_boundaries(self, cost, expected):
        assert billing.status(cost, 100.0, 5.0) == expected

    def test_status_missing_values(self):
        assert billing.status(None, 100.0, 5.0) is None
        assert billing.status(50.0, None, 5.0) is None


class TestBillingPeriods:
    def test_no_tariff_no_period(self, strom):
        assert billing.billing_periods(strom) == []
        assert billing.current_billing_period(strom) is None

    def test_long_tariff_rolls_over_every_12_months(self, strom):
        _add_tariff(strom.id, -30)
        periods = billing.billing_periods(strom)
        assert periods == [
            (_ym(-30), _ym(-19)),
            (_ym(-18), _ym(-7)),
            (_ym(-6), _ym(5)),
        ]
        assert billing.current_billing_period(strom) == (_ym(-6), _ym(5))

    def test_new_tariff_starts_new_period(self, strom):
        _add_tariff(strom.id, -20)
        _add_tariff(strom.id, -5)
        assert billing.billing_periods(strom) == [
            (_ym(-20), _ym(-9)),
            (_ym(-8), _ym(-6)),
            (_ym(-5), _ym(6)),
        ]

    def test_mid_month_tariff_starts_next_month(self, strom):
        _add_tariff(strom.id, -3, day=15)
        assert billing.current_billing_period(strom) == (_ym(-2), _ym(9))


class TestAdvanceForMonth:
    def test_advance_change_within_year(self, strom):
        _add_advance(strom.id, -6, 80.0)
        _add_advance(strom.id, -2, 95.0)
        assert billing.advance_for_month(strom, *_ym(-7)) is None
        assert billing.advance_for_month(strom, *_ym(-3)).amount_monthly == 80.0
        assert billing.advance_for_month(strom, *_ym(-2)).amount_monthly == 95.0
        assert billing.advance_for_month(strom, *_ym(0)).amount_monthly == 95.0


class TestPeriodBalance:
    """100 units/month at 0.30 €/unit + 10 € base = 40 € per month."""

    def test_no_tariff(self, strom):
        assert billing.period_balance(strom) is None

    def test_balance_and_projection(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        _add_advance(strom.id, -5, 50.0)

        result = billing.period_balance(strom)
        assert result['months_total'] == 12
        assert result['months_elapsed'] == 5
        assert result['months_without_advance'] == 0
        assert result['costs_so_far'] == pytest.approx(200.0)
        assert result['balance_so_far'] == pytest.approx(50.0)
        assert result['projected_costs'] == pytest.approx(480.0)
        assert result['projected_balance'] == pytest.approx(120.0)
        assert result['status'] == 'green'
        # 6 × 50 € bis inkl. laufendem Monat gezahlt, 480 € Kosten -> (480 - 300) / 6 Restmonate
        assert result['break_even_advance'] == pytest.approx(30.0)
        assert (result['break_even_from']['year'], result['break_even_from']['month']) == _ym(1)

    def test_break_even_after_advance_change_mid_period(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        _add_advance(strom.id, -5, 50.0)
        _add_advance(strom.id, -2, 30.0)  # gesenkt, z. B. um die Differenz anzulegen

        result = billing.period_balance(strom)
        # gezahlt: 3 × 50 + 3 × 30 = 240 -> (480 - 240) / 6
        assert result['projected_balance'] == pytest.approx(3 * 50 + 9 * 30 - 480)
        assert result['break_even_advance'] == pytest.approx(40.0)

    def test_break_even_never_negative(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        _add_advance(strom.id, -5, 200.0)
        assert billing.period_balance(strom)['break_even_advance'] == 0.0

    def test_break_even_none_in_last_month_of_period(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -11)
        _add_advance(strom.id, -11, 50.0)
        result = billing.period_balance(strom)
        assert result['break_even_advance'] is None
        assert result['break_even_from'] is None

    @pytest.mark.parametrize('advance, expected', [(39.0, 'yellow'), (38.0, 'red')])
    def test_projection_status(self, strom, advance, expected):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        _add_advance(strom.id, -5, advance)
        assert billing.period_balance(strom)['status'] == expected

    def test_tolerance_from_meter(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        _add_advance(strom.id, -5, 38.0)
        strom.advance_tolerance_pct = 10.0
        db.session.commit()
        assert billing.period_balance(strom)['status'] == 'yellow'

    def test_months_without_advance_are_excluded(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        _add_advance(strom.id, -2, 50.0)

        result = billing.period_balance(strom)
        assert result['months_without_advance'] == 3
        assert result['months_elapsed'] == 2
        assert result['balance_so_far'] == pytest.approx(20.0)
        assert result['projected_balance'] == pytest.approx(90.0)

    def test_without_any_advance(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -5)
        result = billing.period_balance(strom)
        assert result['balance_so_far'] is None
        assert result['projected_balance'] is None
        assert result['status'] is None


class TestAdvanceMonths:
    def test_monthly_status_and_forecast_flag(self, strom):
        _add_linear_readings(strom.id)
        _add_tariff(strom.id, -24)
        _add_advance(strom.id, -24, 39.0)

        months = billing.advance_months(strom, months=6)
        assert len(months) == 6
        past = months[0]
        assert past['cost'] == pytest.approx(40.0)
        assert past['difference'] == pytest.approx(-1.0)
        assert past['status'] == 'yellow'
        assert [m['is_forecast'] for m in months] == [False] * 5 + [True]
