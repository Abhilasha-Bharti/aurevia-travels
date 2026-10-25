import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';
import { createHotelSchema, updateHotelSchema, hotelQuerySchema, createRoomSchema, roomQuerySchema } from '@aurevia/validation';
import * as hotelController from './hotel.controller.js';

const router = Router();

// Admin Hotel Routes
router.get('/admin', authenticate, authorize(Permission.ACCOMMODATIONS_READ), validate(hotelQuerySchema, 'query'), hotelController.listHotelsAdmin);
router.get('/admin/:id', authenticate, authorize(Permission.ACCOMMODATIONS_READ), hotelController.getHotelById);
router.post('/', authenticate, authorize(Permission.ACCOMMODATIONS_CREATE), validate(createHotelSchema), hotelController.createHotel);
router.patch('/:id', authenticate, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(updateHotelSchema), hotelController.updateHotel);
router.delete('/:id', authenticate, authorize(Permission.ACCOMMODATIONS_DELETE), hotelController.archiveHotel);

// Admin Room Routes (mounted on /hotels/:hotelId/rooms and /rooms)
router.post('/:hotelId/rooms', authenticate, authorize(Permission.ACCOMMODATIONS_CREATE), validate(createRoomSchema), hotelController.createRoom);

// Public Hotel Routes
router.get('/', validate(hotelQuerySchema, 'query'), hotelController.listHotels);
router.get('/:slug', hotelController.getHotelBySlug);
router.get('/:hotelId/rooms', validate(roomQuerySchema, 'query'), hotelController.listRooms);


// ─── HOTEL MEDIA ROUTES ──────────────────────────────────────────────
import { uploadImage } from '../../core/middleware/upload.js';
import { addDestinationMediaSchema, updateDestinationMediaSchema, reorderDestinationMediaSchema } from '@aurevia/validation';

router.get('/:hotelId/media', authenticate, authorize(Permission.ACCOMMODATIONS_READ), hotelController.listHotelMedia);
router.post('/:hotelId/media/upload', authenticate, authorize(Permission.ACCOMMODATIONS_CREATE), uploadImage.single('file'), hotelController.uploadHotelMedia);
router.post('/:hotelId/media', authenticate, authorize(Permission.ACCOMMODATIONS_CREATE), validate(addDestinationMediaSchema), hotelController.addHotelMedia);
router.post('/:hotelId/media/reorder', authenticate, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(reorderDestinationMediaSchema), hotelController.reorderHotelMedia);
router.patch('/:hotelId/media/:mediaId', authenticate, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(updateDestinationMediaSchema), hotelController.updateHotelMedia);
router.delete('/:hotelId/media/:mediaId', authenticate, authorize(Permission.ACCOMMODATIONS_DELETE), hotelController.deleteHotelMedia);

export default router;
