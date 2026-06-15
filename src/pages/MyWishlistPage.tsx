import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useItems } from '../hooks/useItems';
import { ItemCard } from '../components/ItemCard';
import { USERS } from '../types';

export function MyWishlistPage() {
  const { user } = useAuth();
  const { items, loading, error } = useItems(user!);

  return (
    <div className="page">
      <header className="page-header">
        <h1>My Wishlist</h1>
        <p className="muted">{USERS[user!].name}</p>
      </header>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && !error && items.length === 0 && (
        <div className="empty">
          <div className="empty-emoji" aria-hidden="true">🎁</div>
          <p>Your wishlist is empty.</p>
          <Link to="/add" className="btn primary">
            Add your first item
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <div className="grid">
          {items.map((it) => (
            <ItemCard key={it.id} item={it} />
          ))}
        </div>
      )}
    </div>
  );
}
