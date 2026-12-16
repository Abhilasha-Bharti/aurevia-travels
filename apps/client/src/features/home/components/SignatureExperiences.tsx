import { Link } from 'react-router-dom';
import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { STATIC_IMAGES } from '../../../config/images';

const EXPERIENCES = [
  { id: 'exp-adventure', title: 'Adventure', desc: 'Alpine passes & guided mountain trails', image: STATIC_IMAGES.experiences.adventure },
  { id: 'exp-nature', title: 'Nature', desc: 'Misty valleys, lakes & serene vistas', image: STATIC_IMAGES.experiences.nature },
  { id: 'exp-culture', title: 'Culture', desc: 'Living traditions & architectural heritage', image: STATIC_IMAGES.experiences.culture },
  { id: 'exp-wellness', title: 'Wellness', desc: 'Restorative retreats in tranquil nature', image: STATIC_IMAGES.experiences.wellness },
  { id: 'exp-romance', title: 'Romance', desc: 'Unhurried escapes crafted for two', image: STATIC_IMAGES.experiences.romance },
  { id: 'exp-photography', title: 'Photography', desc: 'Golden-hour landscapes & viewpoints', image: STATIC_IMAGES.experiences.photography },
  { id: 'exp-spirituality', title: 'Spirituality', desc: 'Sacred spaces & mindful reflection', image: STATIC_IMAGES.experiences.spirituality },
  { id: 'exp-wildlife', title: 'Wildlife', desc: 'Protected forests & guided safaris', image: STATIC_IMAGES.experiences.wildlife },
];

export function SignatureExperiences() {
  return (
    <section
      id="experiences"
      className="py-20 sm:py-24 bg-[#0B2345] text-white border-b border-white/10 scroll-mt-20"
    >
      <Container>
        <div className="text-center mb-12 sm:mb-14 max-w-2xl mx-auto">
          <span className="text-accent font-semibold tracking-[0.28em] uppercase text-xs mb-3 block">
            Signature Experiences
          </span>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold text-white mb-4 leading-tight">
            More Than Destinations. Feel Every Moment.
          </h2>
          <p className="text-base sm:text-lg font-light text-white/80 leading-relaxed">
            Whether your journey calls for high-altitude calm, cultural depth, or scenic discovery, build your itinerary around what inspires you most.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {EXPERIENCES.map((exp, idx) => (
            <SlideUp key={exp.id} delay={idx * 0.04}>
              <Link
                to="/build-my-trip"
                className="group relative h-[280px] sm:h-[320px] w-full overflow-hidden bg-[#051124] flex items-end border border-white/10 hover:border-accent/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <img
                  src={exp.image.src}
                  alt={exp.image.alt}
                  width={600}
                  height={650}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#051124]/95 via-[#051124]/35 to-transparent" />

                <div className="relative z-10 w-full p-5 sm:p-6 text-left">
                  <h3 className="font-heading text-2xl font-bold text-white mb-1 drop-shadow-md">
                    {exp.title}
                  </h3>
                  <p className="text-xs text-accent font-medium tracking-wide">
                    {exp.desc}
                  </p>
                </div>
              </Link>
            </SlideUp>
          ))}
        </div>
      </Container>
    </section>
  );
}
