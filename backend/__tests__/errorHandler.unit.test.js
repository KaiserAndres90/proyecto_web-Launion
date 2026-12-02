import { describe, expect, it, jest } from '@jest/globals';
import errorHandler from '../src/middlewares/errorHandler.js';

const response = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('errorHandler', () => {
  it.each([
    [
      'honors integer statusCode',
      { statusCode: 418, message: 'Teapot' },
      418,
      'Teapot',
    ],
    [
      'uses integer status when statusCode is invalid',
      { statusCode: 'bad', status: 422, message: 'Invalid' },
      422,
      'Invalid',
    ],
    [
      'defaults to 500 and a generic message',
      { status: 'bad', message: '' },
      500,
      'Error interno del servidor',
    ],
    [
      'maps CastError to 400',
      { name: 'CastError', message: 'Cast details' },
      400,
      'El identificador o valor proporcionado no es válido',
    ],
    [
      'maps ValidationError to 400',
      { name: 'ValidationError', message: 'Validation details' },
      400,
      'Los datos proporcionados no son válidos',
    ],
    [
      'maps duplicate keys to 409',
      { code: 11000, message: 'Duplicate' },
      409,
      'Ya existe un registro con esos datos',
    ],
    [
      'maps invalid JWT to 401',
      { name: 'JsonWebTokenError', message: 'invalid' },
      401,
      'El token no es válido',
    ],
    [
      'maps expired JWT to 401',
      { name: 'TokenExpiredError', message: 'expired' },
      401,
      'El token ha expirado',
    ],
    [
      'maps Multer size error to 413',
      { name: 'MulterError', code: 'LIMIT_FILE_SIZE', message: 'large' },
      413,
      'El archivo supera el tamaño máximo permitido',
    ],
    [
      'maps other Multer errors to 400',
      { name: 'MulterError', code: 'LIMIT_UNEXPECTED_FILE', message: 'bad' },
      400,
      'La carga de archivos no es válida',
    ],
    [
      'hides generic server errors',
      { statusCode: 503, message: 'internal detail' },
      503,
      'Error interno del servidor',
    ],
    [
      'preserves client errors that have no special mapping',
      { statusCode: 403, message: 'Forbidden' },
      403,
      'Forbidden',
    ],
  ])('%s', (_name, error, expectedStatus, expectedMessage) => {
    // Arrange: prepara response simulado y error a transformar.
    const res = response();
    const logger = jest.spyOn(console, 'error').mockImplementation(() => {});

    // Act: ejecuta el middleware de errores.
    errorHandler(error, {}, res, jest.fn());

    // Assert: valida status, mensaje y logging de errores server-side.
    expect(res.status).toHaveBeenCalledWith(expectedStatus);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: expectedMessage,
    });
    if (expectedStatus >= 500) expect(logger).toHaveBeenCalledWith(error);
    else expect(logger).not.toHaveBeenCalled();
    logger.mockRestore();
  });
});
