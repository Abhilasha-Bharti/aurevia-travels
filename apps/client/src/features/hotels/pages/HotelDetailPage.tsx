import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch } from '../../../store';
import { fetchHotelBySlug } from '../store/hotelSlice';
import { resolveMediaUrl } from '@/lib/media-utils';
import { Container } from '../../../components/ui/Container';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { RoomsList } from '../components/RoomsList';

export function HotelDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const { selectedHotel: hotel, isLoading, error } = useSelector(
    (state: any) => state.clientHotels
  );

  useEffect(() => {
    if (slug) {
      dispatch(fetchHotelBySlug(slug));
    }
    return () => {
      
    };
  }, [dispatch, slug]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (error || !hotel) {
    return (
      <Container className="py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900">Hotel not found</h2>
        <p className="mt-2 text-gray-600">The hotel you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/hotels')} className="mt-6">
          Back to Hotels
        </Button>
      </Container>
    );
  }

  const gallery = hotel.media?.map((m: any) => ({ url: resolveMediaUrl(m.url), alt: m.alt || 'Hotel image' })) || [];
  const cover = gallery.length > 0 ? gallery[0].url : '';

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <div className="relative h-[60vh] min-h-[400px] w-full">
        {cover ? (
          <img
            src={cover}
            alt={hotel.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-gray-200" />
        )}
        <div className="absolute inset-0 bg-black/40" />
        
        <Container className="relative flex h-full items-end pb-16">
          <div>
            <h1 className="text-4xl font-bold text-white sm:text-5xl">{hotel.name}</h1>
            <div className="mt-4 flex flex-wrap gap-3">
              <Badge variant="default">{hotel.category} Star Hotel</Badge>
            </div>
          </div>
        </Container>
      </div>

      <Container className="py-16">
        <div className="grid gap-12 lg:grid-cols-3">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">About this Hotel</h2>
              {hotel.description && (
                <div className="prose prose-indigo mt-6 max-w-none text-gray-600">
                  {hotel.description.split('\n').map((paragraph: string, index: number) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              )}

              {hotel.amenities && hotel.amenities.length > 0 && (
                <div className="mt-12">
                  <h3 className="text-xl font-bold text-gray-900">Amenities</h3>
                  <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {hotel.amenities.map((item: string, index: number) => (
                      <li key={index} className="flex items-center gap-2 text-sm text-gray-600">
                        ✓ {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <RoomsList hotelId={hotel.id} />

            {gallery.length > 0 && (
              <div>
                <h2 className="mb-6 text-2xl font-bold text-gray-900">Gallery</h2>
                <div className="grid grid-cols-2 gap-4">{gallery.map((g: any, i: number) => <img key={i} src={g.url} className="w-full h-auto rounded-lg" />)}</div>
              </div>
            )}
          </div>
          
          <div className="lg:col-span-1">
             <div className="sticky top-24 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-gray-900">Book your stay</h3>
                <p className="mt-2 text-sm text-gray-600">Contact us to book rooms at {hotel.name}</p>
                <Button className="mt-6 w-full" onClick={() => window.location.href = 'mailto:hello@aureviatravels.com'}>
                  Enquire Now
                </Button>
             </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
