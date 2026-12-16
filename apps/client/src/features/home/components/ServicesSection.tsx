import { Link } from 'react-router-dom';
import {
  Hotel,
  Home,
  Car,
  Compass,
  UserCheck,
  Briefcase,
  ArrowRight,
} from 'lucide-react';
import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { Button } from '../../../components/ui/Button';

const MARKETPLACE_SERVICES = [
  {
    icon: Hotel,
    title: 'Hotels and Resorts',
    description:
      'Carefully selected mountain resorts, heritage properties, and boutique stays aligned to your comfort tier.',
  },
  {
    icon: Home,
    title: 'Homestays and Villas',
    description:
      'Authentic regional hosts, scenic cottages, and private villas suited for families or secluded retreats.',
  },
  {
    icon: Car,
    title: 'Cab and Transfers',
    description:
      'Reliable private vehicles, airport pickups, and experienced mountain drivers for seamless intercity routes.',
  },
  {
    icon: Compass,
    title: 'Activities and Experiences',
    description:
      'Sightseeing excursions, treks, lake outings, and cultural workshops planned at your preferred pace.',
  },
  {
    icon: UserCheck,
    title: 'Local Guides',
    description:
      'Knowledgeable regional guides, trek leads, and specialists offering context beyond standard sightseeing.',
  },
  {
    icon: Briefcase,
    title: 'Travel Assistance',
    description:
      'Coordinated guidance for route permits, timing adjustments, and special occasion arrangements.',
  },
];

export function ServicesSection() {
  return (
    <section
      id="services"
      className="py-20 sm:py-24 bg-white text-[#171A20] border-b border-[#ECE6DB] scroll-mt-20"
    >
      <Container>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 sm:mb-14 gap-6">
          <div className="max-w-2xl">
            <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.25em] text-[#B8952A]">
              Stays &amp; Travel Services
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold text-[#0B2345] tracking-tight leading-[1.12]">
              Every Element of Your Journey
            </h2>
            <div className="mt-4 h-[2px] w-16 bg-[#D4AF37]" aria-hidden="true" />
            <p className="mt-4 text-base sm:text-lg text-[#52565E] leading-relaxed">
              Combine destinations, curated accommodation preferences, ground transport, and local expertise in a single personalized trip request.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            className="hidden md:inline-flex rounded-none border-[#0B2345]/25 bg-transparent text-[#0B2345] hover:bg-[#0B2345] hover:text-white tracking-[0.18em] uppercase text-xs font-semibold px-6 h-11 transition-colors"
          >
            <Link to="/build-my-trip">
              Request Services <ArrowRight className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {MARKETPLACE_SERVICES.map((service, idx) => {
            const Icon = service.icon;
            return (
              <SlideUp key={service.title} delay={idx * 0.04}>
                <div className="flex h-full flex-col border border-[#E5DFD3] bg-[#F8F6F0] p-7 transition-colors hover:border-[#D4AF37]">
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#0B2345] text-[#D4AF37]">
                      <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8175]">
                      Curated Inquiry
                    </span>
                  </div>
                  <h3 className="font-heading text-xl font-bold text-[#0B2345] mb-2.5">
                    {service.title}
                  </h3>
                  <p className="text-sm text-[#52565E] leading-relaxed flex-1 mb-5">
                    {service.description}
                  </p>
                  <Link
                    to="/build-my-trip"
                    className="inline-flex items-center text-xs font-semibold uppercase tracking-[0.16em] text-[#0B2345] hover:text-[#957A22] transition-colors"
                  >
                    Include in Trip Plan <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </SlideUp>
            );
          })}
        </div>

        <div className="mt-10 flex md:hidden justify-center">
          <Button
            asChild
            variant="outline"
            className="w-full sm:w-auto rounded-none border-[#0B2345]/30 text-[#0B2345] hover:bg-[#0B2345] hover:text-white tracking-[0.18em] uppercase text-xs font-semibold h-12 px-8"
          >
            <Link to="/build-my-trip">
              Request Services <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
