import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { Button } from '../../../components/ui/Button';
import { STATIC_IMAGES } from '../../../config/images';

const HIGHLIGHTS = [
  'Choose your destination',
  'Set your budget',
  'Select your travel dates',
  'Choose your preferred experiences',
  'Customize your journey',
];

export function BuildYourJourney() {
  return (
    <section
      id="custom-planner"
      className="py-20 sm:py-24 bg-[#F8F6F0] text-[#171A20] border-b border-[#E5DFD3] scroll-mt-20"
    >
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-14">
          {/* Left: Large Editorial Travel Image */}
          <div className="lg:col-span-6">
            <FadeIn>
              <div className="relative overflow-hidden border border-[#E5DFD3] bg-[#0B2345] shadow-xl aspect-[4/3]">
                <img
                  src={STATIC_IMAGES.customJourney.src}
                  alt={STATIC_IMAGES.customJourney.alt}
                  width={1200}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#051124]/45 via-transparent to-transparent" />
              </div>
            </FadeIn>
          </div>

          {/* Right: Editorial Copy & Checklist */}
          <div className="lg:col-span-6">
            <FadeIn delay={0.08}>
              <span className="text-[#B8952A] font-semibold tracking-[0.26em] uppercase text-xs mb-3 block">
                Your Journey, Your Way
              </span>
              <h2 className="font-heading text-3xl sm:text-5xl font-bold text-[#0B2345] mb-5 leading-[1.12]">
                Your Dream Trip. Your Rules.
              </h2>
              <p className="text-base sm:text-lg text-[#52565E] mb-6 leading-relaxed">
                Tell us where you want to go, when you want to travel and what matters most. We&apos;ll help shape a journey around your budget and preferences.
              </p>

              <ul className="space-y-3 mb-8">
                {HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm sm:text-base font-medium text-[#171A20]">
                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#0B2345] text-[#D4AF37]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto rounded-none text-xs tracking-[0.2em] uppercase h-12 px-9 bg-[#0B2345] text-white hover:bg-[#D4AF37] hover:text-[#051124] font-semibold transition-colors"
              >
                <Link to="/build-my-trip">Start Planning</Link>
              </Button>
            </FadeIn>
          </div>
        </div>
      </Container>
    </section>
  );
}
