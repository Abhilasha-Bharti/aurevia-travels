import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';
import { createHotelSchema, updateHotelSchema, hotelQuerySchema, createRoomSchema, roomQuerySchema } from '@aurevia/validation';
import * as hotelController from './hotel.controller.js';

const router = Router();

// Admin Hotel Routes
router.get('/admin', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_READ), validate(hotelQuerySchema, 'query'), hotelController.listHotelsAdmin);
router.get('/admin/:id', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_READ), hotelController.getHotelById);
router.get('/admin/:hotelId/rooms', authenticate, requireInternalRole, authorize(Permission.ROOMS_READ), validate(roomQuerySchema, 'query'), hotelController.listRoomsAdmin);
router.post('/', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_CREATE), validate(createHotelSchema), hotelController.createHotel);
router.patch('/:id', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(updateHotelSchema), hotelController.updateHotel);
router.delete('/:id', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_DELETE), hotelController.archiveHotel);

// Admin Room Routes (mounted on /hotels/:hotelId/rooms and /rooms)
router.post('/:hotelId/rooms', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_CREATE), validate(createRoomSchema), hotelController.createRoom);

// Public Hotel Routes
router.get('/', validate(hotelQuerySchema, 'query'), hotelController.listHotels);
router.get('/:slug', hotelController.getHotelBySlug);
router.get('/:hotelId/rooms', validate(roomQuerySchema, 'query'), hotelController.listRooms);


// ─── HOTEL MEDIA ROUTES ──────────────────────────────────────────────
import { uploadImage, validateUploadedFiles } from '../../core/middleware/upload.js';
import { addDestinationMediaSchema, updateDestinationMediaSchema, reorderDestinationMediaSchema } from '@aurevia/validation';

router.get('/:hotelId/media', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_READ), hotelController.listHotelMedia);
router.post('/:hotelId/media/upload', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_CREATE), uploadImage.single('file'), validateUploadedFiles, hotelController.uploadHotelMedia);
router.post('/:hotelId/media', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_CREATE), validate(addDestinationMediaSchema), hotelController.addHotelMedia);
router.post('/:hotelId/media/reorder', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(reorderDestinationMediaSchema), hotelController.reorderHotelMedia);
router.patch('/:hotelId/media/:mediaId', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(updateDestinationMediaSchema), hotelController.updateHotelMedia);
router.delete('/:hotelId/media/:mediaId', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_DELETE), hotelController.deleteHotelMedia);

export default router;
