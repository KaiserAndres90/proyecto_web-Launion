import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();
const noOp = (_req, _res, next) => next();
const allowRoles = () => noOp;

jest.unstable_mockModule('../src/models/Horario.js', () => ({
  default: {
    find: mockFind,
    findOne: mockFindOne,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));
jest.unstable_mockModule('../src/models/usuario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/curso.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Novedad.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Servicio.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Solicitud.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/middlewares/authMiddleware.js', () => ({
  proteger: noOp,
}));
jest.unstable_mockModule('../src/middlewares/roleMiddleware.js', () => ({
  autorizarRoles: allowRoles,
  checkRole: allowRoles,
}));
jest.unstable_mockModule('../src/middlewares/multer.js', () => ({
  default: {},
  subirDocumento: noOp,
  subirDocumentos: noOp,
  subirImagenCurso: noOp,
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: jest.fn() },
}));

const { default: app } = await import('../src/app.js');
const validId = '507f1f77bcf86cd799439011';
const validHorario = {
  tipo: 'teoria',
  dias: ['lunes'],
  horaInicio: '08:00',
  horaFin: '10:00',
  cupoMaximo: 10,
};

describe('integración de horarios', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockFind.mockReset();
    mockFindOne.mockReset();
    mockCreate.mockReset();
    mockFindById.mockReset();
    mockFindByIdAndDelete.mockReset();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => consoleErrorSpy.mockRestore());

  it('GET lista horarios', async () => {
    // Arrange: configura la consulta y sus relaciones simuladas.
    const horarios = [{ _id: validId, tipo: 'teoria' }];
    const query = {
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn(),
    };
    query.populate.mockReturnValueOnce(query).mockResolvedValueOnce(horarios);
    mockFind.mockReturnValue(query);

    // Act: consulta el endpoint público de listado.
    const res = await request(app).get('/api/v1/horarios');

    // Assert: verifica el status y datos del modelo mockeado.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual(horarios);
    expect(query.sort).toHaveBeenCalledWith({ dias: 1, horaInicio: 1 });
  });

  it('GET por ID valida y devuelve el horario', async () => {
    // Arrange: modela populate encadenado con un horario existente.
    const horario = { _id: validId, tipo: 'teoria' };
    const query = { populate: jest.fn() };
    query.populate.mockReturnValueOnce(query).mockResolvedValueOnce(horario);
    mockFindOne.mockReturnValue(query);

    // Act: consulta por un ObjectId válido.
    const res = await request(app).get(`/api/v1/horarios/${validId}`);

    // Assert: devuelve el resultado consultado.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual(horario);
  });

  it('GET por ID devuelve 400 si el identificador es inválido', async () => {
    // Arrange: provee un identificador que no es MongoId.
    // Act: consulta la ruta.
    const res = await request(app).get('/api/v1/horarios/no-es-id');

    // Assert: validación corta la solicitud antes de tocar el modelo.
    expect(res.statusCode).toBe(400);
    expect(mockFindOne).not.toHaveBeenCalled();
  });

  it('POST crea horario válido', async () => {
    // Arrange: simula el documento guardado y su populate.
    const horario = { _id: validId, ...validHorario, populate: jest.fn() };
    horario.populate.mockResolvedValue(horario);
    mockCreate.mockResolvedValue(horario);

    // Act: envía un cuerpo válido.
    const res = await request(app)
      .post('/api/v1/horarios')
      .send(validHorario);

    // Assert: crea y responde 201.
    expect(res.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(validHorario);
  });

  it('POST devuelve 400 por datos inválidos', async () => {
    // Arrange: usa horas inválidas y sin días.
    // Act: envía el cuerpo incorrecto.
    const res = await request(app).post('/api/v1/horarios').send({
      ...validHorario,
      dias: [],
      horaInicio: '25:90',
    });

    // Assert: valida la solicitud sin llamar al modelo.
    expect(res.statusCode).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('PUT actualiza horario válido', async () => {
    // Arrange: configura documento persistente en memoria.
    const horario = {
      _id: validId,
      tipo: 'teoria',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(horario);

    // Act: actualiza tipo mediante HTTP.
    const res = await request(app)
      .put(`/api/v1/horarios/${validId}`)
      .send({ tipo: 'practica' });

    // Assert: verifica persistencia simulada.
    expect(res.statusCode).toBe(200);
    expect(horario.tipo).toBe('practica');
    expect(horario.save).toHaveBeenCalledTimes(1);
  });

  it('PUT responde 404 cuando el horario no existe', async () => {
    // Arrange: indica que el modelo no encuentra el ID.
    mockFindById.mockResolvedValue(null);

    // Act: intenta actualizar el recurso.
    const res = await request(app)
      .put(`/api/v1/horarios/${validId}`)
      .send({ tipo: 'practica' });

    // Assert: devuelve not found.
    expect(res.statusCode).toBe(404);
    expect(res.body.message).toBe('Horario no encontrado');
  });

  it('DELETE elimina el horario', async () => {
    // Arrange: simula que el modelo eliminó el horario.
    mockFindByIdAndDelete.mockResolvedValue({ _id: validId });

    // Act: elimina por HTTP.
    const res = await request(app).delete(`/api/v1/horarios/${validId}`);

    // Assert: responde éxito.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toBeNull();
  });
});
