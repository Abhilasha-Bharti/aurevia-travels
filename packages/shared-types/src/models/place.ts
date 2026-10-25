import type { DestinationStatusValue } from './destination.js';

export interface IMediaItem {
  id: string;
  url: string;
  providerId?: string;
  type: string;
  alt: string;
  order: number;
  isPrimary: boolean;
}

export interface IPlace {
  id: string;
  destinationId: string;
  name: string;
  slug: string;
  description?: string;
  type: string;
  media: IMediaItem[];
  location?: {
    latitude: number;
    longitude: number;
  };
  status: DestinationStatusValue;
  createdAt: string;
  updatedAt: string;
}

export type CreatePlaceDTO = Omit<IPlace, 'id' | 'slug' | 'media' | 'createdAt' | 'updatedAt'> & {
  slug?: string;
};

export type UpdatePlaceDTO = Partial<CreatePlaceDTO>;
