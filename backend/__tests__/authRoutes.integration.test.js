import { afterEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockLogin = jest.fn((_req, res) =>
  res.status(200).json({ success: true, source: 'mock-login' })
);
const noOp = (_req, _res, next) => next();
const allowRoles = () => noOp;

jest.unstable_mockModule('../src/controllers/authController.js', () => ({
  login: mockLogin,
  loginEstudiante: noOp,
  forgotPassword: noOp,
  obtenerPerfil: noOp,
  registrarUsuario: noOp,
}));
jest.unstable_mockModule('../src/models/usuario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/curso.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Horario.js', () => ({ default: {} }));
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
jest.unstable_mockModule('../src/utils/generateToken.js', () => ({
  default: jest.fn(() => 'token'),
}));

const { default: app } = await import('../src/app.js');

describe('validación de authRoutes', () => {
  afterEach(() => mockLogin.mockClear());

  it('permite login con username sin ejecutar la rama de normalización de email', async () => {
    // Arrange: el login se mockea para comprobar que la validación deja pasar username.
    // Act: envía username y contraseña válidos por la ruta real de Express.
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'ana', password: 'clave' });

    // Assert: el validador omite la normalización de email y llama al controlador mock.
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ success: true, source: 'mock-login' });
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('rechaza login sin identificador o sin contraseña', async () => {
    // Arrange: prepara solicitudes que deben entrar en la rama de error del validador.
    const requests = [{ password: 'clave' }, { username: 'ana', password: '' }];

    // Act: envía ambas combinaciones inválidas a la ruta de login.
    const responses = [];
    for (const body of requests) {
      responses.push(
        await request(app).post('/api/v1/auth/login').send(body)
      );
    }

    // Assert: responde 400 para cada combinación sin invocar el controlador.
    for (const response of responses) expect(response.statusCode).toBe(400);
    expect(mockLogin).not.toHaveBeenCalled();
  });
});
