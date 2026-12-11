import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockAggregate = jest.fn();

jest.unstable_mockModule('../src/models/Evaluacion.js', () => ({
  default: { create: mockCreate, find: mockFind, aggregate: mockAggregate },
}));
jest.unstable_mockModule('../src/models/Instructor.js', () => ({
  default: { collection: { name: 'instructors' } },
}));
jest.unstable_mockModule('../src/middlewares/authMiddleware.js', () => ({
  proteger: (req, res, next) => {
    const token = req.get('authorization');
    const usuarios = {
      'Bearer token-estudiante-1': { id: 'estudiante-1', rol: 'estudiante' },
      'Bearer token-estudiante-2': { id: 'estudiante-2', rol: 'estudiante' },
      'Bearer token-admin': { id: 'admin-1', rol: 'admin' },
    };
    const usuario = usuarios[token];
    if (!usuario) {
      return res.status(401).json({ success: false, message: 'No autenticado' });
    }
    req.usuario = usuario;
    return next();
  },
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: jest.fn(() => ({ sendMail: jest.fn() })) },
}));

const { default: app } = await import('../src/app.js');

describe('rutas de evaluaciones', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockFind.mockReset();
    mockAggregate.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const payload = {
    instructor: 'Ana Ruiz',
    curso: 'A2',
    calificacionTeoria: 4,
    calificacionPractica: 5,
    comentario: 'Excelente',
  };

  it('requiere autenticación y permite POST solo a estudiantes', async () => {
    const sinToken = await request(app).post('/api/v1/evaluaciones').send(payload);
    expect(sinToken.statusCode).toBe(401);

    const noEstudiante = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-admin')
      .send(payload);
    expect(noEstudiante.statusCode).toBe(403);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('crea evaluación, ignora el estudiante del cliente y valida las estrellas', async () => {
    const saved = { _id: 'evaluacion-1', estudianteId: 'estudiante-1', ...payload };
    mockCreate.mockResolvedValue(saved);

    const creada = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send({ ...payload, estudianteId: 'estudiante-2' });

    expect(creada.statusCode).toBe(201);
    expect(creada.body.success).toBe(true);
    expect(mockCreate).toHaveBeenCalledWith({
      ...payload,
      estudianteId: 'estudiante-1',
    });

    const invalida = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send({ ...payload, calificacionTeoria: 6 });
    expect(invalida.statusCode).toBe(400);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('crea evaluación con los 15 valores de la escala Likert', async () => {
    const respuestas = { p1: 1, p2: 2, p3: 3, p4: 4, p5: 5 };
    const payloadEstructurado = {
      teorico: respuestas,
      practico: respuestas,
      satisfaccionGeneral: respuestas,
      comentario: 'Buena atención',
    };
    mockCreate.mockResolvedValue({
      _id: 'evaluacion-2',
      estudianteId: 'estudiante-1',
      ...payloadEstructurado,
    });

    const vacia = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send({});
    expect(vacia.statusCode).toBe(400);

    const creada = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send(payloadEstructurado);

    expect(creada.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith({
      ...payloadEstructurado,
      estudianteId: 'estudiante-1',
    });

    const incompleta = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send({
        ...payloadEstructurado,
        satisfaccionGeneral: { ...respuestas, p5: undefined },
      });
    expect(incompleta.statusCode).toBe(400);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('guarda evaluación por instructor con dos bloques de respuestas', async () => {
    const respuestas = { p1: 1, p2: 2, p3: 3, p4: 4, p5: 5 };
    const payloadInstructor = {
      instructorId: '507f1f77bcf86cd799439011',
      tipoEvaluacion: 'teorico',
      respuestasInstructor: respuestas,
      satisfaccionGeneral: respuestas,
      comentario: 'Buena atención',
    };
    mockCreate.mockResolvedValue({
      _id: 'evaluacion-3',
      estudianteId: 'estudiante-1',
      ...payloadInstructor,
    });

    const creada = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send(payloadInstructor);

    expect(creada.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith({
      ...payloadInstructor,
      estudianteId: 'estudiante-1',
    });

    const incompleta = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send({
        ...payloadInstructor,
        respuestasInstructor: { ...respuestas, p5: undefined },
      });
    expect(incompleta.statusCode).toBe(400);

    const tipoInvalido = await request(app)
      .post('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-1')
      .send({ ...payloadInstructor, tipoEvaluacion: 'administrativo' });
    expect(tipoInvalido.statusCode).toBe(400);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('GET requiere estudiante y consulta únicamente sus propios registros', async () => {
    const evaluaciones = [{ _id: 'evaluacion-2' }];
    const query = { sort: jest.fn().mockResolvedValue(evaluaciones) };
    mockFind.mockReturnValue(query);

    const sinToken = await request(app).get('/api/v1/evaluaciones');
    expect(sinToken.statusCode).toBe(401);
    const noEstudiante = await request(app)
      .get('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-admin');
    expect(noEstudiante.statusCode).toBe(403);

    const response = await request(app)
      .get('/api/v1/evaluaciones')
      .set('Authorization', 'Bearer token-estudiante-2');

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(evaluaciones);
    expect(mockFind).toHaveBeenCalledWith({ estudianteId: 'estudiante-2' });
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
  });

  it('protege las estadísticas para administradores y entrega la agregación', async () => {
    const resultado = [{
      resumen: { promedioTeorico: 4, promedioPractico: 5, totalEvaluaciones: 1 },
      instructores: [],
    }];
    mockAggregate.mockReturnValue({
      allowDiskUse: jest.fn().mockResolvedValue(resultado),
    });

    const sinToken = await request(app).get('/api/v1/evaluaciones/estadisticas');
    expect(sinToken.statusCode).toBe(401);

    const noAdmin = await request(app)
      .get('/api/v1/evaluaciones/estadisticas')
      .set('Authorization', 'Bearer token-estudiante-1');
    expect(noAdmin.statusCode).toBe(403);

    const response = await request(app)
      .get('/api/v1/evaluaciones/estadisticas')
      .set('Authorization', 'Bearer token-admin');

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(resultado[0]);
    expect(mockAggregate).toHaveBeenCalledTimes(1);
  });
});
