import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  Image as ImageIcon,
  ImageOff,
  RotateCcw,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { Permission, type IMedia } from '@aurevia/shared-types';
import {
  DESTINATION_MEDIA_ACCEPT_ATTRIBUTE,
  DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  DESTINATION_MEDIA_MAX_ALT_LENGTH,
  DESTINATION_MEDIA_MAX_BATCH_FILES,
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  DESTINATION_MEDIA_VIDEO_MIME_TYPES,
} from '@aurevia/validation';
import type { RootState } from '@/store';
import { resolveMediaUrl } from '@/lib/media-utils';
import { hasPermission } from '@/lib/permissions';
import { Alert, Badge, Button, Card, Skeleton } from '@/components/ui';
import { ConfirmDialog, useModalAccessibility } from '@/components/shared';
import * as destinationApi from '../api/destination.api';
import {
  formatMediaBytes,
  useDestinationMediaQueue,
  type MediaQueueItem,
} from '../hooks/useDestinationMediaQueue';

export type DestinationMediaQueueController = ReturnType<typeof useDestinationMediaQueue>;

interface MediaManagerProps {
  destinationId: string | null;
  mode?: 'create' | 'edit';
  queueController?: DestinationMediaQueueController;
  onContinueToEdit?: (destinationId: string) => void;
}

interface MediaPreviewLightboxProps {
  media: IMedia | null;
  isBroken: boolean;
  onImageError: (id: string) => void;
  onClose: () => void;
}

