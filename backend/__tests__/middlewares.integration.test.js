import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockSolicitudFind = jest.fn();
const noOp = (_req, _res, next) => next();
const allowRoles = () => noOp;

jest.unstable_mockModule('../src/models/Solicitud.js', () => ({
  default: { find: mockSolicitudFind },
}));
jest.unstable_mockModule('../src/models/usuario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/curso.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Horario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Novedad.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Servicio.js', () => ({ default: {} }));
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

describe('middlewares de Express', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockSolicitudFind.mockReset();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => consoleErrorSpy.mockRestore());

  it('responde 404 al solicitar una ruta inexistente', async () => {
    // Arrange: el endpoint solicitado no está registrado en Express.
    // Act: realiza una petición HTTP real con Supertest.
    const response = await request(app).get('/api/v1/ruta-inexistente');

    // Assert: notFound produce el contrato 404 esperado.
    expect(response.statusCode).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Ruta no encontrada',
    });
  });

  it('captura errores de base de datos de una ruta válida y responde 500', async () => {
    // Arrange: configura una consulta de solicitudes que rechaza sin conectar a MongoDB.
    const query = { populate: jest.fn(), sort: jest.fn() };
    query.populate.mockReturnValue(query);
    query.sort.mockRejectedValue(new Error('Fallo DB'));
    mockSolicitudFind.mockReturnValue(query);

    // Act: solicita una ruta existente cuyo controlador usa el mock fallido.
    const response = await request(app).get('/api/v1/solicitudes');

    // Assert: errorHandler oculta el detalle interno y devuelve 500.
    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Error interno del servidor',
    });
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Fallo DB' })
    );
  });
});
