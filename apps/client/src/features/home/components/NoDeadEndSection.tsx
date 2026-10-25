import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { ArrowDown } from 'lucide-react';

export function NoDeadEndSection() {
  return (
    <section className="py-32 bg-[#051124]">
      <Container>
        <div className="flex flex-col lg:flex-row items-center justify-between gap-16 max-w-6xl mx-auto">
          
          <div className="w-full lg:w-1/2">
            <FadeIn>
              <h2 className="font-heading text-5xl font-bold text-white mb-8">
                WE DON'T JUST SAY NO.
              </h2>
              <p className="text-lg font-light text-white/80 leading-relaxed mb-6">
                If your first choice doesn't fit your budget, dates or practical requirements, Aurevia helps you explore the closest possible alternatives.
              </p>
              <p className="text-base font-light text-white/60 leading-relaxed">
                We believe there is always a way to experience the feeling you're looking for. Our platform is designed to adapt, pivot, and uncover hidden gems so you never hit a dead end in your travel planning.
              </p>
            </FadeIn>
          </div>

          <div className="w-full lg:w-1/2 flex justify-center">
            <FadeIn delay={0.2} className="w-full max-w-sm">
              <div className="flex flex-col items-center">
                <div className="w-full py-6 px-8 bg-white/5 border border-white/10 text-center rounded-sm">
                  <span className="font-bold tracking-[0.2em] uppercase text-white/80 text-sm">Your First Choice</span>
                </div>
                
                <div className="my-4 text-[#D4AF37]">
                  <ArrowDown className="w-6 h-6" />
                </div>
                
                <div className="w-full py-6 px-8 bg-white/5 border border-white/10 text-center rounded-sm">
                  <span className="font-bold tracking-[0.2em] uppercase text-white/80 text-sm">Smart Alternatives</span>
                </div>
                
                <div className="my-4 text-[#D4AF37]">
                  <ArrowDown className="w-6 h-6" />
                </div>
                
                <div className="w-full py-6 px-8 bg-[#0B2345] border border-[#D4AF37]/50 text-center rounded-sm shadow-[0_0_30px_rgba(212,175,55,0.15)]">
                  <span className="font-bold tracking-[0.2em] uppercase text-[#D4AF37] text-sm">Best Possible Journey</span>
                </div>
              </div>
            </FadeIn>
          </div>

        </div>
      </Container>
    </section>
  );
}
