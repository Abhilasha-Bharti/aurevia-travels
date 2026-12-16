import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { STATIC_IMAGES } from '../../../config/images';
import { ArrowRight, MapPin, Calendar, Users, Wallet, ShieldCheck } from 'lucide-react';
import type { AppDispatch, RootState } from '../../../store';
import {
  updateDraft,
  updateTravelers,
  updateBudget,
} from '@/features/trip-planning/store/tripPlanningSlice';

export function HeroSection() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const { destinations, isLoading, error } = useSelector(
    (state: RootState) => state.clientDestinations,
  );

  const [destinationId, setDestinationId] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [travelersCount, setTravelersCount] = useState('2');
  const [selectedBudget, setSelectedBudget] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  const today = useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const handleDateChange = (val: string) => {
    setDepartureDate(val);
    if (val && val < today) {
      setDateError('Please choose today or a future travel date.');
    } else {
      setDateError(null);
    }
  };

  const handlePlanJourney = () => {
    if (departureDate && departureDate < today) {
      setDateError('Please choose today or a future travel date.');
      return;
    }

    const budgetVal = selectedBudget ? Number(selectedBudget) : null;
    const travelersVal = Number(travelersCount) || 2;

    dispatch(
      updateDraft({
        destinationId: destinationId || null,
        startDate: departureDate || null,
        flexibleDates: !departureDate,
      }),
    );
    dispatch(updateTravelers({ adults: travelersVal, children: 0 }));
    if (budgetVal) {
      dispatch(updateBudget({ amount: budgetVal }));
    }

    const searchParams = new URLSearchParams();
    if (destinationId) searchParams.set('destination', destinationId);
    if (departureDate) searchParams.set('startDate', departureDate);
    if (travelersVal) searchParams.set('adults', String(travelersVal));
    if (budgetVal) searchParams.set('budget', String(budgetVal));

    const searchStr = searchParams.toString();
    navigate({
      pathname: '/build-my-trip',
      search: searchStr ? `?${searchStr}` : '',
    });
  };

  return (
    <section className="relative min-h-[85vh] lg:min-h-[90vh] w-full flex items-center justify-center overflow-hidden bg-[#051124]">
      {/* Immediate LCP Hero Photography */}
      <div className="absolute inset-0 z-0">
        <img
          src={STATIC_IMAGES.hero.src}
          alt={STATIC_IMAGES.hero.alt}
          width={1920}
          height={1080}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-center"
        />
      </div>

      {/* Layered Editorial Gradient Scrim for High Readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#051124]/80 via-[#051124]/50 to-[#051124] z-10" />

      <Container className="relative z-20 flex flex-col items-center text-center pt-28 pb-14 sm:pt-32 sm:pb-16">
        <span className="font-body text-xs sm:text-sm font-semibold tracking-[0.3em] text-accent uppercase mb-4 sm:mb-5 block drop-shadow-md">
          Travel, Your Way
        </span>

        <h1 className="font-heading text-4xl font-bold tracking-tight text-white sm:text-6xl lg:text-[4.5rem] max-w-4xl mx-auto leading-[1.08] drop-shadow-xl">
          Extraordinary Journeys.{' '}
          <span className="block sm:inline italic font-normal text-accent">
            Thoughtfully Crafted.
          </span>
        </h1>

        <p className="mt-5 sm:mt-6 max-w-2xl text-base text-white/90 sm:text-lg md:text-xl leading-relaxed mx-auto font-light drop-shadow-md">
          Discover extraordinary destinations, curated experiences and personalized journeys designed around your interests, travel style and budget.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row gap-3.5 sm:gap-5 justify-center w-full sm:w-auto">
          <Button
            asChild
            size="lg"
            className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 sm:h-13 px-9 bg-accent text-[#051124] hover:bg-white hover:text-[#051124] font-semibold shadow-[0_6px_22px_rgba(212,175,55,0.3)]"
          >
            <Link to="/build-my-trip">Build My Trip</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 sm:h-13 px-9 border-white/45 bg-[#051124]/45 text-white hover:bg-white hover:text-[#051124] font-semibold backdrop-blur-sm transition-all"
          >
            <Link to="/destinations">Explore Destinations</Link>
          </Button>
        </div>

        <p className="mt-5 inline-flex items-center justify-center gap-2 text-xs text-white/80 tracking-wide max-w-md sm:max-w-none">
          <ShieldCheck className="h-3.5 w-3.5 text-accent flex-shrink-0" aria-hidden="true" />
          <span>Personalized proposals shaped around live destinations &amp; human guidance</span>
        </p>

        {/* ── Interactive Concierge Trip Planning Bar (Section 3) ── */}
        <div
          className="w-full mt-10 sm:mt-12 max-w-5xl mx-auto"
          aria-label="Trip planning quick finder"
        >
          <div className="bg-[#0B2345]/95 backdrop-blur-xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.45)] p-3 sm:p-4 rounded-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-stretch">
              {/* Control 1: Destination */}
              <div className="flex flex-col text-left px-4 py-3 bg-white/5 border border-white/10 rounded-sm focus-within:border-accent/80 transition-colors">
                <label
                  htmlFor="hero-destination-select"
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent mb-1 flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-accent" aria-hidden="true" /> Destination
                </label>
                <select
                  id="hero-destination-select"
                  value={destinationId}
                  onChange={(e) => setDestinationId(e.target.value)}
                  className="bg-transparent text-white text-sm font-medium tracking-wide focus:outline-none cursor-pointer w-full min-h-[26px]"
                >
                  <option value="" className="bg-[#0B2345] text-white">
                    {isLoading && destinations.length === 0
                      ? 'Loading...'
                      : 'All Destinations'}
                  </option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id} className="bg-[#0B2345] text-white">
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Control 2: Travel Dates */}
              <div className="flex flex-col text-left px-4 py-3 bg-white/5 border border-white/10 rounded-sm focus-within:border-accent/80 transition-colors">
                <label
                  htmlFor="hero-departure-date"
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85 mb-1 flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-accent" aria-hidden="true" /> Travel Dates
                </label>
                <input
                  id="hero-departure-date"
                  type="date"
                  min={today}
                  value={departureDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="bg-transparent text-white text-sm font-medium tracking-wide focus:outline-none cursor-pointer [color-scheme:dark] w-full min-h-[26px]"
                  aria-label="Preferred Departure Date"
                />
              </div>

              {/* Control 3: Travelers */}
              <div className="flex flex-col text-left px-4 py-3 bg-white/5 border border-white/10 rounded-sm focus-within:border-accent/80 transition-colors">
                <label
                  htmlFor="hero-travelers-select"
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85 mb-1 flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5 text-accent" aria-hidden="true" /> Travellers
                </label>
                <select
                  id="hero-travelers-select"
                  value={travelersCount}
                  onChange={(e) => setTravelersCount(e.target.value)}
                  className="bg-transparent text-white text-sm font-medium tracking-wide focus:outline-none cursor-pointer w-full min-h-[26px]"
                >
                  <option value="1" className="bg-[#0B2345] text-white">
                    1 Solo Traveller
                  </option>
                  <option value="2" className="bg-[#0B2345] text-white">
                    2 Travellers
                  </option>
                  <option value="3" className="bg-[#0B2345] text-white">
                    3 Travellers
                  </option>
                  <option value="4" className="bg-[#0B2345] text-white">
                    4 Travellers (Family)
                  </option>
                  <option value="6" className="bg-[#0B2345] text-white">
                    6+ Group
                  </option>
                </select>
              </div>

              {/* Control 4: Budget */}
              <div className="flex flex-col text-left px-4 py-3 bg-white/5 border border-white/10 rounded-sm focus-within:border-accent/80 transition-colors">
                <label
                  htmlFor="hero-budget-select"
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85 mb-1 flex items-center gap-1.5"
                >
                  <Wallet className="w-3.5 h-3.5 text-accent" aria-hidden="true" /> Est. Budget
                </label>
                <select
                  id="hero-budget-select"
                  value={selectedBudget}
                  onChange={(e) => setSelectedBudget(e.target.value)}
                  className="bg-transparent text-white text-sm font-medium tracking-wide focus:outline-none cursor-pointer w-full min-h-[26px]"
                >
                  <option value="" className="bg-[#0B2345] text-white">
                    Flexible Budget
                  </option>
                  <option value="50000" className="bg-[#0B2345] text-white">
                    ₹50,000+
                  </option>
                  <option value="100000" className="bg-[#0B2345] text-white">
                    ₹1,00,000+
                  </option>
                  <option value="250000" className="bg-[#0B2345] text-white">
                    ₹2,50,000+
                  </option>
                  <option value="500000" className="bg-[#0B2345] text-white">
                    ₹5,00,000+
                  </option>
                </select>
              </div>

              {/* Control 5: Submit Action */}
              <div className="flex items-center justify-center sm:col-span-2 lg:col-span-1">
                <Button
                  type="button"
                  onClick={handlePlanJourney}
                  className="w-full h-full min-h-[3.25rem] rounded-none bg-accent text-[#051124] hover:bg-white hover:text-[#051124] font-bold tracking-widest text-xs uppercase transition-all shadow-[0_4px_14px_rgba(212,175,55,0.28)] flex items-center justify-center"
                >
                  Plan My Journey <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {(dateError || (error && destinations.length === 0)) && (
              <div className="mt-2.5 text-left px-1 text-xs">
                {dateError && (
                  <p role="alert" className="text-amber-300 font-medium">
                    {dateError}
                  </p>
                )}
                {error && destinations.length === 0 && !dateError && (
                  <p className="text-white/70">
                    Destination directory is currently unavailable — you can still start planning without pre-selecting one.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
