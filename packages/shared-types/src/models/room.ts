import type { DestinationStatusValue } from './destination.js';
import type { IMediaItem } from './place.js';

export interface IRoom {
  id: string;
  hotelId: string;
  name: string;
  description?: string;
  occupancy?: {
    adults: number;
    children: number;
  };
  bedType?: string;
  amenities: string[];
  media: IMediaItem[];
  status: DestinationStatusValue;
  createdAt: string;
  updatedAt: string;
}

export type CreateRoomDTO = Omit<IRoom, 'id' | 'media' | 'createdAt' | 'updatedAt'>;

export type UpdateRoomDTO = Partial<CreateRoomDTO>;
