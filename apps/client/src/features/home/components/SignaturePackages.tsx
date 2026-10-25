import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { FadeIn } from '../../../components/animation/FadeIn';
import { SlideUp } from '../../../components/animation/SlideUp';

const PACKAGES = [
  { id: 'pkg-1', title: 'Honeymoon', desc: 'Romantic getaways tailored for two.' },
  { id: 'pkg-2', title: 'Family', desc: 'Memorable trips for all generations.' },
  { id: 'pkg-3', title: 'Adventure', desc: 'Thrilling expeditions and active travel.' },
  { id: 'pkg-4', title: 'Wellness', desc: 'Restorative escapes for mind and body.' },
  { id: 'pkg-5', title: 'Group', desc: 'Seamless journeys for large parties.' }
];

export function SignaturePackages() {
  return (
    <section className="py-32 bg-[#051124]">
      <Container>
        <div className="flex flex-col lg:flex-row gap-20 items-center">
          
          <div className="lg:w-1/3">
            <FadeIn>
              <span className="text-primary font-bold tracking-[0.2em] uppercase text-sm mb-4 block">Aurevia Signature</span>
              <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white mb-6">
                Curated Packages
              </h2>
              <p className="text-lg text-white/60 leading-relaxed font-light mb-10">
                Sometimes you just want the experts to handle everything. Our Signature Packages 
                are pre-curated premium journeys designed around specific travel styles, ready to be 
                booked instantly.
              </p>
              <Button variant="outline" className="rounded-none px-8 h-12 border-white/20 text-white hover:bg-white/10 opacity-80 cursor-default" aria-disabled="true">
                EXPLORE PACKAGES
                <span className="ml-3 rounded-sm bg-primary/20 px-2 py-0.5 text-[10px] uppercase text-primary tracking-widest">Soon</span>
              </Button>
            </FadeIn>
          </div>

          <div className="lg:w-2/3 grid grid-cols-1 sm:grid-cols-2 gap-px bg-white/10 w-full p-px">
            {PACKAGES.map((pkg, idx) => (
              <SlideUp key={pkg.id} delay={idx * 0.1}>
                <div className="bg-[#051124] p-10 h-full group cursor-default transition-colors hover:bg-white/5">
                  <h4 className="font-heading text-2xl font-bold text-white mb-3 group-hover:text-primary transition-colors">{pkg.title}</h4>
                  <p className="text-white/50 text-sm">{pkg.desc}</p>
                </div>
              </SlideUp>
            ))}
            <div className="bg-[#051124] p-10 h-full flex items-center justify-center opacity-50">
              <span className="text-white/30 text-xs font-bold tracking-widest uppercase">More Coming Soon</span>
            </div>
          </div>

        </div>
      </Container>
    </section>
  );
}
