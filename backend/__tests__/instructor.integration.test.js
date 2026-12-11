import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockFind = jest.fn();
const mockCreate = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../src/models/Instructor.js', () => ({
  default: {
    find: mockFind,
    create: mockCreate,
    findById: mockFindById,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));
jest.unstable_mockModule('../src/models/usuario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Horario.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/curso.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Novedad.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Servicio.js', () => ({ default: {} }));
jest.unstable_mockModule('../src/models/Solicitud.js', () => ({ default: {} }));

jest.unstable_mockModule('../src/middlewares/authMiddleware.js', () => ({
  proteger: (req, res, next) => {
    const usuarios = {
      'Bearer admin-token': { id: 'admin-1', rol: 'admin' },
      'Bearer estudiante-token': { id: 'estudiante-1', rol: 'estudiante' },
    };
    const usuario = usuarios[req.get('authorization')];
    if (!usuario) {
      return res.status(401).json({ success: false, message: 'Se requiere autenticación' });
    }
    req.usuario = usuario;
    return next();
  },
}));

const autorizar = (...roles) => (req, res, next) => {
  if (!req.usuario) {
    return res.status(401).json({ success: false, message: 'Se requiere autenticación' });
  }
  if (!roles.includes(req.usuario.rol)) {
    return res.status(403).json({ success: false, message: 'Acceso denegado' });
  }
  return next();
};

jest.unstable_mockModule('../src/middlewares/roleMiddleware.js', () => ({
  autorizarRoles: (...roles) => autorizar(...roles),
  checkRole: (roles) => autorizar(...roles),
}));
jest.unstable_mockModule('../src/middlewares/multer.js', () => ({
  default: {},
  subirDocumento: (_req, _res, next) => next(),
  subirDocumentos: (_req, _res, next) => next(),
  subirImagenCurso: (_req, _res, next) => next(),
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: jest.fn() },
}));

const { default: app } = await import('../src/app.js');
const api = '/api/v1/instructores';
const instructorId = '507f1f77bcf86cd799439011';
const instructorDatos = {
  nombre: 'Carlos Pérez',
  cedula: '123456789',
  ensenanza: 'carro',
};
const conAdmin = (peticion) => peticion.set('Authorization', 'Bearer admin-token');
const conEstudiante = (peticion) =>
  peticion.set('Authorization', 'Bearer estudiante-token');

describe('rutas de instructores', () => {
  beforeEach(() => {
    mockFind.mockReset();
    mockCreate.mockReset();
    mockFindById.mockReset();
    mockFindByIdAndDelete.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('permite consultar públicamente solo nombre y enseñanza', async () => {
    const instructores = [{
      _id: instructorId,
      nombre: instructorDatos.nombre,
      ensenanza: instructorDatos.ensenanza,
    }];
    const lean = jest.fn().mockResolvedValue(instructores);
    const sort = jest.fn().mockReturnValue({ lean });
    const select = jest.fn().mockReturnValue({ sort });
    mockFind.mockReturnValue({ select });

    const response = await request(app).get(api);

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(instructores);
    expect(mockFind).toHaveBeenCalledWith();
    expect(select).toHaveBeenCalledWith('_id nombre ensenanza');
    expect(sort).toHaveBeenCalledWith({ nombre: 1 });
  });

  it('crea instructor y rechaza duplicados o datos inválidos', async () => {
    const instructor = { _id: instructorId, ...instructorDatos };
    mockCreate.mockResolvedValue(instructor);

    const sinToken = await request(app).post(api).send(instructorDatos);
    const estudiante = await conEstudiante(request(app).post(api).send(instructorDatos));
    const creado = await conAdmin(request(app).post(api).send(instructorDatos));

    expect(sinToken.statusCode).toBe(401);
    expect(estudiante.statusCode).toBe(403);
    expect(creado.statusCode).toBe(201);
    expect(creado.body.data).toEqual(instructor);
    expect(mockCreate).toHaveBeenCalledWith(instructorDatos);

    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error('Duplicate key'), { code: 11000 })
    );
    const duplicado = await conAdmin(request(app).post(api).send(instructorDatos));
    expect(duplicado.statusCode).toBe(409);
    expect(duplicado.body.message).toMatch(/cédula/i);

    const invalido = await conAdmin(
      request(app).post(api).send({ ...instructorDatos, ensenanza: 'avion' })
    );
    expect(invalido.statusCode).toBe(400);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('actualiza un instructor existente y valida ID, permisos y campos', async () => {
    const instructor = {
      _id: instructorId,
      nombre: 'Nombre anterior',
      cedula: '123',
      ensenanza: 'moto',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(instructor);

    const sinToken = await request(app).put(`${api}/${instructorId}`).send(instructorDatos);
    const estudiante = await conEstudiante(
      request(app).put(`${api}/${instructorId}`).send(instructorDatos)
    );
    const invalido = await conAdmin(request(app).put(`${api}/id-invalido`).send(instructorDatos));
    const camposInvalidos = await conAdmin(
      request(app).put(`${api}/${instructorId}`).send({ ...instructorDatos, ensenanza: 'avion' })
    );
    const actualizado = await conAdmin(
      request(app).put(`${api}/${instructorId}`).send(instructorDatos)
    );

    expect(sinToken.statusCode).toBe(401);
    expect(estudiante.statusCode).toBe(403);
    expect(invalido.statusCode).toBe(400);
    expect(camposInvalidos.statusCode).toBe(400);
    expect(actualizado.statusCode).toBe(200);
    expect(instructor.nombre).toBe(instructorDatos.nombre);
    expect(instructor.save).toHaveBeenCalledTimes(1);

    mockFindById.mockResolvedValueOnce(null);
    const noEncontrado = await conAdmin(
      request(app).put(`${api}/${instructorId}`).send(instructorDatos)
    );
    expect(noEncontrado.statusCode).toBe(404);
  });

  it('elimina un instructor existente y responde 404 si no existe', async () => {
    mockFindByIdAndDelete.mockResolvedValue({ _id: instructorId });
    const sinToken = await request(app).delete(`${api}/${instructorId}`);
    const estudiante = await conEstudiante(request(app).delete(`${api}/${instructorId}`));
    const invalido = await conAdmin(request(app).delete(`${api}/id-invalido`));
    const eliminado = await conAdmin(request(app).delete(`${api}/${instructorId}`));

    expect(sinToken.statusCode).toBe(401);
    expect(estudiante.statusCode).toBe(403);
    expect(invalido.statusCode).toBe(400);
    expect(eliminado.statusCode).toBe(200);
    expect(eliminado.body.data).toBeNull();
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith(instructorId);

    mockFindByIdAndDelete.mockResolvedValueOnce(null);
    const noEncontrado = await conAdmin(request(app).delete(`${api}/${instructorId}`));
    expect(noEncontrado.statusCode).toBe(404);
  });
});
