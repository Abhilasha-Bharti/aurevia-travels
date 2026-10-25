import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { Button } from '../../../components/ui/Button';

export function LeadConversion() {
  return (
    <section className="py-24 bg-[#0B2345] border-t border-b border-white/5">
      <Container>
        <div className="max-w-4xl mx-auto text-center">
          <FadeIn>
            <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white mb-6">
              NOT SURE WHERE TO START?
            </h2>
            <p className="text-xl font-light text-white/80 mb-10 leading-relaxed">
              Tell us what you're looking for. We'll help you understand what's possible.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <Button asChild size="lg" className="w-full sm:w-auto rounded-none text-base tracking-wide h-14 px-10 bg-white text-[#0B2345] hover:bg-white/90 font-semibold shadow-[0_4px_14px_0_rgba(255,255,255,0.1)]">
                <Link to="/build-my-trip">START PLANNING</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto rounded-none text-base tracking-wide h-14 px-10 border-white/30 text-white hover:bg-white hover:text-[#0B2345] font-semibold transition-all">
                <Link to="/destinations">EXPLORE DESTINATIONS</Link>
              </Button>
            </div>
            
            <p className="mt-8 text-xs font-light text-white/50 tracking-wide uppercase">
              Speak with a real Aurevia Travel Expert
            </p>
          </FadeIn>
        </div>
      </Container>
    </section>
  );
}
