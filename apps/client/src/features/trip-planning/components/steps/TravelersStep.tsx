import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../../../store';
import { updateTravelers, nextStep, prevStep } from '../../store/tripPlanningSlice';
import { TripNavigation } from '../../components/TripNavigation';
import { FadeIn } from '../../../../components/animation/FadeIn';
import { Minus, Plus } from 'lucide-react';

export function TravelersStep() {
  const dispatch = useDispatch();
  const { adults, children } = useSelector((state: RootState) => state.tripPlanning.draft.travelers);

  const increment = (type: 'adults' | 'children') => {
    if (type === 'adults') dispatch(updateTravelers({ adults: adults + 1 }));
    else dispatch(updateTravelers({ children: children + 1 }));
  };

  const decrement = (type: 'adults' | 'children') => {
    if (type === 'adults' && adults > 1) dispatch(updateTravelers({ adults: adults - 1 }));
    if (type === 'children' && children > 0) dispatch(updateTravelers({ children: children - 1 }));
  };

  return (
    <FadeIn className="max-w-xl mx-auto py-12">
      <div className="text-center mb-16">
        <h2 className="font-heading text-4xl font-bold text-white mb-4">Who's going?</h2>
        <p className="text-white/60">Select the number of travelers.</p>
      </div>

      <div className="space-y-6 bg-card/30 p-8 sm:p-12 border border-border/40 backdrop-blur-sm">
        
        {/* Adults */}
        <div className="flex items-center justify-between pb-6 border-b border-border/40">
          <div>
            <h4 className="text-lg font-bold text-white">Adults</h4>
            <p className="text-sm text-white/50">Ages 13 or above</p>
          </div>
          <div className="flex items-center gap-4">
            <button 
              type="button"
              onClick={() => decrement('adults')} 
              disabled={adults <= 1}
              aria-label="Decrease adult count"
              className="w-10 h-10 rounded-full border border-border flex items-center justify-center text-white/70 hover:bg-white/5 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span aria-live="polite" aria-atomic="true" className="w-8 text-center text-xl font-medium font-heading">
              {adults}
            </span>
            <button 
              type="button"
              onClick={() => increment('adults')} 
              aria-label="Increase adult count"
              className="w-10 h-10 rounded-full border border-border flex items-center justify-center text-white/70 hover:bg-white/5 hover:text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Children */}
        <div className="flex items-center justify-between pt-2">
          <div>
            <h4 className="text-lg font-bold text-white">Children</h4>
            <p className="text-sm text-white/50">Ages 2–12</p>
          </div>
          <div className="flex items-center gap-4">
            <button 
              type="button"
              onClick={() => decrement('children')} 
              disabled={children <= 0}
              aria-label="Decrease children count"
              className="w-10 h-10 rounded-full border border-border flex items-center justify-center text-white/70 hover:bg-white/5 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span aria-live="polite" aria-atomic="true" className="w-8 text-center text-xl font-medium font-heading">
              {children}
            </span>
            <button 
              type="button"
              onClick={() => increment('children')} 
              aria-label="Increase children count"
              className="w-10 h-10 rounded-full border border-border flex items-center justify-center text-white/70 hover:bg-white/5 hover:text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Screen reader live region for traveler summary announcement */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {`${adults} adult${adults === 1 ? '' : 's'}, ${children} child${children === 1 ? '' : 'ren'}`}
        </div>

      </div>

      <TripNavigation 
        onNext={() => dispatch(nextStep())} 
        onBack={() => dispatch(prevStep())} 
        isFirstStep={false} 
        isLastStep={false}
        canProceed={adults >= 1}
      />
    </FadeIn>
  );
}
