import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';

const VALUES = [
  {
    title: 'PERSONALIZED PLANNING',
    description: 'Your interests. Your journey.'
  },
  {
    title: 'BEST VALUE',
    description: 'More possibilities within your budget.'
  },
  {
    title: 'PREMIUM EXPERIENCES',
    description: 'Travel beyond ordinary packages.'
  },
  {
    title: 'AI + HUMAN CONCIERGE',
    description: 'Smart planning with real travel expertise.'
  }
];

export function ValueStrip() {
  return (
    <div className="bg-[#0B2345] py-20 relative z-20 border-b border-white/5 shadow-[0_-10px_40px_rgba(11,35,69,0.5)]">
      <Container>
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((value, index) => (
            <FadeIn key={value.title} delay={index * 0.1}>
              <div className="flex flex-col items-center text-center sm:items-start sm:text-left h-full">
                <div className="w-10 h-[2px] bg-[#D4AF37] mb-6" />
                <h3 className="mb-3 font-heading text-lg font-bold text-white tracking-widest uppercase">
                  {value.title}
                </h3>
                <p className="text-base font-light leading-relaxed text-white/70">
                  {value.description}
                </p>
              </div>
            </FadeIn>
          ))}
        </div>
      </Container>
    </div>
  );
}
