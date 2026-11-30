"""JSON-Serialisierung für die UI-API (/ui-api)."""


def meter_to_dict(meter) -> dict:
    return {
        'id': meter.id,
        'name': meter.name,
        'unit': meter.unit,
        'serial_number': meter.serial_number,
        'weather_overlay': meter.weather_overlay,
        'advance_tolerance_pct': meter.advance_tolerance_pct,
    }


def reading_to_dict(reading) -> dict:
    return {
        'id': reading.id,
        'meter_id': reading.meter_id,
        'reading_date': reading.reading_date.isoformat(),
        'value': reading.value,
    }


def tariff_to_dict(tariff) -> dict:
    return {
        'id': tariff.id,
        'meter_id': tariff.meter_id,
        'name': tariff.name,
        'price_per_unit': tariff.price_per_unit,
        'base_price_monthly': tariff.base_price_monthly,
        'calorific_value': tariff.calorific_value,
        'z_number': tariff.z_number,
        'kwh_per_unit': tariff.kwh_per_unit,
        'valid_from': tariff.valid_from.isoformat(),
    }


def advance_to_dict(advance) -> dict:
    return {
        'id': advance.id,
        'meter_id': advance.meter_id,
        'amount_monthly': advance.amount_monthly,
        'valid_from': advance.valid_from.isoformat(),
        'note': advance.note,
    }
