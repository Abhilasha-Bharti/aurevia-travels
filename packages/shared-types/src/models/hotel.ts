import type { DestinationStatusValue } from './destination.js';
import type { IMediaItem } from './place.js';

export interface IHotel {
  id: string;
  destinationId: string;
  placeId?: string;
  name: string;
  slug: string;
  description?: string;
  category?: number;
  address?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  amenities: string[];
  media: IMediaItem[];
  status: DestinationStatusValue;
  createdAt: string;
  updatedAt: string;
}

export type CreateHotelDTO = Omit<IHotel, 'id' | 'slug' | 'media' | 'createdAt' | 'updatedAt'> & {
  slug?: string;
};

export type UpdateHotelDTO = Partial<CreateHotelDTO>;
