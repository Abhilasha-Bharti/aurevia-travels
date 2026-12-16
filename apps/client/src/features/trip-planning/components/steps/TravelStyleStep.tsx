import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../../../store';
import { updateDraft, nextStep, prevStep } from '../../store/tripPlanningSlice';
import { TripNavigation } from '../../components/TripNavigation';
import { FadeIn } from '../../../../components/animation/FadeIn';

const STYLES = [
  'Relaxed', 'Adventure', 'Nature', 'Luxury', 'Culture', 'Wellness', 'Honeymoon', 'Family'
];

export function TravelStyleStep() {
  const dispatch = useDispatch();
  const { travelStyles } = useSelector((state: RootState) => state.tripPlanning.draft);

  const toggleStyle = (style: string) => {
    if (travelStyles.includes(style)) {
      dispatch(updateDraft({ travelStyles: travelStyles.filter(s => s !== style) }));
    } else {
      dispatch(updateDraft({ travelStyles: [...travelStyles, style] }));
    }
  };

  return (
    <FadeIn className="max-w-4xl mx-auto py-12">
      <div className="text-center mb-12">
        <h2 className="font-heading text-4xl font-bold text-white mb-4">Travel Style</h2>
        <p className="text-white/60">Select all that apply to shape your perfect itinerary.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
        {STYLES.map((style) => {
          const isSelected = travelStyles.includes(style);
          return (
            <button
              key={style}
              type="button"
              onClick={() => toggleStyle(style)}
              aria-pressed={isSelected}
              className={`p-6 border transition-colors text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isSelected 
                  ? 'border-accent bg-accent/10 text-accent font-semibold shadow-[0_0_15px_rgba(212,175,55,0.15)]' 
                  : 'border-border/40 bg-card/30 text-white hover:border-white/20'
              }`}
            >
              <span className="font-heading text-lg font-medium">{style}</span>
            </button>
          );
        })}
      </div>

      <TripNavigation 
        onNext={() => dispatch(nextStep())} 
        onBack={() => dispatch(prevStep())} 
        isFirstStep={false} 
        isLastStep={false}
        canProceed={travelStyles.length > 0}
      />
    </FadeIn>
  );
}
