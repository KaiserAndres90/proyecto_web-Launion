import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../src/models/curso.js', () => ({
  default: {
    find: mockFind,
    findOne: mockFindOne,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));
jest.unstable_mockModule('../src/models/usuario.js', () => ({
  default: {},
}));
jest.unstable_mockModule('../src/models/Horario.js', () => ({
  default: {},
}));
jest.unstable_mockModule('../src/models/Novedad.js', () => ({
  default: {},
}));
jest.unstable_mockModule('../src/models/Servicio.js', () => ({
  default: {},
}));
jest.unstable_mockModule('../src/models/Solicitud.js', () => ({
  default: {},
}));
jest.unstable_mockModule('../src/middlewares/authMiddleware.js', () => ({
  proteger: (_req, _res, next) => next(),
}));
const bypassRoles = () => (_req, _res, next) => next();
jest.unstable_mockModule('../src/middlewares/roleMiddleware.js', () => ({
  autorizarRoles: bypassRoles,
  checkRole: bypassRoles,
}));
const bypassUpload = (_req, _res, next) => next();
jest.unstable_mockModule('../src/middlewares/multer.js', () => ({
  default: {},
  subirDocumento: bypassUpload,
  subirDocumentos: bypassUpload,
  subirImagenCurso: bypassUpload,
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: jest.fn() },
}));

const { default: app } = await import('../src/app.js');

describe('integración de cursos', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockFind.mockReset();
    mockFindOne.mockReset();
    mockCreate.mockReset();
    mockFindById.mockReset();
    mockFindByIdAndDelete.mockReset();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('GET /api/v1/cursos lista cursos', async () => {
    // Arrange: configura el resultado de la consulta simulada.
    const cursos = [{ _id: 'curso-1', nombre: 'Carro', activo: true }];
    const sort = jest.fn().mockResolvedValue(cursos);
    mockFind.mockReturnValue({ sort });

    // Act: realiza la petición HTTP de listado.
    const response = await request(app).get('/api/v1/cursos');

    // Assert: valida la respuesta y la consulta al modelo simulado.
    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(cursos);
    expect(mockFind).toHaveBeenCalledWith({ activo: true });
    expect(sort).toHaveBeenCalledWith({ nombre: 1 });
  });

  it('GET /api/v1/cursos/:id devuelve el curso encontrado', async () => {
    // Arrange: simula un curso existente.
    const curso = { _id: '507f1f77bcf86cd799439011', nombre: 'Carro' };
    mockFindOne.mockResolvedValue(curso);

    // Act: solicita el recurso por su ID válido.
    const response = await request(app).get(
      '/api/v1/cursos/507f1f77bcf86cd799439011'
    );

    // Assert: responde 200 con el curso.
    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(curso);
    expect(mockFindOne).toHaveBeenCalledWith({
      _id: '507f1f77bcf86cd799439011',
      activo: true,
    });
  });

  it('GET /api/v1/cursos/:id responde 404 si no existe', async () => {
    // Arrange: configura el modelo para no devolver un curso.
    mockFindOne.mockResolvedValue(null);

    // Act: solicita un ID válido que no existe.
    const response = await request(app).get(
      '/api/v1/cursos/507f1f77bcf86cd799439012'
    );

    // Assert: comprueba la respuesta not found.
    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe('Curso no encontrado');
  });

  it('POST /api/v1/cursos crea un curso válido', async () => {
    // Arrange: simula la persistencia y prepara un payload válido.
    const curso = {
      _id: '507f1f77bcf86cd799439011',
      nombre: 'Carro',
      descripcion: 'Curso de conducción',
      categoria: 'B1',
      duracionHoras: 20,
      precio: 500000,
    };
    mockCreate.mockResolvedValue(curso);
    const payload = {
      nombre: 'Carro',
      descripcion: 'Curso de conducción',
      categoria: 'B1',
      duracionHoras: 20,
      precio: 500000,
    };

    // Act: envía el curso mediante Supertest.
    const response = await request(app).post('/api/v1/cursos').send(payload);

    // Assert: confirma creación correcta y los campos persistidos.
    expect(response.statusCode).toBe(201);
    expect(response.body.data).toEqual(curso);
    expect(mockCreate).toHaveBeenCalledWith(payload);
  });

  it('PUT /api/v1/cursos/:id actualiza el curso existente', async () => {
    // Arrange: simula un documento con save() y un cambio válido.
    const curso = {
      _id: '507f1f77bcf86cd799439011',
      nombre: 'Nombre anterior',
      imagen: '',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(curso);
    const payload = { nombre: 'Nombre actualizado' };

    // Act: actualiza el curso a través de HTTP.
    const response = await request(app)
      .put('/api/v1/cursos/507f1f77bcf86cd799439011')
      .send(payload);

    // Assert: confirma la escritura simulada y la respuesta correcta.
    expect(response.statusCode).toBe(200);
    expect(response.body.data.nombre).toBe('Nombre actualizado');
    expect(curso.save).toHaveBeenCalledTimes(1);
  });

  it('PUT /api/v1/cursos/:id responde 404 si el curso no existe', async () => {
    // Arrange: indica que el modelo no encuentra el ID.
    mockFindById.mockResolvedValue(null);

    // Act: intenta actualizar el curso.
    const response = await request(app)
      .put('/api/v1/cursos/507f1f77bcf86cd799439012')
      .send({ nombre: 'Nombre actualizado' });

    // Assert: devuelve not found.
    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe('Curso no encontrado');
  });

  it('DELETE /api/v1/cursos/:id elimina el curso', async () => {
    // Arrange: simula la eliminación de un curso sin archivo asociado.
    mockFindByIdAndDelete.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      imagen: '',
    });

    // Act: envía la solicitud DELETE.
    const response = await request(app).delete(
      '/api/v1/cursos/507f1f77bcf86cd799439011'
    );

    // Assert: confirma que se eliminó y la API responde 200.
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({ success: true, data: null })
    );
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011'
    );
  });

  it('responde 404 al eliminar un curso inexistente', async () => {
    // Arrange: simula que no se encontró el curso a eliminar.
    mockFindByIdAndDelete.mockResolvedValue(null);

    // Act: intenta eliminarlo por HTTP.
    const response = await request(app).delete(
      '/api/v1/cursos/507f1f77bcf86cd799439012'
    );

    // Assert: confirma el estado not found.
    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe('Curso no encontrado');
  });
});
