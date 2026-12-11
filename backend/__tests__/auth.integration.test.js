import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockCreate = jest.fn();
const mockFindOne = jest.fn();
const mockGenerateToken = jest.fn();

jest.unstable_mockModule('../src/models/usuario.js', () => ({
  default: {
    create: mockCreate,
    findOne: mockFindOne,
  },
}));
jest.unstable_mockModule('../src/models/curso.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Horario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Novedad.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Servicio.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Solicitud.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/utils/generateToken.js', () => ({
  default: mockGenerateToken,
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

describe('integración de autenticación', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockCreate.mockReset();
    mockFindOne.mockReset();
    mockGenerateToken.mockReset().mockReturnValue('token-de-prueba');
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('POST /api/v1/auth/register registra un usuario', async () => {
    // Arrange: simula el modelo y configura los datos públicos del usuario.
    const usuario = {
      _id: 'usuario-1',
      rol: 'aux_atencion',
      toObject: () => ({
        _id: 'usuario-1',
        nombre: 'Ana',
        email: 'ana@example.com',
        password: 'secreto',
      }),
    };
    mockCreate.mockResolvedValue(usuario);
    const payload = {
      nombre: 'Ana',
      email: 'ana@example.com',
      telefono: '3001234567',
      password: 'clave-segura',
      rol: 'aux_atencion',
    };

    // Act: realiza el registro a través de la aplicación Express.
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send(payload);

    // Assert: responde 201, genera token y no expone la contraseña.
    expect(response.statusCode).toBe(201);
    expect(response.body).toEqual({
      success: true,
      token: 'token-de-prueba',
      data: { _id: 'usuario-1', nombre: 'Ana', email: 'ana@example.com' },
    });
    expect(mockCreate).toHaveBeenCalledWith(payload);
    expect(mockGenerateToken).toHaveBeenCalledWith(
      'usuario-1',
      'aux_atencion'
    );
  });

  it('POST /api/v1/auth/register guarda categoría para estudiante', async () => {
    const usuario = {
      _id: 'estudiante-1',
      rol: 'estudiante',
      toObject: () => ({
        _id: 'estudiante-1',
        nombre: 'Luis',
        email: 'luis@example.com',
        rol: 'estudiante',
        categoriaCurso: 'B1',
      }),
    };
    mockCreate.mockResolvedValue(usuario);

    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        nombre: 'Luis',
        email: 'luis@example.com',
        telefono: '3001234567',
        password: 'clave-segura',
        rol: 'estudiante',
        categoriaCurso: 'B1',
      });

    expect(response.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        rol: 'estudiante',
        categoriaCurso: 'B1',
      })
    );
    expect(mockGenerateToken).toHaveBeenCalledWith('estudiante-1', 'estudiante');
  });

  it('rechaza una categoría inválida para la matrícula', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        nombre: 'Luis',
        email: 'luis@example.com',
        telefono: '3001234567',
        password: 'clave-segura',
        rol: 'estudiante',
        categoriaCurso: 'Z9',
      });

    expect(response.statusCode).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('POST /api/v1/auth/login inicia sesión con credenciales válidas', async () => {
    // Arrange: simula el resultado del modelo y la contraseña verificada.
    const usuario = {
      _id: 'usuario-1',
      rol: 'admin',
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(true),
      save: jest.fn().mockResolvedValue(undefined),
      toObject: () => ({ _id: 'usuario-1', rol: 'admin', password: 'privada' }),
    };
    const select = jest.fn().mockResolvedValue(usuario);
    mockFindOne.mockReturnValue({ select });

    // Act: envía credenciales válidas por HTTP.
    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'ADMIN@EXAMPLE.COM',
      password: 'correcta',
    });

    // Assert: responde 200 con token y datos públicos.
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBe('token-de-prueba');
    expect(response.body.usuario).toEqual({ _id: 'usuario-1', rol: 'admin' });
    expect(mockFindOne).toHaveBeenCalledWith({ email: 'admin@example.com' });
    expect(usuario.matchPassword).toHaveBeenCalledWith('correcta');
  });

  it('POST /api/v1/auth/login responde 401 para credenciales incorrectas', async () => {
    // Arrange: simula que el usuario existe pero la contraseña no coincide.
    const usuario = {
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(false),
    };
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(usuario),
    });

    // Act: envía una contraseña incorrecta.
    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'ana@example.com',
      password: 'incorrecta',
    });

    // Assert: devuelve 401 sin generar token.
    expect(response.statusCode).toBe(401);
    expect(response.body).toEqual({
      success: false,
      message: 'Credenciales inválidas',
    });
    expect(mockGenerateToken).not.toHaveBeenCalled();
  });

  it('POST /api/v1/auth/login-estudiante rechaza administradores', async () => {
    const usuario = {
      rol: 'admin',
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(true),
    };
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(usuario),
    });

    const response = await request(app)
      .post('/api/v1/auth/login-estudiante')
      .send({ email: 'admin@example.com', password: 'correcta' });

    expect(response.statusCode).toBe(403);
    expect(response.body.success).toBe(false);
    expect(mockGenerateToken).not.toHaveBeenCalled();
  });

  it('POST /api/v1/auth/login-estudiante permite estudiantes', async () => {
    const usuario = {
      _id: 'estudiante-1',
      rol: 'estudiante',
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(true),
      save: jest.fn().mockResolvedValue(undefined),
      toObject: () => ({ _id: 'estudiante-1', rol: 'estudiante' }),
    };
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(usuario),
    });

    const response = await request(app)
      .post('/api/v1/auth/login-estudiante')
      .send({ email: 'ALUMNO@example.com', password: 'correcta' });

    expect(response.statusCode).toBe(200);
    expect(response.body.usuario.rol).toBe('estudiante');
    expect(mockGenerateToken).toHaveBeenCalledWith('estudiante-1', 'estudiante');
  });

  it('rechaza solicitudes de login con email inválido antes de consultar el modelo', async () => {
    // Arrange: prepara un email inválido para el validador real de la ruta.
    const payload = { email: 'no-es-email', password: 'clave' };

    // Act: envía la solicitud de login.
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send(payload);

    // Assert: falla la validación HTTP y no consulta la base simulada.
    expect(response.statusCode).toBe(400);
    expect(mockFindOne).not.toHaveBeenCalled();
  });
});
