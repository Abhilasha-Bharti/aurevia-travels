import { useState, useEffect } from 'react';
import type { IMedia } from '@aurevia/shared-types';
import * as placeApi from '../api/place.api';
import { resolveMediaUrl } from '@/lib/media-utils';

interface MediaManagerProps {
  placeId: string;
}

/**
 * Place Media Manager — Admin Component
 *
 * Manages the full media lifecycle for a place:
 * - View gallery with ordered media
 * - Add media by URL
 * - Set primary/cover image
 * - Update alt text
 * - Reorder via move up/down
 * - Delete media items
 */
export function MediaManager({ placeId }: MediaManagerProps) {
  const [media, setMedia] = useState<IMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [operationLoading, setOperationLoading] = useState<string | null>(null);

  // Add form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Editing alt text
  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [editingAltValue, setEditingAltValue] = useState('');

  async function loadMedia() {
    try {
      setLoading(true);
      setError(null);
      const data = await placeApi.listPlaceMedia(placeId);
      setMedia(data);
    } catch {
      setError('Failed to load media');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMedia();
  }, [placeId]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) return;
    try {
      setAdding(true);
      setError(null);
      
      const formData = new FormData();
      formData.append('file', selectedFile);
      
      await placeApi.uploadPlaceMedia(placeId, formData);
      
      handleCancelUpload();
      await loadMedia();
    } catch {
      setError('Failed to upload media');
    } finally {
      setAdding(false);
    }
  }

  function handleCancelUpload() {
    setShowAddForm(false);
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File is too large. Maximum size is 10MB.');
      return;
    }

    setSelectedFile(file);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSetPrimary(mediaId: string) {
    try {
      setOperationLoading(mediaId);
      await placeApi.updatePlaceMedia(placeId, mediaId, { isPrimary: true });
      await loadMedia();
    } catch {
      setError('Failed to set cover image');
    } finally {
      setOperationLoading(null);
    }
  }

  async function handleDelete(mediaId: string) {
    try {
      setOperationLoading(mediaId);
      await placeApi.deletePlaceMedia(placeId, mediaId);
      await loadMedia();
    } catch {
      setError('Failed to delete media');
    } finally {
      setOperationLoading(null);
    }
  }

  async function handleSaveAlt(mediaId: string) {
    try {
      setOperationLoading(mediaId);
      await placeApi.updatePlaceMedia(placeId, mediaId, { alt: editingAltValue });
      setEditingAltId(null);
      await loadMedia();
    } catch {
      setError('Failed to update alt text');
    } finally {
      setOperationLoading(null);
    }
  }

  async function handleMove(mediaId: string, direction: 'up' | 'down') {
    const currentIndex = media.findIndex((m) => m.id === mediaId);
    if (currentIndex < 0) return;
    const swapIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (swapIndex < 0 || swapIndex >= media.length) return;

    const newOrder = [...media];
    [newOrder[currentIndex], newOrder[swapIndex]] = [newOrder[swapIndex]!, newOrder[currentIndex]!];
    const mediaIds = newOrder.map((m) => m.id);

    try {
      setOperationLoading(mediaId);
      const reordered = await placeApi.reorderPlaceMedia(placeId, { mediaIds });
      setMedia(reordered);
    } catch {
      setError('Failed to reorder media');
    } finally {
      setOperationLoading(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#D4AF37] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-3 text-red-500 underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Media Grid */}
      {media.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-gray-300 p-8 text-center">
          <p className="text-sm font-medium text-gray-500">No media yet</p>
          <p className="mt-1 text-xs text-gray-400">
            Add images to create a gallery for this place.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((item, index) => (
            <div
              key={item.id}
              className={`group relative overflow-hidden rounded-lg border bg-white shadow-sm transition ${
                item.isPrimary
                  ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              {/* Image */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100">
                <img
                  src={resolveMediaUrl(item.url)}
                  alt={item.alt || 'Place image'}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '';
                    (e.target as HTMLImageElement).alt = 'Failed to load image';
                    (e.target as HTMLImageElement).className =
                      'h-full w-full flex items-center justify-center bg-gray-200';
                  }}
                />
                {item.isPrimary && (
                  <span className="absolute left-2 top-2 rounded bg-[#D4AF37] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                    Cover
                  </span>
                )}
                {operationLoading === item.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="p-3">
                {/* Alt text */}
                {editingAltId === item.id ? (
                  <div className="mb-2 flex gap-2">
                    <input
                      type="text"
                      value={editingAltValue}
                      onChange={(e) => setEditingAltValue(e.target.value)}
                      className="flex-1 rounded border border-gray-300 px-2 py-1 text-xs focus:border-[#0B2345] focus:outline-none"
                      placeholder="Alt text for accessibility"
                    />
                    <button
                      onClick={() => handleSaveAlt(item.id)}
                      className="rounded bg-[#0B2345] px-2 py-1 text-xs text-white hover:bg-slate-800"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingAltId(null)}
                      className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setEditingAltId(item.id);
                      setEditingAltValue(item.alt);
                    }}
                    className="mb-2 block w-full truncate text-left text-xs text-gray-500 hover:text-gray-700"
                    title={item.alt || 'Click to add alt text'}
                  >
                    {item.alt ? `Alt: ${item.alt}` : '+ Add alt text'}
                  </button>
                )}

                <div className="flex items-center justify-between gap-1">
                  <div className="flex gap-1">
                    {/* Move Up */}
                    <button
                      onClick={() => handleMove(item.id, 'up')}
                      disabled={index === 0 || operationLoading !== null}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30"
                      aria-label="Move up"
                      title="Move up"
                    >
                      ↑
                    </button>
                    {/* Move Down */}
                    <button
                      onClick={() => handleMove(item.id, 'down')}
                      disabled={index === media.length - 1 || operationLoading !== null}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30"
                      aria-label="Move down"
                      title="Move down"
                    >
                      ↓
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {!item.isPrimary && (
                      <button
                        onClick={() => handleSetPrimary(item.id)}
                        disabled={operationLoading !== null}
                        className="rounded px-2 py-1 text-xs text-[#D4AF37] hover:bg-amber-50 disabled:opacity-50"
                        title="Set as cover image"
                      >
                        Set Cover
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(item.id)}
                      disabled={operationLoading !== null}
                      className="rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50"
                      title="Remove media"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Media Form */}
      {showAddForm ? (
        <form onSubmit={handleAdd} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <h4 className="mb-3 text-sm font-semibold text-gray-700">Upload Image</h4>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600" htmlFor="media-file">
                Select Image File *
              </label>
              <input
                id="media-file"
                type="file"
                accept="image/jpeg, image/png, image/webp"
                onChange={handleFileSelect}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
              />
              <p className="mt-1 text-xs text-gray-500">Supported formats: JPG, PNG, WEBP. Max size: 10MB.</p>
            </div>
            
            {/* Preview */}
            {previewUrl && (
              <div className="relative aspect-video w-full max-w-xs overflow-hidden rounded-lg bg-gray-100">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={adding || !selectedFile}
                className="rounded-lg bg-[#0B2345] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
              >
                {adding ? 'Uploading…' : 'Upload Image'}
              </button>
              <button
                type="button"
                onClick={handleCancelUpload}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="rounded-lg border-2 border-dashed border-gray-300 px-4 py-3 text-sm font-medium text-gray-500 transition hover:border-[#0B2345] hover:text-[#0B2345]"
        >
          + Upload Image
        </button>
      )}
    </div>
  );
}
