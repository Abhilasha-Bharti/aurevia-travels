import { Container } from '../../../components/ui/Container';
import { SlideUp } from '../../../components/animation/SlideUp';
import { STATIC_IMAGES } from '../../../config/images';
import { ArrowRight } from 'lucide-react';

const STORIES = [
  {
    id: 'insp-1',
    category: 'Coming Soon',
    title: 'Travel Stories & Insights',
    description: 'Our team is preparing inspiring travel stories from around the globe.',
    image: STATIC_IMAGES.inspiration.stories,
  },
  {
    id: 'insp-2',
    category: 'Coming Soon',
    title: 'Expert Destination Guides',
    description: 'Comprehensive guides to help you plan your next extraordinary adventure.',
    image: STATIC_IMAGES.inspiration.guides,
  }
];

export function TravelInspiration() {
  return (
    <section className="py-32 bg-background border-t border-white/5">
      <Container>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16">
          <div className="max-w-2xl">
            <span className="text-[#D4AF37] font-bold tracking-[0.3em] uppercase text-xs mb-6 block">Inspiration</span>
            <h2 className="font-heading text-4xl sm:text-5xl font-bold text-white">TRAVEL STORIES & GUIDES</h2>
          </div>
          <button className="hidden md:flex items-center text-[#D4AF37] hover:text-white transition-colors font-bold tracking-[0.2em] uppercase text-xs mt-6 md:mt-0">
            Read The Journal <ArrowRight className="ml-2 w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {STORIES.map((story, idx) => (
            <SlideUp key={story.id} delay={idx * 0.1}>
              <div className="group cursor-pointer">
                <div className="relative h-[400px] w-full overflow-hidden mb-6 bg-[#051124]">
                  <img 
                    src={story.image.src} 
                    alt={story.image.alt}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-[2s] ease-out group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B2345]/80 to-transparent opacity-60" />
                </div>
                
                <div className="pr-8">
                  <span className="text-[#D4AF37] font-bold tracking-[0.2em] uppercase text-[10px] mb-3 block">
                    {story.category}
                  </span>
                  <h3 className="font-heading text-2xl font-bold text-white mb-3 group-hover:text-[#D4AF37] transition-colors">
                    {story.title}
                  </h3>
                  <p className="text-sm font-light text-white/70 leading-relaxed">
                    {story.description}
                  </p>
                </div>
              </div>
            </SlideUp>
          ))}
        </div>

        <div className="mt-12 text-center md:hidden">
          <button className="flex items-center justify-center w-full py-4 border border-white/20 text-white font-bold tracking-widest uppercase text-xs hover:bg-white/5 transition-colors">
            Read The Journal
          </button>
        </div>
      </Container>
    </section>
  );
}
