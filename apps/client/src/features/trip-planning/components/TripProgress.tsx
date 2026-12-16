import { useSelector } from 'react-redux';
import { RootState } from '../../../store';

const STEPS = [
  { id: 1, label: 'Destination' },
  { id: 2, label: 'Dates' },
  { id: 3, label: 'Travelers' },
  { id: 4, label: 'Budget' },
  { id: 5, label: 'Travel Style' },
  { id: 6, label: 'Review' },
];

export function TripProgress() {
  const currentStep = useSelector((state: RootState) => state.tripPlanning.currentStep);
  const currentStepObj = STEPS.find((s) => s.id === currentStep) || STEPS[0];

  return (
    <div className="w-full border-b border-border/40 bg-background/95 backdrop-blur-md sticky top-20 z-40">
      {/* Mobile progress bar (< md) */}
      <div className="md:hidden px-4 py-3">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-accent uppercase tracking-wider">
            Step {currentStep} of {STEPS.length}
          </span>
          <span className="text-white/80 font-medium">{currentStepObj.label}</span>
        </div>
        <div className="h-1.5 w-full bg-border/60 overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${(currentStep / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Desktop progress bar (>= md) */}
      <div className="hidden md:block py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex items-center justify-between relative">
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-[1px] bg-border/40 z-0" />

            {STEPS.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;

              return (
                <div key={step.id} className="relative z-10 flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-heading transition-colors duration-300 ${
                      isActive
                        ? 'bg-accent text-background border-2 border-accent shadow-[0_0_15px_rgba(212,175,55,0.3)]'
                        : isCompleted
                          ? 'bg-accent/20 text-accent border border-accent/50'
                          : 'bg-background text-muted-foreground border border-border'
                    }`}
                  >
                    {isCompleted ? '✓' : step.id}
                  </div>
                  <span
                    className={`absolute top-10 text-[10px] uppercase tracking-widest whitespace-nowrap transition-colors duration-300 ${
                      isActive
                        ? 'text-accent font-bold'
                        : isCompleted
                          ? 'text-foreground/80'
                          : 'text-muted-foreground'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
