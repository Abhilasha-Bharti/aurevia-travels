import { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../../../store';
import { updateDraft, nextStep, prevStep } from '../../store/tripPlanningSlice';
import { TripNavigation } from '../../components/TripNavigation';
import { FadeIn } from '../../../../components/animation/FadeIn';

export function DatesStep() {
  const dispatch = useDispatch();
  const { startDate, endDate, flexibleDates } = useSelector((state: RootState) => state.tripPlanning.draft);

  const today = useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const handleStartChange = (e: React.ChangeEvent<HTMLInputElement>) => dispatch(updateDraft({ startDate: e.target.value }));
  const handleEndChange = (e: React.ChangeEvent<HTMLInputElement>) => dispatch(updateDraft({ endDate: e.target.value }));
  const handleFlexibleToggle = () => dispatch(updateDraft({ flexibleDates: !flexibleDates }));

  const isPastDate = Boolean(startDate && startDate < today);
  const isEndBeforeStart = Boolean(startDate && endDate && endDate < startDate);
  const isValid = flexibleDates || Boolean(startDate && endDate && !isPastDate && !isEndBeforeStart);

  return (
    <FadeIn className="max-w-2xl mx-auto py-12">
      <div className="text-center mb-16">
        <h2 className="font-heading text-4xl font-bold text-white mb-4">When are you going?</h2>
        <p className="text-white/60">Provide exact dates or select flexible if you are unsure.</p>
      </div>

      <div className="space-y-10 bg-card/30 p-8 sm:p-12 border border-border/40 backdrop-blur-sm">
        
        <div className="flex items-center p-4 border border-accent/30 bg-accent/5 cursor-pointer hover:bg-accent/10 transition-colors" onClick={handleFlexibleToggle}>
          <input 
            type="checkbox" 
            checked={flexibleDates} 
            onChange={handleFlexibleToggle}
            className="w-5 h-5 accent-[#D4AF37] border-white/20 bg-transparent rounded-sm focus:ring-accent focus:ring-offset-background"
          />
          <div className="ml-4">
            <h4 className="text-white font-medium">My dates are flexible</h4>
            <p className="text-sm text-white/50">We'll help you find the best time to go.</p>
          </div>
        </div>

        <div className={`space-y-6 transition-opacity duration-300 ${flexibleDates ? 'opacity-30 pointer-events-none' : 'opacity-100'}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-widest text-accent">Start Date</label>
              <input
                type="date"
                value={startDate || ''}
                min={today}
                onChange={handleStartChange}
                className="w-full bg-background border border-border/60 text-white p-4 focus:outline-none focus:border-accent transition-colors [color-scheme:dark]"
              />
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-widest text-accent">End Date</label>
              <input
                type="date"
                value={endDate || ''}
                min={startDate && startDate >= today ? startDate : today}
                onChange={handleEndChange}
                className="w-full bg-background border border-border/60 text-white p-4 focus:outline-none focus:border-accent transition-colors [color-scheme:dark]"
              />
            </div>
          </div>
          {isPastDate && (
            <p className="text-destructive text-sm mt-2">Start date cannot be in the past.</p>
          )}
          {isEndBeforeStart && (
            <p className="text-destructive text-sm mt-2">End date cannot be before start date.</p>
          )}
        </div>
      </div>

      <TripNavigation 
        onNext={() => dispatch(nextStep())} 
        onBack={() => dispatch(prevStep())} 
        isFirstStep={false} 
        isLastStep={false}
        canProceed={!!isValid}
      />
    </FadeIn>
  );
}
