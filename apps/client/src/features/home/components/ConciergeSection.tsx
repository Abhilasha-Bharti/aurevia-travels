import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { Button } from '../../../components/ui/Button';
import { ArrowRight } from 'lucide-react';

const CONCIERGE_STEPS = [
  {
    step: '01',
    title: 'Tell us about your journey',
    description:
      'Share your destination interests, travel window, party size, budget range, and preferred pace in our guided planner.',
  },
  {
    step: '02',
    title: 'Receive personalized planning suggestions',
    description:
      'Our structured planning workflow pairs smart route organization with realistic options suited to your budget and season.',
  },
  {
    step: '03',
    title: 'Connect with an Aurevia travel expert',
    description:
      'A real specialist reviews every request personally, confirms practical logistics, and refines the itinerary with you.',
  },
];

export function ConciergeSection() {
  return (
    <section
      id="concierge"
      className="py-20 sm:py-24 bg-[#0A1628] text-white border-b border-white/10 scroll-mt-20"
    >
      <Container>
        <div className="max-w-3xl mx-auto text-center mb-12 sm:mb-14">
          <FadeIn>
            <span className="text-accent font-semibold tracking-[0.28em] uppercase text-xs mb-3 block">
              Human + AI Concierge
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold text-white mb-5 leading-tight">
              Technology for Better Journeys.{' '}
              <span className="italic font-normal text-accent">People Who Care.</span>
            </h2>
            <p className="text-base sm:text-lg font-light text-white/80 leading-relaxed">
              Smart planning helps structure ideas faster, while experienced travel specialists verify real-world logistics, timing, and comfort before you commit.
            </p>
          </FadeIn>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {CONCIERGE_STEPS.map((item) => (
            <div
              key={item.step}
              className="border border-white/10 bg-[#0B2345]/60 p-7 text-left flex flex-col"
            >
              <span className="font-heading italic text-3xl text-accent mb-4">
                {item.step}
              </span>
              <h3 className="font-heading text-xl font-semibold text-white mb-2.5">
                {item.title}
              </h3>
              <p className="text-sm font-light text-white/75 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Button
            asChild
            size="lg"
            className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 px-9 bg-accent text-[#051124] hover:bg-white hover:text-[#051124] font-semibold"
          >
            <Link to="/build-my-trip">
              Talk to Our Travel Experts <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
