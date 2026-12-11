import Instructor from '../models/Instructor.js';
import { created, notFound, ok } from '../utils/responseHelpers.js';

export const crearInstructor = async (req, res, next) => {
  try {
    const { nombre, cedula, ensenanza } = req.body;
    const instructor = await Instructor.create({ nombre, cedula, ensenanza });
    return created(res, instructor, 'Instructor registrado correctamente');
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Ya existe un instructor registrado con esa cédula.',
      });
    }
    return next(error);
  }
};

export const obtenerInstructores = async (_req, res, next) => {
  try {
    const instructores = await Instructor.find()
      .select('_id nombre ensenanza')
      .sort({ nombre: 1 })
      .lean();
    return ok(res, instructores, 'Instructores consultados correctamente');
  } catch (error) {
    return next(error);
  }
};

export const actualizarInstructor = async (req, res, next) => {
  try {
    const instructor = await Instructor.findById(req.params.id);
    if (!instructor) return notFound(res, 'Instructor no encontrado');

    const { nombre, cedula, ensenanza } = req.body;
    Object.assign(instructor, { nombre, cedula, ensenanza });
    await instructor.save();

    return ok(res, instructor, 'Instructor actualizado correctamente');
  } catch (error) {
    return next(error);
  }
};

export const eliminarInstructor = async (req, res, next) => {
  try {
    const instructor = await Instructor.findByIdAndDelete(req.params.id);
    if (!instructor) return notFound(res, 'Instructor no encontrado');

    return ok(res, null, 'Instructor eliminado correctamente');
  } catch (error) {
    return next(error);
  }
};
