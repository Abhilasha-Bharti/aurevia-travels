import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { FadeIn } from '../../../components/animation/FadeIn';
import { STATIC_IMAGES } from '../../../config/images';

export function FinalCTA() {
  return (
    <section className="relative py-40 overflow-hidden bg-[#051124]">
      {/* Cinematic Background Image */}
      <div className="absolute inset-0 z-0">
        <img 
          src={STATIC_IMAGES.finalCta.src} 
          alt={STATIC_IMAGES.finalCta.alt}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B2345] via-[#0B2345]/80 to-transparent" />
      </div>

      <Container className="relative z-10">
        <div className="max-w-3xl mx-auto text-center">
          <FadeIn>
            <h2 className="font-heading text-5xl sm:text-6xl font-bold text-white mb-6 drop-shadow-lg">
              YOUR NEXT JOURNEY<br />STARTS HERE.
            </h2>
            <p className="text-xl font-light text-white/90 mb-12 leading-relaxed drop-shadow-md">
              Tell us where you want to go. We'll help shape the journey around you.
            </p>
            
            <div className="flex flex-col sm:flex-row justify-center gap-6">
              <Button asChild size="lg" className="rounded-none text-base tracking-wide h-14 px-10 bg-[#D4AF37] text-[#0B2345] hover:bg-white hover:text-[#0B2345] font-semibold shadow-[0_4px_14px_0_rgba(212,175,55,0.2)]">
                <Link to="/build-my-trip">BUILD MY TRIP</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="rounded-none text-base tracking-wide h-14 px-10 border-white/30 text-white hover:bg-white hover:text-[#0B2345] font-semibold backdrop-blur-sm transition-all">
                <Link to="/destinations">EXPLORE DESTINATIONS</Link>
              </Button>
            </div>
          </FadeIn>
        </div>
      </Container>
    </section>
  );
}
