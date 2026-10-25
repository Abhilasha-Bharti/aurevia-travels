import { Button } from '../../../components/ui/Button';

interface TripNavigationProps {
  onNext: () => void;
  onBack: () => void;
  canProceed: boolean;
  isFirstStep: boolean;
  isLastStep: boolean;
  nextLabel?: string;
  isLoading?: boolean;
}

export function TripNavigation({ 
  onNext, 
  onBack, 
  canProceed, 
  isFirstStep, 
  isLastStep,
  nextLabel,
  isLoading = false,
}: TripNavigationProps) {
  const displayLabel = isLoading
    ? 'Submitting...'
    : nextLabel || (isLastStep ? 'Continue Planning' : 'Next Step');

  return (
    <div className="mt-16 flex items-center justify-between pt-8 border-t border-border/40">
      <Button 
        variant="outline" 
        onClick={onBack} 
        disabled={isFirstStep || isLoading}
        className="rounded-none border-white/20 text-white/70 hover:text-white"
      >
        Back
      </Button>

      <Button 
        onClick={onNext}
        disabled={!canProceed || isLoading}
        className="rounded-none px-8 min-w-[140px]"
      >
        {displayLabel}
      </Button>
    </div>
  );
}
