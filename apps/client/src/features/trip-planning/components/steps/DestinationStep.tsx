import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../../store';
import { fetchDestinations } from '@/features/destinations/store/destinationSlice';
import { updateDraft, nextStep } from '../../store/tripPlanningSlice';
import { TripNavigation } from '../../components/TripNavigation';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { FadeIn } from '../../../../components/animation/FadeIn';
import { SlideUp } from '../../../../components/animation/SlideUp';
import { MapPin } from 'lucide-react';

export function DestinationStep() {
  const dispatch = useDispatch<AppDispatch>();
  const { destinations, isLoading, error } = useSelector((state: RootState) => state.clientDestinations);
  const selectedId = useSelector((state: RootState) => state.tripPlanning.draft.destinationId);

  useEffect(() => {
    dispatch(fetchDestinations({ limit: 20 }));
  }, [dispatch]);

  const handleSelect = (id: string) => {
    dispatch(updateDraft({ destinationId: id }));
  };

  const handleNext = () => dispatch(nextStep());

  if (isLoading) return <LoadingState text="Loading destinations..." className="min-h-[50vh]" />;
  if (error) return <ErrorState title="Unable to load destinations" message="Please try again later." className="min-h-[50vh]" />;

  return (
    <FadeIn className="max-w-6xl mx-auto py-12">
      <div className="text-center mb-12">
        <h2 className="font-heading text-4xl font-bold text-white mb-4">Where to?</h2>
        <p className="text-white/60">Select your primary destination</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {destinations.map((d, index) => {
          const isSelected = selectedId === d.id;
          return (
            <SlideUp key={d.id} delay={index * 0.05}>
              <button
                type="button"
                onClick={() => handleSelect(d.id)}
                className={`relative group w-full h-80 text-left overflow-hidden bg-secondary border transition-all duration-300 ${
                  isSelected ? 'border-primary ring-1 ring-primary shadow-[0_0_20px_rgba(212,175,55,0.15)] scale-[1.02]' : 'border-border/40 hover:border-white/20'
                }`}
              >
                {d.coverImage && (
                  <img src={d.coverImage} alt={d.name} className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ${isSelected ? 'scale-110' : 'group-hover:scale-110'}`} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/40 to-transparent" />
                
                {isSelected && (
                  <div className="absolute top-4 right-4 bg-primary text-background text-xs font-bold px-3 py-1 uppercase tracking-widest rounded-full z-10 shadow-lg">
                    Selected
                  </div>
                )}

                <div className="absolute bottom-0 left-0 p-6 z-10 w-full">
                  <div className="flex items-center gap-2 mb-2 text-primary opacity-80">
                    <MapPin className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-widest">{d.region || 'Explore'}</span>
                  </div>
                  <h3 className="font-heading text-2xl font-bold text-white mb-2">{d.name}</h3>
                </div>
              </button>
            </SlideUp>
          );
        })}
      </div>

      <TripNavigation 
        onNext={handleNext} 
        onBack={() => {}} 
        isFirstStep={true} 
        isLastStep={false}
        canProceed={!!selectedId}
      />
    </FadeIn>
  );
}
