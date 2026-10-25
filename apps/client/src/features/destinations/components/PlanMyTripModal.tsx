import { useState } from 'react';
import { submitTripInquiry } from '../api/destination.api';
import { createInquirySchema } from '@aurevia/validation';
import type { IDestination } from '@aurevia/shared-types';

interface PlanMyTripModalProps {
  destination: IDestination;
  isOpen: boolean;
  onClose: () => void;
}

export function PlanMyTripModal({ destination, isOpen, onClose }: PlanMyTripModalProps) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    travelersCount: 2,
    preferredSeason: '',
    estimatedBudget: '',
    notes: '',
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'travelersCount' ? Number(value) || 1 : value,
    }));

    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    // Validate with Zod
    const validation = createInquirySchema.safeParse({
      ...form,
      destinationId: destination.id,
      destinationName: destination.name,
    });

    if (!validation.success) {
      const errors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        const field = String(issue.path[0] || 'form');
        errors[field] = issue.message;
      });
      setFieldErrors(errors);
      return;
    }

    try {
      setIsSubmitting(true);
      await submitTripInquiry(validation.data);
      setSubmitSuccess(true);
    } catch (err: any) {
      setServerError(
        err?.response?.data?.error?.message ||
          'We were unable to submit your inquiry at this moment. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetAndClose() {
    setSubmitSuccess(false);
    setServerError(null);
    setFieldErrors({});
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-trip-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-border/80 bg-card p-6 shadow-2xl sm:p-8 my-8 text-foreground">
        <button
          type="button"
          onClick={handleResetAndClose}
          className="absolute top-5 right-5 text-muted-foreground hover:text-foreground text-lg"
          aria-label="Close dialog"
        >
          ✕
        </button>

        {submitSuccess ? (
          <div className="py-8 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 text-3xl">
              ✓
            </div>
            <h3 className="font-heading text-2xl font-bold text-foreground">
              Inquiry Received
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground max-w-md mx-auto">
              Thank you, <span className="font-semibold text-foreground">{form.name}</span>. Your bespoke travel dossier for{' '}
              <span className="font-semibold text-foreground">{destination.name}</span> has been logged. Our private travel curator will contact you at{' '}
              <span className="font-mono text-primary">{form.email}</span> within 24 hours.
            </p>
            <div className="pt-4">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-lg bg-[#0B2345] px-6 py-2.5 text-sm font-semibold text-white ring-1 ring-[#D4AF37]/40 hover:bg-[#123363]"
              >
                Return to Destination
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <span className="text-[11px] font-semibold tracking-wider uppercase text-primary">
                Bespoke Journey Curation
              </span>
              <h3 id="plan-trip-modal-title" className="font-heading text-2xl font-bold text-foreground mt-1">
                Plan Your Trip to {destination.name}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Let our luxury travel specialists craft a personalized itinerary within your desired timeframe and budget.
              </p>
            </div>

            {serverError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {serverError}
              </div>
            )}

            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-name">
                Full Name *
              </label>
              <input
                id="inquiry-name"
                name="name"
                type="text"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Eleanor Vance"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.name}</p>
              )}
            </div>

            {/* Email & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-email">
                  Email Address *
                </label>
                <input
                  id="inquiry-email"
                  name="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="name@example.com"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-phone">
                  Phone / WhatsApp (Optional)
                </label>
                <input
                  id="inquiry-phone"
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+1 (555) 000-0000"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            {/* Travelers & Season */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-travelers">
                  Number of Guests
                </label>
                <select
                  id="inquiry-travelers"
                  name="travelersCount"
                  value={form.travelersCount}
                  onChange={handleChange}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Traveler (Solo)' : 'Travelers'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-season">
                  Estimated Season / Dates
                </label>
                <input
                  id="inquiry-season"
                  name="preferredSeason"
                  type="text"
                  value={form.preferredSeason}
                  onChange={handleChange}
                  placeholder="e.g. December 2026 / Winter"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            {/* Budget Range */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-budget">
                Budget Orientation (Optional)
              </label>
              <select
                id="inquiry-budget"
                name="estimatedBudget"
                value={form.estimatedBudget}
                onChange={handleChange}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Select an approximate range</option>
                <option value="Essential Luxury ($3,000 - $6,000)">Essential Luxury ($3,000 - $6,000)</option>
                <option value="Premium Signature ($6,000 - $12,000)">Premium Signature ($6,000 - $12,000)</option>
                <option value="Ultra-Luxe Bespoke ($12,000+)">Ultra-Luxe Bespoke ($12,000+)</option>
              </select>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1" htmlFor="inquiry-notes">
                Special Interests & Preferences (Optional)
              </label>
              <textarea
                id="inquiry-notes"
                name="notes"
                rows={3}
                value={form.notes}
                onChange={handleChange}
                placeholder="Mention desired activities (e.g. heli-skiing, heritage villa, private chef)..."
                className="w-full rounded-md border border-border bg-background p-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                id="submit-inquiry-btn"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-[#0B2345] py-3 text-sm font-semibold text-white ring-1 ring-[#D4AF37]/50 shadow-md transition hover:bg-[#123363] disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting Your Request…' : `Submit Inquiry for ${destination.name}`}
              </button>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                Your privacy is paramount. We do not sell or share your contact details.
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
