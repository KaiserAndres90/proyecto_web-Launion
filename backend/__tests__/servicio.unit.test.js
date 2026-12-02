import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../src/models/Servicio.js', () => ({
  default: {
    find: mockFind,
    findOne: mockFindOne,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));

const {
  actualizarServicio,
  crearServicio,
  eliminarServicio,
  listarServicios,
  obtenerServicio,
} = await import('../src/controllers/servicioController.js');

const response = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('servicioController', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockFind.mockReset();
    mockFindOne.mockReset();
    mockCreate.mockReset();
    mockFindById.mockReset();
    mockFindByIdAndDelete.mockReset();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => consoleErrorSpy.mockRestore());

  it('lista servicios activos ordenados por nombre', async () => {
    // Arrange: configura resultados simulados y ordenamiento.
    const servicios = [{ _id: 's1', nombre: 'Servicio' }];
    const sort = jest.fn().mockResolvedValue(servicios);
    mockFind.mockReturnValue({ sort });
    const res = response();
    const next = jest.fn();

    // Act: solicita el listado.
    await listarServicios({}, res, next);

    // Assert: valida filtro, orden y respuesta.
    expect(mockFind).toHaveBeenCalledWith({ activo: true });
    expect(sort).toHaveBeenCalledWith({ nombre: 1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: servicios })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa errores del listado a next', async () => {
    // Arrange: hace que la consulta rechace.
    const error = new Error('list failed');
    mockFind.mockReturnValue({ sort: jest.fn().mockRejectedValue(error) });
    const next = jest.fn();

    // Act: lista servicios.
    await listarServicios({}, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('obtiene un servicio activo por ID', async () => {
    // Arrange: devuelve el servicio en memoria.
    const servicio = { _id: 's1', nombre: 'Servicio' };
    mockFindOne.mockResolvedValue(servicio);
    const res = response();
    const next = jest.fn();

    // Act: obtiene el servicio.
    await obtenerServicio({ params: { id: 's1' } }, res, next);

    // Assert: consulta por ID activo y responde 200.
    expect(mockFindOne).toHaveBeenCalledWith({ _id: 's1', activo: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: servicio })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al obtener un servicio inexistente', async () => {
    // Arrange: simula búsqueda sin coincidencias.
    mockFindOne.mockResolvedValue(null);
    const res = response();

    // Act: solicita un ID ausente.
    await obtenerServicio({ params: { id: 'missing' } }, res, jest.fn());

    // Assert: responde not found.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de consulta de servicio a next', async () => {
    // Arrange: configura findOne para fallar.
    const error = new Error('find failed');
    mockFindOne.mockRejectedValue(error);
    const next = jest.fn();

    // Act: busca el servicio.
    await obtenerServicio({ params: { id: 's1' } }, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('crea un servicio', async () => {
    // Arrange: simula resultado de creación.
    const servicio = { _id: 's1', nombre: 'Servicio' };
    mockCreate.mockResolvedValue(servicio);
    const req = { body: { nombre: 'Servicio', precio: 100 } };
    const res = response();
    const next = jest.fn();

    // Act: crea el servicio.
    await crearServicio(req, res, next);

    // Assert: pasa los datos al modelo y responde 201.
    expect(mockCreate).toHaveBeenCalledWith(req.body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: servicio })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa errores de creación a next', async () => {
    // Arrange: configura create para fallar.
    const error = new Error('create failed');
    mockCreate.mockRejectedValue(error);
    const next = jest.fn();

    // Act: crea servicio.
    await crearServicio({ body: {} }, response(), next);

    // Assert: reenvía error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('actualiza un servicio existente', async () => {
    // Arrange: crea un documento simulado con save().
    const servicio = {
      _id: 's1',
      nombre: 'Antes',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(servicio);
    const res = response();
    const next = jest.fn();

    // Act: actualiza nombre.
    await actualizarServicio(
      { params: { id: 's1' }, body: { nombre: 'Después' } },
      res,
      next
    );

    // Assert: cambia, guarda y devuelve éxito.
    expect(servicio.nombre).toBe('Después');
    expect(servicio.save).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al actualizar un servicio inexistente', async () => {
    // Arrange: devuelve null al buscar por ID.
    mockFindById.mockResolvedValue(null);
    const res = response();

    // Act: intenta actualizar.
    await actualizarServicio(
      { params: { id: 'missing' }, body: {} },
      res,
      jest.fn()
    );

    // Assert: responde 404.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de actualización a next', async () => {
    // Arrange: simula un error de consulta.
    const error = new Error('update failed');
    mockFindById.mockRejectedValue(error);
    const next = jest.fn();

    // Act: actualiza.
    await actualizarServicio(
      { params: { id: 's1' }, body: {} },
      response(),
      next
    );

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('elimina un servicio', async () => {
    // Arrange: simula el documento eliminado.
    mockFindByIdAndDelete.mockResolvedValue({ _id: 's1' });
    const res = response();
    const next = jest.fn();

    // Act: elimina servicio.
    await eliminarServicio({ params: { id: 's1' } }, res, next);

    // Assert: responde éxito y data null.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: null })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al eliminar un servicio inexistente', async () => {
    // Arrange: simula que no existe el registro.
    mockFindByIdAndDelete.mockResolvedValue(null);
    const res = response();

    // Act: intenta eliminar.
    await eliminarServicio({ params: { id: 'missing' } }, res, jest.fn());

    // Assert: devuelve not found.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de eliminación a next', async () => {
    // Arrange: hace que la operación falle.
    const error = new Error('delete failed');
    mockFindByIdAndDelete.mockRejectedValue(error);
    const next = jest.fn();

    // Act: elimina el servicio.
    await eliminarServicio({ params: { id: 's1' } }, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });
});
