import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store';
import { TripProgress } from '../components/TripProgress';
import { DestinationStep } from '../components/steps/DestinationStep';
import { DatesStep } from '../components/steps/DatesStep';
import { TravelersStep } from '../components/steps/TravelersStep';
import { BudgetStep } from '../components/steps/BudgetStep';
import { TravelStyleStep } from '../components/steps/TravelStyleStep';
import { TripReview } from '../components/steps/TripReview';
import { Container } from '../../../components/ui/Container';

export function BuildMyTripPage() {
  const currentStep = useSelector((state: RootState) => state.tripPlanning.currentStep);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Build My Trip | Aurevia Travels";
    let metaDescription = document.querySelector('meta[name="description"]');
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
    }
    metaDescription.setAttribute('content', 'Plan your perfect journey with Aurevia Travels. Select your destination, dates, budget, and travel style to get started.');

    return () => {
      document.title = previousTitle;
    };
  }, []);

  const renderStep = () => {
    switch (currentStep) {
      case 1: return <DestinationStep />;
      case 2: return <DatesStep />;
      case 3: return <TravelersStep />;
      case 4: return <BudgetStep />;
      case 5: return <TravelStyleStep />;
      case 6: return <TripReview />;
      default: return <DestinationStep />;
    }
  };

  return (
    <div className="flex flex-col min-h-[90vh] bg-background">
      <TripProgress />
      <div className="flex-1 w-full bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.05)_0%,transparent_50%)]">
        <Container className="py-8">
          {renderStep()}
        </Container>
      </div>
    </div>
  );
}
