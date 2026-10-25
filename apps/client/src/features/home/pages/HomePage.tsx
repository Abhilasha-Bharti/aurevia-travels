import { useEffect } from 'react';
import { HeroSection } from '../components/HeroSection';
import { ValueStrip } from '../components/ValueStrip';
import { FeaturedDestinations } from '../components/FeaturedDestinations';
import { SignatureExperiences } from '../components/SignatureExperiences';
import { BuildYourJourney } from '../components/BuildYourJourney';
import { ServicesSection } from '../components/ServicesSection';
import { SignatureJourneys } from '../components/SignatureJourneys';
import { ConciergeSection } from '../components/ConciergeSection';
import { NoDeadEndSection } from '../components/NoDeadEndSection';
import { TravelInspiration } from '../components/TravelInspiration';
import { LeadConversion } from '../components/LeadConversion';
import { FinalCTA } from '../components/FinalCTA';

export function HomePage() {
  // Lightweight SEO Management
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Aurevia Travels | Personalized Travel Experiences & Custom Journeys";
    
    let metaDescription = document.querySelector('meta[name="description"]');
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
    }
    metaDescription.setAttribute('content', 'Discover destinations, experiences and personalized journeys with Aurevia Travels. Build a trip around your destination, budget and travel style.');

    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#051124]">
      {/* 1 & 2. Hero + Planning Bar */}
      <HeroSection />
      
      {/* 3. Value strip */}
      <ValueStrip />
      
      {/* 4. Featured Destinations */}
      <FeaturedDestinations />
      
      {/* 5. Signature Experiences */}
      <SignatureExperiences />
      
      {/* 6. Build Your Journey */}
      <BuildYourJourney />
      
      {/* 7. Services */}
      <ServicesSection />
      
      {/* 8. Signature Journeys */}
      <SignatureJourneys />
      
      {/* 9. AI + Human Concierge */}
      <ConciergeSection />
      
      {/* 10. No Dead End */}
      <NoDeadEndSection />
      
      {/* 11. Travel Inspiration */}
      <TravelInspiration />
      
      {/* 12. Talk to an Expert */}
      <LeadConversion />
      
      {/* 13. Final CTA */}
      <FinalCTA />
    </div>
  );
}
