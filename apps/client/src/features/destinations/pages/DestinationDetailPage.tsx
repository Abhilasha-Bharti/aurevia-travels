import { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowLeft,
  Calendar,
  Tag,
  Mountain,
  Compass,
  MapPin,
  Globe,
  Camera,
  Play,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import type { AppDispatch, RootState } from '../../../store';
import {
  fetchDestinationBySlug,
  fetchCountries,
  fetchRegions,
  clearCurrent,
} from '@/features/destinations/store/destinationSlice';

import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { PageLoader } from '../../../components/ui/LoadingState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { FadeIn } from '../../../components/animation/FadeIn';
import { SlideUp } from '../../../components/animation/SlideUp';
import { getDestinationCoverImage, getDestinationGallery } from '../../../lib/media-utils';
import { PlanMyTripModal } from '../components/PlanMyTripModal';
import type { IMedia } from '@aurevia/shared-types';

export function DestinationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { currentDestination: dest, countries, regions, isDetailLoading, error } = useSelector(
    (state: RootState) => state.clientDestinations,
  );

  // Inquiry modal state
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);

  // Gallery filter state ('all' | 'image' | 'video')
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'image' | 'video'>('all');

  // Lightbox modal state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Load destination by slug
  useEffect(() => {
    if (slug) {
      dispatch(fetchDestinationBySlug(slug));
    }
    return () => {
      dispatch(clearCurrent());
    };
  }, [dispatch, slug]);

  // Load geographic hierarchy for location breadcrumb and facts
  useEffect(() => {
    if (countries.length === 0) dispatch(fetchCountries());
    if (regions.length === 0) dispatch(fetchRegions(undefined));
  }, [dispatch, countries.length, regions.length]);

  // SEO: Dynamic document title and meta description
  useEffect(() => {
    if (dest) {
      const pageTitle = dest.seoTitle || `${dest.name} — Luxury Travel | Aurevia Travels`;
      document.title = pageTitle;

      const metaDesc = document.querySelector('meta[name="description"]');
      const descriptionContent =
        dest.seoDescription || dest.shortDescription || dest.description?.slice(0, 160) || '';
      if (metaDesc && descriptionContent) {
        metaDesc.setAttribute('content', descriptionContent);
      }
    }
  }, [dest]);

  const regionObj = useMemo(() => {
    if (!dest?.region) return null;
    return regions.find((r) => r.id === dest.region) || null;
  }, [regions, dest?.region]);

  const countryObj = useMemo(() => {
    if (!regionObj?.country) return null;
    return countries.find((c) => c.id === regionObj.country) || null;
  }, [countries, regionObj]);

  const cover = useMemo(() => (dest ? getDestinationCoverImage(dest) : null), [dest]);
  const fullGallery = useMemo(() => (dest ? getDestinationGallery(dest) : []), [dest]);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return fullGallery;
    return fullGallery.filter((item) => (item.type || 'image') === galleryFilter);
  }, [fullGallery, galleryFilter]);

  const videoCount = useMemo(() => fullGallery.filter((item) => item.type === 'video').length, [fullGallery]);
  const photoCount = useMemo(() => fullGallery.filter((item) => item.type !== 'video').length, [fullGallery]);

  // Lightbox navigation handlers
  const handleNextMedia = useCallback(() => {
    if (lightboxIndex === null || filteredGallery.length === 0) return;
    setLightboxIndex((prev) => (prev! + 1) % filteredGallery.length);
  }, [lightboxIndex, filteredGallery.length]);

  const handlePrevMedia = useCallback(() => {
    if (lightboxIndex === null || filteredGallery.length === 0) return;
    setLightboxIndex((prev) => (prev! - 1 + filteredGallery.length) % filteredGallery.length);
  }, [lightboxIndex, filteredGallery.length]);

  // Lightbox keyboard controls (Escape, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (lightboxIndex === null) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        handleNextMedia();
      } else if (e.key === 'ArrowLeft') {
        handlePrevMedia();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, handleNextMedia, handlePrevMedia]);

  if (isDetailLoading) {
    return <PageLoader />;
  }

  if (error || !dest) {
    return (
      <Container className="flex min-h-[60vh] items-center justify-center py-20">
        <ErrorState
          title="Destination Not Found"
          message={error || "We couldn't find the destination you're looking for."}
          onRetry={() => navigate('/destinations')}
        />
      </Container>
    );
  }

  const activeLightboxItem: IMedia | null =
    lightboxIndex !== null ? filteredGallery[lightboxIndex] || null : null;

  return (
    <div className="bg-background pb-28">
      {/* ── CINEMATIC HERO SECTION ── */}
      <div className="relative h-[70vh] min-h-[560px] w-full overflow-hidden bg-slate-950">
        {cover ? (
          cover.type === 'video' ? (
            <video
              src={cover.url}
              poster={cover.thumbnailUrl}
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <img
              src={cover.url}
              alt={cover.alt}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0B2345] via-[#123363] to-[#08182d]">
            <Compass className="h-24 w-24 animate-pulse stroke-1 text-[#D4AF37]/40" />
          </div>
        )}

        {/* Ambient Gradient Overlays for Readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-background/30 to-transparent" />

        <Container className="absolute inset-0 flex flex-col justify-end pb-16">
          <FadeIn>
            {/* Breadcrumb Navigation */}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="pl-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                onClick={() => navigate('/destinations')}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                All Destinations
              </Button>

              {countryObj && (
                <>
                  <span className="text-muted-foreground/40">•</span>
                  <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                    {countryObj.name}
                  </span>
                </>
              )}

              {regionObj && (
                <>
                  <span className="text-muted-foreground/40">•</span>
                  <span className="text-xs font-semibold tracking-wider uppercase text-primary">
                    {regionObj.name}
                  </span>
                </>
              )}
            </div>

            {/* Destination Title */}
            <h1 className="font-heading text-5xl font-bold tracking-tight text-foreground sm:text-6xl md:text-7xl lg:text-8xl">
              {dest.name}
            </h1>

            {/* Short Tagline */}
            {dest.shortDescription && (
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
                {dest.shortDescription}
              </p>
            )}

            {/* Badges & Meta */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {dest.isFeatured && <Badge variant="gold">Signature Destination</Badge>}
              {dest.altitude && (
                <Badge variant="secondary" className="backdrop-blur-md bg-background/80">
                  <Mountain className="mr-1.5 h-3.5 w-3.5 text-primary" />
                  {dest.altitude.toLocaleString()} meters elevation
                </Badge>
              )}
              {dest.coordinates && (
                <Badge variant="outline" className="backdrop-blur-md bg-background/50 font-mono text-xs">
                  <Compass className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                  {dest.coordinates.latitude.toFixed(2)}°N, {dest.coordinates.longitude.toFixed(2)}°E
                </Badge>
              )}
              {videoCount > 0 && (
                <Badge variant="secondary" className="bg-[#0B2345]/80 text-[#D4AF37] ring-1 ring-[#D4AF37]/30">
                  <Play className="mr-1 h-3 w-3 fill-current" />
                  Includes Video Showcase
                </Badge>
              )}
            </div>

            {/* Primary Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button
                size="lg"
                id="hero-plan-my-trip-btn"
                onClick={() => setIsInquiryModalOpen(true)}
                className="bg-[#0B2345] text-white hover:bg-[#123363] ring-1 ring-[#D4AF37]/50 shadow-lg px-8 text-base font-semibold"
              >
                Plan My Trip
              </Button>

              {fullGallery.length > 0 && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    document.getElementById('gallery-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="backdrop-blur-md bg-background/40 hover:bg-background/80"
                >
                  <Camera className="mr-2 h-4 w-4" />
                  Explore Photos & Videos ({fullGallery.length})
                </Button>
              )}
            </div>
          </FadeIn>
        </Container>
      </div>

      {/* ── CONTENT GRID ── */}
      <Container className="mt-16">
        <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
          {/* Main Editorial & Storytelling */}
          <div className="lg:col-span-8 space-y-16">
            {/* The Essence / Story */}
            <SlideUp delay={0.1}>
              <div className="prose prose-invert prose-lg max-w-none text-muted-foreground">
                <h2 className="mb-6 border-b border-border/50 pb-4 font-heading text-3xl font-bold text-foreground">
                  The Essence of {dest.name}
                </h2>
                {dest.description ? (
                  <div className="whitespace-pre-line leading-relaxed text-foreground/90 font-light">
                    {dest.description}
                  </div>
                ) : (
                  <p className="italic text-muted-foreground">
                    Comprehensive travel guides and bespoke experiences for {dest.name} are currently being curated by our travel specialists.
                  </p>
                )}
              </div>
            </SlideUp>

            {/* ── PREMIUM MEDIA GALLERY ── */}
            <div id="gallery-section" className="scroll-mt-24">
              <SlideUp delay={0.15}>
                <div>
                  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
                    <div>
                      <h2 className="font-heading text-3xl font-bold text-foreground">
                        Visual Showcase
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Authentic photography and cinematic footage from {dest.name}.
                      </p>
                    </div>

                    {/* Gallery Filter Tabs */}
                    {videoCount > 0 && photoCount > 0 && (
                      <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setGalleryFilter('all')}
                          className={`rounded px-3 py-1 font-semibold transition ${
                            galleryFilter === 'all'
                              ? 'bg-[#0B2345] text-white shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          All ({fullGallery.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setGalleryFilter('image')}
                          className={`rounded px-3 py-1 font-semibold transition ${
                            galleryFilter === 'image'
                              ? 'bg-[#0B2345] text-white shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Photos ({photoCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setGalleryFilter('video')}
                          className={`rounded px-3 py-1 font-semibold transition ${
                            galleryFilter === 'video'
                              ? 'bg-[#0B2345] text-white shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Videos ({videoCount})
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Gallery Grid */}
                  {filteredGallery.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border/60 p-8 text-center">
                      <p className="text-sm font-medium text-muted-foreground">
                        No {galleryFilter === 'video' ? 'videos' : 'photos'} available in this category.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-6 sm:grid-cols-2">
                      {filteredGallery.map((item, index) => {
                        const isVideo = item.type === 'video';

                        return (
                          <div
                            key={item.id}
                            onClick={() => setLightboxIndex(index)}
                            className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-2xl border border-border/50 bg-secondary shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
                          >
                            {isVideo ? (
                              item.thumbnailUrl ? (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.alt || `${dest.name} video`}
                                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-slate-950 text-white">
                                  <Play className="h-10 w-10 text-[#D4AF37]" />
                                </div>
                              )
                            ) : (
                              <img
                                src={item.url}
                                alt={item.alt || `${dest.name} photograph`}
                                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                loading="lazy"
                              />
                            )}

                            {/* Video Play Badge */}
                            {isVideo && (
                              <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1 text-xs font-bold text-[#D4AF37] backdrop-blur-xs ring-1 ring-[#D4AF37]/40 shadow-sm">
                                <Play className="h-3 w-3 fill-current" />
                                <span>PLAY VIDEO</span>
                              </div>
                            )}

                            {/* Caption Overlay */}
                            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 flex flex-col justify-end p-5">
                              <p className="text-xs font-medium text-foreground line-clamp-2">
                                {item.alt || (isVideo ? `Watch video of ${dest.name}` : `View photograph of ${dest.name}`)}
                              </p>
                              <span className="mt-1 text-[11px] font-semibold text-primary">
                                Click to view full size ↗
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </SlideUp>
            </div>
          </div>

          {/* ── LUXURY SIDEBAR: DESTINATION DOSSIER & INQUIRY ── */}
          <div className="space-y-8 lg:col-span-4">
            <SlideUp delay={0.2}>
              <div className="sticky top-24 space-y-6 rounded-2xl border border-border/60 bg-card p-8 shadow-sm">
                <h3 className="border-b border-border/50 pb-3 font-heading text-xl font-bold text-foreground">
                  Destination Dossier
                </h3>

                {/* Location hierarchy */}
                <div className="space-y-3.5 text-sm">
                  {countryObj && (
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Globe className="h-4 w-4 text-primary" />
                        Country
                      </span>
                      <span className="font-semibold text-foreground">{countryObj.name}</span>
                    </div>
                  )}

                  {regionObj && (
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <MapPin className="h-4 w-4 text-primary" />
                        Region
                      </span>
                      <span className="font-semibold text-foreground">{regionObj.name}</span>
                    </div>
                  )}

                  {dest.altitude && (
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Mountain className="h-4 w-4 text-primary" />
                        Altitude
                      </span>
                      <span className="font-mono text-foreground">{dest.altitude.toLocaleString()} m</span>
                    </div>
                  )}
                </div>

                {/* Best Time to Visit */}
                {dest.bestTimeToVisit && dest.bestTimeToVisit.length > 0 && (
                  <div className="border-t border-border/50 pt-5">
                    <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <Calendar className="h-4 w-4 text-primary" />
                      Optimal Travel Season
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {dest.bestTimeToVisit.map((time) => (
                        <Badge key={time} variant="outline" className="px-3 py-1 text-xs">
                          {time}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Themes & Tags */}
                {dest.tags && dest.tags.length > 0 && (
                  <div className="border-t border-border/50 pt-5">
                    <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <Tag className="h-4 w-4 text-primary" />
                      Curated Themes
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {dest.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Inquiry CTA */}
                <div className="border-t border-border/50 pt-6 space-y-2">
                  <Button
                    id="sidebar-plan-trip-btn"
                    className="w-full bg-[#0B2345] hover:bg-[#123363] text-white ring-1 ring-[#D4AF37]/40 shadow-md py-6 text-base font-semibold"
                    size="lg"
                    onClick={() => setIsInquiryModalOpen(true)}
                  >
                    Plan My Trip to {dest.name}
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    Customized itineraries tailored to your dates and preferences.
                  </p>
                </div>
              </div>
            </SlideUp>
          </div>
        </div>
      </Container>

      {/* ── MOBILE STICKY BOTTOM ACTION BAR ── */}
      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border/80 bg-background/95 p-3.5 backdrop-blur-md lg:hidden flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground truncate">{dest.name}</p>
          <p className="text-[11px] text-muted-foreground truncate">{regionObj?.name || 'Luxury Travel'}</p>
        </div>
        <Button
          size="sm"
          id="mobile-sticky-plan-trip-btn"
          onClick={() => setIsInquiryModalOpen(true)}
          className="bg-[#0B2345] text-white hover:bg-[#123363] ring-1 ring-[#D4AF37]/50 font-semibold px-5"
        >
          Plan My Trip
        </Button>
      </div>

      {/* ── LIGHTBOX / MODAL VIEWER ── */}
      {activeLightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          {/* Top Bar with counter & close */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10 text-white">
            <span className="font-mono text-xs text-slate-400">
              {lightboxIndex! + 1} of {filteredGallery.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Arrows */}
          {filteredGallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevMedia}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 rounded-full bg-white/10 p-3 text-white hover:bg-white/25 transition"
                aria-label="Previous item"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={handleNextMedia}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 rounded-full bg-white/10 p-3 text-white hover:bg-white/25 transition"
                aria-label="Next item"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          {/* Media Presentation */}
          <div className="flex flex-col items-center justify-center max-h-[85vh] max-w-5xl w-full">
            {activeLightboxItem.type === 'video' ? (
              <video
                src={activeLightboxItem.url}
                controls
                autoPlay
                className="max-h-[75vh] w-full rounded-xl bg-black shadow-2xl"
              />
            ) : (
              <img
                src={activeLightboxItem.url}
                alt={activeLightboxItem.alt || dest.name}
                className="max-h-[75vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
              />
            )}

            {activeLightboxItem.alt && (
              <p className="mt-4 text-center text-sm text-slate-300 max-w-2xl">
                {activeLightboxItem.alt}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── PLAN MY TRIP INQUIRY MODAL ── */}
      <PlanMyTripModal
        destination={dest}
        isOpen={isInquiryModalOpen}
        onClose={() => setIsInquiryModalOpen(false)}
      />
    </div>
  );
}
