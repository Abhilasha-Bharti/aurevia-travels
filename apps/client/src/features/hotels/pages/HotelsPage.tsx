import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Search, Map } from 'lucide-react';
import type { AppDispatch, RootState } from '../../../store';
import { fetchHotels, fetchRegions } from '@/features/hotels/store/hotelSlice';
import { resolveMediaUrl } from '@/lib/media-utils';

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


export function HotelsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { hotels, regions, pagination, isLoading, error } = useSelector(
    (state: RootState) => state.clientHotels,
  );

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [page, setPage] = useState(1);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    dispatch(fetchRegions(undefined));
  }, [dispatch]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      dispatch(
        fetchHotels({
          page,
          limit: 12,
          search: search || undefined,
          destinationId: regionFilter || undefined,
        }),
      );
    }, 300);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [dispatch, page, search, regionFilter]);

  return (
    <div className="min-h-screen pb-24 pt-16">
      <Container>
        <FadeIn>
          <div className="mb-12 md:flex md:items-end md:justify-between">
            <SectionHeading
              title="Explore Hotels"
              subtitle="Curated Journeys"
              className="mb-6 md:mb-0"
            />

            {/* Filters */}
            <div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row">
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search hotels…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="w-full rounded-md border border-border bg-background py-2.5 pl-10 pr-4 text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
              <div className="relative">
                <Map className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <select
                  value={regionFilter}
                  onChange={(e) => { setRegionFilter(e.target.value); setPage(1); }}
                  className="w-full appearance-none rounded-md border border-border bg-background py-2.5 pl-10 pr-10 text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring sm:w-48"
                >
                  <option value="">All Regions</option>
                  {regions.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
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
            <LoadingState text="Curating hotels..." />
          </FadeIn>
        ) : hotels.length === 0 ? (
          <FadeIn delay={0.2}>
            <EmptyState
              title="No Hotels Found"
              description="We couldn't find any hotels matching your current filters. Try adjusting your search or region."
              actionLabel="Clear Filters"
              onAction={() => { setSearch(''); setRegionFilter(''); }}
            />
          </FadeIn>
        ) : (
          <div className="space-y-16">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {hotels.map((d: any, index: number) => (
                <SlideUp key={d.id} delay={index * 0.1}>
                  <Link to={`/hotels/${d.slug}`} className="group block h-full">
                    <Card className="flex h-full flex-col overflow-hidden bg-card transition-colors hover:bg-card/80">
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
                        {(() => {
                          const coverUrl = resolveMediaUrl(d.media?.[0]?.url);
                          const coverAlt = d.media?.[0]?.alt || d.name;
                          return coverUrl ? (
                            <img
                              src={coverUrl}
                              alt={coverAlt}
                              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
                              No image available
                            </div>
                          );
                        })()}
                        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent opacity-60" />
                        
                        {d.isFeatured && (
                          <div className="absolute left-4 top-4">
                            <Badge variant="gold">Featured</Badge>
                          </div>
                        )}
                      </div>
                      <CardContent className="flex flex-1 flex-col p-6">
                        <h3 className="font-heading text-2xl font-bold text-foreground transition-colors group-hover:text-primary">
                          {d.name}
                        </h3>
                        {d.shortDescription && (
                          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                            {d.shortDescription}
                          </p>
                        )}
                        <div className="mt-auto pt-6 flex flex-wrap gap-2">
                          {d.tags?.slice(0, 3).map((tag: any) => (
                            <Badge key={tag} variant="secondary" className="font-normal">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </SlideUp>
              ))}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <FadeIn delay={0.3}>
                <div className="flex items-center justify-center gap-4 border-t border-border/50 pt-8">
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => p - 1)}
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
