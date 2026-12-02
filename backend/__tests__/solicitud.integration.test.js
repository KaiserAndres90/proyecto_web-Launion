import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockSendMail = jest.fn();
const mockCreateTransport = jest.fn(() => ({ sendMail: mockSendMail }));

jest.unstable_mockModule('../src/models/Solicitud.js', () => ({
  default: {
    create: mockCreate,
    find: mockFind,
    findById: mockFindById,
  },
}));
jest.unstable_mockModule('../src/middlewares/authMiddleware.js', () => ({
  proteger: (_req, _res, next) => next(),
}));
const bypassRoles = () => (_req, _res, next) => next();
jest.unstable_mockModule('../src/middlewares/roleMiddleware.js', () => ({
  autorizarRoles: bypassRoles,
  checkRole: bypassRoles,
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: mockCreateTransport },
}));

const { default: app } = await import('../src/app.js');

describe('integración de la API de solicitudes', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockCreate.mockReset();
    mockFind.mockReset();
    mockFindById.mockReset();
    mockSendMail.mockReset().mockResolvedValue(undefined);
    mockCreateTransport.mockReset().mockReturnValue({ sendMail: mockSendMail });
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('GET /api/v1/solicitudes responds with the mocked database results', async () => {
    // Arrange: provide an in-memory query result instead of accessing MongoDB.
    const solicitudes = [
      {
        _id: 'solicitud-1',
        nombre: 'Ana Pérez',
        correo: 'ana@example.com',
        telefono: '3001234567',
        estado: 'Recibida',
      },
    ];
    mockFind.mockReturnValue({
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockResolvedValue(solicitudes),
    });

    // Act: issue an HTTP request through the Express application.
    const response = await request(app).get('/api/v1/solicitudes');

    // Assert: the route returns the successful response and mocked rows.
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual(solicitudes);
    expect(mockFind).toHaveBeenCalledWith({});
  });

  it('POST /api/v1/solicitudes creates a solicitud from valid JSON', async () => {
    // Arrange: simulate persistence and prepare a valid public request body.
    const savedSolicitud = {
      _id: 'solicitud-2',
      nombre: 'Luis Gómez',
      correo: 'luis@example.com',
      telefono: '3101234567',
      tipo: 'contacto',
      curso: '',
      mensaje: '',
      estado: 'Recibida',
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    };
    mockCreate.mockResolvedValue(savedSolicitud);
    const payload = {
      nombre: 'Luis Gómez',
      correo: 'luis@example.com',
      telefono: '3101234567',
      tipo: 'contacto',
    };

    // Act: post JSON through the HTTP route.
    const response = await request(app)
      .post('/api/v1/solicitudes')
      .send(payload);

    // Assert: the controller persists through the mock and returns success.
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual(
      expect.objectContaining({
        ...savedSolicitud,
        createdAt: savedSolicitud.createdAt.toISOString(),
      })
    );
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Luis Gómez',
        correo: 'luis@example.com',
        telefono: '3101234567',
        tipo: 'contacto',
      })
    );
  });

  it('GET lista aplica estado/email y responde con datos simulados', async () => {
    // Arrange: configura una consulta Mongoose encadenada con resultado falso.
    const solicitudes = [{ _id: 'solicitud-3', estado: 'Recibida' }];
    const query = { populate: jest.fn(), sort: jest.fn() };
    query.populate.mockReturnValue(query);
    query.sort.mockResolvedValue(solicitudes);
    mockFind.mockReturnValue(query);

    // Act: consulta con estado y correo como parámetros.
    const response = await request(app)
      .get('/api/v1/solicitudes')
      .query({ estado: 'Recibida', email: 'ANA@EXAMPLE.COM' });

    // Assert: valida status, filtros y resultado.
    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(solicitudes);
    expect(mockFind).toHaveBeenCalledWith({
      estado: 'Recibida',
      $or: [
        { correo: 'ana@example.com' },
        { email: 'ana@example.com' },
      ],
    });
  });

  it('GET por ID responde 200 o 404 según el resultado simulado', async () => {
    // Arrange: prepara una query poblada con solicitud existente.
    const solicitud = { _id: '507f1f77bcf86cd799439011', estado: 'Recibida' };
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(solicitud),
    });

    // Act: pide un ID válido.
    const found = await request(app).get(
      '/api/v1/solicitudes/507f1f77bcf86cd799439011'
    );

    // Assert: devuelve el resultado del modelo simulado.
    expect(found.statusCode).toBe(200);
    expect(found.body.data).toEqual(solicitud);

    // Arrange: simula que el ID válido no existe.
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(null),
    });

    // Act: consulta nuevamente.
    const missing = await request(app).get(
      '/api/v1/solicitudes/507f1f77bcf86cd799439012'
    );

    // Assert: devuelve 404.
    expect(missing.statusCode).toBe(404);
  });

  it('PUT /:id/estado actualiza estado y observaciones simulados', async () => {
    // Arrange: prepara documento Mongoose simulado.
    const solicitud = {
      _id: '507f1f77bcf86cd799439011',
      estado: 'Recibida',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(solicitud);

    // Act: envía actualización válida.
    const response = await request(app)
      .put('/api/v1/solicitudes/507f1f77bcf86cd799439011/estado')
      .send({ estado: 'Aprobada', observaciones: 'Verificada' });

    // Assert: persiste en el documento simulado y responde 200.
    expect(response.statusCode).toBe(200);
    expect(solicitud.estado).toBe('Aprobada');
    expect(solicitud.observaciones).toBe('Verificada');
    expect(solicitud.save).toHaveBeenCalledTimes(1);
  });

  it('PUT /:id/estado responde 404 para solicitud inexistente', async () => {
    // Arrange: hace que la consulta no encuentre la solicitud.
    mockFindById.mockResolvedValue(null);

    // Act: actualiza un ID válido inexistente.
    const response = await request(app)
      .put('/api/v1/solicitudes/507f1f77bcf86cd799439012/estado')
      .send({ estado: 'Aprobada' });

    // Assert: responde not found.
    expect(response.statusCode).toBe(404);
  });

  it('POST responder envía el mensaje y actualiza la solicitud', async () => {
    // Arrange: prepara configuración de correo y documento simulado.
    const originalEmail = process.env.EMAIL_NODE;
    const originalPass = process.env.PASS_NODE;
    process.env.EMAIL_NODE = 'admin@example.com';
    process.env.PASS_NODE = 'password';
    const solicitud = {
      _id: '507f1f77bcf86cd799439011',
      nombre: 'Ana',
      correo: 'ana@example.com',
      curso: 'A2',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(solicitud);

    // Act: envía una respuesta válida por HTTP.
    const response = await request(app)
      .post('/api/v1/solicitudes/507f1f77bcf86cd799439011/responder')
      .send({ respuesta: 'Inscripción confirmada' });

    // Assert: confirma respuesta, email y estado actualizado.
    expect(response.statusCode).toBe(200);
    expect(solicitud.estado).toBe('Contactado');
    expect(solicitud.observaciones).toBe('Inscripción confirmada');
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ana@example.com' })
    );
    if (originalEmail === undefined) delete process.env.EMAIL_NODE;
    else process.env.EMAIL_NODE = originalEmail;
    if (originalPass === undefined) delete process.env.PASS_NODE;
    else process.env.PASS_NODE = originalPass;
  });

  it('GET de listado propaga un error de base de datos al errorHandler', async () => {
    // Arrange: hace fallar el query ejecutado por el controlador.
    const query = { populate: jest.fn(), sort: jest.fn() };
    query.populate.mockReturnValue(query);
    query.sort.mockRejectedValue(new Error('Fallo DB'));
    mockFind.mockReturnValue(query);

    // Act: consulta la ruta HTTP válida.
    const response = await request(app).get('/api/v1/solicitudes');

    // Assert: errorHandler responde 500 sin exponer el detalle interno.
    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Error interno del servidor',
    });
  });

  it('no define ruta DELETE para solicitudes', async () => {
    // Arrange: la API no tiene controlador ni ruta de borrado de solicitudes.
    // Act: solicita el DELETE para el recurso.
    const response = await request(app).delete(
      '/api/v1/solicitudes/507f1f77bcf86cd799439011'
    );

    // Assert: Express responde 404 y no elimina datos.
    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe('Ruta no encontrada');
  });
});
