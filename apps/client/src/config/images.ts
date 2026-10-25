/**
 * Centralized static image configuration.
 * Using high-quality Unsplash placeholders for Phase 3 UI development.
 * Designed to be easily swapped with an API/CDN backend in the future.
 */

export const STATIC_IMAGES = {
  // Hero Background
  hero: {
    src: 'https://images.unsplash.com/photo-1454496522488-7a8e488e8606?q=80&w=2952&auto=format&fit=crop',
    alt: 'Traveler overlooking a vast mountain landscape at sunrise',
  },

  // Signature Experiences
  experiences: {
    adventure: {
      src: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?q=80&w=2803&auto=format&fit=crop',
      alt: 'Mountain trekking adventure',
    },
    wellness: {
      src: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?q=80&w=2720&auto=format&fit=crop',
      alt: 'Peaceful yoga retreat in nature',
    },
    culture: {
      src: 'https://images.unsplash.com/photo-1590396472091-88c9bb759cfa?q=80&w=2787&auto=format&fit=crop',
      alt: 'Local cultural festival and architecture',
    },
    romance: {
      src: 'https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?q=80&w=2940&auto=format&fit=crop',
      alt: 'Romantic couple watching a sunset over the ocean',
    },
    photography: {
      src: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=2946&auto=format&fit=crop',
      alt: 'Traveler taking photos of a scenic landscape',
    },
  },

  // Services
  services: {
    stays: {
      src: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=2940&auto=format&fit=crop',
      alt: 'Luxury resort stay',
    },
    transport: {
      src: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?q=80&w=2940&auto=format&fit=crop',
      alt: 'Premium travel transport on a scenic road',
    },
    localExperts: {
      src: 'https://images.unsplash.com/photo-1513258496099-48168024aec0?q=80&w=2940&auto=format&fit=crop',
      alt: 'Local expert guiding travelers',
    },
    signatureJourneys: {
      src: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=2787&auto=format&fit=crop',
      alt: 'Exclusive signature travel journey',
    },
  },

  // Fallback for Destinations without an image
  fallbackDestination: {
    src: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2940&auto=format&fit=crop',
    alt: 'Beautiful mountainous destination',
  },

  // Travel Inspiration
  inspiration: {
    stories: {
      src: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2842&auto=format&fit=crop',
      alt: 'Travel stories and journals',
    },
    guides: {
      src: 'https://images.unsplash.com/photo-1501504905252-473c47e087f8?q=80&w=2874&auto=format&fit=crop',
      alt: 'Destination travel guides',
    },
  },

  // Final CTA
  finalCta: {
    src: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=2940&auto=format&fit=crop',
    alt: 'Endless travel possibilities',
  },
};
