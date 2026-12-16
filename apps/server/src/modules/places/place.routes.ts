import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';
import { createPlaceSchema, updatePlaceSchema, placeQuerySchema } from '@aurevia/validation';
import * as placeController from './place.controller.js';

const router = Router();

router.get('/admin', authenticate, requireInternalRole, authorize(Permission.PLACES_READ), validate(placeQuerySchema, 'query'), placeController.listPlacesAdmin);
router.get('/admin/:id', authenticate, requireInternalRole, authorize(Permission.PLACES_READ), placeController.getPlaceById);

router.post('/', authenticate, requireInternalRole, authorize(Permission.PLACES_CREATE), validate(createPlaceSchema), placeController.createPlace);
router.patch('/:id', authenticate, requireInternalRole, authorize(Permission.PLACES_UPDATE), validate(updatePlaceSchema), placeController.updatePlace);
router.delete('/:id', authenticate, requireInternalRole, authorize(Permission.PLACES_ARCHIVE), placeController.archivePlace);

router.get('/', validate(placeQuerySchema, 'query'), placeController.listPlaces);
router.get('/:slug', placeController.getPlaceBySlug);


// ─── PLACE MEDIA ROUTES ──────────────────────────────────────────────
import { uploadImage, validateUploadedFiles } from '../../core/middleware/upload.js';
import { addDestinationMediaSchema, updateDestinationMediaSchema, reorderDestinationMediaSchema } from '@aurevia/validation';

router.get('/:placeId/media', authenticate, requireInternalRole, authorize(Permission.PLACES_READ), placeController.listPlaceMedia);
router.post('/:placeId/media/upload', authenticate, requireInternalRole, authorize(Permission.PLACES_CREATE), uploadImage.single('file'), validateUploadedFiles, placeController.uploadPlaceMedia);
router.post('/:placeId/media', authenticate, requireInternalRole, authorize(Permission.PLACES_CREATE), validate(addDestinationMediaSchema), placeController.addPlaceMedia);
router.post('/:placeId/media/reorder', authenticate, requireInternalRole, authorize(Permission.PLACES_UPDATE), validate(reorderDestinationMediaSchema), placeController.reorderPlaceMedia);
router.patch('/:placeId/media/:mediaId', authenticate, requireInternalRole, authorize(Permission.PLACES_UPDATE), validate(updateDestinationMediaSchema), placeController.updatePlaceMedia);
router.delete('/:placeId/media/:mediaId', authenticate, requireInternalRole, authorize(Permission.PLACES_ARCHIVE), placeController.deletePlaceMedia);

export default router;
