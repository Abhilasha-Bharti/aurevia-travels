import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '@/store';
import { fetchDestinations, fetchRegions } from '@/features/destinations/store/destinationSlice';
import { HeroSection } from '../components/HeroSection';
import { ValueStrip } from '../components/ValueStrip';
import { FeaturedDestinations } from '../components/FeaturedDestinations';
import { TravelStylesSection } from '../components/TravelStylesSection';
import { SignaturePackages } from '../components/SignaturePackages';
import { SignatureExperiences } from '../components/SignatureExperiences';
import { BuildYourJourney } from '../components/BuildYourJourney';
import { ServicesSection } from '../components/ServicesSection';
import { ConciergeSection } from '../components/ConciergeSection';
import { HowItWorks } from '../components/HowItWorks';
import { TrustSection } from '../components/TrustSection';
import { FaqSection } from '../components/FaqSection';
import { FinalCTA } from '../components/FinalCTA';

export function HomePage() {
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const { destinations, regions } = useSelector((state: RootState) => state.clientDestinations);

  // Coordinated single initial load for hero finder and destination showcase
  useEffect(() => {
    if (destinations.length === 0) {
      dispatch(fetchDestinations({ limit: 50 }));
    }
    if (regions.length === 0) {
      dispatch(fetchRegions(undefined));
    }
  }, [dispatch, destinations.length, regions.length]);

  // Smooth scroll to hash-anchored homepage sections (e.g. /#packages, /#how-it-works)
  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location.hash]);

  // Page SEO metadata management
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Aurevia Travels | Extraordinary Journeys, Thoughtfully Crafted';

    let metaDescription = document.querySelector('meta[name="description"]');
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
    }
    metaDescription.setAttribute(
      'content',
      'Discover extraordinary destinations, curated experiences and personalized journeys shaped around your interests, travel style and budget with Aurevia Travels.',
    );

    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#051124]">
      {/* Section 2 & 3: Cinematic Hero + Interactive Trip Planning Bar (Dark Navy) */}
      <HeroSection />
      {/* Section 4: Why Aurevia Travels (Warm Ivory) */}
      <ValueStrip />
      {/* Section 5: Featured Destinations (Crisp White) */}
      <FeaturedDestinations />
      {/* Section 6: Explore By Travel Style (Warm Ivory) */}
      <TravelStylesSection />
      {/* Section 7: Signature Journeys / Curated Packages Intro (Crisp White) */}
      <SignaturePackages />
      {/* Section 8: Signature Experiences (Midnight Navy) */}
      <SignatureExperiences />
      {/* Section 9: Build Your Own Journey Split Layout (Warm Ivory) */}
      <BuildYourJourney />
      {/* Section 10: Stays & Travel Services (Crisp White) */}
      <ServicesSection />
      {/* Section 11: Human + AI Concierge (Deep Navy) */}
      <ConciergeSection />
      {/* Section 12: How Aurevia Works (Warm Ivory) */}
      <HowItWorks />
      {/* Section 13: Trust & Customer Experience (Crisp White) */}
      <TrustSection />
      {/* Section 14: Homepage FAQ (Warm Ivory) */}
      <FaqSection />
      {/* Section 15: Final CTA (Cinematic Dark Navy) */}
      <FinalCTA />
    </div>
  );
}
