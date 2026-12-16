import { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '@/store';
import {
  fetchInquiries,
  fetchInquiryById,
  clearSelectedInquiry,
  updateInquiryStatus,
} from '../store/inquirySlice';
import {
  type IInquiry,
  type InquiryStatus,
  INQUIRY_STATUS_TRANSITIONS,
  Permission,
} from '@aurevia/shared-types';
import {
  Mail,
  Phone,
  Users,
  MapPin,
  X,
  AlertCircle,
  ArrowRight,
  Clock,
  History,
  CheckCircle2,
  RefreshCw,
  User,
} from 'lucide-react';

const STATUS_CONFIG: Record<InquiryStatus, { label: string; badgeClass: string }> = {
  new: {
    label: 'New Lead',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  qualified: {
    label: 'Qualified',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  converted: {
    label: 'Converted',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};

export function InquiryListPage() {
  const dispatch = useDispatch<AppDispatch>();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const { inquiries, pagination, selectedInquiry, isLoading, isDetailLoading, isUpdating, error } =
    useSelector((state: RootState) => state.inquiries);

  const canUpdateStatus = Boolean(
    currentUser &&
      (currentUser.role === 'super_admin' || currentUser.permissions?.includes(Permission.LEADS_UPDATE)),
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InquiryStatus | ''>('');
  const [page, setPage] = useState(1);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<InquiryStatus | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [updateSuccessMsg, setUpdateSuccessMsg] = useState<string | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (selectedInquiry) {
      const allowed = INQUIRY_STATUS_TRANSITIONS[selectedInquiry.status] || [];
      setTargetStatus(allowed[0] || '');
      setStatusNote('');
      setLocalError(null);
      setUpdateSuccessMsg(null);
    }
  }, [selectedInquiry?.id, selectedInquiry?.status]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      dispatch(
        fetchInquiries({
          page,
          limit: 15,
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          sortBy: 'createdAt',
          sortOrder: 'desc',
        }),
      );
    }, 300);

    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [dispatch, page, search, statusFilter]);

  const handleOpenDetail = (inquiry: IInquiry) => {
    dispatch(fetchInquiryById(inquiry.id));
    setIsDetailModalOpen(true);
  };

  const handleCloseDetail = () => {
    setIsDetailModalOpen(false);
    dispatch(clearSelectedInquiry());
    setTargetStatus('');
    setStatusNote('');
    setLocalError(null);
    setUpdateSuccessMsg(null);
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry || !targetStatus || !canUpdateStatus) return;
    setLocalError(null);
    setUpdateSuccessMsg(null);

    const resultAction = await dispatch(
      updateInquiryStatus({
        id: selectedInquiry.id,
        input: {
          status: targetStatus,
          expectedStatus: selectedInquiry.status,
          note: statusNote.trim() || undefined,
        },
      }),
    );

    if (updateInquiryStatus.fulfilled.match(resultAction)) {
      setStatusNote('');
      const updatedStatus = resultAction.payload.status;
      setUpdateSuccessMsg(
        `Status successfully updated to ${STATUS_CONFIG[updatedStatus]?.label || updatedStatus}.`,
      );
    } else if (updateInquiryStatus.rejected.match(resultAction)) {
      setLocalError(resultAction.payload as string);
    }
  };

  const handleRefreshInquiry = () => {
    if (selectedInquiry) {
      dispatch(fetchInquiryById(selectedInquiry.id));
      setLocalError(null);
      setUpdateSuccessMsg(null);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Trip Inquiries</h1>
            {pagination && (
              <span className="inline-flex items-center rounded-full bg-[#0B2345]/10 px-2.5 py-0.5 text-xs font-semibold text-[#0B2345]">
                {pagination.total} Total
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Triage and review customer travel dossiers and custom itinerary requests submitted from Build My Trip.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <input
              type="text"
              placeholder="Search traveler, email, destination..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
            />
          </div>

          <div className="w-full sm:w-48">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as InquiryStatus | '');
                setPage(1);
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
            >
              <option value="">All Statuses</option>
              <option value="new">New Lead</option>
              <option value="contacted">Contacted</option>
              <option value="qualified">Qualified</option>
              <option value="converted">Converted</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>

        {(search || statusFilter) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('');
              setPage(1);
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 self-start sm:self-center"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Error alert */}
      {error && (
        <div className="mb-6 rounded-md bg-red-50 p-4 border border-red-200 text-sm text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => {
              dispatch(
                fetchInquiries({
                  page,
                  limit: 15,
                  search: search.trim() || undefined,
                  status: statusFilter || undefined,
                  sortBy: 'createdAt',
                  sortOrder: 'desc',
                }),
              );
            }}
            className="font-medium underline hover:text-red-900"
          >
            Retry
          </button>
        </div>
      )}

      {/* Inquiries Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Received
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Traveler
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Destination
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Details & Budget
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Status
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-sm text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D4AF37] border-t-transparent" />
                      <span>Loading customer inquiries...</span>
                    </div>
                  </td>
                </tr>
              ) : inquiries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-sm text-slate-500">
                    <p className="font-medium text-slate-700">No customer inquiries found</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {search || statusFilter
                        ? 'Try clearing your search or status filter.'
                        : 'New leads submitted via Build My Trip will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                inquiries.map((inquiry) => {
                  const statusInfo = STATUS_CONFIG[inquiry.status] || STATUS_CONFIG.new;

                  return (
                    <tr key={inquiry.id} className="hover:bg-slate-50 transition-colors">
                      {/* Received Date */}
                      <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-500">
                        {formatDate(inquiry.createdAt)}
                      </td>

                      {/* Traveler */}
                      <td className="px-6 py-4">
                        <div className="font-medium text-sm text-slate-900">{inquiry.name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Mail className="h-3 w-3 text-slate-400" />
                          <span>{inquiry.email}</span>
                        </div>
                        {inquiry.phone && (
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <Phone className="h-3 w-3 text-slate-400" />
                            <span>{inquiry.phone}</span>
                          </div>
                        )}
                      </td>

                      {/* Destination */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                          <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>{inquiry.destinationName || 'Curated / Custom'}</span>
                        </div>
                      </td>

                      {/* Details & Budget */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-700">
                          <Users className="h-3 w-3 text-slate-400" />
                          <span>
                            {inquiry.travelersCount} Traveler{inquiry.travelersCount !== 1 ? 's' : ''}
                          </span>
                        </div>
                        {inquiry.estimatedBudget && (
                          <div className="text-xs font-semibold text-slate-900 mt-1">
                            {inquiry.estimatedBudget}
                          </div>
                        )}
                        {inquiry.preferredSeason && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {inquiry.preferredSeason}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="whitespace-nowrap px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="whitespace-nowrap px-6 py-4 text-right text-sm">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(inquiry)}
                          className="font-semibold text-xs uppercase tracking-wider text-[#0B2345] hover:text-[#D4AF37] transition-colors"
                        >
                          View Dossier
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-3.5">
            <div className="text-xs text-slate-500">
              Showing page <span className="font-semibold text-slate-800">{pagination.page}</span> of{' '}
              <span className="font-semibold text-slate-800">{pagination.totalPages}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPrev}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!pagination.hasNext}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inquiry Detail Modal */}
      {isDetailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-[#0B2345] text-white">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  Travel Inquiry Dossier
                </span>
                <h3 className="text-lg font-semibold tracking-tight text-white mt-0.5">
                  {selectedInquiry?.name || 'Inquiry Details'}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="p-1 rounded-md text-slate-400 hover:text-white transition-colors"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {isDetailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B2345] border-t-transparent mx-auto mb-2" />
                  Loading inquiry details...
                </div>
              ) : selectedInquiry ? (
                <>
                  {/* Status Banner */}
                  <div className="flex items-center justify-between bg-slate-50 rounded-lg p-3.5 border border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-600">Current Lifecycle:</span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_CONFIG[selectedInquiry.status]?.badgeClass || STATUS_CONFIG.new.badgeClass
                        }`}
                      >
                        {STATUS_CONFIG[selectedInquiry.status]?.label || selectedInquiry.status}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      Logged {formatDate(selectedInquiry.createdAt)}
                    </span>
                  </div>

                  {/* Traveler Contact Card */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Traveler Contact Information
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-lg p-4 border border-slate-200 text-sm">
                      <div>
                        <span className="text-xs text-slate-500 block">Full Name</span>
                        <span className="font-semibold text-slate-900">{selectedInquiry.name}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Email Address</span>
                        <a
                          href={`mailto:${selectedInquiry.email}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {selectedInquiry.email}
                        </a>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Phone Number</span>
                        <span className="font-medium text-slate-800">
                          {selectedInquiry.phone || 'Not provided'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Inquiry Reference</span>
                        <span className="font-mono text-xs text-slate-600 select-all">
                          {selectedInquiry.id}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Trip Parameters */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Requested Trip Specifications
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 rounded-lg p-4 border border-slate-200 text-sm">
                      <div>
                        <span className="text-xs text-slate-500 block">Primary Destination</span>
                        <span className="font-semibold text-slate-900 flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                          {selectedInquiry.destinationName || 'Open / Curated'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Travelers</span>
                        <span className="font-semibold text-slate-900 mt-0.5 block">
                          {selectedInquiry.travelersCount} Guest{selectedInquiry.travelersCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Estimated Budget</span>
                        <span className="font-semibold text-[#0B2345] mt-0.5 block">
                          {selectedInquiry.estimatedBudget || 'Not specified'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Special Requests / Combined Notes */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Customer Preferences & Special Requests
                    </h4>
                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                      {selectedInquiry.notes ? (
                        <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                          {selectedInquiry.notes}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 italic">
                          No additional notes provided by the traveler.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Status Mutation Section */}
                  <div className="border-t border-slate-200 pt-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Lifecycle Status Transition
                    </h4>

                    {!canUpdateStatus ? (
                      <div className="rounded-lg bg-slate-100 p-3.5 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
                        <AlertCircle className="h-4 w-4 text-slate-400 flex-shrink-0 mt-0.5" />
                        <span>
                          <strong>Read-only access:</strong> Status transitions require the <code className="font-mono bg-slate-200 px-1 py-0.5 rounded text-[11px]">leads:update</code> permission. Your current account role does not permit modifying inquiry lifecycles.
                        </span>
                      </div>
                    ) : selectedInquiry.status === 'converted' ? (
                      <div className="rounded-lg bg-emerald-50/80 p-3.5 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span>
                          <strong>Terminal Status:</strong> This dossier has reached the <em>Converted</em> stage. Converted inquiries cannot transition to any other status.
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleStatusSubmit} className="bg-slate-50 rounded-lg p-4 border border-slate-200 space-y-3.5">
                        <div aria-live="polite" aria-atomic="true" className="space-y-2">
                          {localError && (
                            <div role="alert" className="rounded-md bg-red-50 p-3 border border-red-200 text-xs text-red-800 flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
                                <span>{localError}</span>
                              </div>
                              <button
                                type="button"
                                onClick={handleRefreshInquiry}
                                className="inline-flex items-center gap-1 font-semibold text-red-700 hover:text-red-900 underline ml-2 flex-shrink-0"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Refresh
                              </button>
                            </div>
                          )}

                          {updateSuccessMsg && (
                            <div role="status" className="rounded-md bg-emerald-50 p-3 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                              <span>{updateSuccessMsg}</span>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="inquiry-next-status" className="block text-xs font-semibold text-slate-700 mb-1">
                              Target Lifecycle Status <span className="text-red-500">*</span>
                            </label>
                            <select
                              id="inquiry-next-status"
                              value={targetStatus}
                              disabled={isUpdating}
                              onChange={(e) => setTargetStatus(e.target.value as InquiryStatus)}
                              className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] disabled:opacity-50"
                            >
                              {(INQUIRY_STATUS_TRANSITIONS[selectedInquiry.status] || []).map((s) => (
                                <option key={s} value={s}>
                                  Transition to {STATUS_CONFIG[s]?.label || s}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-end">
                            <button
                              type="submit"
                              disabled={!targetStatus || isUpdating}
                              aria-busy={isUpdating}
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0B2345] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#123362] focus:outline-none focus:ring-2 focus:ring-[#0B2345] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {isUpdating ? (
                                <>
                                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D4AF37] border-t-transparent" />
                                  <span>Saving...</span>
                                </>
                              ) : (
                                <>
                                  <ArrowRight className="h-3.5 w-3.5" />
                                  <span>Apply Transition</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label htmlFor="inquiry-transition-note" className="block text-xs font-semibold text-slate-700">
                              Audit Transition Note <span className="text-slate-400 font-normal">(Optional)</span>
                            </label>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {statusNote.length}/500
                            </span>
                          </div>
                          <textarea
                            id="inquiry-transition-note"
                            value={statusNote}
                            maxLength={500}
                            disabled={isUpdating}
                            onChange={(e) => setStatusNote(e.target.value)}
                            rows={2}
                            placeholder="Add reason or operational context for this status change..."
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] disabled:opacity-50 resize-none"
                          />
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Audit History Timeline */}
                  <div className="border-t border-slate-200 pt-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <History className="h-4 w-4 text-slate-500" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Lifecycle Audit Trail
                        </h4>
                      </div>
                      {selectedInquiry.statusHistory && selectedInquiry.statusHistory.length > 0 && (
                        <span className="text-[11px] text-slate-400">
                          {selectedInquiry.statusHistory.length} event{selectedInquiry.statusHistory.length !== 1 ? 's' : ''} (newest first)
                        </span>
                      )}
                    </div>

                    {selectedInquiry.statusHistory && selectedInquiry.statusHistory.length > 0 ? (
                      <div className="space-y-3">
                        {[...selectedInquiry.statusHistory].reverse().map((entry, idx) => {
                          const fromConfig = STATUS_CONFIG[entry.fromStatus] || STATUS_CONFIG.new;
                          const toConfig = STATUS_CONFIG[entry.toStatus] || STATUS_CONFIG.new;
                          return (
                            <div
                              key={idx}
                              className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-2 font-medium">
                                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${fromConfig.badgeClass}`}>
                                    {fromConfig.label}
                                  </span>
                                  <ArrowRight className="h-3 w-3 text-slate-400" />
                                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${toConfig.badgeClass}`}>
                                    {toConfig.label}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                                  <Clock className="h-3 w-3" />
                                  <span>{formatDate(entry.changedAt)}</span>
                                </div>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-slate-500 text-[11px]">
                                <div className="flex items-center gap-1.5">
                                  <User className="h-3 w-3 text-slate-400" />
                                  <span className="font-medium text-slate-700">{entry.changedBy?.email}</span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 uppercase font-mono">
                                    {entry.changedBy?.role}
                                  </span>
                                </div>
                              </div>
                              {entry.note && (
                                <div className="mt-2 rounded bg-slate-50 p-2.5 text-xs text-slate-700 border-l-2 border-[#D4AF37]">
                                  <p className="whitespace-pre-wrap">{entry.note}</p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg bg-slate-50 p-4 text-center border border-slate-200 text-xs text-slate-400 italic">
                        No lifecycle transitions recorded yet. Inquiry is in initial state.
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 flex justify-end">
              <button
                type="button"
                onClick={handleCloseDetail}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
