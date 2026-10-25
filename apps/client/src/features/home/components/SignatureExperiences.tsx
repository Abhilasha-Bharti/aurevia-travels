import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { STATIC_IMAGES } from '../../../config/images';

const EXPERIENCES = [
  { id: 'exp-1', title: 'Adventure', desc: 'Push your limits', image: STATIC_IMAGES.experiences.adventure },
  { id: 'exp-2', title: 'Wellness', desc: 'Rejuvenate body and mind', image: STATIC_IMAGES.experiences.wellness },
  { id: 'exp-3', title: 'Culture', desc: 'Connect with traditions', image: STATIC_IMAGES.experiences.culture },
  { id: 'exp-4', title: 'Romance', desc: 'Unforgettable moments', image: STATIC_IMAGES.experiences.romance },
  { id: 'exp-5', title: 'Photography', desc: 'Capture the perfect frame', image: STATIC_IMAGES.experiences.photography }
];

export function SignatureExperiences() {
  return (
    <section className="py-32 bg-background">
      <Container>
        <div className="text-center mb-20 max-w-3xl mx-auto">
          <span className="text-[#D4AF37] font-bold tracking-[0.3em] uppercase text-xs mb-6 block">Explore By Theme</span>
          <h2 className="font-heading text-5xl sm:text-6xl font-bold text-white mb-6">MORE THAN DESTINATIONS.<br />EXPERIENCES.</h2>
          <p className="text-lg font-light text-white/70">
            Travel is not only about where you go. It is about what you feel, discover and remember.
          </p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {EXPERIENCES.map((exp, idx) => (
            <SlideUp key={exp.id} delay={idx * 0.1}>
              <div className="group relative h-[400px] lg:h-[500px] w-full overflow-hidden bg-[#051124] flex items-end justify-center cursor-default">
                <img 
                  src={exp.image.src} 
                  alt={exp.image.alt}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-[2s] ease-out group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B2345] via-[#0B2345]/30 to-transparent opacity-80 transition-opacity duration-700 group-hover:opacity-90" />
                
                <div className="relative z-10 w-full text-center px-6 pb-10 transition-transform duration-700 group-hover:-translate-y-4">
                  <h4 className="font-heading text-3xl font-bold text-white mb-3 drop-shadow-md">{exp.title}</h4>
                  <p className="text-[10px] text-[#D4AF37] font-bold tracking-[0.2em] uppercase opacity-0 transition-opacity duration-700 group-hover:opacity-100 drop-shadow-sm">
                    {exp.desc}
                  </p>
                </div>
              </div>
            </SlideUp>
          ))}
        </div>
      </Container>
    </section>
  );
}
