import { Router } from 'express';
import { body } from 'express-validator';
import {
  crearEvaluacion,
  obtenerEstadisticasEvaluaciones,
  obtenerEvaluaciones,
} from '../controllers/evaluacionController.js';
import { proteger } from '../middlewares/authMiddleware.js';
import { autorizarRoles } from '../middlewares/roleMiddleware.js';
import validateRequest from '../middlewares/validateRequest.js';

const router = Router();
const soloEstudiante = [proteger, autorizarRoles('estudiante')];
const soloAdministrador = [proteger, autorizarRoles('admin')];

const bloquesEvaluacion = ['teorico', 'practico', 'satisfaccionGeneral'];
const preguntasEvaluacion = ['p1', 'p2', 'p3', 'p4', 'p5'];
const usaEvaluacionEstructurada = (req) =>
  ['teorico', 'practico'].some((bloque) => Object.hasOwn(req.body ?? {}, bloque));
const usaEvaluacionPorInstructor = (req) =>
  ['instructorId', 'tipoEvaluacion', 'respuestasInstructor'].some((campo) =>
    Object.hasOwn(req.body ?? {}, campo)
  );

const validarEvaluacionAnterior = [
  body('instructor')
    .if((_, { req }) => !usaEvaluacionEstructurada(req) && !usaEvaluacionPorInstructor(req))
    .isString()
    .trim()
    .notEmpty()
    .withMessage('El instructor es obligatorio')
    .isLength({ max: 150 })
    .withMessage('El instructor no puede superar 150 caracteres'),
  body('curso')
    .if((_, { req }) => !usaEvaluacionEstructurada(req) && !usaEvaluacionPorInstructor(req))
    .isString()
    .trim()
    .notEmpty()
    .withMessage('El curso es obligatorio')
    .isLength({ max: 150 })
    .withMessage('El curso no puede superar 150 caracteres'),
  body('calificacionTeoria')
    .if((_, { req }) => !usaEvaluacionEstructurada(req) && !usaEvaluacionPorInstructor(req))
    .isInt({ min: 1, max: 5 })
    .withMessage('La calificación teórica debe ser un entero entre 1 y 5')
    .toInt(),
  body('calificacionPractica')
    .if((_, { req }) => !usaEvaluacionEstructurada(req) && !usaEvaluacionPorInstructor(req))
    .isInt({ min: 1, max: 5 })
    .withMessage('La calificación práctica debe ser un entero entre 1 y 5')
    .toInt(),
];

const validarEvaluacionEstructurada = bloquesEvaluacion.flatMap((bloque) => [
  body(bloque)
    .if((_, { req }) => usaEvaluacionEstructurada(req))
    .isObject()
    .withMessage(`El bloque ${bloque} es obligatorio`),
  ...preguntasEvaluacion.map((pregunta) =>
    body(`${bloque}.${pregunta}`)
      .if((_, { req }) => usaEvaluacionEstructurada(req))
      .isInt({ min: 1, max: 5 })
      .withMessage(`La respuesta ${bloque}.${pregunta} debe ser un entero entre 1 y 5`)
      .toInt()
  ),
]);

const validarEvaluacionPorInstructor = [
  body('instructorId')
    .if((_, { req }) => usaEvaluacionPorInstructor(req))
    .isMongoId()
    .withMessage('El ID del instructor no es válido'),
  body('tipoEvaluacion')
    .if((_, { req }) => usaEvaluacionPorInstructor(req))
    .isIn(['teorico', 'practico'])
    .withMessage('El tipo de evaluación debe ser teorico o practico'),
  ...['respuestasInstructor', 'satisfaccionGeneral'].flatMap((bloque) => [
    body(bloque)
      .if((_, { req }) => usaEvaluacionPorInstructor(req))
      .isObject()
      .withMessage(`El bloque ${bloque} es obligatorio`),
    ...preguntasEvaluacion.map((pregunta) =>
      body(`${bloque}.${pregunta}`)
        .if((_, { req }) => usaEvaluacionPorInstructor(req))
        .isInt({ min: 1, max: 5 })
        .withMessage(`La respuesta ${bloque}.${pregunta} debe ser un entero entre 1 y 5`)
        .toInt()
    ),
  ]),
];

const validarEvaluacion = [
  ...validarEvaluacionAnterior,
  ...validarEvaluacionEstructurada,
  ...validarEvaluacionPorInstructor,
  body('comentario')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('El comentario no puede superar 1000 caracteres'),
];

router.get('/estadisticas', soloAdministrador, obtenerEstadisticasEvaluaciones);
router.get('/', soloEstudiante, obtenerEvaluaciones);
router.post('/', soloEstudiante, validarEvaluacion, validateRequest, crearEvaluacion);

export default router;
