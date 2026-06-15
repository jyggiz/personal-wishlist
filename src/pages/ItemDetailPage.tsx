import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReserveControls } from '../components/ReserveControls';
import { deleteItem, getItem, updateItem } from '../hooks/useItems';
import { imageUrl } from '../lib/image';
import type { Item } from '../types';

function formatDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    getItem(id)
      .then((it) => active && setItem(it))
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Failed to load item'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  async function onDelete() {
    if (!item) return;
    if (!confirm('Delete this item? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await deleteItem(item.id);
      navigate('/', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete item');
      setDeleting(false);
    }
  }

  async function onToggleFulfilled() {
    if (!item) return;
    setToggling(true);
    try {
      const updated = await updateItem(item.id, { fulfilled: !item.fulfilled });
      setItem(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update item');
    } finally {
      setToggling(false);
    }
  }

  const isOwner = item != null && user != null && item.owner === user;
  const desiredBy = formatDate(item?.desiredBy);
  const createdAt = formatDate(item?.createdAt);

  return (
    <div className="page">
      <header className="page-header with-back">
        <button className="back-btn" type="button" onClick={() => navigate(-1)} aria-label="Back">
          ‹
        </button>
        <h1>Item</h1>
      </header>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error-text">{error}</p>}

      {item && (
        <article className="detail">
          <div className="detail-image">
            {item.imageId ? (
              <img src={imageUrl(item.imageId)} alt="" />
            ) : (
              <div className="card-image-placeholder" aria-hidden="true">🎁</div>
            )}
            {!isOwner && item.reservation && (
              <span className={'badge badge-' + item.reservation.status}>
                {item.reservation.status === 'bought' ? 'Bought' : 'Reserved'}
              </span>
            )}
          </div>

          <h2 className="detail-title">{item.title}</h2>

          {item.price != null && (
            <p className="detail-price">
              {item.price}
              {item.currency ? ` ${item.currency}` : ''}
            </p>
          )}

          {item.description && <p className="detail-desc">{item.description}</p>}

          <dl className="detail-meta">
            {item.link && (
              <div className="detail-meta-row">
                <dt>Link</dt>
                <dd>
                  <a href={item.link} target="_blank" rel="noopener noreferrer">
                    Open link ↗
                  </a>
                </dd>
              </div>
            )}
            {desiredBy && (
              <div className="detail-meta-row">
                <dt>Wanted by</dt>
                <dd>{desiredBy}</dd>
              </div>
            )}
            {createdAt && (
              <div className="detail-meta-row">
                <dt>Added</dt>
                <dd>{createdAt}</dd>
              </div>
            )}
          </dl>

          {isOwner && (
            <div className="detail-actions">
              <Link className="btn full" to={`/item/${item.id}/edit`}>
                Edit
              </Link>
              <button
                className={'btn full' + (item.fulfilled ? '' : ' primary')}
                type="button"
                onClick={onToggleFulfilled}
                disabled={toggling}
              >
                {toggling ? '…' : item.fulfilled ? 'Unmark as fulfilled' : 'Got it! Mark as fulfilled'}
              </button>
              <button className="btn danger full" type="button" onClick={onDelete} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          )}

          {!isOwner && item.reservation !== undefined && (
            <ReserveControls item={item} onUpdate={setItem} />
          )}
        </article>
      )}
    </div>
  );
}
