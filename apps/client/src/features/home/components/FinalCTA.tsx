import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { FadeIn } from '../../../components/animation/FadeIn';
import { STATIC_IMAGES } from '../../../config/images';

export function FinalCTA() {
  return (
    <section className="relative py-24 sm:py-32 overflow-hidden bg-[#051124]">
      {/* Cinematic Background Photography */}
      <div className="absolute inset-0 z-0">
        <img
          src={STATIC_IMAGES.finalCta.src}
          alt={STATIC_IMAGES.finalCta.alt}
          width={1920}
          height={1080}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#051124] via-[#0B2345]/85 to-[#051124]/65" />
      </div>

      <Container className="relative z-10">
        <div className="max-w-2xl mx-auto text-center">
          <FadeIn>
            <span className="text-accent font-semibold tracking-[0.28em] uppercase text-xs mb-3 block">
              Begin With Aurevia
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold text-white mb-5 drop-shadow-lg leading-tight">
              Your Next Extraordinary Journey Starts Here.
            </h2>
            <p className="text-base sm:text-lg font-light text-white/85 mb-9 leading-relaxed drop-shadow-md">
              Tell us what inspires you. We&apos;ll help you plan the journey.
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 px-9 bg-accent text-[#051124] hover:bg-white hover:text-[#051124] font-semibold shadow-[0_6px_22px_rgba(212,175,55,0.28)]"
              >
                <Link to="/build-my-trip">Build My Trip</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 px-9 border-white/40 bg-[#051124]/45 text-white hover:bg-white hover:text-[#051124] font-semibold backdrop-blur-sm transition-all"
              >
                <Link to="/build-my-trip">Talk to an Expert</Link>
              </Button>
            </div>
          </FadeIn>
        </div>
      </Container>
    </section>
  );
}
