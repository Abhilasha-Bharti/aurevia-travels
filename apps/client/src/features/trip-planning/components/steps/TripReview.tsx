import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../../../store';
import { goToStep, submitPlanning, resetPlanning } from '../../store/tripPlanningSlice';
import { TripNavigation } from '../../components/TripNavigation';
import { FadeIn } from '../../../../components/animation/FadeIn';
import { tripPlanningRequestSchema, createInquirySchema } from '@aurevia/validation';
import { submitTripPlanningInquiry } from '../../api/tripPlanning.api';
import { CheckCircle2, Edit2, AlertCircle } from 'lucide-react';

export function TripReview() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const draft = useSelector((state: RootState) => state.tripPlanning.draft);
  const isSubmitted = useSelector((state: RootState) => state.tripPlanning.isSubmitted);
  const submissionResult = useSelector((state: RootState) => state.tripPlanning.submissionResult);
  const user = useSelector((state: RootState) => state.auth.user);

  const [contact, setContact] = useState({
    name: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '',
    email: user?.email || '',
    phone: '',
    notes: '',
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-fill from authenticated user if available
  useEffect(() => {
    if (user) {
      setContact((prev) => ({
        ...prev,
        name: prev.name || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  // Find destination name
  const destName = useSelector((state: RootState) => {
    const d = state.clientDestinations.destinations.find((x) => x.id === draft.destinationId);
    return d ? d.name : 'Selected Destination';
  });

  const handleContactChange = (field: keyof typeof contact, value: string) => {
    setContact((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return; // Prevent duplicate clicks

    // 1. Validate the trip planning draft (destination, dates, travelers, budget, styles)
    const draftValidation = tripPlanningRequestSchema.safeParse(draft);
    if (!draftValidation.success) {
      setError(draftValidation.error.errors[0]?.message || 'Please complete all trip planning steps.');
      return;
    }

    // 2. Build inquiry lead payload
    const totalTravelers = Math.max(1, (draft.travelers.adults || 1) + (draft.travelers.children || 0));
    const datesStr = draft.flexibleDates
      ? 'Flexible Dates'
      : draft.startDate && draft.endDate
        ? `${draft.startDate} to ${draft.endDate}`
        : '';
    const budgetStr = draft.budget.amount
      ? `₹${draft.budget.amount.toLocaleString('en-IN')} INR`
      : '';
    const stylesStr = draft.travelStyles.length > 0
      ? `Travel Style: ${draft.travelStyles.join(', ')}`
      : '';
    const userNotes = contact.notes.trim();

    const notesList = [
      datesStr ? `Dates: ${datesStr}` : '',
      stylesStr,
      userNotes ? `Special Requests: ${userNotes}` : '',
    ].filter(Boolean);
    const combinedNotes = notesList.join(' | ').slice(0, 1000);

    const payload = {
      destinationId: draft.destinationId || undefined,
      destinationName: destName !== 'Selected Destination' ? destName : undefined,
      name: contact.name.trim(),
      email: contact.email.trim(),
      phone: contact.phone.trim() || undefined,
      travelersCount: totalTravelers,
      preferredSeason: datesStr || undefined,
      estimatedBudget: budgetStr || undefined,
      notes: combinedNotes || undefined,
    };

    // 3. Validate against shared createInquirySchema
    const inquiryValidation = createInquirySchema.safeParse(payload);
    if (!inquiryValidation.success) {
      const errors: Record<string, string> = {};
      inquiryValidation.error.issues.forEach((issue) => {
        const field = String(issue.path[0] || 'form');
        errors[field] = issue.message;
      });
      setFieldErrors(errors);
      setError(inquiryValidation.error.issues[0]?.message || 'Please provide required contact details.');
      return;
    }

    setFieldErrors({});
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await submitTripPlanningInquiry(inquiryValidation.data);
      dispatch(submitPlanning({ id: response.id, message: response.message }));
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: { message?: string } } } };
      setError(
        axiosErr?.response?.data?.error?.message ||
          'We were unable to submit your trip inquiry at this moment. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <FadeIn className="max-w-2xl mx-auto py-24 text-center">
        <div className="w-24 h-24 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-8 border border-accent/50">
          <CheckCircle2 className="w-12 h-12 text-accent" />
        </div>
        <h2 className="font-heading text-4xl font-bold text-white mb-4">Journey Inquiry Received</h2>
        <p className="text-white/80 mb-3 leading-relaxed">
          Thank you, <span className="font-semibold text-white">{contact.name || 'Traveler'}</span>. Your bespoke travel dossier for{' '}
          <span className="font-semibold text-accent">{destName}</span> has been securely logged with our luxury travel curators.
        </p>
        {submissionResult?.id && (
          <p className="text-xs text-white/50 mb-8 font-mono">
            Inquiry Reference: <span className="text-white/80">{submissionResult.id}</span>
          </p>
        )}
        <p className="text-white/60 mb-10 text-sm max-w-lg mx-auto leading-relaxed">
          Our private concierge will review your travel preferences and reach out within 24 hours to craft your tailored itinerary.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button 
            type="button"
            onClick={() => {
              dispatch(resetPlanning());
              navigate('/');
            }}
            className="w-full sm:w-auto rounded-none bg-accent px-8 py-3 text-sm font-bold tracking-widest uppercase text-navy-900 transition-colors hover:bg-accent/90"
          >
            Return to Home
          </button>
          <button
            type="button"
            onClick={() => {
              dispatch(resetPlanning());
            }}
            className="w-full sm:w-auto rounded-none border border-white/20 px-8 py-3 text-sm font-bold tracking-widest uppercase text-white/80 transition-colors hover:border-white/50 hover:text-white"
          >
            Plan Another Trip
          </button>
        </div>
      </FadeIn>
    );
  }

  return (
    <FadeIn className="max-w-3xl mx-auto py-12">
      <div className="text-center mb-12">
        <h2 className="font-heading text-4xl font-bold text-white mb-4">Review Your Journey</h2>
        <p className="text-white/60">Confirm your selections and provide your contact information to submit your inquiry.</p>
      </div>

      <div className="space-y-4 mb-10">
        {/* Destination */}
        <div className="bg-card/30 border border-border/40 p-6 flex justify-between items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-white/50 block mb-1">Destination</span>
            <span className="font-heading text-xl text-white">{destName}</span>
          </div>
          <button 
            type="button" 
            onClick={() => dispatch(goToStep(1))} 
            className="text-accent hover:opacity-80 p-2" 
            aria-label="Edit destination"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>

        {/* Dates */}
        <div className="bg-card/30 border border-border/40 p-6 flex justify-between items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-white/50 block mb-1">Dates</span>
            <span className="font-heading text-xl text-white">
              {draft.flexibleDates 
                ? 'Flexible Dates' 
                : draft.startDate && draft.endDate 
                  ? `${draft.startDate} to ${draft.endDate}` 
                  : 'Not Selected'}
            </span>
          </div>
          <button 
            type="button" 
            onClick={() => dispatch(goToStep(2))} 
            className="text-accent hover:opacity-80 p-2" 
            aria-label="Edit dates"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>

        {/* Travelers */}
        <div className="bg-card/30 border border-border/40 p-6 flex justify-between items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-white/50 block mb-1">Travelers</span>
            <span className="font-heading text-xl text-white">
              {draft.travelers.adults} Adults{draft.travelers.children > 0 ? `, ${draft.travelers.children} Children` : ''}
            </span>
          </div>
          <button 
            type="button" 
            onClick={() => dispatch(goToStep(3))} 
            className="text-accent hover:opacity-80 p-2" 
            aria-label="Edit travelers"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>

        {/* Budget */}
        <div className="bg-card/30 border border-border/40 p-6 flex justify-between items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-white/50 block mb-1">Budget</span>
            <span className="font-heading text-xl text-white">₹{draft.budget.amount?.toLocaleString('en-IN') || 'Not Set'}</span>
          </div>
          <button 
            type="button" 
            onClick={() => dispatch(goToStep(4))} 
            className="text-accent hover:opacity-80 p-2" 
            aria-label="Edit budget"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>

        {/* Travel Style */}
        <div className="bg-card/30 border border-border/40 p-6 flex justify-between items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-white/50 block mb-1">Travel Style</span>
            <span className="font-heading text-xl text-white">{draft.travelStyles.join(', ') || 'None Selected'}</span>
          </div>
          <button 
            type="button" 
            onClick={() => dispatch(goToStep(5))} 
            className="text-accent hover:opacity-80 p-2" 
            aria-label="Edit travel style"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>

        {/* Contact Information & Notes */}
        <div className="bg-card/30 border border-border/40 p-6 space-y-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-accent block mb-1">
              Contact & Inquiry Details
            </span>
            <p className="text-xs text-white/60">
              Where should our travel curator send your personalized proposal?
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1" htmlFor="inquiry-name">
                Full Name <span className="text-accent">*</span>
              </label>
              <input
                id="inquiry-name"
                type="text"
                value={contact.name}
                onChange={(e) => handleContactChange('name', e.target.value)}
                placeholder="e.g. Lady Eleanor Vance"
                className="w-full bg-background border border-border/60 text-white p-3 text-sm focus:outline-none focus:border-accent transition-colors [color-scheme:dark]"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-destructive">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1" htmlFor="inquiry-email">
                Email Address <span className="text-accent">*</span>
              </label>
              <input
                id="inquiry-email"
                type="email"
                value={contact.email}
                onChange={(e) => handleContactChange('email', e.target.value)}
                placeholder="e.g. eleanor@example.com"
                className="w-full bg-background border border-border/60 text-white p-3 text-sm focus:outline-none focus:border-accent transition-colors [color-scheme:dark]"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-destructive">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1" htmlFor="inquiry-phone">
                Phone Number <span className="text-white/40">(Optional)</span>
              </label>
              <input
                id="inquiry-phone"
                type="tel"
                value={contact.phone}
                onChange={(e) => handleContactChange('phone', e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full bg-background border border-border/60 text-white p-3 text-sm focus:outline-none focus:border-accent transition-colors [color-scheme:dark]"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-destructive">{fieldErrors.phone}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1" htmlFor="inquiry-notes">
                Special Requests <span className="text-white/40">(Optional)</span>
              </label>
              <input
                id="inquiry-notes"
                type="text"
                value={contact.notes}
                onChange={(e) => handleContactChange('notes', e.target.value)}
                placeholder="e.g. Dietary needs, mountain-facing room"
                className="w-full bg-background border border-border/60 text-white p-3 text-sm focus:outline-none focus:border-accent transition-colors [color-scheme:dark]"
              />
              {fieldErrors.notes && (
                <p className="mt-1 text-xs text-destructive">{fieldErrors.notes}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-destructive/10 border border-destructive text-destructive flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      <TripNavigation 
        onNext={handleSubmit} 
        onBack={() => dispatch(goToStep(5))} 
        isFirstStep={false} 
        isLastStep={true}
        canProceed={!isSubmitting}
        isLoading={isSubmitting}
        nextLabel="Submit Trip Inquiry"
      />
    </FadeIn>
  );
}
