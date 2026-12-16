import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { SlideUp } from '../../../components/animation/SlideUp';
import { STATIC_IMAGES } from '../../../config/images';
import { ArrowRight } from 'lucide-react';

const SIGNATURE_COLLECTIONS = [
  {
    id: 'collection-signature',
    category: 'Aurevia Signature',
    title: 'Himalayan Valleys & Alpine Lakes',
    focus: 'Kashmir, Ladakh & Mountain Sanctuaries',
    description:
      'Designed around scenic mountain drives, boutique heritage stays, and calm private pacing across high-altitude valleys.',
    image: STATIC_IMAGES.travelStyles.himalayan,
  },
  {
    id: 'collection-romance',
    category: 'Couples & Family',
    title: 'Private Retreats & Heritage Trails',
    focus: 'Tailored Stays & Thoughtful Transfers',
    description:
      'Curated rooms, unhurried sightseeing, and local cultural hosts tailored around your party size and comfort level.',
    image: STATIC_IMAGES.travelStyles.retreat,
  },
  {
    id: 'collection-culture',
    category: 'Custom Curated',
    title: 'Cultural & Offbeat Sanctuaries',
    focus: 'Living Traditions & Quiet Landscapes',
    description:
      'Custom itineraries built around historic landmarks, artisanal communities, and lesser-visited scenic escapes.',
    image: STATIC_IMAGES.travelStyles.heritage,
  },
];

export function SignaturePackages() {
  return (
    <section
      id="packages"
      className="py-20 sm:py-24 bg-white text-[#171A20] border-b border-[#ECE6DB] scroll-mt-20"
    >
      <Container>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 sm:mb-14 gap-6">
          <div className="max-w-2xl">
            <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.25em] text-[#B8952A]">
              Signature Journeys
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold text-[#0B2345] tracking-tight leading-[1.12]">
              Journeys Curated for You
            </h2>
            <div className="mt-4 h-[2px] w-16 bg-[#D4AF37]" aria-hidden="true" />
            <p className="mt-4 text-base sm:text-lg text-[#52565E] leading-relaxed">
              Thoughtfully designed travel experiences, bringing together destinations, stays and memorable moments. Our curated package catalogue is prepared bespoke per inquiry around live regional availability.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            className="hidden md:inline-flex rounded-none border-[#0B2345]/25 bg-transparent text-[#0B2345] hover:bg-[#0B2345] hover:text-white tracking-[0.18em] uppercase text-xs font-semibold px-6 h-11 transition-colors"
          >
            <Link to="/build-my-trip">
              Plan a Custom Package <ArrowRight className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {SIGNATURE_COLLECTIONS.map((item, idx) => (
            <SlideUp key={item.id} delay={idx * 0.06}>
              <article className="group flex h-full flex-col border border-[#E5DFD3] bg-[#F8F6F0] transition-all duration-300 hover:border-[#D4AF37] hover:shadow-lg">
                <div className="relative h-60 w-full overflow-hidden bg-[#0B2345]">
                  <img
                    src={item.image.src}
                    alt={item.image.alt}
                    width={640}
                    height={420}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#051124]/65 via-transparent to-transparent" />
                  <span className="absolute bottom-4 left-4 bg-[#0B2345]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                    {item.category}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <p className="text-xs font-medium uppercase tracking-wider text-[#8A8175] mb-1.5">
                    {item.focus}
                  </p>
                  <h3 className="font-heading text-2xl font-bold text-[#0B2345] mb-3 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#52565E] leading-relaxed mb-6 flex-1">
                    {item.description}
                  </p>

                  <div className="pt-4 border-t border-[#E5DFD3] flex items-center justify-between">
                    <span className="text-xs font-medium text-[#8A8175]">
                      Tailored Pricing Upon Inquiry
                    </span>
                    <Link
                      to="/build-my-trip"
                      className="inline-flex items-center text-xs font-semibold uppercase tracking-[0.16em] text-[#0B2345] hover:text-[#957A22] transition-colors"
                    >
                      Request Itinerary <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            </SlideUp>
          ))}
        </div>

        <div className="mt-10 flex md:hidden justify-center">
          <Button
            asChild
            variant="outline"
            className="w-full sm:w-auto rounded-none border-[#0B2345]/30 text-[#0B2345] hover:bg-[#0B2345] hover:text-white tracking-[0.18em] uppercase text-xs font-semibold h-12 px-8"
          >
            <Link to="/build-my-trip">
              Plan a Custom Package <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
