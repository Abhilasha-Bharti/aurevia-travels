import { Compass, Sparkles, Bot, ShieldCheck } from 'lucide-react';
import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';

const VALUES = [
  {
    icon: Compass,
    title: 'Personalized Travel Planning',
    description: 'Journeys shaped around your interests.',
  },
  {
    icon: Sparkles,
    title: 'Thoughtful Travel Experiences',
    description: 'Discover more than the usual destinations.',
  },
  {
    icon: Bot,
    title: 'Human + AI Concierge',
    description: 'Intelligent assistance, backed by real people.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent Travel Guidance',
    description: 'Clear information and dependable support.',
  },
];

export function ValueStrip() {
  return (
    <section
      aria-label="Why Aurevia Travels"
      className="bg-[#F8F6F0] text-[#171A20] py-14 sm:py-16 border-b border-[#E5DFD3]"
    >
      <Container>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 sm:gap-10">
          {VALUES.map((value, index) => {
            const Icon = value.icon;
            return (
              <FadeIn key={value.title} delay={index * 0.06}>
                <div className="flex flex-col items-start text-left h-full">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-sm border border-[#D4AF37]/40 bg-white text-[#0B2345] shadow-sm">
                    <Icon className="h-4 w-4 text-[#B8952A]" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h2 className="mb-1.5 font-heading text-base sm:text-lg font-semibold text-[#0B2345] tracking-tight">
                    {value.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#52565E]">
                    {value.description}
                  </p>
                </div>
              </FadeIn>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
