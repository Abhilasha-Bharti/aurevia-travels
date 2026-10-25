import { Container } from '../../../components/ui/Container';
import { FadeIn } from '../../../components/animation/FadeIn';
import { SlideUp } from '../../../components/animation/SlideUp';

const REASONS = [
  {
    title: 'BUILD YOUR OWN JOURNEY',
    description: 'We believe you shouldn\'t have to fit into a pre-made box. Create an itinerary that matches exactly what you want to do.'
  },
  {
    title: 'BEST VALUE',
    description: 'Coming to Aurevia: Our proprietary engine will scan thousands of combinations to ensure you get the most premium experience for your money.'
  },
  {
    title: 'AI TRIP PLANNER',
    description: 'Our future AI assistant will learn your preferences, dietary needs, and travel style to instantly suggest perfect additions to your trip.'
  },
  {
    title: 'HUMAN TRAVEL EXPERTS',
    description: 'Technology is only half the equation. Our real travel experts review every itinerary to ensure logistics are flawless before you travel.'
  }
];

export function WhyAurevia() {
  return (
    <section className="py-32 bg-[#051124] border-t border-white/5">
      <Container>
        <div className="flex flex-col lg:flex-row gap-20">
          <div className="lg:w-1/3">
            <FadeIn>
              <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white leading-tight mb-6">
                Why <br />Aurevia?
              </h2>
              <div className="h-[1px] w-16 bg-primary mb-8" />
              <p className="text-lg text-white/60 leading-relaxed font-light">
                We are building the future of personalized travel. 
                Here is how we are changing the way you explore the world.
              </p>
            </FadeIn>
          </div>

          <div className="lg:w-2/3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-16">
              {REASONS.map((reason, index) => (
                <SlideUp key={reason.title} delay={index * 0.1}>
                  <div className="relative pl-6 border-l border-white/10 hover:border-primary/50 transition-colors">
                    <h3 className="font-heading text-xl font-bold text-white tracking-wide mb-4">
                      {reason.title}
                    </h3>
                    <p className="text-white/60 leading-relaxed font-light">
                      {reason.description}
                    </p>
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
