import { useState, useEffect, useRef } from 'react';
import type { IMedia } from '@aurevia/shared-types';
import * as destinationApi from '../api/destination.api';
import { resolveMediaUrl } from '@/lib/media-utils';

interface MediaManagerProps {
  destinationId: string;
}

interface PendingFile {
  id: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  status: 'pending' | 'uploading' | 'success' | 'error';
  progress: number;
  errorMessage?: string;
}

const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm'];
const MAX_IMAGE_SIZE = 15 * 1024 * 1024; // 15MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB
const MAX_BATCH_FILES = 10;

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Destination Media Manager — Admin Component
 *
 * Professional Content & Media Management:
 * - Multi-file drag-and-drop & local browse (photos and videos)
 * - Pending queue with progress, status, and retry
 * - Reordering and single primary cover assignment
 * - Alt-text editing
 * - Full-size image & video playback modal
 * - Safe asset deletion with confirmation
 */
export function MediaManager({ destinationId }: MediaManagerProps) {
  const [media, setMedia] = useState<IMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Pending upload queue
  const [pendingQueue, setPendingQueue] = useState<PendingFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Active operations
  const [operationLoadingId, setOperationLoadingId] = useState<string | null>(null);

  // Alt-text editing
  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [editingAltValue, setEditingAltValue] = useState('');

  // Delete confirmation modal
  const [deletingMedia, setDeletingMedia] = useState<IMedia | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Full-size Preview / Lightbox Modal
  const [previewMedia, setPreviewMedia] = useState<IMedia | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function loadMedia() {
    try {
      setLoading(true);
      setError(null);
      const data = await destinationApi.listDestinationMedia(destinationId);
      setMedia(data);
    } catch {
      setError('Failed to load destination gallery assets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMedia();
  }, [destinationId]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      pendingQueue.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  function handleFileSelection(files: FileList | null) {
    if (!files || files.length === 0) return;

    setError(null);
    const newQueue: PendingFile[] = [];
    const errors: string[] = [];

    const currentCount = pendingQueue.length;
    if (currentCount + files.length > MAX_BATCH_FILES) {
      setError(`Maximum ${MAX_BATCH_FILES} files can be queued simultaneously in a single batch.`);
      return;
    }

    Array.from(files).forEach((file) => {
      const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
      const isImage = ALLOWED_IMAGE_EXTS.includes(ext) || file.type.startsWith('image/');
      const isVideo = ALLOWED_VIDEO_EXTS.includes(ext) || file.type.startsWith('video/');

      if (!isImage && !isVideo) {
        errors.push(`"${file.name}": Unsupported format. Allowed: JPG, PNG, WebP, AVIF, MP4, WebM.`);
        return;
      }

      if (isImage && file.size > MAX_IMAGE_SIZE) {
        errors.push(`"${file.name}": Exceeds image limit of 15 MB (${formatBytes(file.size)}).`);
        return;
      }

      if (isVideo && file.size > MAX_VIDEO_SIZE) {
        errors.push(`"${file.name}": Exceeds video limit of 100 MB (${formatBytes(file.size)}).`);
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      newQueue.push({
        id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        isVideo,
        status: 'pending',
        progress: 0,
      });
    });

    if (errors.length > 0) {
      setError(errors.join(' '));
    }

    if (newQueue.length > 0) {
      setPendingQueue((prev) => [...prev, ...newQueue]);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleRemoveFromQueue(id: string) {
    setPendingQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }

  function handleClearQueue() {
    pendingQueue.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setPendingQueue([]);
    setError(null);
  }

  async function handleUploadAll() {
    const readyItems = pendingQueue.filter((item) => item.status === 'pending' || item.status === 'error');
    if (readyItems.length === 0) return;

    setIsUploading(true);
    setError(null);

    // Mark all ready items as uploading
    setPendingQueue((prev) =>
      prev.map((item) =>
        readyItems.some((r) => r.id === item.id) ? { ...item, status: 'uploading', progress: 10 } : item,
      ),
    );

    try {
      const formData = new FormData();
      readyItems.forEach((item) => {
        formData.append('files', item.file);
      });

      await destinationApi.uploadMultipleDestinationMedia(destinationId, formData, (progressEvent) => {
        if (progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setPendingQueue((prev) =>
            prev.map((item) =>
              item.status === 'uploading' ? { ...item, progress: Math.min(percent, 95) } : item,
            ),
          );
        }
      });

      // Clear pending queue and refresh saved gallery
      handleClearQueue();
      setActionNotice(`Successfully uploaded and saved ${readyItems.length} media asset(s).`);
      setTimeout(() => setActionNotice(null), 4000);
      await loadMedia();
    } catch (err: any) {
      const message = err?.response?.data?.error?.message || 'Failed to upload selected media files.';
      setError(message);
      setPendingQueue((prev) =>
        prev.map((item) =>
          item.status === 'uploading' ? { ...item, status: 'error', errorMessage: message } : item,
        ),
      );
    } finally {
      setIsUploading(false);
    }
  }

  // Gallery Actions
  async function handleSetPrimary(mediaId: string) {
    try {
      setOperationLoadingId(mediaId);
      await destinationApi.updateDestinationMedia(destinationId, mediaId, { isPrimary: true });
      await loadMedia();
      setActionNotice('Primary cover updated successfully.');
      setTimeout(() => setActionNotice(null), 3000);
    } catch {
      setError('Failed to update primary cover.');
    } finally {
      setOperationLoadingId(null);
    }
  }

  async function handleMove(index: number, direction: 'left' | 'right') {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= media.length) return;

    const newMedia = [...media];
    const [moved] = newMedia.splice(index, 1);
    if (!moved) return;
    newMedia.splice(targetIndex, 0, moved);

    // Optimistic update
    setMedia(newMedia);

    try {
      setOperationLoadingId(moved.id);
      await destinationApi.reorderDestinationMedia(destinationId, {
        mediaIds: newMedia.map((m) => m.id),
      });
    } catch {
      setError('Failed to persist gallery reordering.');
      await loadMedia();
    } finally {
      setOperationLoadingId(null);
    }
  }

  function handleStartEditingAlt(item: IMedia) {
    setEditingAltId(item.id);
    setEditingAltValue(item.alt || '');
  }

  async function handleSaveAlt(mediaId: string) {
    try {
      setOperationLoadingId(mediaId);
      await destinationApi.updateDestinationMedia(destinationId, mediaId, {
        alt: editingAltValue.trim(),
      });
      setEditingAltId(null);
      await loadMedia();
      setActionNotice('Alt text updated.');
      setTimeout(() => setActionNotice(null), 2500);
    } catch {
      setError('Failed to update alt text.');
    } finally {
      setOperationLoadingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMedia) return;
    try {
      setIsDeleting(true);
      await destinationApi.deleteDestinationMedia(destinationId, deletingMedia.id);
      setDeletingMedia(null);
      await loadMedia();
      setActionNotice('Media asset safely removed.');
      setTimeout(() => setActionNotice(null), 3000);
    } catch {
      setError('Failed to remove media asset.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Action / Error notices */}
      {actionNotice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <div className="flex items-center gap-2">
            <span>✓</span>
            <span>{actionNotice}</span>
          </div>
          <button type="button" onClick={() => setActionNotice(null)} className="text-emerald-600 hover:text-emerald-900">
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <div className="flex items-center gap-2">
            <span>⚠</span>
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-600 hover:text-rose-900">
            ✕
          </button>
        </div>
      )}

      {/* ── SECTION 1: DRAG & DROP MULTI-FILE UPLOAD ZONE ── */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          handleFileSelection(e.dataTransfer.files);
        }}
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all ${
          isDragOver
            ? 'border-[#0B2345] bg-[#0B2345]/5 scale-[0.99]'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
        }`}
      >
        <input
          ref={fileInputRef}
          id="multi-media-upload-input"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
          onChange={(e) => handleFileSelection(e.target.files)}
          className="sr-only"
        />

        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
          <svg className="h-7 w-7 text-[#0B2345]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.75}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>

        <h3 className="mt-4 text-base font-semibold text-slate-900">
          Upload Destination Photography & Video
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          Drag and drop multiple photos and videos here, or click to browse local files from your computer.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500">
          <span className="rounded bg-slate-200/70 px-2 py-0.5 font-medium text-slate-700">Images: JPG, PNG, WebP, AVIF (≤ 15MB)</span>
          <span className="rounded bg-slate-200/70 px-2 py-0.5 font-medium text-slate-700">Videos: MP4, WebM (≤ 100MB)</span>
          <span className="rounded bg-slate-200/70 px-2 py-0.5 font-medium text-slate-700">Max 10 files / batch</span>
        </div>

        <div className="mt-5">
          <button
            type="button"
            id="browse-local-media-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B2345] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123363] focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2"
          >
            <svg className="h-4 w-4 text-[#D4AF37]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Select Files From Computer
          </button>
        </div>
      </div>

      {/* ── SECTION 2: PENDING UPLOAD QUEUE ── */}
      {pendingQueue.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Pending Upload Queue ({pendingQueue.length} file{pendingQueue.length !== 1 ? 's' : ''})
              </h4>
              <p className="text-xs text-slate-500">
                Review your selections before uploading directly to storage.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearQueue}
                disabled={isUploading}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Clear Queue
              </button>
              <button
                type="button"
                id="submit-media-queue-btn"
                onClick={handleUploadAll}
                disabled={isUploading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Uploading Assets…
                  </>
                ) : (
                  <>
                    <span>⬆</span>
                    Upload All ({pendingQueue.length})
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pendingQueue.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
              >
                {item.isVideo ? (
                  <div className="relative flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
                    <span className="text-lg">▶</span>
                    <span className="absolute bottom-1 right-1 rounded bg-[#0B2345] px-1 text-[9px] font-bold text-[#D4AF37]">
                      VIDEO
                    </span>
                  </div>
                ) : (
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-14 w-14 flex-shrink-0 rounded-md object-cover border border-slate-200"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900" title={item.file.name}>
                    {item.file.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatBytes(item.file.size)} • {item.isVideo ? 'Video' : 'Photo'}
                  </p>

                  {item.status === 'uploading' && (
                    <div className="mt-1.5 w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-1.5 transition-all duration-300"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}

                  {item.status === 'error' && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">Upload failed</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveFromQueue(item.id)}
                  disabled={isUploading}
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-40"
                  title="Remove from queue"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── SECTION 3: SAVED DESTINATION GALLERY ── */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 mb-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Saved Destination Gallery ({media.length} item{media.length !== 1 ? 's' : ''})
            </h3>
            <p className="text-xs text-slate-500">
              Reorder items, designate the primary cover photo, and ensure descriptive alt-text for accessibility and SEO.
            </p>
          </div>
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            {media.filter((m) => m.type === 'video').length} Videos • {media.filter((m) => m.type !== 'video').length} Photos
          </span>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#0B2345] border-t-transparent" />
          </div>
        ) : media.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 p-6 text-center">
            <p className="font-semibold text-slate-700">No media assets saved yet</p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              Use the upload area above to add authentic photos and videos to this destination.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {media.map((item, index) => {
              const isVideo = item.type === 'video';
              const isLoadingThis = operationLoadingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white shadow-xs transition-all ${
                    item.isPrimary
                      ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Media Thumbnail Container */}
                  <div className="relative aspect-[4/3] w-full bg-slate-900 overflow-hidden">
                    {isVideo ? (
                      item.thumbnailUrl ? (
                        <img
                          src={resolveMediaUrl(item.thumbnailUrl)}
                          alt={item.alt || 'Video poster'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-slate-950 text-white">
                          <span className="text-3xl">▶</span>
                        </div>
                      )
                    ) : (
                      <img
                        src={resolveMediaUrl(item.url)}
                        alt={item.alt || 'Destination asset'}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}

                    {/* Format Badge */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      {isVideo ? (
                        <span className="rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#D4AF37] backdrop-blur-xs">
                          ▶ VIDEO
                        </span>
                      ) : (
                        <span className="rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                          PHOTO
                        </span>
                      )}
                    </div>

                    {/* Primary Badge */}
                    {item.isPrimary && (
                      <div className="absolute top-2.5 right-2.5 rounded-full bg-[#0B2345] px-2.5 py-0.5 text-[11px] font-bold text-[#D4AF37] shadow-sm ring-1 ring-[#D4AF37]/50">
                        ★ PRIMARY COVER
                      </div>
                    )}

                    {/* Preview Button overlay */}
                    <button
                      type="button"
                      onClick={() => setPreviewMedia(item)}
                      className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 text-white font-medium text-xs gap-1"
                    >
                      <span>🔍 Preview Full Media</span>
                    </button>
                  </div>

                  {/* Media Information & Controls */}
                  <div className="flex flex-1 flex-col p-3.5">
                    {/* Alt text display / editing */}
                    <div className="mb-3">
                      {editingAltId === item.id ? (
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-semibold text-slate-700">Alt text (Accessibility & SEO)</label>
                          <input
                            type="text"
                            value={editingAltValue}
                            onChange={(e) => setEditingAltValue(e.target.value)}
                            placeholder="Descriptive alt text…"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-[#0B2345] focus:outline-none"
                            autoFocus
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingAltId(null)}
                              className="rounded px-2 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveAlt(item.id)}
                              disabled={isLoadingThis}
                              className="rounded bg-[#0B2345] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#123363]"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Alt Description</span>
                            <button
                              type="button"
                              onClick={() => handleStartEditingAlt(item)}
                              className="text-[11px] font-medium text-[#0B2345] hover:underline"
                            >
                              Edit
                            </button>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-800 line-clamp-1 italic">
                            {item.alt ? `"${item.alt}"` : <span className="text-slate-400">No alt text specified</span>}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5">
                      {/* Reorder Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMove(index, 'left')}
                          disabled={index === 0 || isLoadingThis}
                          className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                          title="Move earlier in gallery"
                        >
                          ◀
                        </button>
                        <span className="text-[11px] font-mono font-medium text-slate-500 px-1">
                          #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMove(index, 'right')}
                          disabled={index === media.length - 1 || isLoadingThis}
                          className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                          title="Move later in gallery"
                        >
                          ▶
                        </button>
                      </div>

                      {/* Cover & Delete Actions */}
                      <div className="flex items-center gap-2">
                        {!item.isPrimary && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(item.id)}
                            disabled={isLoadingThis}
                            className="rounded px-2 py-1 text-xs font-semibold text-[#0B2345] hover:bg-slate-100 disabled:opacity-40"
                            title="Make primary cover"
                          >
                            Set Cover
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setDeletingMedia(item)}
                          disabled={isLoadingThis}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                          title="Remove from destination"
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── LIGHTBOX / PREVIEW MODAL ── */}
      {previewMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-h-[90vh] max-w-4xl w-full flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewMedia(null)}
              className="absolute -top-10 right-0 text-white text-lg font-bold hover:text-slate-300"
            >
              ✕ Close
            </button>

            {previewMedia.type === 'video' ? (
              <video
                src={resolveMediaUrl(previewMedia.url)}
                controls
                autoPlay
                className="max-h-[75vh] w-full rounded-lg bg-black shadow-2xl"
              />
            ) : (
              <img
                src={resolveMediaUrl(previewMedia.url)}
                alt={previewMedia.alt}
                className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
              />
            )}

            {previewMedia.alt && (
              <p className="mt-3 text-center text-sm text-slate-300">
                {previewMedia.alt}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── DELETION CONFIRMATION MODAL ── */}
      {deletingMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h4 className="text-lg font-bold text-slate-900">Remove Media Asset?</h4>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to remove this {deletingMedia.type === 'video' ? 'video' : 'photo'} from the destination gallery?
            </p>
            <p className="mt-1 text-xs text-slate-500">
              This action will safely remove the asset reference and clean up stored files.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingMedia(null)}
                disabled={isDeleting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeleting ? 'Removing…' : 'Confirm Removal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