function MediaPreviewLightbox({
  media,
  isBroken,
  onImageError,
  onClose,
}: MediaPreviewLightboxProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useModalAccessibility({
    isOpen: Boolean(media),
    dialogRef,
    initialFocusRef: closeBtnRef,
    canDismiss: true,
    onClose,
  });

  if (!media) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-primary-900/90 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col items-center outline-none"
      >
        <div className="mb-3 flex w-full items-center justify-between gap-3">
          <h2 id={titleId} className="truncate text-sm font-medium text-white/90">
            {media.alt ||
              (media.type === 'video' ? 'Destination video preview' : 'Destination image preview')}
          </h2>
          <Button
            ref={closeBtnRef}
            variant="secondary"
            size="sm"
            leftIcon={<X className="h-4 w-4" />}
            onClick={onClose}
          >
            Close Preview
          </Button>
        </div>

        {media.type === 'video' ? (
          <video
            src={resolveMediaUrl(media.url)}
            controls
            autoPlay
            className="max-h-[75vh] w-full rounded-xl bg-black shadow-lg"
          />
        ) : isBroken ? (
          <div className="flex h-64 w-full max-w-xl flex-col items-center justify-center gap-2 rounded-xl border border-white/15 bg-primary-900/80 px-6 text-center text-sm text-white/80">
            <ImageOff className="h-8 w-8 text-accent" aria-hidden="true" />
            <p>Unable to load preview image from storage URL.</p>
          </div>
        ) : (
          <img
            src={resolveMediaUrl(media.url)}
            alt={media.alt || 'Destination asset preview'}
            onError={() => onImageError(media.id)}
            className="max-h-[75vh] w-auto max-w-full rounded-xl object-contain shadow-lg"
          />
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}

function getQueueStatusBadge(item: MediaQueueItem) {
  switch (item.status) {
    case 'uploading':
      return <Badge variant="info">Uploading {item.progress}%</Badge>;
    case 'uploaded':
      return <Badge variant="success">Uploaded</Badge>;
    case 'failed':
      return <Badge variant="error">Failed</Badge>;
    case 'cancelled':
      return <Badge variant="warning">Cancelled</Badge>;
    case 'queued':
    default:
      return <Badge variant="warning">Queued</Badge>;
  }
}

/**
 * Destination Media Manager — Admin Component
 *
 * Unified across Destination Create and Edit workflows:
 * - Drag-and-drop plus dedicated Upload Photos & Upload Videos pickers
 * - Shared validation limits & formats via @aurevia/validation
 * - Sequential per-file upload with direct Cloudinary + local fallback support
 * - Per-file progress, cancellation, partial-failure retry, alt text, and primary image cover
 * - Persisted Edit gallery management (reorder, cover assignment, alt edit, lightbox, deletion)
 */
export function MediaManager({
  destinationId,
  mode,
  queueController,
  onContinueToEdit,
}: MediaManagerProps) {
  const effectiveMode = mode ?? (destinationId ? 'edit' : 'create');
  const isEditGalleryMode = effectiveMode === 'edit' && Boolean(destinationId);

  const user = useSelector((state: RootState) => state.auth.user);
  const canUpload = hasPermission(user, Permission.DESTINATIONS_CREATE);
  const canUpdateMedia = hasPermission(user, Permission.DESTINATIONS_UPDATE);
  const canDeleteMedia = hasPermission(user, Permission.DESTINATIONS_ARCHIVE);

  const [media, setMedia] = useState<IMedia[]>([]);
  const [loading, setLoading] = useState(isEditGalleryMode);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [failedMediaIds, setFailedMediaIds] = useState<Record<string, boolean>>({});

  const [isDragOver, setIsDragOver] = useState(false);
  const [operationLoadingId, setOperationLoadingId] = useState<string | null>(null);

  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [editingAltValue, setEditingAltValue] = useState('');

  const [deletingMedia, setDeletingMedia] = useState<IMedia | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<IMedia | null>(null);

  const mixedFileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = useCallback((message: string) => {
    setActionNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setActionNotice(null), 3500);
  }, []);

  const loadMedia = useCallback(async () => {
    if (!destinationId || !isEditGalleryMode) return;
    try {
      setLoading(true);
      setError(null);
      const data = await destinationApi.listDestinationMedia(destinationId);
      setMedia(data);
      setFailedMediaIds({});
    } catch {
      setError('Failed to load destination gallery assets.');
    } finally {
      setLoading(false);
    }
  }, [destinationId, isEditGalleryMode]);

  const internalQueue = useDestinationMediaQueue({
    canUpload,
    hasSavedPrimaryMedia: media.some((m) => m.isPrimary),
    onItemUploaded: useCallback(async () => {
      if (isEditGalleryMode) {
        await loadMedia();
      }
    }, [isEditGalleryMode, loadMedia]),
  });

  const activeQueue = queueController ?? internalQueue;
  const {
    queue,
    queueError,
    setQueueError,
    isUploading,
    stats,
    addFiles,
    setItemAlt,
    setPrimaryItem,
    removeItem,
    clearQueue,
    cancelUploads,
    uploadPendingItems,
    retryFailed,
  } = activeQueue;

  useEffect(() => {
    if (!destinationId || !isEditGalleryMode) {
      return;
    }

    let active = true;
    destinationApi
      .listDestinationMedia(destinationId)
      .then((data) => {
        if (!active) return;
        setMedia(data);
        setFailedMediaIds({});
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Failed to load destination gallery assets.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [destinationId, isEditGalleryMode]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  function markMediaBroken(mediaId: string) {
    setFailedMediaIds((prev) => (prev[mediaId] ? prev : { ...prev, [mediaId]: true }));
  }

  function handleSelectedFiles(
    files: FileList | null,
    filter?: 'image' | 'video',
    inputRef?: React.RefObject<HTMLInputElement | null>,
  ) {
    addFiles(files, filter);
    if (inputRef?.current) {
      inputRef.current.value = '';
    }
  }

  async function handleStartOrRetryQueueUpload() {
    if (!destinationId || isUploading) return;
    const summary = await uploadPendingItems(destinationId);
    if (summary.uploadedCount > 0 && summary.remainingActiveCount === 0) {
      showNotice(`Uploaded and saved ${summary.uploadedCount} media asset(s).`);
      if (isEditGalleryMode) {
        clearQueue();
      }
    }
  }

  async function handleRetrySingleItem(itemId: string) {
    if (!destinationId || isUploading) return;
    const summary = await retryFailed(destinationId, itemId);
    if (summary.uploadedCount > 0) {
      showNotice('Media asset uploaded and saved.');
      if (isEditGalleryMode && summary.remainingActiveCount === 0) {
        clearQueue();
      }
    }
  }

  async function handleSetPrimary(mediaId: string) {
    if (!destinationId) return;
    try {
      setOperationLoadingId(mediaId);
      await destinationApi.updateDestinationMedia(destinationId, mediaId, { isPrimary: true });
      await loadMedia();
      showNotice('Primary cover image updated.');
    } catch {
      setError('Failed to update primary cover.');
    } finally {
      setOperationLoadingId(null);
    }
  }

  async function handleMove(index: number, direction: 'left' | 'right') {
    if (!destinationId) return;
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= media.length) return;

    const newMedia = [...media];
    const [moved] = newMedia.splice(index, 1);
    if (!moved) return;
    newMedia.splice(targetIndex, 0, moved);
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

  async function handleSaveAlt(mediaId: string) {
    if (!destinationId) return;
    try {
      setOperationLoadingId(mediaId);
      await destinationApi.updateDestinationMedia(destinationId, mediaId, {
        alt: editingAltValue.trim(),
      });
      setEditingAltId(null);
      await loadMedia();
      showNotice('Alt text updated.');
    } catch {
      setError('Failed to update alt text.');
    } finally {
      setOperationLoadingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!destinationId || !deletingMedia || isDeleting) return;
    try {
      setIsDeleting(true);
      await destinationApi.deleteDestinationMedia(destinationId, deletingMedia.id);
      setDeletingMedia(null);
      await loadMedia();
      showNotice('Media asset removed.');
    } catch {
      setError('Failed to remove media asset.');
    } finally {
      setIsDeleting(false);
    }
  }

  const displayedError = error ?? queueError;
  const uploadedQueueMedia = queue
    .filter((item): item is MediaQueueItem & { uploadedMedia: IMedia } =>
      Boolean(item.status === 'uploaded' && item.uploadedMedia),
    )
    .map((item) => item.uploadedMedia);
  const confirmedPrimaryMedia = uploadedQueueMedia.find((m) => m.isPrimary) ?? uploadedQueueMedia[0];

  return (
    <div className="space-y-6">
      {actionNotice && (
        <Alert variant="success" onDismiss={() => setActionNotice(null)}>
          {actionNotice}
        </Alert>
      )}

      {displayedError && (
        <Alert
          variant="error"
          onDismiss={() => {
            setError(null);
            setQueueError(null);
          }}
        >
          {displayedError}
        </Alert>
      )}

      {!canUpload && !canUpdateMedia && !canDeleteMedia && (
        <Alert variant="info" title="Read-only gallery access">
          Your role allows viewing saved destination media without modifying gallery assets.
        </Alert>
      )}

      {canUpload && (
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
            addFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors sm:p-8 ${
            isDragOver
              ? 'border-primary bg-primary-50/60'
              : 'border-ivory-border bg-ivory/60 hover:border-primary/40 hover:bg-ivory'
          }`}
        >
          <input
            ref={mixedFileInputRef}
            id="multi-media-upload-input"
            type="file"
            multiple
            accept={DESTINATION_MEDIA_ACCEPT_ATTRIBUTE}
            onChange={(e) => handleSelectedFiles(e.target.files, undefined, mixedFileInputRef)}
            className="sr-only"
          />
          <input
            ref={photoInputRef}
            id="upload-photos-input"
            type="file"
            multiple
            accept={DESTINATION_MEDIA_IMAGE_MIME_TYPES.join(',')}
            onChange={(e) => handleSelectedFiles(e.target.files, 'image', photoInputRef)}
            className="sr-only"
          />
          <input
            ref={videoInputRef}
            id="upload-videos-input"
            type="file"
            multiple
            accept={DESTINATION_MEDIA_VIDEO_MIME_TYPES.join(',')}
            onChange={(e) => handleSelectedFiles(e.target.files, 'video', videoInputRef)}
            className="sr-only"
          />

          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-ivory-border bg-white text-primary shadow-xs">
            <UploadCloud className="h-6 w-6" aria-hidden="true" />
          </div>

          <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
            Upload Destination Photos &amp; Videos
          </h3>
          <p className="mt-1 max-w-lg text-xs text-slate-600">
            Drag and drop photos or videos here, or select files from your computer.{' '}
            {destinationId
              ? 'Files upload sequentially with per-asset verification.'
              : 'Queued media uploads automatically right after the destination is saved.'}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-600">
            <Badge variant="neutral">
              Images: JPG, PNG, WebP, AVIF (&le; {DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB} MB)
            </Badge>
            <Badge variant="neutral">
              Videos: MP4, WebM (&le; {DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB} MB)
            </Badge>
            <Badge variant="neutral">
              Max {DESTINATION_MEDIA_MAX_BATCH_FILES} files &middot;{' '}
              {DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB} MB batch
            </Badge>
          </div>

          <div className="mt-5 flex w-full flex-col items-stretch justify-center gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              id="upload-photos-btn"
              variant="primary"
              size="md"
              leftIcon={<ImageIcon className="h-4 w-4 text-accent" />}
              disabled={isUploading}
              onClick={() => photoInputRef.current?.click()}
            >
              Upload Photos
            </Button>
            <Button
              id="upload-videos-btn"
              variant="outline"
              size="md"
              leftIcon={<Film className="h-4 w-4 text-primary" />}
              disabled={isUploading}
              onClick={() => videoInputRef.current?.click()}
            >
              Upload Videos
            </Button>
          </div>
        </div>
      )}

      {queue.length > 0 && (
        <Card padding="sm" elevation="xs" className="space-y-4 border-amber-200/80 bg-amber-50/20">
          <div className="flex flex-col gap-3 border-b border-ivory-border pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  Media Upload Queue ({stats.totalCount} file{stats.totalCount !== 1 ? 's' : ''})
                </h4>
                {stats.isAllUploaded ? (
                  <Badge variant="success">All uploaded</Badge>
                ) : (
                  <Badge variant="warning">Not yet uploaded</Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {stats.photoCount} Photo{stats.photoCount !== 1 ? 's' : ''} &middot;{' '}
                {stats.videoCount} Video{stats.videoCount !== 1 ? 's' : ''}
                {stats.totalPendingBytes > 0
                  ? ` · ${formatMediaBytes(stats.totalPendingBytes)} pending of ${DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB} MB`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isUploading && (
                <Button
                  id="cancel-media-uploads-btn"
                  variant="outline"
                  size="sm"
                  onClick={cancelUploads}
                >
                  Cancel Uploads
                </Button>
              )}

              {!isUploading && stats.uploadedCount < stats.totalCount && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearQueue}
                >
                  Clear Queue
                </Button>
              )}

              {destinationId && stats.activeCount > 0 && (
                <Button
                  id="submit-media-queue-btn"
                  variant="primary"
                  size="sm"
                  isLoading={isUploading}
                  loadingText="Uploading Assets…"
                  leftIcon={stats.failedCount > 0 ? <RotateCcw className="h-3.5 w-3.5" /> : undefined}
                  onClick={handleStartOrRetryQueueUpload}
                >
                  {stats.failedCount > 0
                    ? `Retry Upload (${stats.failedCount})`
                    : `Upload All (${stats.activeCount})`}
                </Button>
              )}

              {effectiveMode === 'create' && destinationId && !isUploading && onContinueToEdit && (
                <Button
                  id="continue-to-edit-btn"
                  variant="outline"
                  size="sm"
                  onClick={() => onContinueToEdit(destinationId)}
                >
                  Continue to Edit
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {queue.map((item) => {
              const isVideo = item.resourceType === 'video';
              const isUploaded = item.status === 'uploaded' && Boolean(item.uploadedMedia);
              const mediaUrl = isUploaded && item.uploadedMedia
                ? resolveMediaUrl(item.uploadedMedia.thumbnailUrl || item.uploadedMedia.url)
                : item.previewUrl;

              return (
                <div
                  key={item.id}
                  data-testid={`queue-item-${item.file.name}`}
                  className={`flex flex-col gap-2.5 rounded-lg border bg-white p-3 ${
                    item.isPrimary && !isVideo
                      ? 'border-accent ring-1 ring-accent/40'
                      : 'border-ivory-border'
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-slate-900">
                    {isVideo ? (
                      isUploaded && item.uploadedMedia?.thumbnailUrl ? (
                        <img
                          src={resolveMediaUrl(item.uploadedMedia.thumbnailUrl)}
                          alt={item.uploadedMedia.alt || item.file.name}
                          className="h-full w-full object-cover"
                        />
                      ) : mediaUrl ? (
                        <video
                          src={mediaUrl}
                          preload="metadata"
                          muted
                          playsInline
                          aria-label={`Video preview for ${item.file.name}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-primary-900 text-xs font-semibold text-accent">
                          VIDEO
                        </div>
                      )
                    ) : mediaUrl ? (
                      <img
                        src={mediaUrl}
                        alt={item.alt || item.file.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
                        Preview unavailable
                      </div>
                    )}

                    <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-primary-900/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {isVideo ? 'VIDEO' : 'PHOTO'}
                      </span>
                      {item.isPrimary && !isVideo && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-primary">
                          PRIMARY COVER
                        </span>
                      )}
                    </div>

                    <div className="absolute top-2 right-2">
                      {getQueueStatusBadge(item)}
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900" title={item.file.name}>
                        {item.file.name}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {formatMediaBytes(item.file.size)} &middot; {isVideo ? 'Video' : 'Photo'}
                      </p>
                    </div>

                    {!isUploaded && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        disabled={item.status === 'uploading'}
                        aria-label={`Remove ${item.file.name} from queue`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {!isUploaded && (
                    <div>
                      <label
                        htmlFor={`queue-alt-${item.id}`}
                        className="mb-1 block text-[11px] font-medium text-slate-600"
                      >
                        Alt text (optional)
                      </label>
                      <input
                        id={`queue-alt-${item.id}`}
                        type="text"
                        maxLength={DESTINATION_MEDIA_MAX_ALT_LENGTH}
                        value={item.alt}
                        disabled={item.status === 'uploading'}
                        onChange={(e) => setItemAlt(item.id, e.target.value)}
                        placeholder={isVideo ? 'Describe this video clip…' : 'Describe this photograph…'}
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50"
                      />
                    </div>
                  )}

                  {item.status === 'uploading' && (
                    <div className="space-y-1">
                      <div
                        role="progressbar"
                        aria-label={`Upload progress for ${item.file.name}`}
                        aria-valuenow={item.progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                      >
                        <div
                          className="h-2 bg-primary transition-all duration-200"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-medium text-primary">
                        Uploading… {item.progress}%
                      </p>
                    </div>
                  )}

                  {isUploaded && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Saved to destination gallery</span>
                    </div>
                  )}

                  {(item.status === 'failed' || item.status === 'cancelled') && (
                    <div className="space-y-2 rounded-md border border-rose-200 bg-rose-50/70 p-2">
                      <p className="text-[11px] font-medium text-rose-700">
                        {item.errorMessage || 'Upload failed — retry ready'}
                      </p>
                      {destinationId && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isUploading}
                          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                          onClick={() => handleRetrySingleItem(item.id)}
                        >
                          Retry {item.file.name}
                        </Button>
                      )}
                    </div>
                  )}

                  {!isUploaded && (
                    <div className="mt-auto flex items-center justify-between border-t border-ivory-border pt-2">
                      {!isVideo ? (
                        <Button
                          type="button"
                          variant={item.isPrimary ? 'primary' : 'outline'}
                          size="sm"
                          aria-pressed={item.isPrimary}
                          disabled={item.status === 'uploading'}
                          leftIcon={<Star className="h-3.5 w-3.5" />}
                          onClick={() => setPrimaryItem(item.id)}
                        >
                          {item.isPrimary ? 'Primary Cover' : 'Set as Cover'}
                        </Button>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Videos cannot be primary cover
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {effectiveMode === 'create' && confirmedPrimaryMedia && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-900">
              <span>
                Confirmed primary cover:{' '}
                <strong>{confirmedPrimaryMedia.alt || confirmedPrimaryMedia.url}</strong>
              </span>
              <span className="font-mono text-[11px] text-emerald-700">
                {uploadedQueueMedia.length} saved
              </span>
            </div>
          )}
        </Card>
      )}

      {/* Saved Gallery (Edit Mode) */}
      {isEditGalleryMode && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 border-b border-ivory-border pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Saved Gallery ({media.length} asset{media.length !== 1 ? 's' : ''})
                </h3>
                <Badge variant="success">Persisted</Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Reorder saved visuals, designate the primary cover photo, and maintain descriptive alt text.
              </p>
            </div>
            <Badge variant="neutral">
              {media.filter((m) => m.type === 'video').length} Videos &middot;{' '}
              {media.filter((m) => m.type !== 'video').length} Photos
            </Badge>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-52 w-full rounded-xl" />
              ))}
            </div>
          ) : media.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ivory-border bg-ivory/40 p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">No media assets saved yet</p>
              <p className="mt-1 text-xs text-slate-600">
                Upload photos or videos above to populate the destination showcase gallery.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {media.map((item, index) => {
                const isVideo = item.type === 'video';
                const isLoadingThis = operationLoadingId === item.id;
                const isBroken = Boolean(failedMediaIds[item.id]);

                return (
                  <Card
                    key={item.id}
                    padding="none"
                    elevation="xs"
                    className={`flex flex-col overflow-hidden ${
                      item.isPrimary ? 'border-accent ring-2 ring-accent/30' : ''
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                      {isVideo ? (
                        item.thumbnailUrl && !isBroken ? (
                          <img
                            src={resolveMediaUrl(item.thumbnailUrl)}
                            alt={item.alt || 'Video poster'}
                            onError={() => markMediaBroken(item.id)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <video
                            src={resolveMediaUrl(item.url)}
                            preload="metadata"
                            muted
                            playsInline
                            aria-label={item.alt || 'Destination video'}
                            className="h-full w-full object-cover"
                          />
                        )
                      ) : isBroken ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-100 px-4 text-center text-xs text-slate-600">
                          <ImageOff className="h-5 w-5 text-slate-400" aria-hidden="true" />
                          <span>Image unavailable</span>
                        </div>
                      ) : (
                        <img
                          src={resolveMediaUrl(item.url)}
                          alt={item.alt || 'Destination asset'}
                          onError={() => markMediaBroken(item.id)}
                          className="h-full w-full object-cover"
                        />
                      )}

                      <div className="absolute top-2.5 left-2.5">
                        <span className="rounded bg-primary-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                          {isVideo ? 'VIDEO' : 'PHOTO'}
                        </span>
                      </div>

                      {item.isPrimary && (
                        <div className="absolute top-2.5 right-2.5 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-bold text-primary shadow-xs">
                          PRIMARY COVER
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setPreviewMedia(item)}
                        aria-label={`Preview ${item.alt || (isVideo ? 'video' : 'photo')}`}
                        className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-primary-900/80 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Preview</span>
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-3.5">
                      <div className="mb-3">
                        {editingAltId === item.id ? (
                          <div className="space-y-2">
                            <label
                              className="text-[11px] font-semibold text-slate-700"
                              htmlFor={`dest-alt-${item.id}`}
                            >
                              Alt Text (Accessibility &amp; SEO)
                            </label>
                            <input
                              id={`dest-alt-${item.id}`}
                              type="text"
                              maxLength={DESTINATION_MEDIA_MAX_ALT_LENGTH}
                              value={editingAltValue}
                              onChange={(e) => setEditingAltValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveAlt(item.id);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setEditingAltId(null);
                                }
                              }}
                              placeholder="Descriptive alt text…"
                              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                            <div className="flex justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingAltId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleSaveAlt(item.id)}
                                disabled={isLoadingThis}
                              >
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Alt Description
                              </span>
                              {canUpdateMedia && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAltId(item.id);
                                    setEditingAltValue(item.alt || '');
                                  }}
                                  className="text-[11px] font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                  Edit
                                </button>
                              )}
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs text-slate-700">
                              {item.alt || (
                                <span className="italic text-slate-400">No alt text specified</span>
                              )}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="mt-auto flex items-center justify-between border-t border-ivory-border pt-2.5">
                        <div className="flex items-center gap-1">
                          {canUpdateMedia && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMove(index, 'left')}
                                disabled={index === 0 || isLoadingThis}
                                aria-label="Move asset earlier"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ivory-border text-slate-600 hover:bg-ivory disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <span className="px-1 font-mono text-[11px] font-medium text-slate-500">
                                #{index + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleMove(index, 'right')}
                                disabled={index === media.length - 1 || isLoadingThis}
                                aria-label="Move asset later"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ivory-border text-slate-600 hover:bg-ivory disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {canUpdateMedia && !item.isPrimary && !isVideo && (
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={<Star className="h-3.5 w-3.5 text-accent-text" />}
                              onClick={() => handleSetPrimary(item.id)}
                              disabled={isLoadingThis}
                            >
                              Cover
                            </Button>
                          )}
                          {canDeleteMedia && (
                            <button
                              type="button"
                              onClick={() => setDeletingMedia(item)}
                              disabled={isLoadingThis}
                              aria-label={`Remove ${item.alt || 'media asset'}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-35"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      <MediaPreviewLightbox
        media={previewMedia}
        isBroken={Boolean(previewMedia && failedMediaIds[previewMedia.id])}
        onImageError={markMediaBroken}
        onClose={() => setPreviewMedia(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingMedia)}
        isLoading={isDeleting}
        title="Remove media asset?"
        description={`Remove this ${deletingMedia?.type === 'video' ? 'video' : 'photo'} from the destination gallery?`}
        secondaryDescription="This removes the reference and cleans up stored cloud/local files."
        confirmLabel="Remove asset"
        confirmLoadingLabel="Removing…"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingMedia(null)}
      />
    </div>
  );
}
