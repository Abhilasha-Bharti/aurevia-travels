import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';
import { updateRoomSchema } from '@aurevia/validation';
import * as hotelController from './hotel.controller.js';

const router = Router();

router.get('/admin/:id', authenticate, requireInternalRole, authorize(Permission.ROOMS_READ), hotelController.getRoomByIdAdmin);
router.get('/:id', hotelController.getRoomById);
router.patch('/:id', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_UPDATE), validate(updateRoomSchema), hotelController.updateRoom);
router.delete('/:id', authenticate, requireInternalRole, authorize(Permission.ACCOMMODATIONS_DELETE), hotelController.archiveRoom);

export default router;
