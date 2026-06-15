import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { removeReservation, setReservation } from '../hooks/useItems';
import type { Item } from '../types';

interface Props {
  item: Item;
  onUpdate: (updated: Item) => void;
}

export function ReserveControls({ item, onUpdate }: Props) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const res = item.reservation;
  const myReservation = res?.by === user;

  async function reserve(status: 'reserved' | 'bought') {
    setBusy(true);
    setError(null);
    try {
      const updated = await setReservation(item.id, item.owner, status);
      onUpdate({ ...item, reservation: updated });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function unreserve() {
    setBusy(true);
    setError(null);
    try {
      await removeReservation(item.id, item.owner);
      onUpdate({ ...item, reservation: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  if (myReservation && res) {
    return (
      <div className="reserve-controls">
        <p className="reserve-status">
          {res.status === 'bought' ? 'You marked this as bought' : 'You reserved this'}
        </p>
        {res.status === 'reserved' ? (
          <button className="btn primary full" type="button" onClick={() => reserve('bought')} disabled={busy}>
            {busy ? '…' : 'Mark as bought'}
          </button>
        ) : (
          <button className="btn full" type="button" onClick={() => reserve('reserved')} disabled={busy}>
            {busy ? '…' : 'Move back to reserved'}
          </button>
        )}
        <button className="btn danger full" type="button" onClick={unreserve} disabled={busy}>
          {busy ? '…' : 'Remove reservation'}
        </button>
        {error && <p className="error-text">{error}</p>}
      </div>
    );
  }

  return (
    <div className="reserve-controls">
      <button className="btn primary full" type="button" onClick={() => reserve('reserved')} disabled={busy}>
        {busy ? '…' : 'Reserve for myself'}
      </button>
      <button className="btn full" type="button" onClick={() => reserve('bought')} disabled={busy}>
        {busy ? '…' : 'Already bought this'}
      </button>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
