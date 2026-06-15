import { Link } from 'react-router-dom';
import type { Item } from '../types';
import { imageUrl } from '../lib/image';

export function ItemCard({ item, partnerView = false }: { item: Item; partnerView?: boolean }) {
  return (
    <Link to={`/item/${item.id}`} className={'card' + (item.fulfilled ? ' fulfilled' : '')}>
      <div className="card-image">
        {item.imageId ? (
          <img src={imageUrl(item.imageId)} alt="" loading="lazy" />
        ) : (
          <div className="card-image-placeholder" aria-hidden="true">
            🎁
          </div>
        )}
        {partnerView && item.reservation && (
          <span className={'badge badge-' + item.reservation.status}>
            {item.reservation.status === 'bought' ? 'Bought' : 'Reserved'}
          </span>
        )}
        {item.fulfilled && <span className="badge badge-fulfilled">Got it</span>}
      </div>
      <div className="card-title">{item.title}</div>
    </Link>
  );
}
