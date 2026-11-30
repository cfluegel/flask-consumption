import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { AdvancePayment, Meter } from '../api/types';
import { deNumber, euro, parseDeNumber } from '../lib/format';
import { formatMonthDe, toMonthInput } from '../lib/advance';
import { LoadingSpinner } from './LoadingSpinner';
import { ErrorBanner } from './ErrorBanner';
import { ConfirmDialog } from './ConfirmDialog';
import { DataTable } from './DataTable';

interface AdvanceFormState {
  amount: string;
  validFrom: string; // YYYY-MM
  note: string;
}

const emptyForm: AdvanceFormState = { amount: '', validFrom: '', note: '' };

export function AdvanceSection({ meter }: { meter: Meter }) {
  const [advances, setAdvances] = useState<AdvancePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<AdvanceFormState>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<AdvancePayment | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<AdvancePayment[]>(`/ui-api/meters/${meter.id}/advances`);
      setAdvances(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unbekannter Fehler');
    } finally {
      setLoading(false);
    }
  }, [meter.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (advance: AdvancePayment) => {
    setEditId(advance.id);
    setForm({
      amount: deNumber(advance.amount_monthly),
      validFrom: toMonthInput(advance.valid_from),
      note: advance.note ?? '',
    });
    setFormError(null);
    setShowForm(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseDeNumber(form.amount);
    if (amount === null) {
      setFormError('Bitte einen gültigen Abschlag eingeben.');
      return;
    }
    if (!form.validFrom) {
      setFormError('Bitte den Monat angeben, ab dem der Abschlag gilt.');
      return;
    }
    const payload = {
      amount_monthly: amount,
      valid_from: form.validFrom,
      note: form.note.trim() === '' ? null : form.note.trim(),
    };
    setSaving(true);
    try {
      if (editId === null) {
        await api.post(`/ui-api/meters/${meter.id}/advances`, payload);
      } else {
        await api.put(`/ui-api/advances/${editId}`, payload);
      }
      setShowForm(false);
      setFormError(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFormError('Für diesen Monat existiert bereits ein Abschlag');
      } else {
        setFormError(err instanceof ApiError ? err.message : 'Unbekannter Fehler');
      }
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/ui-api/advances/${deleteTarget.id}`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteTarget(null);
      setError(err instanceof ApiError ? err.message : 'Unbekannter Fehler');
    }
  };

  return (
    <div className="mt-1">
      <div className="page-header">
        <h3>Abschläge</h3>
        <button type="button" className="btn btn-primary btn-small" onClick={openCreate}>
          Abschlag hinzufügen
        </button>
      </div>

      {loading && <LoadingSpinner />}
      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {!loading &&
        !error &&
        (advances.length === 0 ? (
          <p className="text-secondary">Noch keine Abschläge hinterlegt.</p>
        ) : (
          <DataTable>
            <thead>
              <tr>
                <th>Gültig ab</th>
                <th className="num">Abschlag (€/Monat)</th>
                <th>Notiz</th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {advances.map((advance) => (
                <tr key={advance.id}>
                  <td>{formatMonthDe(advance.valid_from)}</td>
                  <td className="num">{euro(advance.amount_monthly)}</td>
                  <td>{advance.note ?? '-'}</td>
                  <td>
                    <div className="actions-cell">
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => openEdit(advance)}
                      >
                        Bearbeiten
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-small"
                        onClick={() => setDeleteTarget(advance)}
                      >
                        Löschen
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      {showForm && (
        <form onSubmit={(e) => void submit(e)} className="mt-1">
          <h3>{editId === null ? 'Neuer Abschlag' : 'Abschlag bearbeiten'}</h3>
          {formError && <ErrorBanner message={formError} />}
          <div className="form-field">
            <label htmlFor={`advance-amount-${meter.id}`}>Abschlag (€/Monat)</label>
            <input
              id={`advance-amount-${meter.id}`}
              type="text"
              inputMode="decimal"
              placeholder="z. B. 85,00"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor={`advance-month-${meter.id}`}>Gültig ab Monat</label>
            <input
              id={`advance-month-${meter.id}`}
              type="month"
              value={form.validFrom}
              onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor={`advance-note-${meter.id}`}>Notiz (optional)</label>
            <input
              id={`advance-note-${meter.id}`}
              type="text"
              placeholder="z. B. Anpassung nach Jahresabrechnung"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Speichern …' : 'Speichern'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
              Abbrechen
            </button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Abschlag löschen"
        message={
          deleteTarget
            ? `Abschlag ab ${formatMonthDe(deleteTarget.valid_from)} wirklich löschen?`
            : ''
        }
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
