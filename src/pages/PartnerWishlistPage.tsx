import { useAuth } from '../context/AuthContext';
import { useItems } from '../hooks/useItems';
import { ItemCard } from '../components/ItemCard';
import { USERS, partnerOf } from '../types';

export function PartnerWishlistPage() {
  const { user } = useAuth();
  const partner = partnerOf(user!);
  const { items, loading, error } = useItems(partner);

  return (
    <div className="page">
      <header className="page-header">
        <h1>{USERS[partner].name}&rsquo;s Wishlist</h1>
        <p className="muted">Tap an item to reserve it (secretly)</p>
      </header>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error-text">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="muted">{USERS[partner].name} hasn&rsquo;t added anything yet.</p>
      )}

      {items.length > 0 && (
        <div className="grid">
          {items.map((it) => (
            <ItemCard key={it.id} item={it} partnerView />
          ))}
        </div>
      )}
    </div>
  );
}
