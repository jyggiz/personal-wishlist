import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ItemForm } from '../components/ItemForm';
import { createItem, getItem, updateItem } from '../hooks/useItems';
import type { Item, ItemInput } from '../types';

export function AddEditItemPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);

  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    getItem(id)
      .then((it) => active && setItem(it))
      .catch((e) => active && setLoadError(e instanceof Error ? e.message : 'Failed to load item'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  async function onSubmit(input: ItemInput) {
    if (editing && id) {
      await updateItem(id, input);
      navigate(`/item/${id}`, { replace: true });
    } else {
      await createItem(input);
      navigate('/', { replace: true });
    }
  }

  return (
    <div className="page">
      <header className="page-header with-back">
        <button className="back-btn" type="button" onClick={() => navigate(-1)} aria-label="Back">
          ‹
        </button>
        <h1>{editing ? 'Edit item' : 'Add item'}</h1>
      </header>

      {loading && <p className="muted">Loading…</p>}
      {loadError && <p className="error-text">{loadError}</p>}

      {!loading && !loadError && (
        <ItemForm
          initial={item ?? undefined}
          submitLabel={editing ? 'Save changes' : 'Add to wishlist'}
          onSubmit={onSubmit}
        />
      )}
    </div>
  );
}
