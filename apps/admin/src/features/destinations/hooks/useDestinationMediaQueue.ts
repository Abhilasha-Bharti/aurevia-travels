import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { IMedia } from '@aurevia/shared-types';
import {
  BYTES_PER_MIB,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  DESTINATION_MEDIA_MAX_ALT_LENGTH,
  DESTINATION_MEDIA_MAX_BATCH_FILES,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  validateDestinationMediaFile,
} from '@aurevia/validation';
import * as destinationApi from '../api/destination.api';
import { DestinationMediaUploadError } from '../api/destinationMediaUpload.api';

export type QueuedMediaStatus =
  | 'queued'
  | 'uploading'
  | 'uploaded'
  | 'failed'
  | 'cancelled';

export interface MediaQueueItem {
  id: string;
  file: File;
  fingerprint: string;
  previewUrl: string;
  resourceType: 'image' | 'video';
  alt: string;
  isPrimary: boolean;
  status: QueuedMediaStatus;
  progress: number;
  errorMessage?: string;
  uploadedMedia?: IMedia;
}

export interface UploadBatchSummary {
  uploadedCount: number;
  failedCount: number;
  cancelledCount: number;
  remainingActiveCount: number;
}

export interface UseDestinationMediaQueueOptions {
  canUpload?: boolean;
  hasSavedPrimaryMedia?: boolean;
  onItemUploaded?: (media: IMedia) => void | Promise<void>;
}

