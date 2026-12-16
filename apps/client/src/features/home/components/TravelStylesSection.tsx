import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { STATIC_IMAGES } from '../../../config/images';
import { ArrowRight } from 'lucide-react';

const TRAVEL_STYLES = [
  { name: 'Adventure', tagline: 'Mountain passes & alpine trails' },
  { name: 'Family Holidays', tagline: 'Unhurried multi-generation pacing' },
  { name: 'Honeymoon & Romance', tagline: 'Private views & quiet retreats' },
  { name: 'Spiritual Journeys', tagline: 'Sacred towns & reflective paths' },
  { name: 'Cultural Exploration', tagline: 'Architecture, cuisine & local craft' },
  { name: 'Nature & Wildlife', tagline: 'Reserves, valleys & highland lakes' },
  { name: 'Offbeat Escapes', tagline: 'Hidden hamlets away from crowds' },
  { name: 'Luxury Retreats', tagline: 'Thoughtful comfort & serene hospitality' },
  { name: 'Solo Travel', tagline: 'Safe, balanced itineraries for one' },
  { name: 'Weekend Getaways', tagline: 'Restorative 3-to-4 day breaks' },
];

export function TravelStylesSection() {
  return (
    <section
      id="travel-styles"
      className="py-20 sm:py-24 bg-[#F8F6F0] text-[#171A20] border-b border-[#E5DFD3] scroll-mt-20"
    >
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Editorial Intro Column */}
          <div className="lg:col-span-4">
            <FadeIn>
              <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.25em] text-[#B8952A]">
                Explore By Travel Style
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#0B2345] tracking-tight leading-tight">
                Journeys Shaped Around How You Travel
              </h2>
              <div className="mt-4 h-[2px] w-14 bg-[#D4AF37]" aria-hidden="true" />
              <p className="mt-4 text-sm sm:text-base text-[#52565E] leading-relaxed">
                Every traveller values a different rhythm. Pick the travel style closest to yours and shape your itinerary directly in our trip planner.
              </p>

              <div className="mt-6 hidden lg:grid grid-cols-2 gap-3">
                <div className="overflow-hidden border border-[#E5DFD3] h-40">
                  <img
                    src={STATIC_IMAGES.travelStyles.himalayan.src}
                    alt={STATIC_IMAGES.travelStyles.himalayan.alt}
                    width={400}
                    height={320}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="overflow-hidden border border-[#E5DFD3] h-40">
                  <img
                    src={STATIC_IMAGES.travelStyles.heritage.src}
                    alt={STATIC_IMAGES.travelStyles.heritage.alt}
                    width={400}
                    height={320}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </FadeIn>
          </div>

          {/* 10 Travel Styles Grid — Every item links to /build-my-trip */}
          <div className="lg:col-span-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              {TRAVEL_STYLES.map((style) => (
                <Link
                  key={style.name}
                  to="/build-my-trip"
                  className="group flex items-center justify-between border border-[#E5DFD3] bg-white px-5 py-4 transition-all duration-200 hover:border-[#D4AF37] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                >
                  <div className="min-w-0 pr-3">
                    <h3 className="font-heading text-lg font-semibold text-[#0B2345] group-hover:text-[#957A22] transition-colors truncate">
                      {style.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#52565E] truncate mt-0.5">
                      {style.tagline}
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 flex-shrink-0 text-[#8A8175] transition-transform group-hover:translate-x-1 group-hover:text-[#0B2345]"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
