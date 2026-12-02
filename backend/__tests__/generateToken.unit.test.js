import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockSign = jest.fn();
jest.unstable_mockModule('jsonwebtoken', () => ({
  default: { sign: mockSign },
}));

const { default: generateToken } = await import('../src/utils/generateToken.js');

describe('generateToken', () => {
  let originalSecret;
  let originalExpiry;

  beforeEach(() => {
    originalSecret = process.env.JWT_SECRET;
    originalExpiry = process.env.JWT_EXPIRES_IN;
    mockSign.mockReset().mockReturnValue('signed-token');
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalExpiry === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiry;
  });

  it('lanza error si falta JWT_SECRET', () => {
    // Arrange: elimina la clave requerida.
    delete process.env.JWT_SECRET;

    // Act y Assert: el helper rechaza la configuración y no firma el token.
    expect(() => generateToken('user-1', 'admin')).toThrow(
      'La variable de entorno JWT_SECRET es obligatoria'
    );
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('firma el token con expiración predeterminada de 24 horas', () => {
    // Arrange: define la clave y deja sin configurar la expiración.
    process.env.JWT_SECRET = 'test-secret';
    delete process.env.JWT_EXPIRES_IN;

    // Act: genera el token.
    const token = generateToken({ toString: () => 'user-1' }, 'admin');

    // Assert: valida payload, clave, expiración y resultado.
    expect(mockSign).toHaveBeenCalledWith(
      { id: 'user-1', rol: 'admin' },
      'test-secret',
      { expiresIn: '24h' }
    );
    expect(token).toBe('signed-token');
  });

  it('usa JWT_EXPIRES_IN cuando está configurado', () => {
    // Arrange: configura secreto y expiración explícita.
    process.env.JWT_SECRET = 'another-secret';
    process.env.JWT_EXPIRES_IN = '2h';

    // Act: genera token para un ID string.
    generateToken('user-2', 'gerente');

    // Assert: pasa la expiración configurada al firmador.
    expect(mockSign).toHaveBeenCalledWith(
      { id: 'user-2', rol: 'gerente' },
      'another-secret',
      { expiresIn: '2h' }
    );
  });
});