function buildFileFingerprint(file: File): string {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

function safeRevokeObjectUrl(url: string): void {
  if (url && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

export function formatMediaBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function extractFallbackErrorMessage(error: unknown): string {
  if (error instanceof DestinationMediaUploadError) {
    return error.message;
  }
  if (error && typeof error === 'object') {
    const err = error as {
      message?: unknown;
      response?: { data?: { error?: { message?: unknown }; message?: unknown } };
    };
    const apiMsg = err.response?.data?.error?.message ?? err.response?.data?.message;
    if (typeof apiMsg === 'string' && apiMsg.trim()) {
      return apiMsg.trim();
    }
    if (typeof err.message === 'string' && err.message.trim()) {
      return err.message.trim();
    }
  }
  return 'Failed to upload selected media file.';
}

function isAbortLikeError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (error instanceof DestinationMediaUploadError && error.isCancelled) return true;
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; name?: unknown };
  return err.code === 'ERR_CANCELED' || err.name === 'CanceledError' || err.name === 'AbortError';
}

export function useDestinationMediaQueue(options: UseDestinationMediaQueueOptions = {}) {
  const { canUpload = true, hasSavedPrimaryMedia = false, onItemUploaded } = options;

  const [queue, setQueue] = useState<MediaQueueItem[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const queueRef = useRef<MediaQueueItem[]>([]);
  const uploadLockRef = useRef(false);
  const cancelledByUserRef = useRef(false);
  const activeAbortRef = useRef<AbortController | null>(null);
  const hasSavedPrimaryRef = useRef(hasSavedPrimaryMedia);
  const onItemUploadedRef = useRef(onItemUploaded);

  useEffect(() => {
    hasSavedPrimaryRef.current = hasSavedPrimaryMedia;
  }, [hasSavedPrimaryMedia]);

  useEffect(() => {
    onItemUploadedRef.current = onItemUploaded;
  }, [onItemUploaded]);

  const commitQueue = useCallback((updater: (prev: MediaQueueItem[]) => MediaQueueItem[]) => {
    const next = updater(queueRef.current);
    queueRef.current = next;
    setQueue(next);
  }, []);

  useEffect(() => {
    return () => {
      cancelledByUserRef.current = true;
      activeAbortRef.current?.abort();
      queueRef.current.forEach((item) => {
        if (item.previewUrl) {
          safeRevokeObjectUrl(item.previewUrl);
        }
      });
    };
  }, []);

  const addFiles = useCallback(
    (files: FileList | File[] | null, resourceTypeFilter?: 'image' | 'video') => {
      if (!files || files.length === 0 || !canUpload) return;

      setQueueError(null);
      const existingQueue = queueRef.current;
      const existingPendingOrFailed = existingQueue.filter((item) => item.status !== 'uploaded');
      const existingFingerprints = new Set(
        existingQueue.filter((item) => item.status !== 'cancelled').map((item) => item.fingerprint),
      );

      let pendingCount = existingPendingOrFailed.length;
      let pendingBytes = existingPendingOrFailed.reduce((sum, item) => sum + item.file.size, 0);
      let hasQueuedPrimary = existingPendingOrFailed.some(
        (item) => item.resourceType === 'image' && item.isPrimary,
      );

      const errors: string[] = [];
      const accepted: MediaQueueItem[] = [];

      for (const file of Array.from(files)) {
        const fingerprint = buildFileFingerprint(file);
        if (existingFingerprints.has(fingerprint)) {
          errors.push(`"${file.name}": Duplicate file already in upload queue.`);
          continue;
        }

        const validation = validateDestinationMediaFile({
          name: file.name,
          mimetype: file.type || undefined,
          size: file.size,
        });

        if (!validation.valid) {
          errors.push(validation.message);
          continue;
        }

        if (resourceTypeFilter && validation.resourceType !== resourceTypeFilter) {
          errors.push(
            resourceTypeFilter === 'image'
              ? `"${file.name}": Please select a supported photo (JPG, PNG, WebP, AVIF) or use Upload Videos.`
              : `"${file.name}": Please select a supported video (MP4, WebM) or use Upload Photos.`,
          );
          continue;
        }

        if (pendingCount + 1 > DESTINATION_MEDIA_MAX_BATCH_FILES) {
          errors.push(
            `Maximum ${DESTINATION_MEDIA_MAX_BATCH_FILES} files can be queued in a single batch.`,
          );
          break;
        }

        if (pendingBytes + file.size > DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES) {
          const nextTotalMiB = ((pendingBytes + file.size) / BYTES_PER_MIB).toFixed(1);
          errors.push(
            `"${file.name}": Adding this file (${nextTotalMiB} MB total) exceeds the ${DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB} MB batch limit.`,
          );
          continue;
        }

        existingFingerprints.add(fingerprint);
        pendingCount += 1;
        pendingBytes += file.size;

        const isImage = validation.resourceType === 'image';
        const assignPrimary =
          isImage && !hasSavedPrimaryRef.current && !hasQueuedPrimary;
        if (assignPrimary) {
          hasQueuedPrimary = true;
        }

        accepted.push({
          id: `media-q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          fingerprint,
          previewUrl: URL.createObjectURL(file),
          resourceType: validation.resourceType,
          alt: '',
          isPrimary: assignPrimary,
          status: 'queued',
          progress: 0,
        });
      }

      if (errors.length > 0) {
        setQueueError(errors.join(' '));
      }

      if (accepted.length > 0) {
        commitQueue((prev) => [...prev, ...accepted]);
      }
    },
    [canUpload, commitQueue],
  );

  const setItemAlt = useCallback(
    (itemId: string, alt: string) => {
      const clamped = alt.slice(0, DESTINATION_MEDIA_MAX_ALT_LENGTH);
      commitQueue((prev) =>
        prev.map((item) =>
          item.id === itemId && item.status !== 'uploading' && item.status !== 'uploaded'
            ? { ...item, alt: clamped }
            : item,
        ),
      );
    },
    [commitQueue],
  );

  const setPrimaryItem = useCallback(
    (itemId: string) => {
      const target = queueRef.current.find((item) => item.id === itemId);
      if (!target) return false;
      if (target.resourceType !== 'image') {
        setQueueError('Only photo assets can be selected as the primary cover image.');
        return false;
      }
      if (target.status === 'uploading') return false;

      setQueueError(null);
      commitQueue((prev) =>
        prev.map((item) => ({
          ...item,
          isPrimary: item.id === itemId,
        })),
      );
      return true;
    },
    [commitQueue],
  );

  const removeItem = useCallback(
    (itemId: string) => {
      const target = queueRef.current.find((item) => item.id === itemId);
      if (!target || target.status === 'uploading') return;

      if (target.previewUrl) {
        safeRevokeObjectUrl(target.previewUrl);
      }

      commitQueue((prev) => {
        const remaining = prev.filter((item) => item.id !== itemId);
        if (target.isPrimary && !hasSavedPrimaryRef.current) {
          const replacement = remaining.find(
            (item) => item.resourceType === 'image' && item.status !== 'uploaded',
          );
          if (replacement) {
            return remaining.map((item) =>
              item.id === replacement.id ? { ...item, isPrimary: true } : item,
            );
          }
        }
        return remaining;
      });
    },
    [commitQueue],
  );

  const clearQueue = useCallback(() => {
    if (uploadLockRef.current) return;
    queueRef.current.forEach((item) => {
      if (item.previewUrl) {
        safeRevokeObjectUrl(item.previewUrl);
      }
    });
    commitQueue(() => []);
    setQueueError(null);
  }, [commitQueue]);

  const cancelUploads = useCallback(() => {
    if (!uploadLockRef.current) return;
    cancelledByUserRef.current = true;
    activeAbortRef.current?.abort();
  }, []);

  const uploadSingleQueueItem = useCallback(
    async (
      destinationId: string,
      snapshotItem: MediaQueueItem,
      signal: AbortSignal,
    ): Promise<IMedia> => {
      const updateProgress = (percentage: number) => {
        commitQueue((prev) =>
          prev.map((entry) =>
            entry.id === snapshotItem.id
              ? { ...entry, progress: Math.max(0, Math.min(100, percentage)) }
              : entry,
          ),
        );
      };

      const directResult = await destinationApi.uploadDestinationMediaDirect({
        destinationId,
        file: snapshotItem.file,
        alt: snapshotItem.alt.trim(),
        isPrimary: snapshotItem.isPrimary,
        signal,
        onProgress: (ev) => updateProgress(ev.percentage),
      });

      if (directResult.status === 'uploaded') {
        return directResult.media;
      }

      // Local development fallback when direct Cloudinary upload is unavailable
      const formData = new FormData();
      formData.append('file', snapshotItem.file);

      let uploaded = await destinationApi.uploadDestinationMedia(destinationId, formData, {
        signal,
        onUploadProgress: (progressEvent) => {
          const total =
            progressEvent.total && progressEvent.total > 0
              ? progressEvent.total
              : snapshotItem.file.size;
          if (total > 0) {
            updateProgress(Math.min(95, Math.round((progressEvent.loaded * 100) / total)));
          }
        },
      });

      const trimmedAlt = snapshotItem.alt.trim();
      const needsMetadataPatch =
        Boolean(trimmedAlt) || (snapshotItem.isPrimary && !uploaded.isPrimary);

      if (needsMetadataPatch) {
        const patched = await destinationApi.updateDestinationMedia(destinationId, uploaded.id, {
          ...(trimmedAlt ? { alt: trimmedAlt } : {}),
          ...(snapshotItem.isPrimary ? { isPrimary: true } : {}),
        });
        uploaded = {
          ...uploaded,
          alt: patched.alt ?? trimmedAlt,
          isPrimary: patched.isPrimary ?? snapshotItem.isPrimary,
        };
      }

      updateProgress(100);
      return uploaded;
    },
    [commitQueue],
  );

  const uploadPendingItems = useCallback(
    async (destinationId: string, targetIds?: string[]): Promise<UploadBatchSummary> => {
      if (!destinationId || uploadLockRef.current) {
        return {
          uploadedCount: 0,
          failedCount: 0,
          cancelledCount: 0,
          remainingActiveCount: queueRef.current.filter((i) => i.status !== 'uploaded').length,
        };
      }

      const candidates = queueRef.current.filter((item) => {
        if (item.status === 'uploaded') return false;
        if (targetIds && !targetIds.includes(item.id)) return false;
        return (
          item.status === 'queued' ||
          item.status === 'failed' ||
          item.status === 'cancelled'
        );
      });

      if (candidates.length === 0) {
        return {
          uploadedCount: 0,
          failedCount: 0,
          cancelledCount: 0,
          remainingActiveCount: queueRef.current.filter((i) => i.status !== 'uploaded').length,
        };
      }

      uploadLockRef.current = true;
      cancelledByUserRef.current = false;
      setIsUploading(true);
      setQueueError(null);

      let uploadedCount = 0;
      let failedCount = 0;
      let cancelledCount = 0;

      try {
        for (const candidate of candidates) {
          if (cancelledByUserRef.current) break;

          // Read latest editable alt/isPrimary from live ref before each sequential upload
          const liveItem = queueRef.current.find((q) => q.id === candidate.id);
          if (!liveItem || liveItem.status === 'uploaded') continue;

          const controller = new AbortController();
          activeAbortRef.current = controller;

          commitQueue((prev) =>
            prev.map((entry) =>
              entry.id === liveItem.id
                ? { ...entry, status: 'uploading', progress: 0, errorMessage: undefined }
                : entry,
            ),
          );

          try {
            const confirmedMedia = await uploadSingleQueueItem(
              destinationId,
              liveItem,
              controller.signal,
            );

            // Switch to backend-confirmed media URL first, then safely revoke local blob URL
            const oldPreview = queueRef.current.find((q) => q.id === liveItem.id)?.previewUrl ?? '';
            commitQueue((prev) =>
              prev.map((entry) =>
                entry.id === liveItem.id
                  ? {
                      ...entry,
                      previewUrl: '',
                      status: 'uploaded',
                      progress: 100,
                      errorMessage: undefined,
                      uploadedMedia: confirmedMedia,
                    }
                  : entry,
              ),
            );
            if (oldPreview) {
              safeRevokeObjectUrl(oldPreview);
            }

            if (confirmedMedia.isPrimary) {
              hasSavedPrimaryRef.current = true;
            }
            uploadedCount += 1;
            await onItemUploadedRef.current?.(confirmedMedia);
          } catch (error) {
            if (isAbortLikeError(error, controller.signal) || cancelledByUserRef.current) {
              cancelledCount += 1;
              commitQueue((prev) =>
                prev.map((entry) =>
                  entry.id === liveItem.id
                    ? {
                        ...entry,
                        status: 'cancelled',
                        progress: 0,
                        errorMessage: 'Upload cancelled.',
                      }
                    : entry,
                ),
              );
              break;
            }

            failedCount += 1;
            const message = extractFallbackErrorMessage(error);
            commitQueue((prev) =>
              prev.map((entry) =>
                entry.id === liveItem.id
                  ? {
                      ...entry,
                      status: 'failed',
                      progress: 0,
                      errorMessage: message,
                    }
                  : entry,
              ),
            );
            setQueueError(message);
          } finally {
            if (activeAbortRef.current === controller) {
              activeAbortRef.current = null;
            }
          }
        }
      } finally {
        uploadLockRef.current = false;
        setIsUploading(false);
      }

      return {
        uploadedCount,
        failedCount,
        cancelledCount,
        remainingActiveCount: queueRef.current.filter((i) => i.status !== 'uploaded').length,
      };
    },
    [commitQueue, uploadSingleQueueItem],
  );

  const retryFailed = useCallback(
    async (destinationId: string, itemId?: string) => {
      const targetIds = itemId
        ? [itemId]
        : queueRef.current
            .filter((item) => item.status === 'failed' || item.status === 'cancelled')
            .map((item) => item.id);
      return uploadPendingItems(destinationId, targetIds);
    },
    [uploadPendingItems],
  );

  const stats = useMemo(() => {
    const activeItems = queue.filter((item) => item.status !== 'uploaded');
    const photoCount = queue.filter((item) => item.resourceType === 'image').length;
    const videoCount = queue.filter((item) => item.resourceType === 'video').length;
    const uploadedItems = queue.filter((item) => item.status === 'uploaded');
    const failedItems = queue.filter(
      (item) => item.status === 'failed' || item.status === 'cancelled',
    );
    const queuedItems = queue.filter((item) => item.status === 'queued');
    const totalPendingBytes = activeItems.reduce((sum, item) => sum + item.file.size, 0);

    return {
      totalCount: queue.length,
      activeCount: activeItems.length,
      photoCount,
      videoCount,
      uploadedCount: uploadedItems.length,
      failedCount: failedItems.length,
      queuedCount: queuedItems.length,
      pendingOrFailedCount: activeItems.length,
      totalPendingBytes,
      isAllUploaded: queue.length > 0 && activeItems.length === 0,
      hasActiveOrFailed: isUploading || activeItems.length > 0,
      limits: {
        maxImageBytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
        maxVideoBytes: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
        maxBatchFiles: DESTINATION_MEDIA_MAX_BATCH_FILES,
        maxAggregateBatchBytes: DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
      },
    };
  }, [isUploading, queue]);

  return {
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
  };
}
