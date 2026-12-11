import Evaluacion from '../models/Evaluacion.js';
import Instructor from '../models/Instructor.js';
import { created, ok } from '../utils/responseHelpers.js';

export const crearEvaluacion = async (req, res, next) => {
  try {
    const {
      instructor,
      curso,
      calificacionTeoria,
      calificacionPractica,
      instructorId,
      tipoEvaluacion,
      respuestasInstructor,
      teorico,
      practico,
      satisfaccionGeneral,
      comentario = '',
    } = req.body;

    const datosEvaluacion = {
      comentario,
      estudianteId: req.usuario.id,
    };

    if (instructorId || tipoEvaluacion || respuestasInstructor) {
      Object.assign(datosEvaluacion, {
        instructorId,
        tipoEvaluacion,
        respuestasInstructor,
        satisfaccionGeneral,
      });
    } else if (teorico || practico || satisfaccionGeneral) {
      Object.assign(datosEvaluacion, { teorico, practico, satisfaccionGeneral });
    } else {
      Object.assign(datosEvaluacion, {
        instructor,
        curso,
        calificacionTeoria,
        calificacionPractica,
      });
    }

    const evaluacion = await Evaluacion.create(datosEvaluacion);

    return created(res, evaluacion, 'Evaluación enviada correctamente');
  } catch (error) {
    return next(error);
  }
};

export const obtenerEvaluaciones = async (req, res, next) => {
  try {
    const evaluaciones = await Evaluacion.find({
      estudianteId: req.usuario.id,
    }).sort({ createdAt: -1 });

    return ok(res, evaluaciones, 'Evaluaciones consultadas correctamente');
  } catch (error) {
    return next(error);
  }
};

export const obtenerEstadisticasEvaluaciones = async (_req, res, next) => {
  try {
    const promedioRespuestas = (bloque) => ({
      $avg: [
        `$${bloque}.p1`,
        `$${bloque}.p2`,
        `$${bloque}.p3`,
        `$${bloque}.p4`,
        `$${bloque}.p5`,
      ],
    });

    const [estadisticas] = await Evaluacion.aggregate([
      {
        $set: {
          claveInstructor: {
            $ifNull: ['$instructorId', { $ifNull: ['$instructor', 'Sin instructor'] }],
          },
          notaTeorica: {
            $switch: {
              branches: [
                {
                  case: { $eq: ['$tipoEvaluacion', 'teorico'] },
                  then: promedioRespuestas('respuestasInstructor'),
                },
                {
                  case: { $ne: [{ $ifNull: ['$teorico', null] }, null] },
                  then: promedioRespuestas('teorico'),
                },
              ],
              default: { $ifNull: ['$calificacionTeoria', null] },
            },
          },
          notaPractica: {
            $switch: {
              branches: [
                {
                  case: { $eq: ['$tipoEvaluacion', 'practico'] },
                  then: promedioRespuestas('respuestasInstructor'),
                },
                {
                  case: { $ne: [{ $ifNull: ['$practico', null] }, null] },
                  then: promedioRespuestas('practico'),
                },
              ],
              default: { $ifNull: ['$calificacionPractica', null] },
            },
          },
        },
      },
      {
        $facet: {
          resumen: [
            {
              $group: {
                _id: null,
                promedioTeorico: { $avg: '$notaTeorica' },
                promedioPractico: { $avg: '$notaPractica' },
                totalEvaluaciones: { $sum: 1 },
              },
            },
            { $project: { _id: 0 } },
          ],
          instructores: [
            { $sort: { createdAt: -1 } },
            {
              $group: {
                _id: '$claveInstructor',
                instructorId: { $first: '$instructorId' },
                nombreInstructor: { $first: '$instructor' },
                fecha: { $max: '$createdAt' },
                promedioTeorico: { $avg: '$notaTeorica' },
                promedioPractico: { $avg: '$notaPractica' },
                cantidadTeoricas: {
                  $sum: { $cond: [{ $ne: ['$notaTeorica', null] }, 1, 0] },
                },
                cantidadPracticas: {
                  $sum: { $cond: [{ $ne: ['$notaPractica', null] }, 1, 0] },
                },
                totalEvaluaciones: { $sum: 1 },
                comentarios: {
                  $push: { fecha: '$createdAt', comentario: '$comentario' },
                },
              },
            },
            {
              $lookup: {
                from: Instructor.collection.name,
                localField: 'instructorId',
                foreignField: '_id',
                as: 'datosInstructor',
              },
            },
            {
              $project: {
                _id: 0,
                instructor: {
                  $cond: [
                    { $gt: [{ $size: '$datosInstructor' }, 0] },
                    {
                      $let: {
                        vars: { datos: { $arrayElemAt: ['$datosInstructor', 0] } },
                        in: { _id: '$$datos._id', nombre: '$$datos.nombre' },
                      },
                    },
                    {
                      _id: '$instructorId',
                      nombre: { $ifNull: ['$nombreInstructor', 'Instructor'] },
                    },
                  ],
                },
                fecha: 1,
                promedioTeorico: 1,
                promedioPractico: 1,
                cantidadTeoricas: 1,
                cantidadPracticas: 1,
                totalEvaluaciones: 1,
                comentariosRecientes: {
                  $slice: [
                    {
                      $filter: {
                        input: '$comentarios',
                        as: 'item',
                        cond: {
                          $and: [
                            { $ne: ['$$item.comentario', null] },
                            { $ne: ['$$item.comentario', ''] },
                          ],
                        },
                      },
                    },
                    5,
                  ],
                },
              },
            },
            { $sort: { 'instructor.nombre': 1 } },
          ],
        },
      },
      {
        $project: {
          resumen: {
            $ifNull: [
              { $arrayElemAt: ['$resumen', 0] },
              { promedioTeorico: null, promedioPractico: null, totalEvaluaciones: 0 },
            ],
          },
          instructores: 1,
        },
      },
    ]).allowDiskUse(true);

    return ok(
      res,
      estadisticas ?? {
        resumen: { promedioTeorico: null, promedioPractico: null, totalEvaluaciones: 0 },
        instructores: [],
      },
      'Estadísticas de evaluaciones consultadas correctamente'
    );
  } catch (error) {
    return next(error);
  }
};
