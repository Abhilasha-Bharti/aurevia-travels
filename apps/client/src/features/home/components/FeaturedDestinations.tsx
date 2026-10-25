import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../../store';
import { fetchDestinations } from '@/features/destinations/store/destinationSlice';
import { STATIC_IMAGES } from '../../../config/images';
import { Container } from '../../../components/ui/Container';
import { SectionHeading } from '../../../components/ui/SectionHeading';
import { LoadingState } from '../../../components/ui/LoadingState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Button } from '../../../components/ui/Button';
import { SlideUp } from '../../../components/animation/SlideUp';
import { MapPin } from 'lucide-react';
import { getDestinationCoverImage } from '../../../lib/media-utils';

export function FeaturedDestinations() {
  const dispatch = useDispatch<AppDispatch>();
  const { destinations, isLoading, error } = useSelector(
    (state: RootState) => state.clientDestinations
  );

  useEffect(() => {
    dispatch(fetchDestinations({ limit: 4 }));
  }, [dispatch]);

  return (
    <section className="py-32 bg-[#051124]">
      <Container>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-20">
          <SectionHeading 
            title="PLACES WORTH EXPERIENCING" 
            subtitle="From quiet valleys to extraordinary escapes, discover destinations worth travelling for." 
            className="mb-8 md:mb-0 max-w-2xl" 
          />
          <Button asChild variant="link" className="hidden md:inline-flex text-white hover:text-[#D4AF37] tracking-[0.2em] uppercase text-xs font-bold">
            <Link to="/destinations">Explore All →</Link>
          </Button>
        </div>

        {isLoading ? (
          <LoadingState text="Curating destinations..." className="min-h-[40vh]" />
        ) : error ? (
          <ErrorState 
            title="Unable to load destinations" 
            message="We couldn't fetch the featured destinations at this moment." 
            className="min-h-[40vh]"
          />
        ) : destinations.length === 0 ? (
          <div className="py-24 text-center text-white/50 border border-white/5 bg-white/5">
            More destinations are being curated. Check back soon!
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {destinations.slice(0, 4).map((d, index) => (
              <SlideUp key={d.id} delay={index * 0.1}>
                <Link to={`/destinations/${d.slug}`} className="group block relative h-[550px] w-full overflow-hidden bg-[#0B2345]">
                  <img
                    src={(() => {
                      const cover = getDestinationCoverImage(d);
                      return cover ? cover.url : STATIC_IMAGES.fallbackDestination.src;
                    })()}
                    alt={(() => {
                      const cover = getDestinationCoverImage(d);
                      return cover ? cover.alt : STATIC_IMAGES.fallbackDestination.alt;
                    })()}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-[2s] ease-out group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#051124] via-[#051124]/40 to-transparent opacity-90 transition-opacity duration-700 group-hover:opacity-100" />
                  
                  <div className="absolute inset-0 p-8 flex flex-col justify-end">
                    <div className="translate-y-6 transition-transform duration-700 ease-out group-hover:translate-y-0">
                      <div className="flex items-center gap-2 mb-3 text-[#D4AF37] opacity-0 transition-opacity duration-700 group-hover:opacity-100">
                        <MapPin className="h-4 w-4" />
                        <span className="text-xs font-bold uppercase tracking-[0.2em]">
                          {d.region || 'Explore'}
                        </span>
                      </div>
                      <h3 className="font-heading text-4xl font-bold text-white mb-4 drop-shadow-md">
                        {d.name.toUpperCase()}
                      </h3>
                      <p className="text-sm font-light leading-relaxed text-white/80 line-clamp-2 opacity-0 transition-opacity duration-700 group-hover:opacity-100">
                        {d.shortDescription || 'Experience the beauty and culture of this extraordinary destination.'}
                      </p>
                    </div>
                  </div>
                </Link>
              </SlideUp>
            ))}
          </div>
        )}

        <div className="mt-16 text-center md:hidden">
          <Button asChild variant="outline" className="w-full rounded-none border-white/20 text-white font-bold tracking-widest uppercase">
            <Link to="/destinations">Explore All</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
