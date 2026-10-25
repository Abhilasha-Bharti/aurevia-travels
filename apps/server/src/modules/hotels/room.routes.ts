import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';
import { updateRoomSchema } from '@aurevia/validation';
import * as hotelController from './hotel.controller.js';

const router = Router();

router.get('/:id', hotelController.getRoomById);
router.patch('/:id', authenticate, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(updateRoomSchema), hotelController.updateRoom);
router.delete('/:id', authenticate, authorize(Permission.ACCOMMODATIONS_DELETE), hotelController.archiveRoom);

export default router;
