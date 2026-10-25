import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../../store';
import {
  fetchPlaces,
  archivePlace,
  clearError,
} from '@/features/places/store/placeSlice';
import { Badge } from '../../../components/ui/Badge';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import type { IPlace, DestinationStatusValue } from '@aurevia/shared-types';

const STATUS_LABELS: Record<DestinationStatusValue, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

const STATUS_BADGE_VARIANT: Record<DestinationStatusValue, 'draft' | 'published' | 'archived'> = {
  draft: 'draft',
  published: 'published',
  archived: 'archived',
};

/**
 * Admin Place List Page
 *
 * Features:
 * - Paginated list of all places (all statuses)
 * - Search by name / description
 * - Filter by status
 * - Archive (soft-delete) with confirmation modal
 * - Link to create / edit forms
 * - Loading, empty, and error states
 */
export function PlaceListPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { places, pagination, isLoading, error } = useSelector(
    (state: RootState) => state.places,
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DestinationStatusValue | ''>('');
  const [page, setPage] = useState(1);
  const [archiveTarget, setArchiveTarget] = useState<IPlace | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load places on mount and when filters change
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      dispatch(
        fetchPlaces({
          page,
          limit: 20,
          search: search || undefined,
          status: statusFilter || undefined,
        }),
      );
    }, 300);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [dispatch, page, search, statusFilter]);

  function handleSearch(e: React.ChangeEvent<HTMLInputElement>) {
    setSearch(e.target.value);
    setPage(1);
  }

  function handleStatusFilter(e: React.ChangeEvent<HTMLSelectElement>) {
    setStatusFilter(e.target.value as DestinationStatusValue | '');
    setPage(1);
  }

  async function handleArchiveConfirm() {
    if (!archiveTarget) return;
    setIsArchiving(true);
    await dispatch(archivePlace(archiveTarget.id));
    setIsArchiving(false);
    setArchiveTarget(null);
  }

  return (
    <>
      {/* Header */}
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Places</h1>
              {pagination && (
                <p className="mt-1 text-sm text-gray-500">
                  {pagination.total} place{pagination.total !== 1 ? 's' : ''} total
                </p>
              )}
            </div>
            <Link
              to="/places/new"
              id="create-place-btn"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Place
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Error banner */}
        {error && (
          <div className="mb-6 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3">
            <p className="text-sm text-red-700">{error}</p>
            <button
              onClick={() => dispatch(clearError())}
              className="text-red-500 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row">
          <div className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none" viewBox="0 0 24 24" stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              id="place-search-input"
              type="text"
              placeholder="Search places…"
              value={search}
              onChange={handleSearch}
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <select
            id="place-status-filter"
            value={statusFilter}
            onChange={handleStatusFilter}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
            </div>
          ) : places.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-center">
              <svg className="h-12 w-12 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <div>
                <p className="font-medium text-gray-700">No places found</p>
                <p className="text-sm text-gray-400">
                  {search || statusFilter
                    ? 'Try adjusting your search or filter.'
                    : 'Get started by creating your first place.'}
                </p>
              </div>
              {!search && !statusFilter && (
                <Link
                  to="/places/new"
                  className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Create first place
                </Link>
              )}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="px-6 py-3 text-left font-medium text-gray-500">Name</th>
                  <th className="px-6 py-3 text-left font-medium text-gray-500">Slug</th>
                  <th className="px-6 py-3 text-left font-medium text-gray-500">Status</th>
                  <th className="px-6 py-3 text-left font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {places.map((d: any) => (
                  <tr key={d.id} className="transition hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{d.name}</div>
                      {d.shortDescription && (
                        <div className="mt-0.5 line-clamp-1 text-xs text-gray-400">
                          {d.shortDescription}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-500">{d.slug}</td>
                    <td className="px-6 py-4">
                      <Badge variant={STATUS_BADGE_VARIANT[d.status as DestinationStatusValue]}>
                        {STATUS_LABELS[d.status as DestinationStatusValue]}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      {/* No featured flag for place currently */}
                    </td>
                    <td className="px-6 py-4 text-gray-500">{d.createdAt ? new Date(d.createdAt).toLocaleDateString() : '-'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          id={`edit-place-${d.id}`}
                          onClick={() => navigate(`/places/${d.id}/edit`)}
                          className="text-indigo-600 hover:text-indigo-800"
                          title="Edit"
                        >
                          Edit
                        </button>
                        {d.status !== 'archived' && (
                          <button
                           id={`archive-place-${d.id}`}
                           onClick={() => setArchiveTarget(d)}
                           className="text-red-500 hover:text-red-700"
                           title="Archive"
                          >
                           Archive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </p>
            <div className="flex gap-2">
              <button
                id="places-prev-page"
                onClick={() => setPage((p) => p - 1)}
                disabled={!pagination.hasPrev}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 transition hover:bg-gray-50 disabled:opacity-40"
              >
                ← Previous
              </button>
              <button
                id="places-next-page"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNext}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 transition hover:bg-gray-50 disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Archive modal */}
      {archiveTarget && (
        <DeleteConfirmModal
          place={archiveTarget}
          isOpen={true}
          isLoading={isArchiving}
          onConfirm={handleArchiveConfirm}
          onCancel={() => setArchiveTarget(null)}
        />
      )}
    </>
  );
}
