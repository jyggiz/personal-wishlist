import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { Item, ItemInput } from '../types';
import { imageUrl, uploadImage } from '../lib/image';

const CURRENCIES = ['USD', 'EUR', 'KZT', 'RUB', 'GBP'];

interface ItemFormProps {
  initial?: Item;
  submitLabel: string;
  onSubmit: (input: ItemInput) => Promise<void>;
}

export function ItemForm({ initial, submitLabel, onSubmit }: ItemFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : '');
  const [currency, setCurrency] = useState(initial?.currency ?? 'USD');
  const [link, setLink] = useState(initial?.link ?? '');
  const [desiredBy, setDesiredBy] = useState(initial?.desiredBy ?? '');

  // Image: an existing stored id, plus an optionally-picked new file.
  const [imageId, setImageId] = useState<string | undefined>(initial?.imageId);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(
    initial?.imageId ? imageUrl(initial.imageId) : null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Revoke object URLs created for local previews to avoid leaks.
  useEffect(() => {
    return () => {
      if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function removeImage() {
    if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    setFile(null);
    setImageId(undefined);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      let finalImageId = imageId;
      if (file) finalImageId = await uploadImage(file);

      await onSubmit({
        title: trimmed,
        description: description.trim() || undefined,
        price: price ? Number(price) : undefined,
        currency: price ? currency : undefined,
        link: link.trim() || undefined,
        desiredBy: desiredBy || undefined,
        imageId: finalImageId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item');
      setBusy(false);
    }
  }

  return (
    <form className="item-form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Title *</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
          placeholder="What do you wish for?"
          autoFocus={!initial}
        />
      </label>

      <div className="field">
        <span>Photo</span>
        <div className="image-picker">
          {preview ? (
            <div className="image-preview">
              <img src={preview} alt="" />
              <button type="button" className="image-remove" onClick={removeImage} aria-label="Remove photo">
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="image-drop"
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="image-drop-emoji" aria-hidden="true">📷</span>
              <span>Add a photo</span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={pickFile}
          />
          {preview && (
            <button
              type="button"
              className="btn small"
              onClick={() => fileInputRef.current?.click()}
            >
              Change photo
            </button>
          )}
        </div>
      </div>

      <label className="field">
        <span>Description</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Colour, size, any details…"
        />
      </label>

      <div className="field-row">
        <label className="field grow">
          <span>Price</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
          />
        </label>
        <label className="field">
          <span>Currency</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Link</span>
        <input
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://…"
        />
      </label>

      <label className="field">
        <span>Wish to buy by</span>
        <input type="date" value={desiredBy} onChange={(e) => setDesiredBy(e.target.value)} />
      </label>

      {error && <p className="error-text">{error}</p>}

      <button className="btn primary full" type="submit" disabled={busy || !title.trim()}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
