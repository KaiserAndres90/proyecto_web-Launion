import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFind = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../src/models/Instructor.js', () => ({
  default: {
    find: mockFind,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));

const {
  actualizarInstructor,
  crearInstructor,
  eliminarInstructor,
  obtenerInstructores,
} = await import('../src/controllers/instructorController.js');

const crearResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

const instructorDatos = {
  nombre: 'Carlos Pérez',
  cedula: '123456789',
  ensenanza: 'carro',
};

describe('instructorController', () => {
  beforeEach(() => {
    mockFind.mockReset();
    mockCreate.mockReset();
    mockFindById.mockReset();
    mockFindByIdAndDelete.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('crea y devuelve un instructor', async () => {
    const instructor = { _id: 'instructor-1', ...instructorDatos };
    mockCreate.mockResolvedValue(instructor);
    const res = crearResponse();

    await crearInstructor({ body: instructorDatos }, res, jest.fn());

    expect(mockCreate).toHaveBeenCalledWith(instructorDatos);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: instructor })
    );
  });

  it('responde conflicto si la cédula ya está registrada', async () => {
    mockCreate.mockRejectedValue(Object.assign(new Error('Duplicate'), { code: 11000 }));
    const res = crearResponse();
    const next = jest.fn();

    await crearInstructor({ body: instructorDatos }, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Ya existe un instructor registrado con esa cédula.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('reenvía los errores inesperados al middleware', async () => {
    const error = new Error('Database unavailable');
    mockCreate.mockRejectedValue(error);
    const next = jest.fn();

    await crearInstructor({ body: instructorDatos }, crearResponse(), next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it('lista instructores ordenados por nombre', async () => {
    const instructores = [{
      _id: 'instructor-1',
      nombre: instructorDatos.nombre,
      ensenanza: instructorDatos.ensenanza,
    }];
    const lean = jest.fn().mockResolvedValue(instructores);
    const sort = jest.fn().mockReturnValue({ lean });
    const select = jest.fn().mockReturnValue({ sort });
    mockFind.mockReturnValue({ select });
    const res = crearResponse();

    await obtenerInstructores({}, res, jest.fn());

    expect(mockFind).toHaveBeenCalledWith();
    expect(select).toHaveBeenCalledWith('_id nombre ensenanza');
    expect(sort).toHaveBeenCalledWith({ nombre: 1 });
    expect(lean).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: instructores })
    );
  });

  it('reenvía errores al consultar instructores', async () => {
    const error = new Error('Query failed');
    mockFind.mockImplementation(() => {
      throw error;
    });
    const next = jest.fn();

    await obtenerInstructores({}, crearResponse(), next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it('actualiza un instructor existente', async () => {
    const instructor = {
      _id: 'instructor-1',
      nombre: 'Nombre anterior',
      cedula: '123',
      ensenanza: 'moto',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(instructor);
    const res = crearResponse();
    const datosActualizados = { ...instructorDatos, nombre: 'Carlos actualizado' };

    await actualizarInstructor(
      { params: { id: 'instructor-1' }, body: datosActualizados },
      res,
      jest.fn()
    );

    expect(instructor.nombre).toBe('Carlos actualizado');
    expect(instructor.save).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: instructor })
    );
  });

  it('responde 404 al actualizar un instructor inexistente', async () => {
    mockFindById.mockResolvedValue(null);
    const res = crearResponse();

    await actualizarInstructor(
      { params: { id: 'missing' }, body: instructorDatos },
      res,
      jest.fn()
    );

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Instructor no encontrado',
    });
  });

  it('reenvía errores al actualizar un instructor', async () => {
    const error = new Error('Save failed');
    mockFindById.mockRejectedValue(error);
    const next = jest.fn();

    await actualizarInstructor(
      { params: { id: 'instructor-1' }, body: instructorDatos },
      crearResponse(),
      next
    );

    expect(next).toHaveBeenCalledWith(error);
  });

  it('elimina un instructor existente', async () => {
    const instructor = { _id: 'instructor-1', ...instructorDatos };
    mockFindByIdAndDelete.mockResolvedValue(instructor);
    const res = crearResponse();

    await eliminarInstructor({ params: { id: 'instructor-1' } }, res, jest.fn());

    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('instructor-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: null })
    );
  });

  it('responde 404 al eliminar un instructor inexistente', async () => {
    mockFindByIdAndDelete.mockResolvedValue(null);
    const res = crearResponse();

    await eliminarInstructor({ params: { id: 'missing' } }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Instructor no encontrado',
    });
  });

  it('reenvía errores al eliminar un instructor', async () => {
    const error = new Error('Delete failed');
    mockFindByIdAndDelete.mockRejectedValue(error);
    const next = jest.fn();

    await eliminarInstructor({ params: { id: 'instructor-1' } }, crearResponse(), next);

    expect(next).toHaveBeenCalledWith(error);
  });
});
