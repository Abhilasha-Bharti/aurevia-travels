import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { STATIC_IMAGES } from '../../../config/images';

export function SignatureJourneys() {
  return (
    <section className="py-32 bg-[#051124]">
      <Container>
        <div className="flex flex-col lg:flex-row items-stretch border border-white/10 bg-[#0B2345] overflow-hidden">
          
          {/* Image Side */}
          <div className="w-full lg:w-1/2 relative min-h-[400px] lg:min-h-[600px] overflow-hidden">
            <img 
              src={STATIC_IMAGES.services.signatureJourneys.src} 
              alt={STATIC_IMAGES.services.signatureJourneys.alt}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-[3s] ease-out hover:scale-105"
              loading="lazy"
            />
          </div>

          {/* Content Side */}
          <div className="w-full lg:w-1/2 p-12 lg:p-20 flex flex-col justify-center relative">
            {/* Subtle background element */}
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <span className="font-heading text-8xl font-bold">A</span>
            </div>
            
            <FadeIn>
              <span className="text-[#D4AF37] font-bold tracking-[0.3em] uppercase text-xs mb-6 block">Curated By Experts</span>
              <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white mb-8">AUREVIA SIGNATURE</h2>
              
              <div className="space-y-8">
                <div>
                  <h3 className="font-heading text-xl font-bold text-white mb-2 tracking-wide">Journeys Being Curated</h3>
                  <p className="text-sm font-light text-white/70 leading-relaxed">
                    Our travel experts are currently crafting exclusive, extraordinary signature journeys. 
                    These limited-edition experiences will be available soon. Check back to discover 
                    the ultimate escapes designed for the discerning traveler.
                  </p>
                </div>
              </div>
            </FadeIn>
          </div>
          
        </div>
      </Container>
    </section>
  );
}
