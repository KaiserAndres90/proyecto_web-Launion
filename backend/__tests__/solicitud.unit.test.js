import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockSendMail = jest.fn();
const mockCreateTransport = jest.fn(() => ({ sendMail: mockSendMail }));

jest.unstable_mockModule('../src/models/Solicitud.js', () => ({
  default: { create: mockCreate, find: mockFind, findById: mockFindById },
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: mockCreateTransport },
}));

const {
  actualizarEstado,
  crearSolicitud: createSolicitud,
  listarSolicitudes,
  obtenerSolicitud,
  responderSolicitud,
} = await import('../src/controllers/solicitudController.js');

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('crearSolicitud', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockCreate.mockReset();
    mockFind.mockReset();
    mockFindById.mockReset();
    mockSendMail.mockReset().mockResolvedValue(undefined);
    mockCreateTransport.mockReset().mockReturnValue({ sendMail: mockSendMail });
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('creates a solicitud successfully', async () => {
    // Arrange: simulate a saved document and prepare Express request/response objects.
    const savedSolicitud = {
      _id: 'solicitud-1',
      nombre: 'Ana Pérez',
      correo: 'ana@example.com',
      telefono: '3001234567',
      estado: 'Recibida',
      curso: '',
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    };
    mockCreate.mockResolvedValue(savedSolicitud);
    const req = {
      body: {
        nombre: 'Ana Pérez',
        correo: 'ANA@EXAMPLE.COM',
        telefono: '3001234567',
      },
    };
    const res = createResponse();
    const next = jest.fn();

    // Act: invoke the controller.
    await createSolicitud(req, res, next);

    // Assert: the model receives normalized data and the controller returns 201.
    expect(mockCreate).toHaveBeenCalledWith({
      nombre: 'Ana Pérez',
      correo: 'ana@example.com',
      telefono: '3001234567',
      tipo: 'contacto',
      curso: '',
      cursoInteres: undefined,
      mensaje: '',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: savedSolicitud,
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('passes database errors to the Express error handler', async () => {
    // Arrange: make the mocked database operation reject.
    const databaseError = new Error('Database unavailable');
    mockCreate.mockRejectedValue(databaseError);
    const req = {
      body: {
        nombre: 'Ana Pérez',
        correo: 'ana@example.com',
        telefono: '3001234567',
      },
    };
    const res = createResponse();
    const next = jest.fn();

    // Act: invoke the controller with the failing model.
    await createSolicitud(req, res, next);

    // Assert: the error is forwarded rather than hidden.
    expect(next).toHaveBeenCalledWith(databaseError);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('creates a solicitud using alternate email and optional fallback data', async () => {
    // Arrange: omit primary email, tipo, and a string course.
    const savedSolicitud = {
      _id: 'solicitud-2',
      nombre: 'Luis',
      correo: 'luis@example.com',
      telefono: '3101234567',
      curso: '',
      estado: 'Recibida',
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    };
    mockCreate.mockResolvedValue(savedSolicitud);
    const req = {
      body: {
        nombre: 'Luis',
        email: ' LUIS@EXAMPLE.COM ',
        telefono: '3101234567',
        curso: 5,
        mensaje: 'Mensaje directo',
      },
    };
    const res = createResponse();

    // Act: invoke the controller using the email alias.
    await createSolicitud(req, res, jest.fn());

    // Assert: values are normalized/defaulted without a real database call.
    expect(mockCreate).toHaveBeenCalledWith({
      nombre: 'Luis',
      correo: 'luis@example.com',
      telefono: '3101234567',
      tipo: 'contacto',
      curso: '',
      cursoInteres: undefined,
      mensaje: 'Mensaje directo',
    });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('uses the trimmed course name as the fallback message', async () => {
    // Arrange: provide a string course and an empty message to exercise both true branches.
    mockCreate.mockResolvedValue({
      _id: 'solicitud-5',
      nombre: 'Ana',
      correo: 'ana@example.com',
      telefono: '3001234567',
      curso: 'B1',
      estado: 'Recibida',
      createdAt: new Date(),
    });
    const res = createResponse();

    // Act: create a solicitud with a course but no custom message.
    await createSolicitud(
      {
        body: {
          nombre: 'Ana',
          correo: 'ana@example.com',
          telefono: '3001234567',
          curso: ' B1 ',
          mensaje: '',
        },
      },
      res,
      jest.fn()
    );

    // Assert: trims the course and derives the default message.
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        curso: 'B1',
        mensaje: 'Curso de interés: B1',
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it.each([
    { nombre: '', correo: 'ana@example.com', telefono: '3001234567' },
    { nombre: 'Ana', correo: '', email: '', telefono: '3001234567' },
    { nombre: 'Ana', correo: 'ana@example.com', telefono: '' },
  ])('rejects missing required creation fields', async (body) => {
    // Arrange: prepare a request missing at least one required field.
    const res = createResponse();

    // Act: invoke the controller.
    await createSolicitud({ body }, res, jest.fn());

    // Assert: returns 400 and skips persistence.
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('logs notification configuration absence without failing creation', async () => {
    // Arrange: simulate a saved solicitud while email settings remain absent.
    mockCreate.mockResolvedValue({
      _id: 'solicitud-3',
      nombre: 'Ana',
      correo: 'ana@example.com',
      telefono: '3001234567',
      curso: '',
      estado: 'Recibida',
      createdAt: new Date(),
    });
    const res = createResponse();

    // Act: create a solicitud without mail configuration.
    await createSolicitud(
      {
        body: {
          nombre: 'Ana',
          correo: 'ana@example.com',
          telefono: '3001234567',
        },
      },
      res,
      jest.fn()
    );

    // Assert: records the missing config while preserving success.
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Faltan variables de entorno')
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('does not fail solicitud creation when notification sending fails', async () => {
    // Arrange: configure the email mock to reject after persistence succeeds.
    const originalEmail = process.env.EMAIL_NODE;
    const originalPass = process.env.PASS_NODE;
    process.env.EMAIL_NODE = 'admin@example.com';
    process.env.PASS_NODE = 'secret';
    mockCreate.mockResolvedValue({
      _id: 'solicitud-4',
      nombre: 'Ana',
      correo: 'ana@example.com',
      telefono: '3001234567',
      curso: '',
      estado: 'Recibida',
      createdAt: new Date(),
    });
    const mailError = new Error('SMTP failed');
    mockSendMail.mockRejectedValue(mailError);
    const res = createResponse();

    // Act: create the solicitud and let the mail operation fail.
    await createSolicitud(
      {
        body: {
          nombre: 'Ana',
          correo: 'ana@example.com',
          telefono: '3001234567',
        },
      },
      res,
      jest.fn()
    );

    // Assert: mail failure is logged and the successful API response remains.
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[mailer] Error enviando notificación de solicitud:',
      mailError
    );
    expect(res.status).toHaveBeenCalledWith(201);
    if (originalEmail === undefined) delete process.env.EMAIL_NODE;
    else process.env.EMAIL_NODE = originalEmail;
    if (originalPass === undefined) delete process.env.PASS_NODE;
    else process.env.PASS_NODE = originalPass;
  });

  it('lists solicitudes using state and normalized email filters', async () => {
    // Arrange: prepare a Mongoose-like populated and sorted query.
    const rows = [{ _id: 'solicitud-1' }];
    const query = { populate: jest.fn(), sort: jest.fn() };
    query.populate.mockReturnValue(query);
    query.sort.mockResolvedValue(rows);
    mockFind.mockReturnValue(query);
    const res = createResponse();

    // Act: request a filtered list.
    await listarSolicitudes(
      { query: { estado: 'Recibida', email: ' ANA@EXAMPLE.COM ' } },
      res,
      jest.fn()
    );

    // Assert: filters, populate, sort, and response are correct.
    expect(mockFind).toHaveBeenCalledWith({
      estado: 'Recibida',
      $or: [{ correo: 'ana@example.com' }, { email: 'ana@example.com' }],
    });
    expect(query.populate).toHaveBeenCalledWith(
      'cursoInteres',
      'nombre categoria'
    );
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('passes list-query errors to next', async () => {
    // Arrange: simulate a rejected sort operation.
    const error = new Error('List failed');
    const query = { populate: jest.fn(), sort: jest.fn() };
    query.populate.mockReturnValue(query);
    query.sort.mockRejectedValue(error);
    mockFind.mockReturnValue(query);
    const next = jest.fn();

    // Act: list solicitudes.
    await listarSolicitudes({ query: {} }, createResponse(), next);

    // Assert: forwards the database error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('obtains a solicitud, or returns not found when absent', async () => {
    // Arrange: prepare a successful populated lookup.
    const solicitud = { _id: 'solicitud-1' };
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(solicitud),
    });
    const res = createResponse();

    // Act: fetch the existing record.
    await obtenerSolicitud({ params: { id: 'solicitud-1' } }, res, jest.fn());

    // Assert: responds with the populated result.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: solicitud })
    );

    // Arrange: make the next populated lookup return null.
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(null),
    });
    const missingRes = createResponse();

    // Act: fetch a missing record.
    await obtenerSolicitud({ params: { id: 'missing' } }, missingRes, jest.fn());

    // Assert: responds 404.
    expect(missingRes.status).toHaveBeenCalledWith(404);
  });

  it('forwards errors when populating a solicitud lookup', async () => {
    // Arrange: make the Mongoose-like populated query reject.
    const error = new Error('Lookup failed');
    mockFindById.mockReturnValue({
      populate: jest.fn().mockRejectedValue(error),
    });
    const next = jest.fn();

    // Act: invoke the lookup.
    await obtenerSolicitud({ params: { id: 'solicitud-1' } }, createResponse(), next);

    // Assert: forwards the original error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('updates solicitud state with optional observations', async () => {
    // Arrange: simulate a document with save and populate methods.
    const solicitud = {
      _id: 'solicitud-1',
      estado: 'Recibida',
      observaciones: '',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(solicitud);
    const res = createResponse();

    // Act: update state and observations.
    await actualizarEstado(
      {
        params: { id: 'solicitud-1' },
        body: { estado: 'Aprobada', observaciones: 'Verificada' },
      },
      res,
      jest.fn()
    );

    // Assert: persists the new state and optional observation.
    expect(solicitud.estado).toBe('Aprobada');
    expect(solicitud.observaciones).toBe('Verificada');
    expect(solicitud.save).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('preserves observations when omitted and returns 404 for missing solicitud', async () => {
    // Arrange: prepare an existing record and a missing record result.
    const solicitud = {
      estado: 'Recibida',
      observaciones: 'Anterior',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(solicitud);

    // Act: update only the state.
    await actualizarEstado(
      { params: { id: 's1' }, body: { estado: 'En revisión' } },
      createResponse(),
      jest.fn()
    );

    // Assert: state changes while prior observations remain.
    expect(solicitud.estado).toBe('En revisión');
    expect(solicitud.observaciones).toBe('Anterior');

    // Arrange: make lookup return no record.
    mockFindById.mockResolvedValue(null);
    const res = createResponse();

    // Act: update missing record.
    await actualizarEstado(
      { params: { id: 'missing' }, body: { estado: 'Aprobada' } },
      res,
      jest.fn()
    );

    // Assert: returns not found.
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('forwards state-update errors to next', async () => {
    // Arrange: simulate a failed lookup.
    const error = new Error('Update failed');
    mockFindById.mockRejectedValue(error);
    const next = jest.fn();

    // Act: attempt the update.
    await actualizarEstado(
      { params: { id: 's1' }, body: { estado: 'Aprobada' } },
      createResponse(),
      next
    );

    // Assert: forwards the error.
    expect(next).toHaveBeenCalledWith(error);
  });

  it('validates reply existence, non-empty message, and mail configuration', async () => {
    // Arrange: test missing solicitud response.
    mockFindById.mockResolvedValue(null);
    const missingRes = createResponse();

    // Act: reply to a missing record.
    await responderSolicitud(
      { params: { id: 'missing' }, body: { respuesta: 'Hola' } },
      missingRes,
      jest.fn()
    );

    // Assert: returns not found.
    expect(missingRes.status).toHaveBeenCalledWith(404);

    // Arrange: return a record but provide an empty reply.
    mockFindById.mockResolvedValue({ _id: 's1' });
    const emptyRes = createResponse();

    // Act: submit whitespace.
    await responderSolicitud(
      { params: { id: 's1' }, body: { respuesta: '   ' } },
      emptyRes,
      jest.fn()
    );

    // Assert: returns 400 before checking email configuration.
    expect(emptyRes.status).toHaveBeenCalledWith(400);

    // Arrange: use valid reply text but leave email configuration unset.
    const noMailRes = createResponse();

    // Act: attempt the reply.
    await responderSolicitud(
      { params: { id: 's1' }, body: { respuesta: 'Confirmado' } },
      noMailRes,
      jest.fn()
    );

    // Assert: returns the configuration error without sending mail.
    expect(noMailRes.status).toHaveBeenCalledWith(500);
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it('sends reply and updates the solicitud to Contactado', async () => {
    // Arrange: set mail configuration and a simulated solicitud.
    const originalEmail = process.env.EMAIL_NODE;
    const originalPass = process.env.PASS_NODE;
    process.env.EMAIL_NODE = 'admin@example.com';
    process.env.PASS_NODE = 'pass';
    const solicitud = {
      _id: 's1',
      nombre: 'Ana',
      correo: 'ana@example.com',
      curso: 'A2',
      estado: 'Recibida',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(solicitud);
    const res = createResponse();

    // Act: send a reply.
    await responderSolicitud(
      { params: { id: 's1' }, body: { respuesta: '  Confirmado  ' } },
      res,
      jest.fn()
    );

    // Assert: sends mail and updates document state/observations.
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'admin@example.com',
        to: 'ana@example.com',
        text: expect.stringContaining('Confirmado'),
      })
    );
    expect(solicitud.estado).toBe('Contactado');
    expect(solicitud.observaciones).toBe('Confirmado');
    expect(solicitud.save).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    if (originalEmail === undefined) delete process.env.EMAIL_NODE;
    else process.env.EMAIL_NODE = originalEmail;
    if (originalPass === undefined) delete process.env.PASS_NODE;
    else process.env.PASS_NODE = originalPass;
  });

  it.each(['lookup', 'sendMail', 'save'])('forwards errors in reply flow (%s)', async (failurePoint) => {
    // Arrange: induce an error at the selected point in the reply workflow.
    const error = new Error('Reply failed');
    const solicitud = {
      _id: 's1',
      nombre: 'Ana',
      correo: 'ana@example.com',
      curso: '',
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    if (failurePoint === 'lookup') {
      mockFindById.mockRejectedValue(error);
    } else {
      const originalEmail = process.env.EMAIL_NODE;
      const originalPass = process.env.PASS_NODE;
      process.env.EMAIL_NODE = 'admin@example.com';
      process.env.PASS_NODE = 'pass';
      mockFindById.mockResolvedValue(solicitud);
      if (failurePoint === 'sendMail') mockSendMail.mockRejectedValue(error);
      else solicitud.save.mockRejectedValue(error);
      solicitud._restoreEnv = () => {
        if (originalEmail === undefined) delete process.env.EMAIL_NODE;
        else process.env.EMAIL_NODE = originalEmail;
        if (originalPass === undefined) delete process.env.PASS_NODE;
        else process.env.PASS_NODE = originalPass;
      };
    }
    const next = jest.fn();

    // Act: execute the reply flow.
    await responderSolicitud(
      { params: { id: 's1' }, body: { respuesta: 'Confirmado' } },
      createResponse(),
      next
    );

    // Assert: logs and forwards the originating failure.
    expect(next).toHaveBeenCalledWith(error);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[mailer] Error enviando respuesta de solicitud:',
      error
    );
    solicitud._restoreEnv?.();
  });
});
