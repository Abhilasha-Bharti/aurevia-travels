import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';

export function ConciergeSection() {
  return (
    <section className="py-32 bg-background border-t border-white/5">
      <Container>
        <div className="max-w-4xl mx-auto text-center">
          <FadeIn>
            <span className="text-[#D4AF37] font-bold tracking-[0.3em] uppercase text-xs mb-6 block">Our Approach</span>
            <h2 className="font-heading text-5xl sm:text-6xl font-bold text-white mb-10 leading-tight">
              AI PLANS.<br />HUMANS UNDERSTAND.
            </h2>
            
            <p className="text-xl font-light text-white/80 mb-16 leading-relaxed max-w-2xl mx-auto">
              Aurevia combines intelligent planning with real travel expertise to craft the perfect journey.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 text-left">
              <div className="p-8 bg-white/5 border border-white/10">
                <h3 className="font-heading text-2xl font-bold text-white mb-4 tracking-wide">Intelligent Engine</h3>
                <p className="text-sm font-light text-white/70 leading-relaxed">
                  Intelligent travel planning designed to work alongside real travel experts. We analyze your preferences, budget, and dates to curate the best possible itinerary options.
                </p>
              </div>

              <div className="p-8 bg-[#0B2345]/50 border border-[#D4AF37]/20">
                <h3 className="font-heading text-2xl font-bold text-[#D4AF37] mb-4 tracking-wide">Human Travel Experts</h3>
                <p className="text-sm font-light text-white/70 leading-relaxed">
                  Technology organizes, but humans understand. Our concierge team reviews your journey, manages real-world logistics, and ensures every detail is executed flawlessly.
                </p>
              </div>
            </div>
          </FadeIn>
        </div>
      </Container>
    </section>
  );
}
