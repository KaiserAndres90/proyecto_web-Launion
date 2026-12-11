import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  actualizarInstructor,
  crearInstructor,
  eliminarInstructor,
  obtenerInstructores,
} from '../controllers/instructorController.js';
import { proteger } from '../middlewares/authMiddleware.js';
import { autorizarRoles } from '../middlewares/roleMiddleware.js';
import validateRequest from '../middlewares/validateRequest.js';

const router = Router();
const administrar = [proteger, autorizarRoles('admin')];
const idValido = param('id').isMongoId().withMessage('El ID del instructor no es válido');
const camposInstructor = [
  body('nombre')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('El nombre es obligatorio')
    .isLength({ max: 150 })
    .withMessage('El nombre no puede superar 150 caracteres'),
  body('cedula')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('La cédula es obligatoria')
    .isLength({ max: 30 })
    .withMessage('La cédula no puede superar 30 caracteres'),
  body('ensenanza')
    .isIn(['carro', 'moto'])
    .withMessage('La enseñanza debe ser carro o moto'),
];

router.get('/', obtenerInstructores);
router.post('/', administrar, camposInstructor, validateRequest, crearInstructor);
router.put(
  '/:id',
  administrar,
  idValido,
  camposInstructor,
  validateRequest,
  actualizarInstructor
);
router.delete('/:id', administrar, idValido, validateRequest, eliminarInstructor);

export default router;
