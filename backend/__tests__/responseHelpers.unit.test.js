import { describe, expect, it, jest } from '@jest/globals';
import { created, notFound, ok } from '../src/utils/responseHelpers.js';

const response = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('responseHelpers', () => {
  it('ok responde 200 con mensaje predeterminado', () => {
    // Arrange: prepara response simulado y datos.
    const res = response();
    const data = { id: 1 };

    // Act: genera respuesta exitosa sin mensaje explícito.
    ok(res, data);

    // Assert: usa el status y mensaje predeterminados.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: 'Operación realizada correctamente',
      data,
    });
  });

  it('ok acepta un mensaje personalizado', () => {
    // Arrange: prepara response y mensaje custom.
    const res = response();

    // Act: ejecuta helper con mensaje explícito.
    ok(res, null, 'Consulta terminada');

    // Assert: devuelve el texto personalizado.
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: 'Consulta terminada',
      data: null,
    });
  });

  it('created responde 201 con mensaje predeterminado', () => {
    // Arrange: prepara response y documento recién creado.
    const res = response();
    const data = { id: 2 };

    // Act: invoca helper sin mensaje explícito.
    created(res, data);

    // Assert: devuelve 201 y texto por defecto.
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: 'Registro creado correctamente',
      data,
    });
  });

  it('created acepta mensaje personalizado', () => {
    // Arrange: prepara response.
    const res = response();

    // Act: invoca con mensaje explícito.
    created(res, {}, 'Curso creado');

    // Assert: conserva el mensaje recibido.
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: 'Curso creado',
      data: {},
    });
  });

  it('notFound responde 404 con mensaje predeterminado', () => {
    // Arrange: prepara response simulado.
    const res = response();

    // Act: invoca sin mensaje.
    notFound(res);

    // Assert: devuelve mensaje predeterminado y success false.
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Registro no encontrado',
    });
  });

  it('notFound acepta mensaje personalizado', () => {
    // Arrange: prepara response.
    const res = response();

    // Act: invoca con mensaje de dominio.
    notFound(res, 'Horario no encontrado');

    // Assert: devuelve el mensaje elegido.
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Horario no encontrado',
    });
  });
});
