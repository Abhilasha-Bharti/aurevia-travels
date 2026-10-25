import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { FadeIn } from '../../../components/animation/FadeIn';
import { SlideUp } from '../../../components/animation/SlideUp';

const BUDGET_TIERS = [
  { label: '₹25K', desc: 'Weekend Escapes' },
  { label: '₹50K', desc: 'Curated Getaways' },
  { label: '₹75K', desc: 'Premium Journeys' },
  { label: '₹1L+', desc: 'Luxury Experiences' },
];

export function BudgetSection() {
  return (
    <section className="py-32 bg-background relative overflow-hidden">
      {/* Decorative premium background elements */}
      <div className="absolute right-0 top-0 -translate-y-1/2 translate-x-1/3 opacity-30">
        <div className="h-[800px] w-[800px] rounded-full bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.05)_0%,transparent_60%)]" />
      </div>

      <Container className="relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
          <div className="lg:col-span-5">
            <FadeIn>
              <h2 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.1] mb-8">
                YOUR BUDGET. <br />
                <span className="text-primary italic font-light">YOUR JOURNEY.</span>
              </h2>
              <div className="h-[1px] w-16 bg-primary/50 mb-8" />
              <p className="text-lg leading-relaxed text-white/70 font-light">
                Most travel platforms force you into fixed packages or endless DIY research. 
                At Aurevia, we flip the model. Tell us your budget first, and our technology 
                will shape the absolute best possible experience around it.
              </p>
              <div className="mt-12">
                <Button size="lg" className="rounded-none text-base tracking-wide h-14 px-10 opacity-80 cursor-default font-semibold shadow-lg" aria-disabled="true">
                  PLAN WITH MY BUDGET
                  <span className="ml-3 rounded-sm bg-background/30 px-2 py-0.5 text-[10px] uppercase tracking-wider">
                    Soon
                  </span>
                </Button>
              </div>
            </FadeIn>
          </div>

          <div className="lg:col-span-7">
            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              {BUDGET_TIERS.map((tier, index) => (
                <SlideUp key={tier.label} delay={index * 0.1}>
                  <div className="flex flex-col items-center justify-center text-center rounded-none border border-white/5 bg-[#051124] p-8 sm:p-12 transition-colors hover:border-primary/30 hover:bg-white/5 cursor-default group h-full">
                    <h4 className="font-heading text-4xl sm:text-5xl font-bold text-white group-hover:text-primary transition-colors mb-3">
                      {tier.label}
                    </h4>
                    <p className="text-white/50 text-sm uppercase tracking-widest font-semibold">{tier.desc}</p>
                  </div>
                </SlideUp>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
