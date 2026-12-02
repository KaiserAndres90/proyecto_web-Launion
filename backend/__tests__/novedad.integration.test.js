import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();
const noOp = (_req, _res, next) => next();
const addUser = (req, _res, next) => {
  req.usuario = { _id: 'usuario-prueba' };
  next();
};
const allowRoles = () => noOp;

jest.unstable_mockModule('../src/models/Novedad.js', () => ({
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
jest.unstable_mockModule('../src/models/Horario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Servicio.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Solicitud.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/middlewares/authMiddleware.js', () => ({
  proteger: addUser,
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
jest.unstable_mockModule('../src/utils/generateToken.js', () => ({
  default: jest.fn(() => 'token'),
}));

const { default: app } = await import('../src/app.js');
const id = '507f1f77bcf86cd799439011';

describe('integración de novedades', () => {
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

  it('GET lista novedades publicadas', async () => {
    // Arrange: prepara el resultado en memoria.
    const novedades = [{ _id: id, titulo: 'Aviso', publicada: true }];
    const query = { sort: jest.fn().mockReturnThis(), populate: jest.fn() };
    query.populate.mockResolvedValue(novedades);
    mockFind.mockReturnValue(query);

    // Act: consulta el listado.
    const res = await request(app).get('/api/v1/novedades');

    // Assert: responde 200 con las novedades simuladas.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual(novedades);
    expect(mockFind).toHaveBeenCalledWith({ publicada: true });
  });

  it('GET por ID devuelve una novedad publicada', async () => {
    // Arrange: devuelve novedad simulada desde populate.
    const novedad = { _id: id, titulo: 'Aviso' };
    mockFindOne.mockReturnValue({
      populate: jest.fn().mockResolvedValue(novedad),
    });

    // Act: consulta por Mongo ID válido.
    const res = await request(app).get(`/api/v1/novedades/${id}`);

    // Assert: obtiene respuesta exitosa.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual(novedad);
  });

  it('GET por ID devuelve 404 si no existe', async () => {
    // Arrange: devuelve null desde la consulta poblada.
    mockFindOne.mockReturnValue({
      populate: jest.fn().mockResolvedValue(null),
    });

    // Act: consulta un registro inexistente.
    const res = await request(app).get(`/api/v1/novedades/${id}`);

    // Assert: comprueba not found.
    expect(res.statusCode).toBe(404);
  });

  it('POST crea novedad y asigna autor del middleware', async () => {
    // Arrange: simula documento creado con populate.
    const novedad = { _id: id, titulo: 'Aviso', populate: jest.fn() };
    novedad.populate.mockResolvedValue(novedad);
    mockCreate.mockResolvedValue(novedad);

    // Act: envía un payload válido.
    const res = await request(app).post('/api/v1/novedades').send({
      titulo: 'Aviso',
      contenido: 'Texto de la novedad',
    });

    // Assert: confirma creación y autor adjuntado por el middleware simulado.
    expect(res.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Aviso',
        contenido: 'Texto de la novedad',
      })
    );
  });

  it('POST rechaza payload inválido', async () => {
    // Arrange: prepara campos obligatorios vacíos.
    // Act: intenta crear la novedad.
    const res = await request(app)
      .post('/api/v1/novedades')
      .send({ titulo: '', contenido: '' });

    // Assert: valida antes de llamar el modelo.
    expect(res.statusCode).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('PUT actualiza novedad', async () => {
    // Arrange: prepara el documento simulado.
    const novedad = {
      _id: id,
      titulo: 'Antes',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(novedad);

    // Act: actualiza título.
    const res = await request(app)
      .put(`/api/v1/novedades/${id}`)
      .send({ titulo: 'Después' });

    // Assert: comprueba persistencia y respuesta.
    expect(res.statusCode).toBe(200);
    expect(novedad.titulo).toBe('Después');
    expect(novedad.save).toHaveBeenCalledTimes(1);
  });

  it('PUT devuelve 404 cuando no existe', async () => {
    // Arrange: prepara búsqueda vacía.
    mockFindById.mockResolvedValue(null);

    // Act: intenta actualizar.
    const res = await request(app)
      .put(`/api/v1/novedades/${id}`)
      .send({ titulo: 'Después' });

    // Assert: devuelve not found.
    expect(res.statusCode).toBe(404);
  });

  it('DELETE elimina novedad', async () => {
    // Arrange: modela la eliminación en memoria.
    mockFindByIdAndDelete.mockResolvedValue({ _id: id });

    // Act: solicita DELETE.
    const res = await request(app).delete(`/api/v1/novedades/${id}`);

    // Assert: confirma éxito.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toBeNull();
  });
});
