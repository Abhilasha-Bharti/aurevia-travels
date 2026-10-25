import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { FadeIn } from '../../../components/animation/FadeIn';
import { Button } from '../../../components/ui/Button';

const CHOICES = [
  'HOTEL',
  'CAB',
  'TRANSFER',
  'EXPERIENCE',
  'GUIDE',
  'PHOTOGRAPHER',
  'PACKAGE',
  'CUSTOM TRIP'
];

export function BuildYourJourney() {
  return (
    <section className="py-32 bg-[#051124]">
      <Container>
        <div className="flex flex-col lg:flex-row items-center gap-16">
          
          <div className="w-full lg:w-1/2">
            <FadeIn>
              <span className="text-[#D4AF37] font-bold tracking-[0.3em] uppercase text-xs mb-6 block">Travel, Your Way</span>
              <h2 className="font-heading text-5xl sm:text-6xl font-bold text-white mb-6">BUILD YOUR JOURNEY</h2>
              <p className="text-xl font-light text-white/90 mb-8 leading-relaxed">
                Your destination. Your dates. Your budget. Your way of travelling.
              </p>
              <p className="text-base text-white/60 mb-10 max-w-lg leading-relaxed">
                You don't have to buy a fixed package. With Aurevia Travels, you have the absolute freedom to choose only what you need, and we'll weave it into the perfect itinerary.
              </p>
              <Button asChild size="lg" className="rounded-none text-base tracking-wide h-14 px-10 bg-[#D4AF37] text-[#0B2345] hover:bg-white hover:text-[#0B2345] font-semibold">
                <Link to="/build-my-trip">BUILD MY TRIP</Link>
              </Button>
            </FadeIn>
          </div>

          <div className="w-full lg:w-1/2">
            <div className="grid grid-cols-2 gap-4">
              {CHOICES.map((choice, idx) => (
                <SlideUp key={choice} delay={idx * 0.05}>
                  <div className="flex items-center justify-center p-6 border border-white/10 bg-[#0B2345]/50 backdrop-blur-sm transition-colors hover:bg-white/5 hover:border-[#D4AF37]/50 cursor-default">
                    <span className="text-sm font-bold tracking-[0.2em] text-white/80 uppercase">
                      {choice}
                    </span>
                  </div>
                </SlideUp>
              ))}
            </div>
          </div>
          
        </div>
      </Container>
    </section>
  );
}
