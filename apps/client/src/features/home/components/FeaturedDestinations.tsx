import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { STATIC_IMAGES } from '../../../config/images';
import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { SlideUp } from '../../../components/animation/SlideUp';
import { ArrowRight, MapPin } from 'lucide-react';
import { getDestinationCoverImage } from '../../../lib/media-utils';

export function FeaturedDestinations() {
  const { destinations, regions, isLoading, error } = useSelector(
    (state: RootState) => state.clientDestinations,
  );

  const regionNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of regions) {
      map.set(r.id, r.name);
    }
    return map;
  }, [regions]);

  const featuredList = useMemo(() => {
    const featured = destinations.filter((d) => d.isFeatured);
    return (featured.length > 0 ? featured : destinations).slice(0, 4);
  }, [destinations]);

  return (
    <section
      id="explore"
      className="py-20 sm:py-24 bg-white text-[#171A20] border-b border-[#ECE6DB] scroll-mt-20"
    >
      <Container>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 sm:mb-14 gap-6">
          <div className="max-w-2xl">
            <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.25em] text-[#B8952A]">
              Featured Destinations
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold text-[#0B2345] tracking-tight leading-[1.12]">
              Discover Places Worth Remembering
            </h2>
            <div className="mt-4 h-[2px] w-16 bg-[#D4AF37]" aria-hidden="true" />
            <p className="mt-4 text-base sm:text-lg text-[#52565E] leading-relaxed">
              From breathtaking landscapes to culturally rich escapes, discover destinations that inspire your next journey.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            className="hidden md:inline-flex rounded-none border-[#0B2345]/25 bg-transparent text-[#0B2345] hover:bg-[#0B2345] hover:text-white tracking-[0.18em] uppercase text-xs font-semibold px-6 h-11 transition-colors"
          >
            <Link to="/destinations">
              Explore All Destinations <ArrowRight className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {isLoading && featuredList.length === 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-label="Loading destinations">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[420px] sm:h-[460px] w-full animate-pulse bg-[#F8F6F0] border border-[#E5DFD3]"
              />
            ))}
          </div>
        ) : error && featuredList.length === 0 ? (
          <div className="py-14 px-6 text-center border border-[#E5DFD3] bg-[#F8F6F0]">
            <p className="font-heading text-xl text-[#0B2345] mb-2">
              Destinations could not be loaded right now
            </p>
            <p className="text-sm text-[#52565E] mb-6 max-w-md mx-auto">
              You can still explore all routes or share your travel preferences directly with our team.
            </p>
            <Button
              asChild
              size="sm"
              className="rounded-none bg-[#0B2345] text-white hover:bg-[#123760] uppercase tracking-widest text-xs px-6 h-10"
            >
              <Link to="/build-my-trip">Build My Trip</Link>
            </Button>
          </div>
        ) : featuredList.length === 0 ? (
          <div className="py-16 px-6 text-center border border-[#E5DFD3] bg-[#F8F6F0]">
            <p className="font-heading text-2xl text-[#0B2345] mb-2">
              New destinations are being prepared
            </p>
            <p className="text-sm text-[#52565E] mb-6 max-w-md mx-auto">
              Share your preferred region and dates with our curators for a tailored itinerary.
            </p>
            <Button
              asChild
              size="sm"
              className="rounded-none bg-[#0B2345] text-white hover:bg-[#123760] uppercase tracking-widest text-xs px-6 h-10"
            >
              <Link to="/build-my-trip">Request Custom Itinerary</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredList.map((d, index) => {
              const cover = getDestinationCoverImage(d);
              const imageSrc =
                cover?.type === 'video'
                  ? cover.thumbnailUrl || STATIC_IMAGES.fallbackDestination.src
                  : cover?.url || STATIC_IMAGES.fallbackDestination.src;
              const imageAlt = cover?.alt || `${d.name} travel destination`;
              const regionLabel = (d.region && regionNameMap.get(d.region)) || 'Curated Escape';

              return (
                <SlideUp key={d.id} delay={index * 0.06}>
                  <Link
                    to={`/destinations/${d.slug}`}
                    className="group block relative h-[420px] sm:h-[460px] w-full overflow-hidden bg-[#0B2345] border border-[#E5DFD3] hover:border-[#D4AF37] transition-all duration-300 shadow-sm hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  >
                    <img
                      src={imageSrc}
                      alt={imageAlt}
                      width={600}
                      height={750}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== STATIC_IMAGES.fallbackDestination.src) {
                          img.src = STATIC_IMAGES.fallbackDestination.src;
                        }
                      }}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#051124]/95 via-[#051124]/40 to-transparent" />

                    <div className="absolute inset-0 p-6 sm:p-7 flex flex-col justify-end">
                      <div className="flex items-center gap-1.5 mb-2 text-accent">
                        <MapPin className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em]">
                          {regionLabel}
                        </span>
                      </div>
                      <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white mb-2 drop-shadow-md">
                        {d.name}
                      </h3>
                      <p className="text-sm font-light leading-relaxed text-white/85 line-clamp-2 mb-4">
                        {d.shortDescription ||
                          'Thoughtfully planned stays, scenic highlights, and unhurried private pacing.'}
                      </p>
                      <span className="inline-flex items-center text-[11px] font-semibold uppercase tracking-[0.2em] text-accent group-hover:text-white transition-colors">
                        Explore Destination <ArrowRight className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </SlideUp>
              );
            })}
          </div>
        )}

        <div className="mt-10 flex md:hidden justify-center">
          <Button
            asChild
            variant="outline"
            className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 px-8 border-[#0B2345]/30 text-[#0B2345] hover:bg-[#0B2345] hover:text-white font-semibold"
          >
            <Link to="/destinations">
              Explore All Destinations <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
