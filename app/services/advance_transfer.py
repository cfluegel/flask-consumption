"""Export/Import der Abschläge – gemeinsam für Admin-UI und CLI."""
from datetime import datetime

from ..extensions import db
from ..models import AdvancePayment


def export_advances() -> list[dict]:
    advances = AdvancePayment.query.order_by(AdvancePayment.meter_id, AdvancePayment.valid_from).all()
    return [
        {
            'meter_id': a.meter_id,
            'amount_monthly': a.amount_monthly,
            'valid_from': a.valid_from.isoformat(),
            'note': a.note,
        }
        for a in advances
    ]


def import_advances(items: list[dict], meter_id_map: dict) -> tuple[int, int]:
    """Legt Abschläge an; Duplikate (Zähler + Monat) und unbekannte Zähler werden übersprungen.

    Returns (created, skipped).
    """
    created = skipped = 0
    for item in items:
        new_meter_id = meter_id_map.get(item['meter_id'])
        if new_meter_id is None:
            skipped += 1
            continue

        valid_from = datetime.fromisoformat(item['valid_from']).date().replace(day=1)
        if AdvancePayment.query.filter_by(meter_id=new_meter_id, valid_from=valid_from).first():
            skipped += 1
            continue

        db.session.add(AdvancePayment(
            meter_id=new_meter_id,
            amount_monthly=item['amount_monthly'],
            valid_from=valid_from,
            note=item.get('note'),
        ))
        created += 1

    db.session.commit()
    return created, skipped
