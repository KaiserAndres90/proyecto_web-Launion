import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();
const noOp = (_req, _res, next) => next();
const allowRoles = () => noOp;

jest.unstable_mockModule('../src/models/Servicio.js', () => ({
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
jest.unstable_mockModule('../src/models/Novedad.js', () => ({ default: {} }));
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
jest.unstable_mockModule('../src/utils/generateToken.js', () => ({
  default: jest.fn(() => 'token'),
}));

const { default: app } = await import('../src/app.js');
const id = '507f1f77bcf86cd799439011';
const validPayload = {
  nombre: 'Servicio',
  descripcion: 'Descripción',
  precio: 100,
};

describe('integración de servicios', () => {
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

  it('GET lista servicios activos', async () => {
    // Arrange: configura la lista simulada.
    const servicios = [{ _id: id, nombre: 'Servicio' }];
    const sort = jest.fn().mockResolvedValue(servicios);
    mockFind.mockReturnValue({ sort });

    // Act: consulta servicios.
    const res = await request(app).get('/api/v1/servicios');

    // Assert: valida datos y ordenamiento.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual(servicios);
    expect(mockFind).toHaveBeenCalledWith({ activo: true });
    expect(sort).toHaveBeenCalledWith({ nombre: 1 });
  });

  it('GET por ID devuelve el servicio', async () => {
    // Arrange: simula el servicio solicitado.
    const servicio = { _id: id, nombre: 'Servicio' };
    mockFindOne.mockResolvedValue(servicio);

    // Act: consulta por ID.
    const res = await request(app).get(`/api/v1/servicios/${id}`);

    // Assert: devuelve 200 y resultado.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual(servicio);
  });

  it('GET devuelve 404 si el servicio no existe', async () => {
    // Arrange: el modelo no encuentra el ID.
    mockFindOne.mockResolvedValue(null);

    // Act: consulta un ID válido pero inexistente.
    const res = await request(app).get(`/api/v1/servicios/${id}`);

    // Assert: responde not found.
    expect(res.statusCode).toBe(404);
  });

  it('POST crea servicio válido', async () => {
    // Arrange: simula el servicio almacenado.
    const servicio = { _id: id, ...validPayload };
    mockCreate.mockResolvedValue(servicio);

    // Act: crea con un payload válido.
    const res = await request(app)
      .post('/api/v1/servicios')
      .send(validPayload);

    // Assert: responde 201 y delega al mock.
    expect(res.statusCode).toBe(201);
    expect(res.body.data).toEqual(servicio);
    expect(mockCreate).toHaveBeenCalledWith(validPayload);
  });

  it('POST rechaza precio negativo', async () => {
    // Arrange: prepara una entrada inválida.
    // Act: intenta crear con precio negativo.
    const res = await request(app)
      .post('/api/v1/servicios')
      .send({ ...validPayload, precio: -1 });

    // Assert: devuelve error de validación sin persistencia.
    expect(res.statusCode).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('PUT actualiza un servicio', async () => {
    // Arrange: prepara documento existente.
    const servicio = {
      _id: id,
      nombre: 'Antes',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(servicio);

    // Act: modifica el nombre.
    const res = await request(app)
      .put(`/api/v1/servicios/${id}`)
      .send({ nombre: 'Después' });

    // Assert: verifica resultado y guardado.
    expect(res.statusCode).toBe(200);
    expect(servicio.nombre).toBe('Después');
    expect(servicio.save).toHaveBeenCalledTimes(1);
  });

  it('PUT devuelve 404 para un servicio inexistente', async () => {
    // Arrange: prepara resultado vacío.
    mockFindById.mockResolvedValue(null);

    // Act: intenta actualizar.
    const res = await request(app)
      .put(`/api/v1/servicios/${id}`)
      .send({ nombre: 'Después' });

    // Assert: comprueba status not found.
    expect(res.statusCode).toBe(404);
  });

  it('DELETE elimina el servicio', async () => {
    // Arrange: simula eliminación.
    mockFindByIdAndDelete.mockResolvedValue({ _id: id });

    // Act: llama DELETE.
    const res = await request(app).delete(`/api/v1/servicios/${id}`);

    // Assert: comprueba respuesta exitosa.
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toBeNull();
  });
});
