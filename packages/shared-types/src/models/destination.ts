// ─── Geographic Hierarchy Types ─────────────────────────────
// Country → Region → Destination → Place
// Global-ready: no hard-coding of specific locations.
// Adding new destinations requires only data — no code changes.
// ─────────────────────────────────────────────────────────────

export interface ICountry {
  id: string;
  name: string;
  code: string; // ISO 3166-1 alpha-2
  slug: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IRegion {
  id: string;
  name: string;
  slug: string;
  country: string; // Country ID reference
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IDestination {
  id: string;
  name: string;
  slug: string;
  region: string; // Region ID reference
  description?: string;
  shortDescription?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  images?: string[];
  coverImage?: string;
  isActive: boolean;
  isFeatured: boolean;
  bestTimeToVisit?: string[];
  altitude?: number;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface IPlace {
  id: string;
  name: string;
  slug: string;
  destination: string; // Destination ID reference
  description?: string;
  type: PlaceTypeValue;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  images?: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const PlaceType = {
  ATTRACTION: 'attraction',
  TEMPLE: 'temple',
  LAKE: 'lake',
  GARDEN: 'garden',
  MONUMENT: 'monument',
  MARKET: 'market',
  VIEWPOINT: 'viewpoint',
  PARK: 'park',
  MUSEUM: 'museum',
  OTHER: 'other',
} as const;

export type PlaceTypeValue = (typeof PlaceType)[keyof typeof PlaceType];
