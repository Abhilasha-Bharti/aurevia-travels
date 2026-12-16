import { MessageSquare, UserCheck, FileText, Headphones, Route } from 'lucide-react';
import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';

const COMMITMENTS = [
  {
    icon: MessageSquare,
    title: 'Transparent communication',
    desc: 'Direct updates, realistic travel timelines, and honest answers at every step.',
  },
  {
    icon: UserCheck,
    title: 'Personalized assistance',
    desc: 'Human specialists who listen carefully to your comfort needs and group dynamics.',
  },
  {
    icon: FileText,
    title: 'Clear inclusions and exclusions',
    desc: 'Proposals clearly specify stays, transfers, meals, and optional add-ons before booking.',
  },
  {
    icon: Headphones,
    title: 'Responsive customer support',
    desc: 'Reliable assistance during planning changes and throughout your itinerary.',
  },
  {
    icon: Route,
    title: 'Thoughtful itinerary planning',
    desc: 'Realistic driving times and seasonal awareness rather than rushed sightseeing lists.',
  },
];

export function TrustSection() {
  return (
    <section
      id="trust"
      className="py-20 sm:py-24 bg-white text-[#171A20] border-b border-[#ECE6DB] scroll-mt-20"
    >
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <FadeIn>
              <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.25em] text-[#B8952A]">
                The Aurevia Standard
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#0B2345] tracking-tight leading-tight">
                Clarity &amp; Care Over Empty Promises
              </h2>
              <div className="mt-4 h-[2px] w-14 bg-[#D4AF37]" aria-hidden="true" />
              <p className="mt-5 text-base text-[#52565E] leading-relaxed">
                Great hospitality begins before you board. Aurevia focuses on clear planning, accurate route guidance, and responsive support rather than inflated claims or hidden surprises.
              </p>
            </FadeIn>
          </div>

          <div className="lg:col-span-7">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {COMMITMENTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="border border-[#E5DFD3] bg-[#F8F6F0] p-6"
                  >
                    <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-sm bg-white border border-[#D4AF37]/40 text-[#0B2345]">
                      <Icon className="h-4 w-4 text-[#B8952A]" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading text-lg font-bold text-[#0B2345] mb-1.5">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#52565E] leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
