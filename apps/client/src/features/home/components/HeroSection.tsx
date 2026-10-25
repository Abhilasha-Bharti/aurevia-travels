import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Container } from '../../../components/ui/Container';
import { Button } from '../../../components/ui/Button';
import { FadeIn } from '../../../components/animation/FadeIn';
import { STATIC_IMAGES } from '../../../config/images';
import { ArrowRight } from 'lucide-react';

export function HeroSection() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-[90vh] w-full flex items-center justify-center overflow-hidden bg-[#051124]">
      {/* Cinematic Background Image with Slow Scale Down */}
      <motion.div 
        className="absolute inset-0 z-0"
        initial={{ scale: 1.05 }}
        animate={{ scale: 1 }}
        transition={{ duration: 10, ease: "easeOut" }}
      >
        <img 
          src={STATIC_IMAGES.hero.src} 
          alt={STATIC_IMAGES.hero.alt}
          className="w-full h-full object-cover"
        />
      </motion.div>

      {/* Cinematic Overlay to ensure text readability without hiding the image completely */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B2345]/40 via-[#0B2345]/10 to-[#0B2345]/80 z-10" />

      <Container className="relative z-20 flex flex-col items-center text-center pt-24 pb-32">
        <FadeIn>
          <span className="font-heading text-sm sm:text-base font-bold tracking-[0.3em] text-[#D4AF37] uppercase mb-6 block drop-shadow-md">
            Aurevia Travels
          </span>
          <h1 className="font-heading text-6xl font-bold tracking-tight text-white sm:text-7xl md:text-8xl max-w-5xl mx-auto leading-[1.1] drop-shadow-xl">
            YOUR JOURNEY.<br />YOUR WAY.
          </h1>
        </FadeIn>
        
        <FadeIn delay={0.2}>
          <p className="mt-8 max-w-2xl text-lg text-white/90 sm:text-xl md:text-2xl leading-relaxed mx-auto font-light drop-shadow-md">
            Tell us where you want to go, your budget and how you like to travel. Aurevia Travels helps shape the journey around you.
          </p>
        </FadeIn>

        <FadeIn delay={0.4}>
          <div className="mt-12 flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center">
            <Button asChild size="lg" className="rounded-none text-base tracking-wide h-14 px-10 bg-[#D4AF37] text-[#0B2345] hover:bg-[#D4AF37]/90 hover:text-[#0B2345] font-semibold shadow-[0_4px_14px_0_rgba(212,175,55,0.2)]">
              <Link to="/build-my-trip">BUILD MY TRIP</Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-none text-base tracking-wide h-14 px-10 border-white/30 text-white hover:bg-white hover:text-[#0B2345] font-semibold backdrop-blur-sm transition-all">
              <Link to="/destinations">
                EXPLORE DESTINATIONS
              </Link>
            </Button>
          </div>
        </FadeIn>

        {/* Cinematic Planning UI Bar */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.8, ease: "easeOut" }}
          className="w-full mt-24 max-w-5xl mx-auto"
        >
          <div className="bg-[#0B2345]/70 backdrop-blur-xl border border-white/10 shadow-2xl p-2 sm:p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2">
              <div className="flex flex-col text-left px-5 py-4 bg-white/5 cursor-default border-l-2 border-[#D4AF37]/50">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]/80 mb-1.5">Destination</span>
                <span className="text-white text-sm font-medium tracking-wide">Where to?</span>
              </div>
              <div className="flex flex-col text-left px-5 py-4 bg-white/5 cursor-default border-l-2 border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50 mb-1.5">Dates</span>
                <span className="text-white text-sm font-medium tracking-wide">When?</span>
              </div>
              <div className="flex flex-col text-left px-5 py-4 bg-white/5 cursor-default border-l-2 border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50 mb-1.5">Travelers</span>
                <span className="text-white text-sm font-medium tracking-wide">Who's going?</span>
              </div>
              <div className="flex flex-col text-left px-5 py-4 bg-white/5 cursor-default border-l-2 border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50 mb-1.5">Budget</span>
                <span className="text-white text-sm font-medium tracking-wide">₹ Range</span>
              </div>
              <div className="flex items-center justify-center">
                <Button 
                  onClick={() => navigate('/build-my-trip')}
                  className="w-full h-full min-h-[4rem] rounded-none bg-[#D4AF37] text-[#0B2345] hover:bg-white hover:text-[#0B2345] font-bold tracking-widest uppercase transition-all"
                >
                  Plan My Trip <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </Container>
    </div>
  );
}
