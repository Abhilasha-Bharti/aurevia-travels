import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { ArrowDown, ArrowUp, Plus, Star, Trash2, UploadCloud } from 'lucide-react';
import { Permission, type IMedia } from '@aurevia/shared-types';
import type { RootState } from '@/store';
import { resolveMediaUrl } from '@/lib/media-utils';
import { hasPermission } from '@/lib/permissions';
import { Alert, Badge, Button, Card, Skeleton } from '@/components/ui';
import { ConfirmDialog } from '@/components/shared';
import * as hotelApi from '../api/hotel.api';

interface MediaManagerProps {
  hotelId: string;
}

const MAX_IMAGE_SIZE = 15 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

/**
 * Hotel Media Manager — Admin Component
 *
 * Manages hotel property imagery with permission-aware upload,
 * primary cover designation, ordering, alt-text editing, and confirmed deletion.
 */
export function MediaManager({ hotelId }: MediaManagerProps) {
  const user = useSelector((state: RootState) => state.auth.user);
  const canUpload = hasPermission(user, Permission.ACCOMMODATIONS_CREATE);
  const canUpdateMedia = hasPermission(user, Permission.ACCOMMODATIONS_UPDATE);
  const canDeleteMedia = hasPermission(user, Permission.ACCOMMODATIONS_DELETE);

  const [media, setMedia] = useState<IMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [operationLoading, setOperationLoading] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [editingAltValue, setEditingAltValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<IMedia | null>(null);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  const loadMedia = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await hotelApi.listHotelMedia(hotelId);
      setMedia(data);
    } catch {
      setError('Failed to load hotel media assets.');
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => {
    let active = true;
    hotelApi
      .listHotelMedia(hotelId)
      .then((data) => {
        if (!active) return;
        setMedia(data);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Failed to load hotel media assets.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hotelId]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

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

    const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
    const validType =
      ALLOWED_IMAGE_TYPES.includes(file.type) ||
      ['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext);

    if (!validType) {
      setError('Unsupported format. Please select a JPG, PNG, WebP, or AVIF image.');
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError('File exceeds maximum allowed image size of 15 MB.');
      return;
    }

    setError(null);
    setSelectedFile(file);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile || adding || !canUpload) return;

    try {
      setAdding(true);
      setError(null);
      const formData = new FormData();
      formData.append('file', selectedFile);
      await hotelApi.uploadHotelMedia(hotelId, formData);
      handleCancelUpload();
      await loadMedia();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } } };
      setError(apiErr?.response?.data?.error?.message || 'Failed to upload image.');
    } finally {
      setAdding(false);
    }
  }

  async function handleSetPrimary(mediaId: string) {
    try {
      setOperationLoading(mediaId);
      await hotelApi.updateHotelMedia(hotelId, mediaId, { isPrimary: true });
      await loadMedia();
    } catch {
      setError('Failed to set cover image.');
    } finally {
      setOperationLoading(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      setOperationLoading(deleteTarget.id);
      await hotelApi.deleteHotelMedia(hotelId, deleteTarget.id);
      setDeleteTarget(null);
      await loadMedia();
    } catch {
      setError('Failed to remove hotel media asset.');
    } finally {
      setOperationLoading(null);
    }
  }

  async function handleSaveAlt(mediaId: string) {
    try {
      setOperationLoading(mediaId);
      await hotelApi.updateHotelMedia(hotelId, mediaId, { alt: editingAltValue.trim() });
      setEditingAltId(null);
      await loadMedia();
    } catch {
      setError('Failed to update alt text.');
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

    try {
      setOperationLoading(mediaId);
      const reordered = await hotelApi.reorderHotelMedia(hotelId, {
        mediaIds: newOrder.map((m) => m.id),
      });
      setMedia(reordered);
    } catch {
      setError('Failed to reorder media.');
    } finally {
      setOperationLoading(null);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading hotel media">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-48 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="error" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      {media.length === 0 ? (
        <div className="rounded-xl border border-dashed border-ivory-border bg-ivory/40 p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">No hotel images uploaded yet</p>
          <p className="mt-1 text-xs text-slate-600">
            Upload property photographs to create a curated visual gallery.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((item, index) => (
            <Card
              key={item.id}
              padding="none"
              elevation="xs"
              className={`overflow-hidden ${
                item.isPrimary ? 'border-accent ring-2 ring-accent/30' : ''
              }`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <img
                  src={resolveMediaUrl(item.url)}
                  alt={item.alt || 'Hotel image'}
                  className="h-full w-full object-cover"
                />
                {item.isPrimary && (
                  <Badge
                    variant="brand"
                    className="absolute top-2.5 left-2.5 bg-accent text-primary border-accent font-bold"
                  >
                    Cover
                  </Badge>
                )}
              </div>

              <div className="space-y-3 p-3.5">
                {editingAltId === item.id ? (
                  <div className="space-y-2">
                    <label
                      className="text-[11px] font-semibold text-slate-700"
                      htmlFor={`hotel-alt-${item.id}`}
                    >
                      Alt Text
                    </label>
                    <input
                      id={`hotel-alt-${item.id}`}
                      type="text"
                      value={editingAltValue}
                      onChange={(e) => setEditingAltValue(e.target.value)}
                      placeholder="Alt text for accessibility"
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => setEditingAltId(null)}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleSaveAlt(item.id)}
                        disabled={operationLoading !== null}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-slate-600" title={item.alt || 'No alt text'}>
                      {item.alt ? `Alt: ${item.alt}` : 'No alt text added'}
                    </p>
                    {canUpdateMedia && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAltId(item.id);
                          setEditingAltValue(item.alt);
                        }}
                        className="shrink-0 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        Edit alt
                      </button>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-ivory-border pt-2.5">
                  <div className="flex items-center gap-1">
                    {canUpdateMedia && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMove(item.id, 'up')}
                          disabled={index === 0 || operationLoading !== null}
                          aria-label="Move image up"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ivory-border text-slate-600 hover:bg-ivory disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(item.id, 'down')}
                          disabled={index === media.length - 1 || operationLoading !== null}
                          aria-label="Move image down"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ivory-border text-slate-600 hover:bg-ivory disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canUpdateMedia && !item.isPrimary && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Star className="h-3.5 w-3.5 text-accent-text" />}
                        onClick={() => handleSetPrimary(item.id)}
                        disabled={operationLoading !== null}
                      >
                        Cover
                      </Button>
                    )}
                    {canDeleteMedia && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        disabled={operationLoading !== null}
                        aria-label={`Remove ${item.alt || 'hotel image'}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-35"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {canUpload &&
        (showAddForm ? (
          <form
            onSubmit={handleAdd}
            className="space-y-4 rounded-xl border border-ivory-border bg-ivory/60 p-4 sm:p-5"
          >
            <div className="flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-primary" aria-hidden="true" />
              <h4 className="text-sm font-semibold text-slate-900">Upload Property Image</h4>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700" htmlFor="media-file">
                Select Image File <span className="text-rose-600">*</span>
              </label>
              <input
                id="media-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleFileSelect}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <p className="mt-1 text-xs text-slate-600">
                Supported formats: JPG, PNG, WebP, AVIF (max 15 MB).
              </p>
            </div>

            {previewUrl && (
              <div className="aspect-video w-full max-w-xs overflow-hidden rounded-lg border border-ivory-border bg-white">
                <img src={previewUrl} alt="Upload preview" className="h-full w-full object-cover" />
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={adding}
                loadingText="Uploading…"
                disabled={!selectedFile}
              >
                Upload Image
              </Button>
              <Button variant="outline" size="md" onClick={handleCancelUpload} disabled={adding}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="outline"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowAddForm(true)}
          >
            Upload Hotel Image
          </Button>
        ))}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        isLoading={Boolean(deleteTarget && operationLoading === deleteTarget.id)}
        title="Remove hotel image?"
        description="Are you sure you want to remove this image from the hotel gallery?"
        secondaryDescription="This permanently removes the image from the hotel media array."
        confirmLabel="Remove image"
        confirmLoadingLabel="Removing…"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
