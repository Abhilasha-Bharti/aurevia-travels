/**
 * Centralized static image configuration.
 * Curated high-resolution editorial travel imagery.
 * Media entities from the API override these when uploaded.
 */

export const STATIC_IMAGES = {
  // Hero Background — Himalayan mountain vista at dawn
  hero: {
    src: 'https://images.unsplash.com/photo-1454496522488-7a8e488e8606?q=80&w=1600&auto=format&fit=crop',
    alt: 'Snow-capped Himalayan mountain landscape glowing at sunrise',
  },

  // Build Your Own Journey Split Image
  customJourney: {
    src: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?q=80&w=1200&auto=format&fit=crop',
    alt: 'Scenic alpine lake framed by mountain peaks and forested slopes',
  },

  // Concierge / Consultation Visual
  concierge: {
    src: 'https://images.unsplash.com/photo-1526772662000-3f88f10405ff?q=80&w=1200&auto=format&fit=crop',
    alt: 'Mountain valley overlook along a curated highland route',
  },

  // Signature Experiences (8 themes)
  experiences: {
    adventure: {
      src: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?q=80&w=900&auto=format&fit=crop',
      alt: 'High-altitude alpine ridge trekking adventure',
    },
    nature: {
      src: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=900&auto=format&fit=crop',
      alt: 'Misty forested mountain valley at golden hour',
    },
    culture: {
      src: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=900&auto=format&fit=crop',
      alt: 'Iconic historic Indian architectural heritage monument at dawn',
    },
    wellness: {
      src: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?q=80&w=900&auto=format&fit=crop',
      alt: 'Serene mindfulness and yoga practice surrounded by nature',
    },
    romance: {
      src: 'https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?q=80&w=900&auto=format&fit=crop',
      alt: 'Tranquil waterside sunset getaway for couples',
    },
    photography: {
      src: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=900&auto=format&fit=crop',
      alt: 'Golden-hour scenic horizon ideal for travel photography',
    },
    spirituality: {
      src: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?q=80&w=900&auto=format&fit=crop',
      alt: 'Tranquil riverside ghats and traditional spiritual architecture',
    },
    wildlife: {
      src: 'https://images.unsplash.com/photo-1549366021-9f761d450615?q=80&w=900&auto=format&fit=crop',
      alt: 'Lush forest sanctuary habitat for wildlife safaris',
    },
  },

  // Travel Styles Editorial Imagery
  travelStyles: {
    himalayan: {
      src: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=900&auto=format&fit=crop',
      alt: 'Dramatic mountain peaks above morning clouds',
    },
    heritage: {
      src: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=900&auto=format&fit=crop',
      alt: 'Iconic historic Indian architectural heritage landmark at dawn',
    },
    retreat: {
      src: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=900&auto=format&fit=crop',
      alt: 'Secluded boutique sanctuary surrounded by lush gardens',
    },
  },

  // Services
  services: {
    stays: {
      src: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=1400&auto=format&fit=crop',
      alt: 'Luxury resort sanctuary overlooking calm waters',
    },
    transport: {
      src: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?q=80&w=1400&auto=format&fit=crop',
      alt: 'Private chauffeured journey along a scenic mountain pass',
    },
    localExperts: {
      src: 'https://images.unsplash.com/photo-1513258496099-48168024aec0?q=80&w=1400&auto=format&fit=crop',
      alt: 'Knowledgeable regional specialist sharing travel insights',
    },
    signatureJourneys: {
      src: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=1400&auto=format&fit=crop',
      alt: 'Exclusive signature travel journey',
    },
  },

  // Travel Inspiration (backward compatibility for unused journal component on disk)
  inspiration: {
    stories: {
      src: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=1400&auto=format&fit=crop',
      alt: 'Travel stories and journals',
    },
    guides: {
      src: 'https://images.unsplash.com/photo-1501504905252-473c47e087f8?q=80&w=1400&auto=format&fit=crop',
      alt: 'Destination travel guides',
    },
  },

  // Fallback for Destinations without uploaded gallery media
  fallbackDestination: {
    src: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1400&auto=format&fit=crop',
    alt: 'Alpine mountain peak rising above sunlit clouds',
  },

  // Final CTA
  finalCta: {
    src: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=2000&auto=format&fit=crop',
    alt: 'Serene mountain lake reflecting golden dawn light',
  },
};
