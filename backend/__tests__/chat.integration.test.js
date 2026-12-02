import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockListModels = jest.fn();
const mockCreateCompletion = jest.fn();
const mockGroqClient = {
  models: { list: mockListModels },
  chat: { completions: { create: mockCreateCompletion } },
};
const mockGroqConstructor = jest.fn(function GroqMock() {
  return mockGroqClient;
});
const noOp = (_req, _res, next) => next();
const allowRoles = () => noOp;

jest.unstable_mockModule('groq-sdk', () => ({
  default: mockGroqConstructor,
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

describe('integración del chat', () => {
  let originalApiKey;
  let originalModel;
  let consoleErrorSpy;
  let consoleLogSpy;

  beforeEach(() => {
    originalApiKey = process.env.GROQ_API_KEY;
    originalModel = process.env.GROQ_MODEL;
    process.env.GROQ_API_KEY = 'fake-api-key';
    process.env.GROQ_MODEL = 'fake-model';
    mockListModels.mockReset().mockResolvedValue({ data: [] });
    mockCreateCompletion.mockReset().mockResolvedValue({
      choices: [{ message: { content: 'Respuesta de prueba' } }],
    });
    mockGroqConstructor.mockClear();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.GROQ_MODEL;
    else process.env.GROQ_MODEL = originalModel;
    consoleErrorSpy.mockRestore();
    consoleLogSpy.mockRestore();
  });

  it('POST /api/chat responde a un mensaje válido con Groq simulado', async () => {
    // Arrange: Groq responde con un resultado fijo.
    // Act: envía un mensaje a la API de chat.
    const res = await request(app).post('/api/chat').send({ mensaje: 'Hola' });

    // Assert: verifica el resultado HTTP y la llamada simulada al proveedor.
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ respuesta: 'Respuesta de prueba', success: true });
    expect(mockCreateCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'fake-model',
        messages: expect.arrayContaining([{ role: 'user', content: 'Hola' }]),
      })
    );
  });

  it('POST /api/chat devuelve 400 si no se envía un mensaje', async () => {
    // Arrange: prepara un body sin contenido.
    // Act: envía la solicitud incompleta.
    const res = await request(app).post('/api/chat').send({});

    // Assert: devuelve validación sin invocar Groq.
    expect(res.statusCode).toBe(400);
    expect(mockCreateCompletion).not.toHaveBeenCalled();
  });

  it('POST /api/chat devuelve 502 cuando el proveedor falla', async () => {
    // Arrange: simula un fallo de servicio externo.
    mockCreateCompletion.mockRejectedValue(new Error('provider down'));

    // Act: solicita una respuesta del chat.
    const res = await request(app).post('/api/chat').send({ mensaje: 'Hola' });

    // Assert: responde con error controlado.
    expect(res.statusCode).toBe(502);
    expect(res.body.success).toBe(false);
  });
});
