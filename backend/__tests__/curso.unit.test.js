import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();
const mockUnlink = jest.fn();

jest.unstable_mockModule('../src/models/curso.js', () => ({
  default: {
    find: mockFind,
    findOne: mockFindOne,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));
jest.unstable_mockModule('node:fs/promises', () => ({
  default: { unlink: mockUnlink },
  unlink: mockUnlink,
}));

const {
  actualizarCurso,
  crearCurso,
  eliminarCurso,
  listarCursos,
  obtenerCurso,
} = await import('../src/controllers/cursoController.js');

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('cursoController', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockFind.mockReset();
    mockFindOne.mockReset();
    mockCreate.mockReset();
    mockFindById.mockReset();
    mockFindByIdAndDelete.mockReset();
    mockUnlink.mockReset().mockResolvedValue(undefined);
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('lista cursos activos y normaliza la categoría', async () => {
    // Arrange: simula la consulta ordenada del modelo.
    const cursos = [{ _id: 'curso-1', nombre: 'Carro', activo: true }];
    const sort = jest.fn().mockResolvedValue(cursos);
    mockFind.mockReturnValue({ sort });
    const req = { query: { categoria: 'a1' } };
    const res = createResponse();
    const next = jest.fn();

    // Act: ejecuta el controlador.
    await listarCursos(req, res, next);

    // Assert: filtra por activos/categoría y responde 200.
    expect(mockFind).toHaveBeenCalledWith({ activo: true, categoria: 'A1' });
    expect(sort).toHaveBeenCalledWith({ nombre: 1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: cursos })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('reenvía errores al listar cursos', async () => {
    // Arrange: fuerza el rechazo de la consulta.
    const error = new Error('Database unavailable');
    mockFind.mockImplementation(() => {
      throw error;
    });
    const req = { query: {} };
    const res = createResponse();
    const next = jest.fn();

    // Act: ejecuta el controlador con la consulta fallida.
    await listarCursos(req, res, next);

    // Assert: el error se entrega al middleware de Express.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('obtiene un curso existente por ID', async () => {
    // Arrange: prepara el curso devuelto por el modelo.
    const curso = { _id: 'curso-1', nombre: 'Carro', activo: true };
    mockFindOne.mockResolvedValue(curso);
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();
    const next = jest.fn();

    // Act: solicita el curso.
    await obtenerCurso(req, res, next);

    // Assert: limita la búsqueda a cursos activos y responde 200.
    expect(mockFindOne).toHaveBeenCalledWith({
      _id: 'curso-1',
      activo: true,
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: curso })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 404 cuando el curso solicitado no existe', async () => {
    // Arrange: simula que no se encontró el curso.
    mockFindOne.mockResolvedValue(null);
    const req = { params: { id: 'inexistente' } };
    const res = createResponse();

    // Act: solicita el curso inexistente.
    await obtenerCurso(req, res, jest.fn());

    // Assert: responde con not found.
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Curso no encontrado',
    });
  });

  it('reenvía errores al obtener un curso', async () => {
    // Arrange: simula un error de base de datos.
    const error = new Error('Query failed');
    mockFindOne.mockRejectedValue(error);
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();
    const next = jest.fn();

    // Act: ejecuta la consulta fallida.
    await obtenerCurso(req, res, next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('crea un curso y agrega el nombre del archivo cargado', async () => {
    // Arrange: prepara el cuerpo y el archivo simulado.
    const curso = { _id: 'curso-1', nombre: 'Carro', imagen: 'carro.jpg' };
    mockCreate.mockResolvedValue(curso);
    const req = {
      body: { nombre: 'Carro', categoria: 'B1' },
      file: { filename: 'carro.jpg' },
    };
    const res = createResponse();
    const next = jest.fn();

    // Act: crea el curso.
    await crearCurso(req, res, next);

    // Assert: crea con datos simulados y responde 201.
    expect(mockCreate).toHaveBeenCalledWith({
      nombre: 'Carro',
      categoria: 'B1',
      imagen: 'carro.jpg',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: curso })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('reenvía errores al crear un curso', async () => {
    // Arrange: configura el rechazo de la operación create.
    const error = new Error('Create failed');
    mockCreate.mockRejectedValue(error);
    const req = { body: {} };
    const res = createResponse();
    const next = jest.fn();

    // Act: intenta crear el curso.
    await crearCurso(req, res, next);

    // Assert: entrega el error a Express.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('actualiza un curso existente', async () => {
    // Arrange: prepara un documento simulado con save().
    const curso = {
      _id: 'curso-1',
      nombre: 'Nombre anterior',
      imagen: '',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(curso);
    const req = {
      params: { id: 'curso-1' },
      body: { nombre: 'Nombre nuevo' },
    };
    const res = createResponse();
    const next = jest.fn();

    // Act: actualiza el curso.
    await actualizarCurso(req, res, next);

    // Assert: aplica los cambios, guarda y responde 200.
    expect(curso.nombre).toBe('Nombre nuevo');
    expect(curso.save).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: curso })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('reemplaza la imagen y elimina la anterior después de guardar', async () => {
    // Arrange: simula un curso con imagen previa y una nueva carga.
    const curso = {
      _id: 'curso-1',
      nombre: 'Carro',
      imagen: 'anterior.jpg',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(curso);
    const req = {
      params: { id: 'curso-1' },
      body: {},
      file: { filename: 'nueva.jpg' },
    };
    const res = createResponse();

    // Act: actualiza y reemplaza la imagen.
    await actualizarCurso(req, res, jest.fn());

    // Assert: guarda el nuevo nombre y elimina el archivo anterior mediante el mock.
    expect(curso.imagen).toBe('nueva.jpg');
    expect(curso.save).toHaveBeenCalledTimes(1);
    expect(mockUnlink).toHaveBeenCalledWith(
      expect.stringMatching(/[\\/]anterior\.jpg$/)
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('no elimina la imagen si el archivo cargado reemplaza por el mismo nombre', async () => {
    // Arrange: el nombre de la imagen existente coincide con el nuevo archivo.
    const curso = {
      _id: 'curso-1',
      imagen: 'misma.jpg',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(curso);
    const req = {
      params: { id: 'curso-1' },
      body: {},
      file: { filename: 'misma.jpg' },
    };
    const res = createResponse();

    // Act: procesa la actualización de la imagen.
    await actualizarCurso(req, res, jest.fn());

    // Assert: guarda, pero evita borrar el archivo que sigue en uso.
    expect(curso.save).toHaveBeenCalledTimes(1);
    expect(mockUnlink).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('responde 404 al actualizar un curso inexistente', async () => {
    // Arrange: simula que findById no encuentra el curso.
    mockFindById.mockResolvedValue(null);
    const req = { params: { id: 'inexistente' }, body: { nombre: 'Nuevo' } };
    const res = createResponse();

    // Act: intenta actualizarlo.
    await actualizarCurso(req, res, jest.fn());

    // Assert: responde 404 sin intentar guardar.
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Curso no encontrado',
    });
  });

  it('reenvía errores al actualizar un curso', async () => {
    // Arrange: simula un error en la búsqueda del documento.
    const error = new Error('Update failed');
    mockFindById.mockRejectedValue(error);
    const req = { params: { id: 'curso-1' }, body: {} };
    const res = createResponse();
    const next = jest.fn();

    // Act: intenta actualizar el curso.
    await actualizarCurso(req, res, next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('elimina un curso existente', async () => {
    // Arrange: simula un curso sin imagen para evitar cualquier operación de archivo.
    const curso = { _id: 'curso-1', imagen: '' };
    mockFindByIdAndDelete.mockResolvedValue(curso);
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();
    const next = jest.fn();

    // Act: elimina el curso.
    await eliminarCurso(req, res, next);

    // Assert: elimina mediante el modelo y responde con éxito.
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('curso-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: null })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('elimina también la imagen asociada al curso', async () => {
    // Arrange: devuelve un curso con una imagen cuyo borrado está simulado.
    mockFindByIdAndDelete.mockResolvedValue({
      _id: 'curso-1',
      imagen: 'curso.jpg',
    });
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();

    // Act: elimina el curso.
    await eliminarCurso(req, res, jest.fn());

    // Assert: solicita el borrado del archivo y finaliza con éxito.
    expect(mockUnlink).toHaveBeenCalledWith(
      expect.stringMatching(/[\\/]curso\.jpg$/)
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('ignora ENOENT al eliminar la imagen del curso', async () => {
    // Arrange: simula que el archivo ya no existe en disco.
    const missingFile = Object.assign(new Error('File not found'), {
      code: 'ENOENT',
    });
    mockUnlink.mockRejectedValue(missingFile);
    mockFindByIdAndDelete.mockResolvedValue({
      _id: 'curso-1',
      imagen: 'ya-no-existe.jpg',
    });
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();

    // Act: elimina el curso y procesa el archivo ausente.
    await eliminarCurso(req, res, jest.fn());

    // Assert: ENOENT no bloquea la respuesta satisfactoria.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('registra errores distintos de ENOENT al borrar la imagen', async () => {
    // Arrange: simula un error de permisos al eliminar el archivo.
    const permissionError = Object.assign(new Error('Permission denied'), {
      code: 'EACCES',
    });
    mockUnlink.mockRejectedValue(permissionError);
    mockFindByIdAndDelete.mockResolvedValue({
      _id: 'curso-1',
      imagen: 'protegida.jpg',
    });
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();

    // Act: elimina el curso y deja que el controlador gestione el fallo del archivo.
    await eliminarCurso(req, res, jest.fn());

    // Assert: registra el fallo de archivo, pero completa la respuesta de negocio.
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'No se pudo eliminar la imagen:',
      permissionError
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('responde 404 al eliminar un curso inexistente', async () => {
    // Arrange: simula que el ID no corresponde a ningún curso.
    mockFindByIdAndDelete.mockResolvedValue(null);
    const req = { params: { id: 'inexistente' } };
    const res = createResponse();

    // Act: intenta eliminarlo.
    await eliminarCurso(req, res, jest.fn());

    // Assert: responde 404.
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Curso no encontrado',
    });
  });

  it('reenvía errores al eliminar un curso', async () => {
    // Arrange: simula un error de base de datos.
    const error = new Error('Delete failed');
    mockFindByIdAndDelete.mockRejectedValue(error);
    const req = { params: { id: 'curso-1' } };
    const res = createResponse();
    const next = jest.fn();

    // Act: ejecuta la eliminación fallida.
    await eliminarCurso(req, res, next);

    // Assert: reenvía el error.
    expect(next).toHaveBeenCalledWith(error);
  });
});
