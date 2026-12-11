import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockAggregate = jest.fn();

jest.unstable_mockModule('../src/models/Evaluacion.js', () => ({
  default: { create: mockCreate, find: mockFind, aggregate: mockAggregate },
}));
jest.unstable_mockModule('../src/models/Instructor.js', () => ({
  default: { collection: { name: 'instructors' } },
}));

const {
  crearEvaluacion,
  obtenerEstadisticasEvaluaciones,
  obtenerEvaluaciones,
} = await import('../src/controllers/evaluacionController.js');

const crearResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('controlador de evaluaciones', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockFind.mockReset();
    mockAggregate.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('crea una evaluación y asigna siempre el estudiante autenticado', async () => {
    const saved = { _id: 'evaluacion-1', estudianteId: 'estudiante-1' };
    mockCreate.mockResolvedValue(saved);
    const res = crearResponse();

    await crearEvaluacion(
      {
        usuario: { id: 'estudiante-1' },
        body: {
          instructor: 'Ana Ruiz',
          curso: 'A2',
          calificacionTeoria: 4,
          calificacionPractica: 5,
          comentario: 'Muy buena clase',
          estudianteId: 'otro-estudiante',
        },
      },
      res,
      jest.fn()
    );

    expect(mockCreate).toHaveBeenCalledWith({
      instructor: 'Ana Ruiz',
      curso: 'A2',
      calificacionTeoria: 4,
      calificacionPractica: 5,
      comentario: 'Muy buena clase',
      estudianteId: 'estudiante-1',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: saved })
    );
  });

  it('filtra las evaluaciones por estudiante y ordena las más recientes primero', async () => {
    const evaluaciones = [{ _id: 'evaluacion-2' }];
    const query = { sort: jest.fn().mockResolvedValue(evaluaciones) };
    mockFind.mockReturnValue(query);
    const res = crearResponse();

    await obtenerEvaluaciones(
      { usuario: { id: 'estudiante-2' } },
      res,
      jest.fn()
    );

    expect(mockFind).toHaveBeenCalledWith({ estudianteId: 'estudiante-2' });
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('propaga errores de persistencia al middleware de Express', async () => {
    const error = new Error('DB no disponible');
    mockCreate.mockRejectedValue(error);
    const next = jest.fn();

    await crearEvaluacion(
      { usuario: { id: 'estudiante-1' }, body: {} },
      crearResponse(),
      next
    );

    expect(next).toHaveBeenCalledWith(error);
  });

  it('propaga errores de consulta al middleware de Express', async () => {
    const error = new Error('Consulta no disponible');
    mockFind.mockReturnValue({
      sort: jest.fn().mockRejectedValue(error),
    });
    const next = jest.fn();

    await obtenerEvaluaciones(
      { usuario: { id: 'estudiante-1' } },
      crearResponse(),
      next
    );

    expect(next).toHaveBeenCalledWith(error);
  });

  it('devuelve los promedios globales y agrupados por instructor', async () => {
    const resultado = {
      resumen: { promedioTeorico: 4.2, promedioPractico: 4.6, totalEvaluaciones: 3 },
      instructores: [{ instructor: { nombre: 'Ana Ruiz' }, totalEvaluaciones: 3 }],
    };
    const allowDiskUse = jest.fn().mockResolvedValue([resultado]);
    mockAggregate.mockReturnValue({ allowDiskUse });
    const res = crearResponse();

    await obtenerEstadisticasEvaluaciones({}, res, jest.fn());

    expect(mockAggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ $facet: expect.any(Object) }),
      ])
    );
    expect(allowDiskUse).toHaveBeenCalledWith(true);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: resultado })
    );
  });

  it('propaga errores de agregación al middleware de Express', async () => {
    const error = new Error('Agregación no disponible');
    mockAggregate.mockReturnValue({
      allowDiskUse: jest.fn().mockRejectedValue(error),
    });
    const next = jest.fn();

    await obtenerEstadisticasEvaluaciones({}, crearResponse(), next);

    expect(next).toHaveBeenCalledWith(error);
  });
});
