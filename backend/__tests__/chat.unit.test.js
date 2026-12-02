import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockListModels = jest.fn();
const mockCreateCompletion = jest.fn();
const mockGroqClient = {
  models: { list: mockListModels },
  chat: { completions: { create: mockCreateCompletion } },
};
const mockGroqConstructor = jest.fn(function GroqMock() {
  return mockGroqClient;
});

jest.unstable_mockModule('groq-sdk', () => ({
  default: mockGroqConstructor,
}));

describe('chatController', () => {
  let chatIA;
  let originalApiKey;
  let originalModel;
  let consoleLogSpy;
  let consoleWarnSpy;
  let consoleErrorSpy;

  beforeEach(async () => {
    originalApiKey = process.env.GROQ_API_KEY;
    originalModel = process.env.GROQ_MODEL;
    process.env.GROQ_API_KEY = 'test-api-key';
    delete process.env.GROQ_MODEL;
    mockListModels.mockReset().mockResolvedValue({
      data: [{ id: 'llama-3.3-70b-versatile' }],
    });
    mockCreateCompletion.mockReset().mockResolvedValue({
      model: 'llama-3.3-70b-versatile',
      choices: [{ message: { content: '  Respuesta válida  ' } }],
    });
    mockGroqConstructor.mockClear();
    jest.resetModules();
    ({ chatIA } = await import('../src/controllers/chatController.js'));
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.GROQ_MODEL;
    else process.env.GROQ_MODEL = originalModel;
    consoleLogSpy.mockRestore();
    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  const resObject = () => ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  });

  it('rechaza un body ausente, no objeto o sin mensaje utilizable', async () => {
    // Arrange: configura tres formas de body sin un mensaje válido.
    const cases = [undefined, 'mensaje', { mensaje: '  ', message: 3 }];

    // Act: llama el controlador para cada entrada inválida.
    const responses = [];
    for (const body of cases) {
      const res = resObject();
      await chatIA({ body }, res);
      responses.push(res);
    }

    // Assert: todos reciben 400 sin crear el cliente Groq.
    for (const res of responses) {
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false })
      );
    }
    expect(mockGroqConstructor).not.toHaveBeenCalled();
  });

  it('responde 503 cuando GROQ_API_KEY falta o está vacía', async () => {
    // Arrange: elimina la configuración necesaria.
    delete process.env.GROQ_API_KEY;
    const res = resObject();

    // Act: solicita una respuesta válida.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: indica que el asistente no está disponible.
    expect(res.status).toHaveBeenCalledWith(503);
    expect(mockGroqConstructor).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[chat] GROQ_API_KEY no está configurada.'
    );
  });

  it('responde usando el modelo preferido y trim del mensaje', async () => {
    // Arrange: prepara una respuesta de Groq y el alias de mensaje.
    const res = resObject();

    // Act: consulta con el campo alternativo texto.
    await chatIA({ body: { texto: '  ¿Qué cursos ofrecen?  ' } }, res);

    // Assert: selecciona modelo, limpia mensaje y devuelve contenido limpio.
    expect(mockListModels).toHaveBeenCalledTimes(1);
    expect(mockCreateCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'llama-3.3-70b-versatile',
        messages: expect.arrayContaining([
          { role: 'user', content: '¿Qué cursos ofrecen?' },
        ]),
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      respuesta: 'Respuesta válida',
      success: true,
    });
  });

  it('usa GROQ_MODEL configurado sin listar modelos', async () => {
    // Arrange: configura un modelo explícito y respuesta de texto en partes.
    process.env.GROQ_MODEL = 'modelo-configurado';
    mockCreateCompletion.mockResolvedValue({
      choices: [
        {
          message: {
            content: ['Hola', { text: ' mundo' }, {}, null],
          },
        },
      ],
    });
    const res = resObject();

    // Act: envía un mensaje por la propiedad message.
    await chatIA({ body: { message: 'Hola' } }, res);

    // Assert: no lista modelos y concatena/limpia las partes textuales.
    expect(mockListModels).not.toHaveBeenCalled();
    expect(mockCreateCompletion).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'modelo-configurado' })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      respuesta: 'Hola mundo',
      success: true,
    });
  });

  it('usa el primer modelo compatible si no existe uno preferido', async () => {
    // Arrange: devuelve modelos no-chat antes de un modelo alternativo válido.
    mockListModels.mockResolvedValue({
      data: [
        { id: 'whisper-large-v3' },
        { id: 'tts-1' },
        { id: 'custom-chat-model' },
        {},
      ],
    });
    const res = resObject();

    // Act: envía un mensaje de usuario.
    await chatIA({ body: { pregunta: '¿Dónde están?' } }, res);

    // Assert: filtra modelos excluidos y elige el primer compatible.
    expect(mockCreateCompletion).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'custom-chat-model' })
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('reutiliza el modelo cacheado en solicitudes posteriores', async () => {
    // Arrange: prepara una misma instancia del controlador y dos respuestas.
    const firstResponse = resObject();
    const secondResponse = resObject();

    // Act: solicita dos respuestas consecutivas.
    await chatIA({ body: { mensaje: 'Primero' } }, firstResponse);
    await chatIA({ body: { mensaje: 'Segundo' } }, secondResponse);

    // Assert: lista modelos una sola vez y genera ambas respuestas.
    expect(mockListModels).toHaveBeenCalledTimes(1);
    expect(mockCreateCompletion).toHaveBeenCalledTimes(2);
    expect(secondResponse.status).toHaveBeenCalledWith(200);
  });

  it('responde 503 si listar modelos falla', async () => {
    // Arrange: simula error al listar modelos.
    mockListModels.mockRejectedValue(new Error('list failed'));
    const res = resObject();

    // Act: solicita una respuesta.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: resolverModelo devuelve null y el endpoint responde 503.
    expect(res.status).toHaveBeenCalledWith(503);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[chat] No se pudo listar modelos Groq:',
      'list failed'
    );
  });

  it('responde 503 si el proveedor no devuelve lista de modelos ni data', async () => {
    // Arrange: cubre respuestas nulas y sin la propiedad data.
    mockListModels.mockResolvedValueOnce(null).mockResolvedValueOnce({});

    // Act: realiza una consulta por cada respuesta de listado inválida.
    const responses = [];
    for (let index = 0; index < 2; index += 1) {
      jest.resetModules();
      ({ chatIA } = await import('../src/controllers/chatController.js'));
      mockGroqConstructor.mockClear();
      const res = resObject();
      await chatIA({ body: { mensaje: 'Hola' } }, res);
      responses.push(res);
    }

    // Assert: ninguna forma de lista vacía permite llamar a completions.
    for (const res of responses) expect(res.status).toHaveBeenCalledWith(503);
  });

  it('responde 503 si no hay modelos de chat disponibles', async () => {
    // Arrange: el listado solo contiene modelos excluidos.
    mockListModels.mockResolvedValue({
      data: [{ id: 'whisper-1' }, { id: 'guard-model' }],
    });
    const res = resObject();

    // Act: intenta crear una respuesta.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: devuelve no disponible cuando el filtro no deja modelos.
    expect(res.status).toHaveBeenCalledWith(503);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[chat] No se encontraron modelos de chat disponibles en Groq.'
    );
  });

  it('responde 502 cuando Groq no devuelve texto útil', async () => {
    // Arrange: configura respuestas sin choices, sin mensaje y contenido vacío.
    const completions = [
      undefined,
      { choices: [] },
      { choices: [{ message: { content: '   ' } }] },
      { choices: [{ message: { content: ['', '  ', {}, null] } }] },
      { choices: [{ message: { content: 22 } }] },
    ];

    // Act: solicita respuesta para cada forma vacía.
    const responses = [];
    for (const completion of completions) {
      mockCreateCompletion.mockResolvedValueOnce(completion);
      const res = resObject();
      await chatIA({ body: { mensaje: 'Hola' } }, res);
      responses.push(res);
    }

    // Assert: devuelve 502 y registra el aviso de contenido vacío.
    for (const res of responses) expect(res.status).toHaveBeenCalledWith(502);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      '[chat] Groq sin contenido útil.',
      expect.any(Object)
    );
  });

  it('reintenta con otro modelo cuando el proveedor rechaza el modelo actual', async () => {
    // Arrange: el primer modelo produce un 404 y la lista ofrece un fallback.
    mockCreateCompletion
      .mockRejectedValueOnce(Object.assign(new Error('not found'), { status: 404 }))
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Respuesta fallback' } }],
      });
    mockListModels
      .mockResolvedValueOnce({ data: [{ id: 'llama-3.3-70b-versatile' }] })
      .mockResolvedValueOnce({
        data: [
          { id: 'llama-3.3-70b-versatile' },
          { id: 'llama-3.1-8b-instant' },
        ],
      });
    const res = resObject();

    // Act: consulta y permite el reintento automático.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: intenta dos modelos y devuelve la respuesta de fallback.
    expect(mockCreateCompletion).toHaveBeenCalledTimes(2);
    expect(mockCreateCompletion.mock.calls[1][0].model).toBe(
      'llama-3.1-8b-instant'
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      respuesta: 'Respuesta fallback',
      success: true,
    });
  });

  it.each([
    ['model_not_found', undefined],
    [undefined, 'does not exist'],
    [undefined, 'does not support chat completions'],
  ])('reconoce errores alternativos de modelo no compatible (%s, %s)', async (code, message) => {
    // Arrange: crea un error identificado por código o mensaje y un modelo fallback.
    const error = new Error(message || 'provider error');
    if (code) error.code = code;
    mockCreateCompletion
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Fallback' } }],
      });
    mockListModels
      .mockResolvedValueOnce({ data: [{ id: 'llama-3.3-70b-versatile' }] })
      .mockResolvedValueOnce({ data: [{ id: 'other-model' }] });
    const res = resObject();

    // Act: solicita respuesta, permitiendo seleccionar modelo alternativo.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: reintenta y responde normalmente.
    expect(mockCreateCompletion).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('devuelve 502 si no encuentra modelo fallback', async () => {
    // Arrange: el modelo falla y la lista no contiene alternativas.
    mockCreateCompletion.mockRejectedValueOnce(
      Object.assign(new Error('missing'), { code: 'model_not_found' })
    );
    mockListModels
      .mockResolvedValueOnce({ data: [{ id: 'llama-3.3-70b-versatile' }] })
      .mockResolvedValueOnce({ data: [] });
    const res = resObject();

    // Act: intenta completar sin alternativa.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: la excepción se transforma en respuesta 502.
    expect(mockCreateCompletion).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(502);
  });

  it('devuelve 502 si falla el listado de modelos para el fallback', async () => {
    // Arrange: el primer intento da modelo inexistente; el segundo listado falla.
    mockCreateCompletion.mockRejectedValueOnce(
      Object.assign(new Error('missing'), { status: 404 })
    );
    mockListModels
      .mockResolvedValueOnce({ data: [{ id: 'llama-3.3-70b-versatile' }] })
      .mockRejectedValueOnce(new Error('fallback list failed'));
    const res = resObject();

    // Act: intenta recuperar el error con una lista fallida.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: sin modelo alternativo, retorna 502.
    expect(res.status).toHaveBeenCalledWith(502);
  });

  it('devuelve 502 para errores del proveedor que no son de modelo', async () => {
    // Arrange: hace que la llamada de completado falle por red.
    mockCreateCompletion.mockRejectedValue(new Error('network unavailable'));
    const res = resObject();

    // Act: solicita la respuesta.
    await chatIA({ body: { mensaje: 'Hola' } }, res);

    // Assert: captura el error general y responde 502.
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        respuesta: expect.stringContaining('No fue posible'),
      })
    );
  });

  it('devuelve 502 si el error no tiene mensaje y completa campos anidados del log', async () => {
    // Arrange: simula un error nulo y otro que expone detalles anidados.
    const errorNulo = null;
    const errorAnidado = {
      message: '',
      error: { code: 'nested-code', message: 'nested-message' },
    };
    mockCreateCompletion
      .mockRejectedValueOnce(errorNulo)
      .mockRejectedValueOnce(errorAnidado);

    // Act: ejecuta ambas solicitudes fallidas.
    const first = resObject();
    const second = resObject();
    await chatIA({ body: { mensaje: 'Hola' } }, first);
    await chatIA({ body: { mensaje: 'Hola' } }, second);

    // Assert: ambos casos quedan controlados y el log extrae el error anidado.
    expect(first.status).toHaveBeenCalledWith(502);
    expect(second.status).toHaveBeenCalledWith(502);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[chat] Error al consultar Groq:',
      expect.objectContaining({
        status: undefined,
        code: 'nested-code',
        message: 'nested-message',
      })
    );
  });
});
