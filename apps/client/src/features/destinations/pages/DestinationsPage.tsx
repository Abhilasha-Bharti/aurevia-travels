import { useEffect, useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Search, MapPin, Globe } from 'lucide-react';
import type { AppDispatch, RootState } from '../../../store';
import {
  fetchDestinations,
  fetchCountries,
  fetchRegions,
} from '@/features/destinations/store/destinationSlice';

import { Container } from '../../../components/ui/Container';
import { SectionHeading } from '../../../components/ui/SectionHeading';
import { Card, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { LoadingState } from '../../../components/ui/LoadingState';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { FadeIn } from '../../../components/animation/FadeIn';
import { SlideUp } from '../../../components/animation/SlideUp';
import { getDestinationCoverImage } from '../../../lib/media-utils';

export function DestinationsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { destinations, countries, regions, pagination, isLoading, error } = useSelector(
    (state: RootState) => state.clientDestinations,
  );

  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [page, setPage] = useState(1);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // SEO: Dynamic page title
  useEffect(() => {
    document.title = 'Curated Destinations — Aurevia Travels';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Discover bespoke luxury travel destinations curated by Aurevia Travels. Handcrafted journeys across India and the globe.',
      );
    }
  }, []);

  // Fetch geographic hierarchy for filters and location tags
  useEffect(() => {
    dispatch(fetchCountries());
    dispatch(fetchRegions(undefined));
  }, [dispatch]);

  const regionMap = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const countryMap = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);

  const filteredRegions = useMemo(() => {
    if (!countryFilter) return regions;
    return regions.filter((r) => r.country === countryFilter);
  }, [regions, countryFilter]);

  // Load destinations when query params change
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      dispatch(
        fetchDestinations({
          page,
          limit: 12,
          search: search.trim() || undefined,
          countryId: countryFilter || undefined,
          regionId: regionFilter || undefined,
        }),
      );
    }, 300);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [dispatch, page, search, countryFilter, regionFilter]);

  function handleCountryChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const nextCountry = e.target.value;
    setCountryFilter(nextCountry);
    if (nextCountry && regionFilter) {
      const currentRegion = regionMap.get(regionFilter);
      if (currentRegion && currentRegion.country !== nextCountry) {
        setRegionFilter('');
      }
    }
    setPage(1);
  }

  function handleResetFilters() {
    setSearch('');
    setCountryFilter('');
    setRegionFilter('');
    setPage(1);
  }

  const hasActiveFilters = Boolean(search || countryFilter || regionFilter);

  return (
    <div className="min-h-screen pb-24 pt-16">
      <Container>
        <FadeIn>
          <div className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              title="Explore Destinations"
              subtitle="Curated Journeys"
              className="mb-0"
            />

            {/* Filter Bar */}
            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search destinations…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-md border border-border bg-background py-2.5 pl-10 pr-4 text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>

              {/* Country Filter */}
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <select
                  value={countryFilter}
                  onChange={handleCountryChange}
                  className="w-full appearance-none rounded-md border border-border bg-background py-2.5 pl-9 pr-9 text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring sm:w-44"
                >
                  <option value="">All Countries</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-muted-foreground">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {/* Region Filter */}
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <select
                  value={regionFilter}
                  onChange={(e) => {
                    setRegionFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full appearance-none rounded-md border border-border bg-background py-2.5 pl-9 pr-9 text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring sm:w-44"
                >
                  <option value="">All Regions</option>
                  {filteredRegions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-muted-foreground">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </FadeIn>

        {error && (
          <FadeIn>
            <ErrorState message={error} onRetry={() => setPage(1)} className="mb-12" />
          </FadeIn>
        )}

        {isLoading ? (
          <FadeIn delay={0.2}>
            <LoadingState text="Curating luxury destinations..." />
          </FadeIn>
        ) : destinations.length === 0 ? (
          <FadeIn delay={0.2}>
            <EmptyState
              title="No Destinations Found"
              description="We couldn't find any destinations matching your current filters. Try adjusting your search keyword or selected region."
              actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
              onAction={handleResetFilters}
            />
          </FadeIn>
        ) : (
          <div className="space-y-16">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {destinations.map((d, index) => {
                const regionObj = d.region ? regionMap.get(d.region) : undefined;
                const countryObj = regionObj
                  ? countryMap.get(regionObj.country)
                  : d.country
                    ? countryMap.get(d.country)
                    : null;
                const locationLabel = regionObj
                  ? countryObj
                    ? `${regionObj.name}, ${countryObj.name}`
                    : regionObj.name
                  : countryObj
                    ? countryObj.name
                    : null;

                return (
                  <SlideUp key={d.id || (d as any)._id || index} delay={index * 0.08}>
                    <Link to={`/destinations/${d.slug}`} className="group block h-full">
                      <Card className="flex h-full flex-col overflow-hidden border-border/60 bg-card transition-all duration-300 hover:border-accent/40 hover:shadow-lg">
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
                          {(() => {
                            const cover = getDestinationCoverImage(d);
                            return cover ? (
                              <>
                                {cover.type === 'video' && cover.thumbnailUrl ? (
                                  <img
                                    src={cover.thumbnailUrl}
                                    alt={cover.alt}
                                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                    loading="lazy"
                                  />
                                ) : cover.type === 'video' ? (
                                  <div className="flex h-full w-full items-center justify-center bg-slate-950 text-white">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0B2345]/90 text-accent ring-1 ring-accent/50">
                                      ▶
                                    </div>
                                  </div>
                                ) : (
                                  <img
                                    src={cover.url}
                                    alt={cover.alt}
                                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                    loading="lazy"
                                  />
                                )}
                                {cover.type === 'video' && (
                                  <div className="absolute top-4 right-4 z-10 flex items-center gap-1 rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold text-accent backdrop-blur-xs">
                                    <span>▶ VIDEO</span>
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0B2345] to-[#123363] p-6 text-center text-primary-foreground">
                                <div className="space-y-2">
                                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-accent">
                                    <MapPin className="h-6 w-6" />
                                  </div>
                                  <p className="font-heading text-lg font-semibold tracking-wide text-white">
                                    {d.name}
                                  </p>
                                </div>
                              </div>
                            );
                          })()}
                          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent opacity-80" />

                          {/* Featured badge */}
                          {d.isFeatured && (
                            <div className="absolute left-4 top-4">
                              <Badge variant="gold">Featured</Badge>
                            </div>
                          )}

                          {/* Altitude badge if available */}
                          {d.altitude && (
                            <div className="absolute right-4 top-4">
                              <Badge variant="secondary" className="backdrop-blur-md bg-background/80 text-xs font-mono">
                                {d.altitude.toLocaleString()} m
                              </Badge>
                            </div>
                          )}
                        </div>

                        <CardContent className="flex flex-1 flex-col p-6">
                          {locationLabel && (
                            <p className="mb-1 text-xs font-medium uppercase tracking-wider text-accent">
                              {locationLabel}
                            </p>
                          )}
                          <h3 className="font-heading text-2xl font-bold text-foreground transition-colors group-hover:text-accent">
                            {d.name}
                          </h3>
                          {d.shortDescription && (
                            <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                              {d.shortDescription}
                            </p>
                          )}
                          <div className="mt-auto pt-6 flex flex-wrap gap-2">
                            {d.tags?.slice(0, 3).map((tag) => (
                              <Badge key={tag} variant="secondary" className="font-normal text-xs">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </SlideUp>
                );
              })}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <FadeIn delay={0.3}>
                <div className="flex items-center justify-center gap-4 border-t border-border/50 pt-8">
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={!pagination.hasPrev}
                  >
                    Previous
                  </Button>
                  <span className="text-sm font-medium text-muted-foreground">
                    Page <span className="text-foreground">{pagination.page}</span> of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!pagination.hasNext}
                  >
                    Next
                  </Button>
                </div>
              </FadeIn>
            )}
          </div>
        )}
      </Container>
    </div>
  );
}
