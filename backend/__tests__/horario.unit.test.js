import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../src/models/Horario.js', () => ({
  default: {
    find: mockFind,
    findOne: mockFindOne,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));

const {
  actualizarHorario,
  crearHorario,
  eliminarHorario,
  listarHorarios,
  obtenerHorario,
} = await import('../src/controllers/horarioController.js');

const response = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

const populatedQuery = (result) => {
  const query = {
    populate: jest.fn(),
    sort: jest.fn(),
  };
  query.populate.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  query.populate.mockImplementationOnce(() => query);
  query.populate.mockImplementationOnce(() => Promise.resolve(result));
  return query;
};

describe('horarioController', () => {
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

  it('lista horarios activos ordenados y poblados', async () => {
    // Arrange: configura la consulta encadenada con resultado en memoria.
    const horarios = [{ _id: 'h1' }];
    const query = populatedQuery(horarios);
    mockFind.mockReturnValue(query);
    const res = response();
    const next = jest.fn();

    // Act: solicita el listado.
    await listarHorarios({}, res, next);

    // Assert: valida filtros, orden, populate y respuesta.
    expect(mockFind).toHaveBeenCalledWith({ activo: true });
    expect(query.sort).toHaveBeenCalledWith({ dias: 1, horaInicio: 1 });
    expect(query.populate).toHaveBeenNthCalledWith(1, 'curso');
    expect(query.populate).toHaveBeenNthCalledWith(2, 'instructor', 'nombre');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: horarios })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa errores de listado al middleware de Express', async () => {
    // Arrange: hace que la consulta rechace al aplicar sort.
    const error = new Error('list failed');
    const query = {
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn(),
    };
    query.populate.mockReturnValueOnce(query).mockRejectedValueOnce(error);
    mockFind.mockReturnValue(query);
    const res = response();
    const next = jest.fn();

    // Act: ejecuta el listado.
    await listarHorarios({}, res, next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('obtiene un horario activo por ID', async () => {
    // Arrange: prepara una consulta que devuelve el horario simulado.
    const horario = { _id: 'h1' };
    const query = populatedQuery(horario);
    mockFindOne.mockReturnValue(query);
    const req = { params: { id: 'h1' } };
    const res = response();
    const next = jest.fn();

    // Act: busca el horario.
    await obtenerHorario(req, res, next);

    // Assert: comprueba filtro activo, población y respuesta.
    expect(mockFindOne).toHaveBeenCalledWith({ _id: 'h1', activo: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: horario })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al obtener un horario inexistente', async () => {
    // Arrange: la consulta poblada resuelve sin coincidencia.
    mockFindOne.mockReturnValue(populatedQuery(null));
    const res = response();

    // Act: busca un ID inexistente.
    await obtenerHorario({ params: { id: 'missing' } }, res, jest.fn());

    // Assert: responde not found.
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Horario no encontrado',
    });
  });

  it('pasa errores de consulta por ID a next', async () => {
    // Arrange: hace que la consulta de búsqueda falle.
    const error = new Error('find failed');
    const query = {
      populate: jest.fn().mockReturnThis(),
    };
    query.populate.mockReturnValueOnce(query).mockRejectedValueOnce(error);
    mockFindOne.mockReturnValue(query);
    const next = jest.fn();

    // Act: busca el horario.
    await obtenerHorario({ params: { id: 'h1' } }, response(), next);

    // Assert: entrega el error a Express.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('crea y popula un horario', async () => {
    // Arrange: simula el documento creado con populate encadenable.
    const horario = { _id: 'h1', populate: jest.fn().mockResolvedValue(undefined) };
    horario.populate.mockResolvedValue(horario);
    mockCreate.mockResolvedValue(horario);
    const req = { body: { tipo: 'teoria', dias: ['lunes'] } };
    const res = response();
    const next = jest.fn();

    // Act: crea el horario.
    await crearHorario(req, res, next);

    // Assert: crea, popula relaciones y responde 201.
    expect(mockCreate).toHaveBeenCalledWith(req.body);
    expect(horario.populate).toHaveBeenNthCalledWith(1, 'curso');
    expect(horario.populate).toHaveBeenNthCalledWith(2, 'instructor', 'nombre');
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa errores de creación a next', async () => {
    // Arrange: configura create() para rechazar.
    const error = new Error('create failed');
    mockCreate.mockRejectedValue(error);
    const next = jest.fn();

    // Act: crea un horario.
    await crearHorario({ body: {} }, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('actualiza un horario y popula sus relaciones', async () => {
    // Arrange: prepara un documento existente, save y populate simulados.
    const horario = {
      _id: 'h1',
      tipo: 'teoria',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(horario);
    const req = { params: { id: 'h1' }, body: { tipo: 'practica' } };
    const res = response();
    const next = jest.fn();

    // Act: actualiza el horario.
    await actualizarHorario(req, res, next);

    // Assert: muta, guarda, popula y devuelve 200.
    expect(horario.tipo).toBe('practica');
    expect(horario.save).toHaveBeenCalledTimes(1);
    expect(horario.populate).toHaveBeenNthCalledWith(1, 'curso');
    expect(horario.populate).toHaveBeenNthCalledWith(2, 'instructor', 'nombre');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al actualizar un horario inexistente', async () => {
    // Arrange: simula que findById no encuentra el documento.
    mockFindById.mockResolvedValue(null);
    const res = response();

    // Act: intenta actualizar el horario.
    await actualizarHorario(
      { params: { id: 'missing' }, body: {} },
      res,
      jest.fn()
    );

    // Assert: devuelve not found.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de actualización a next', async () => {
    // Arrange: simula un error de base de datos.
    const error = new Error('update failed');
    mockFindById.mockRejectedValue(error);
    const next = jest.fn();

    // Act: intenta actualizar.
    await actualizarHorario(
      { params: { id: 'h1' }, body: {} },
      response(),
      next
    );

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('elimina un horario existente', async () => {
    // Arrange: simula un documento eliminado.
    mockFindByIdAndDelete.mockResolvedValue({ _id: 'h1' });
    const res = response();
    const next = jest.fn();

    // Act: elimina el horario.
    await eliminarHorario({ params: { id: 'h1' } }, res, next);

    // Assert: responde éxito y null como dato.
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('h1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: null })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 al eliminar un horario inexistente', async () => {
    // Arrange: simula ausencia del horario.
    mockFindByIdAndDelete.mockResolvedValue(null);
    const res = response();

    // Act: intenta eliminar el horario.
    await eliminarHorario({ params: { id: 'missing' } }, res, jest.fn());

    // Assert: responde not found.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa errores de eliminación a next', async () => {
    // Arrange: configura la eliminación para fallar.
    const error = new Error('delete failed');
    mockFindByIdAndDelete.mockRejectedValue(error);
    const next = jest.fn();

    // Act: elimina el horario.
    await eliminarHorario({ params: { id: 'h1' } }, response(), next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });
});
