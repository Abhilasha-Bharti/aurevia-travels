import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../../../store';
import { updateBudget, nextStep, prevStep } from '../../store/tripPlanningSlice';
import { TripNavigation } from '../../components/TripNavigation';
import { FadeIn } from '../../../../components/animation/FadeIn';

const TIERS = [
  { value: 50000, label: '₹50,000+' },
  { value: 100000, label: '₹1,00,000+' },
  { value: 250000, label: '₹2,50,000+' },
  { value: 500000, label: '₹5,00,000+' },
];

export function BudgetStep() {
  const dispatch = useDispatch();
  const { amount } = useSelector((state: RootState) => state.tripPlanning.draft.budget);

  const handleSelectTier = (val: number) => {
    dispatch(updateBudget({ amount: val }));
  };

  const handleCustomInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    dispatch(updateBudget({ amount: isNaN(val) ? null : val }));
  };

  return (
    <FadeIn className="max-w-3xl mx-auto py-12">
      <div className="text-center mb-12">
        <h2 className="font-heading text-4xl font-bold text-white mb-4">Total Trip Budget</h2>
        <p className="text-white/60">This helps us optimize the experience within your constraints.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-10">
        {TIERS.map((tier) => {
          const isSelected = amount === tier.value;
          return (
            <button
              key={tier.value}
              type="button"
              onClick={() => handleSelectTier(tier.value)}
              className={`p-6 border transition-colors text-center ${
                isSelected 
                  ? 'border-primary bg-primary/10 text-primary' 
                  : 'border-border/40 bg-card/30 text-white hover:border-white/20'
              }`}
            >
              <span className="font-heading text-2xl font-bold">{tier.label}</span>
            </button>
          );
        })}
      </div>

      <div className="bg-card/30 p-8 border border-border/40 text-center">
        <label className="block text-xs font-bold uppercase tracking-widest text-white/50 mb-4">Or enter exact amount (INR)</label>
        <div className="relative max-w-xs mx-auto">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 font-heading text-xl">₹</span>
          <input
            type="number"
            min="0"
            value={amount || ''}
            onChange={handleCustomInput}
            className="w-full bg-background border border-border/60 text-white pl-10 pr-4 py-4 text-xl font-heading focus:outline-none focus:border-primary transition-colors text-center"
            placeholder="0"
          />
        </div>
      </div>

      <TripNavigation 
        onNext={() => dispatch(nextStep())} 
        onBack={() => dispatch(prevStep())} 
        isFirstStep={false} 
        isLastStep={false}
        canProceed={amount !== null && amount >= 0}
      />
    </FadeIn>
  );
}
