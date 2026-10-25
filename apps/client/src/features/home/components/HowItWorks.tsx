import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { FadeIn } from '../../../components/animation/FadeIn';

const STEPS = [
  { num: '01', title: 'Tell us what you want', desc: 'Share your destination, dates, and budget.' },
  { num: '02', title: 'Build your journey', desc: 'Our engine curates the best available options.' },
  { num: '03', title: 'Optimize for value', desc: 'We maximize the luxury within your spending limit.' },
  { num: '04', title: 'Travel with support', desc: 'Our concierge ensures flawless execution.' },
];

export function HowItWorks() {
  return (
    <section className="py-32 bg-background border-t border-white/5">
      <Container>
        <div className="text-center mb-20">
          <FadeIn>
            <span className="text-primary font-bold tracking-[0.2em] uppercase text-sm mb-4 block">The Process</span>
            <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white">How It Works</h2>
          </FadeIn>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          {STEPS.map((step, idx) => (
            <SlideUp key={step.num} delay={idx * 0.15} className="relative">
              {idx < STEPS.length - 1 && (
                <div className="hidden md:block absolute top-6 left-[60%] w-[80%] h-[1px] bg-gradient-to-r from-primary/30 to-transparent" />
              )}
              <div className="relative z-10 flex flex-col items-start text-left">
                <div className="text-primary font-serif italic text-4xl mb-6 opacity-80">
                  {step.num}
                </div>
                <h4 className="font-heading text-xl font-bold text-white mb-4 tracking-wide">{step.title}</h4>
                <p className="text-sm text-white/50 leading-relaxed font-light">{step.desc}</p>
              </div>
            </SlideUp>
          ))}
        </div>
      </Container>
    </section>
  );
}
