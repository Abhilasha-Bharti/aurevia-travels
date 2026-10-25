import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { STATIC_IMAGES } from '../../../config/images';

const SERVICES = [
  { id: 'srv-1', title: 'STAYS', desc: 'Hotels, resorts, houseboats, villas and more', image: STATIC_IMAGES.services.stays },
  { id: 'srv-2', title: 'TRANSPORT', desc: 'Cabs, drivers and transfers', image: STATIC_IMAGES.services.transport },
  { id: 'srv-3', title: 'LOCAL EXPERTS', desc: 'Guides and local experiences', image: STATIC_IMAGES.services.localExperts },
];

export function ServicesSection() {
  return (
    <section className="py-32 bg-background">
      <Container>
        <div className="text-center mb-20 max-w-3xl mx-auto">
          <span className="text-[#D4AF37] font-bold tracking-[0.3em] uppercase text-xs mb-6 block">Our Services</span>
          <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white mb-6">EVERYTHING YOU NEED.<br />ONE JOURNEY.</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {SERVICES.map((srv, idx) => (
            <SlideUp key={srv.id} delay={idx * 0.1}>
              <div className="group relative h-[600px] w-full overflow-hidden bg-[#051124] flex flex-col cursor-default">
                <div className="relative h-2/3 w-full overflow-hidden">
                  <img 
                    src={srv.image.src} 
                    alt={srv.image.alt}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-[2s] ease-out group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B2345] to-transparent opacity-60" />
                </div>
                
                <div className="relative h-1/3 w-full bg-[#0B2345] p-8 flex flex-col justify-center border-t border-[#D4AF37]/20 transition-colors duration-500 group-hover:bg-[#051124]">
                  <h4 className="font-heading text-2xl font-bold text-white mb-3 tracking-wide">{srv.title}</h4>
                  <p className="text-sm font-light text-white/70 leading-relaxed">
                    {srv.desc}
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
