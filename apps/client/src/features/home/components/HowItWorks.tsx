import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { FadeIn } from '../../../components/animation/FadeIn';

const STAGES = [
  {
    num: '01',
    stage: 'Discover',
    desc: 'Browse published regions and destinations to find landscapes matching your season and curiosity.',
  },
  {
    num: '02',
    stage: 'Personalize',
    desc: 'Choose preferred dates, traveller count, budget expectations, and travel style inside our guided planner.',
  },
  {
    num: '03',
    stage: 'Plan',
    desc: 'Receive thoughtful itinerary options reviewed by a real travel specialist before any commitment.',
  },
  {
    num: '04',
    stage: 'Experience',
    desc: 'Travel with clear route preparation, transparent inclusions, and attentive coordination throughout.',
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="py-20 sm:py-24 bg-[#F8F6F0] text-[#171A20] border-b border-[#E5DFD3] scroll-mt-20"
    >
      <Container>
        <div className="text-center mb-12 sm:mb-16 max-w-2xl mx-auto">
          <FadeIn>
            <span className="text-[#B8952A] font-semibold tracking-[0.28em] uppercase text-xs mb-3 block">
              How Aurevia Works
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold text-[#0B2345] mb-4">
              Discover → Personalize → Plan → Experience
            </h2>
            <p className="text-base text-[#52565E] leading-relaxed">
              Four deliberate stages taking you from inspiration to a clear, well-paced travel plan.
            </p>
          </FadeIn>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10">
          {STAGES.map((item, idx) => (
            <SlideUp key={item.num} delay={idx * 0.06} className="relative">
              {idx < STAGES.length - 1 && (
                <div
                  className="hidden lg:block absolute top-5 left-[55%] w-[85%] h-[1px] bg-gradient-to-r from-[#D4AF37]/60 to-transparent"
                  aria-hidden="true"
                />
              )}
              <div className="relative z-10 flex flex-col items-start text-left">
                <div className="text-[#B8952A] font-heading italic text-3xl sm:text-4xl mb-3">
                  {item.num}
                </div>
                <h3 className="font-heading text-xl font-bold text-[#0B2345] mb-2 uppercase tracking-wide">
                  {item.stage}
                </h3>
                <p className="text-sm text-[#52565E] leading-relaxed">{item.desc}</p>
              </div>
            </SlideUp>
          ))}
        </div>
      </Container>
    </section>
  );
}
