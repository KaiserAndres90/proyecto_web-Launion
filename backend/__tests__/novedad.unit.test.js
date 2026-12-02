import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../src/models/Novedad.js', () => ({
  default: {
    find: mockFind,
    findOne: mockFindOne,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));

const {
  actualizarNovedad,
  crearNovedad,
  eliminarNovedad,
  listarNovedades,
  obtenerNovedad,
} = await import('../src/controllers/novedadController.js');

const response = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('novedadController', () => {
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

  it('lista novedades publicadas y las popula', async () => {
    // Arrange: configura una consulta ordenada con populate simulado.
    const novedades = [{ _id: 'n1', publicada: true }];
    const query = { sort: jest.fn().mockReturnThis(), populate: jest.fn() };
    query.populate.mockResolvedValue(novedades);
    mockFind.mockReturnValue(query);
    const res = response();
    const next = jest.fn();

    // Act: solicita novedades.
    await listarNovedades({}, res, next);

    // Assert: consulta solo publicadas y responde éxito.
    expect(mockFind).toHaveBeenCalledWith({ publicada: true });
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(query.populate).toHaveBeenCalledWith('autor', 'nombre');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: novedades })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa errores del listado a next', async () => {
    // Arrange: configura sort para fallar.
    const error = new Error('list failed');
    const query = { sort: jest.fn().mockReturnThis(), populate: jest.fn() };
    query.populate.mockRejectedValue(error);
    mockFind.mockReturnValue(query);
    const next = jest.fn();

    // Act: lista novedades.
    await listarNovedades({}, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('obtiene una novedad publicada', async () => {
    // Arrange: devuelve la novedad mediante la consulta poblada.
    const novedad = { _id: 'n1', publicada: true };
    mockFindOne.mockReturnValue({
      populate: jest.fn().mockResolvedValue(novedad),
    });
    const res = response();
    const next = jest.fn();

    // Act: obtiene por ID.
    await obtenerNovedad({ params: { id: 'n1' } }, res, next);

    // Assert: usa el filtro correcto y responde 200.
    expect(mockFindOne).toHaveBeenCalledWith({ _id: 'n1', publicada: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: novedad })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al obtener una novedad inexistente', async () => {
    // Arrange: simula resultado vacío.
    mockFindOne.mockReturnValue({
      populate: jest.fn().mockResolvedValue(null),
    });
    const res = response();

    // Act: solicita el ID.
    await obtenerNovedad({ params: { id: 'missing' } }, res, jest.fn());

    // Assert: devuelve not found.
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Novedad no encontrada',
    });
  });

  it('pasa errores de consulta por ID a next', async () => {
    // Arrange: hace que populate falle.
    const error = new Error('find failed');
    mockFindOne.mockReturnValue({
      populate: jest.fn().mockRejectedValue(error),
    });
    const next = jest.fn();

    // Act: busca la novedad.
    await obtenerNovedad({ params: { id: 'n1' } }, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('crea una novedad asociada al usuario autenticado', async () => {
    // Arrange: configura el documento simulado y usuario autenticado.
    const novedad = { _id: 'n1', populate: jest.fn().mockResolvedValue(undefined) };
    mockCreate.mockResolvedValue(novedad);
    const req = {
      body: { titulo: 'Aviso', contenido: 'Contenido' },
      usuario: { _id: 'usuario-1' },
    };
    const res = response();
    const next = jest.fn();

    // Act: crea la novedad.
    await crearNovedad(req, res, next);

    // Assert: asigna autor desde req.usuario y responde 201.
    expect(mockCreate).toHaveBeenCalledWith({
      titulo: 'Aviso',
      contenido: 'Contenido',
      autor: 'usuario-1',
    });
    expect(novedad.populate).toHaveBeenCalledWith('autor', 'nombre');
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa errores al crear una novedad', async () => {
    // Arrange: simula el fallo de create.
    const error = new Error('create failed');
    mockCreate.mockRejectedValue(error);
    const next = jest.fn();

    // Act: intenta crear.
    await crearNovedad(
      { body: {}, usuario: { _id: 'usuario-1' } },
      response(),
      next
    );

    // Assert: el error se reenvía.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('actualiza novedad ignorando un autor enviado por el cliente', async () => {
    // Arrange: prepara documento y método save/populate simulados.
    const novedad = {
      _id: 'n1',
      titulo: 'Antes',
      autor: 'autor-original',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(novedad);
    const req = {
      params: { id: 'n1' },
      body: { titulo: 'Después', autor: 'autor-inyectado' },
    };
    const res = response();
    const next = jest.fn();

    // Act: actualiza la novedad.
    await actualizarNovedad(req, res, next);

    // Assert: actualiza campos permitidos, mantiene autor y guarda.
    expect(novedad.titulo).toBe('Después');
    expect(novedad.autor).toBe('autor-original');
    expect(novedad.save).toHaveBeenCalledTimes(1);
    expect(novedad.populate).toHaveBeenCalledWith('autor', 'nombre');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al actualizar novedad inexistente', async () => {
    // Arrange: simula que no se encuentra el documento.
    mockFindById.mockResolvedValue(null);
    const res = response();

    // Act: intenta actualizar.
    await actualizarNovedad(
      { params: { id: 'missing' }, body: {} },
      res,
      jest.fn()
    );

    // Assert: devuelve not found.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de actualización a next', async () => {
    // Arrange: configura findById para rechazar.
    const error = new Error('update failed');
    mockFindById.mockRejectedValue(error);
    const next = jest.fn();

    // Act: intenta actualizar.
    await actualizarNovedad(
      { params: { id: 'n1' }, body: {} },
      response(),
      next
    );

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('elimina una novedad', async () => {
    // Arrange: simula el documento eliminado.
    mockFindByIdAndDelete.mockResolvedValue({ _id: 'n1' });
    const res = response();

    // Act: elimina la novedad.
    await eliminarNovedad({ params: { id: 'n1' } }, res, jest.fn());

    // Assert: responde con éxito y data null.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: null })
    );
  });

  it('responde 404 al eliminar una novedad inexistente', async () => {
    // Arrange: indica que no hay registro para borrar.
    mockFindByIdAndDelete.mockResolvedValue(null);
    const res = response();

    // Act: intenta eliminar.
    await eliminarNovedad({ params: { id: 'missing' } }, res, jest.fn());

    // Assert: devuelve 404.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de eliminación a next', async () => {
    // Arrange: simula una falla de base de datos.
    const error = new Error('delete failed');
    mockFindByIdAndDelete.mockRejectedValue(error);
    const next = jest.fn();

    // Act: elimina.
    await eliminarNovedad({ params: { id: 'n1' } }, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });
});
