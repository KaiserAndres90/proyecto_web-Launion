import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockCreate = jest.fn();
const mockFindOne = jest.fn();
const mockGenerateToken = jest.fn();
const mockSendMail = jest.fn();
const mockCreateTransport = jest.fn(() => ({ sendMail: mockSendMail }));

jest.unstable_mockModule('../src/models/usuario.js', () => ({
  default: {
    create: mockCreate,
    findOne: mockFindOne,
  },
}));
jest.unstable_mockModule('../src/utils/generateToken.js', () => ({
  default: mockGenerateToken,
}));
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: mockCreateTransport },
}));

const {
  forgotPassword,
  login,
  loginEstudiante,
  obtenerPerfil,
  registrarUsuario,
} = await import('../src/controllers/authController.js');

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('authController', () => {
  let consoleErrorSpy;
  let originalEmail;
  let originalPassword;

  beforeEach(() => {
    mockCreate.mockReset();
    mockFindOne.mockReset();
    mockGenerateToken.mockReset().mockReturnValue('token-de-prueba');
    mockSendMail.mockReset().mockResolvedValue(undefined);
    mockCreateTransport.mockReset().mockReturnValue({ sendMail: mockSendMail });
    originalEmail = process.env.EMAIL_NODE;
    originalPassword = process.env.PASS_NODE;
    process.env.EMAIL_NODE = 'admin@example.com';
    process.env.PASS_NODE = 'password-de-prueba';
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    if (originalEmail === undefined) delete process.env.EMAIL_NODE;
    else process.env.EMAIL_NODE = originalEmail;
    if (originalPassword === undefined) delete process.env.PASS_NODE;
    else process.env.PASS_NODE = originalPassword;
    consoleErrorSpy.mockRestore();
  });

  it('registra un usuario y devuelve un token sin campos privados', async () => {
    // Arrange: simula el documento creado y su conversión pública.
    const usuario = {
      _id: 'usuario-1',
      rol: 'gerente',
      toObject: () => ({
        _id: 'usuario-1',
        nombre: 'Ana',
        email: 'ana@example.com',
        password: 'secreto',
        resetPasswordToken: 'reset-secreto',
        resetPasswordExpire: new Date(),
      }),
    };
    mockCreate.mockResolvedValue(usuario);
    const req = {
      body: {
        nombre: 'Ana',
        email: 'ana@example.com',
        telefono: '3001234567',
        password: 'clave-segura',
        rol: 'gerente',
      },
    };
    const res = createResponse();

    // Act: registra el usuario.
    await registrarUsuario(req, res);

    // Assert: usa el rol autorizado, genera token y filtra datos privados.
    expect(mockCreate).toHaveBeenCalledWith({
      nombre: 'Ana',
      email: 'ana@example.com',
      telefono: '3001234567',
      password: 'clave-segura',
      rol: 'gerente',
    });
    expect(mockGenerateToken).toHaveBeenCalledWith('usuario-1', 'gerente');
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      token: 'token-de-prueba',
      data: { _id: 'usuario-1', nombre: 'Ana', email: 'ana@example.com' },
    });
  });

  it('usa el rol predeterminado si el rol no está permitido', async () => {
    // Arrange: prepara un usuario con rol no permitido.
    const usuario = {
      _id: 'usuario-2',
      rol: 'aux_atencion',
      toObject: () => ({ _id: 'usuario-2', rol: 'aux_atencion' }),
    };
    mockCreate.mockResolvedValue(usuario);
    const req = { body: { rol: 'desconocido' } };
    const res = createResponse();

    // Act: registra el usuario.
    await registrarUsuario(req, res);

    // Assert: persiste el rol seguro predeterminado.
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ rol: 'aux_atencion' })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('permite registrar estudiantes mediante el flujo administrativo', async () => {
    mockCreate.mockResolvedValue({
      _id: 'estudiante-1',
      rol: 'estudiante',
      toObject: () => ({ _id: 'estudiante-1', rol: 'estudiante' }),
    });
    const res = createResponse();

    await registrarUsuario(
      {
        body: {
          nombre: 'Luis',
          email: 'luis@example.com',
          rol: 'estudiante',
          categoriaCurso: 'B1',
        },
      },
      res
    );

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        rol: 'estudiante',
        categoriaCurso: 'B1',
      })
    );
    expect(mockGenerateToken).toHaveBeenCalledWith('estudiante-1', 'estudiante');
  });

  it('propaga errores de base de datos durante el registro', async () => {
    // Arrange: configura el mock de creación para rechazar.
    const error = new Error('Create failed');
    mockCreate.mockRejectedValue(error);
    const req = { body: {} };
    const res = createResponse();

    // Act y Assert: el controlador no captura este error y la promesa lo rechaza.
    await expect(registrarUsuario(req, res)).rejects.toBe(error);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('inicia sesión correctamente y devuelve los datos públicos', async () => {
    // Arrange: simula el usuario encontrado, validación de contraseña y guardado.
    const usuario = {
      _id: 'usuario-1',
      rol: 'admin',
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(true),
      save: jest.fn().mockResolvedValue(undefined),
      toObject: () => ({
        _id: 'usuario-1',
        rol: 'admin',
        password: 'secreto',
      }),
    };
    const select = jest.fn().mockResolvedValue(usuario);
    mockFindOne.mockReturnValue({ select });
    const req = { body: { email: ' ADMIN@EXAMPLE.COM ', password: 'correcta' } };
    const res = createResponse();

    // Act: autentica las credenciales.
    await login(req, res);

    // Assert: normaliza correo, guarda el acceso y devuelve éxito.
    expect(mockFindOne).toHaveBeenCalledWith({ email: 'admin@example.com' });
    expect(select).toHaveBeenCalledWith('+password');
    expect(usuario.matchPassword).toHaveBeenCalledWith('correcta');
    expect(usuario.save).toHaveBeenCalledTimes(1);
    expect(mockGenerateToken).toHaveBeenCalledWith('usuario-1', 'admin');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        resultado: 'bien',
        token: 'token-de-prueba',
        usuario: { _id: 'usuario-1', rol: 'admin' },
      })
    );
  });

  it('rechaza credenciales incorrectas', async () => {
    // Arrange: simula un usuario válido con contraseña incorrecta.
    const usuario = {
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(false),
    };
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(usuario),
    });
    const req = { body: { email: 'ana@example.com', password: 'incorrecta' } };
    const res = createResponse();

    // Act: intenta iniciar sesión.
    await login(req, res);

    // Assert: devuelve 401 sin emitir token.
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Credenciales inválidas',
    });
    expect(mockGenerateToken).not.toHaveBeenCalled();
  });

  it('rechaza usuario inexistente o inactivo', async () => {
    // Arrange: simula que la búsqueda no encuentra usuario.
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(null),
    });
    const req = { body: { email: 'nadie@example.com', password: 'clave' } };
    const res = createResponse();

    // Act: intenta iniciar sesión.
    await login(req, res);

    // Assert: responde con credenciales inválidas.
    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockGenerateToken).not.toHaveBeenCalled();
  });

  it('propaga errores de base de datos durante el login', async () => {
    // Arrange: simula el fallo de la consulta de usuario.
    const error = new Error('Query failed');
    mockFindOne.mockReturnValue({
      select: jest.fn().mockRejectedValue(error),
    });
    const req = { body: { email: 'ana@example.com', password: 'clave' } };
    const res = createResponse();

    // Act y Assert: login rechaza la promesa; no declara un catch local.
    await expect(login(req, res)).rejects.toBe(error);
  });

  it('inicia sesión para estudiantes y emite un token con su rol', async () => {
    const usuario = {
      _id: 'estudiante-1',
      rol: 'estudiante',
      activo: true,
      matchPassword: jest.fn().mockResolvedValue(true),
      save: jest.fn().mockResolvedValue(undefined),
      toObject: () => ({ _id: 'estudiante-1', rol: 'estudiante' }),
    };
    const select = jest.fn().mockResolvedValue(usuario);
    mockFindOne.mockReturnValue({ select });
    const res = createResponse();

    await loginEstudiante(
      { body: { email: ' ESTUDIANTE@EXAMPLE.COM ', password: 'correcta' } },
      res
    );

    expect(mockFindOne).toHaveBeenCalledWith({ email: 'estudiante@example.com' });
    expect(usuario.matchPassword).toHaveBeenCalledWith('correcta');
    expect(usuario.save).toHaveBeenCalledTimes(1);
    expect(mockGenerateToken).toHaveBeenCalledWith('estudiante-1', 'estudiante');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      token: 'token-de-prueba',
      usuario: { _id: 'estudiante-1', rol: 'estudiante' },
    });
  });

  it('deniega a usuarios no estudiantes con credenciales correctas', async () => {
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: 'admin-1',
        rol: 'admin',
        activo: true,
        matchPassword: jest.fn().mockResolvedValue(true),
      }),
    });
    const res = createResponse();

    await loginEstudiante(
      { body: { email: 'admin@example.com', password: 'correcta' } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockGenerateToken).not.toHaveBeenCalled();
  });

  it('rechaza credenciales inválidas en el login de estudiantes', async () => {
    mockFindOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        activo: true,
        matchPassword: jest.fn().mockResolvedValue(false),
      }),
    });
    const res = createResponse();

    await loginEstudiante(
      { body: { email: 'estudiante@example.com', password: 'incorrecta' } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockGenerateToken).not.toHaveBeenCalled();
  });

  it('devuelve perfil del usuario autenticado', () => {
    // Arrange: prepara la identidad que adjuntó el middleware.
    const usuario = { _id: 'usuario-1', rol: 'admin' };
    const req = { usuario };
    const res = createResponse();

    // Act: obtiene el perfil.
    obtenerPerfil(req, res);

    // Assert: devuelve el usuario con estado 200.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: usuario });
  });

  it('recupera contraseña y envía el correo de restablecimiento', async () => {
    // Arrange: simula un usuario y el servicio de correo.
    const user = { password: '', save: jest.fn().mockResolvedValue(undefined) };
    mockFindOne.mockResolvedValue(user);
    const req = { body: { email: 'ana@example.com' } };
    const res = createResponse();

    // Act: ejecuta el flujo de recuperación.
    await forgotPassword(req, res);

    // Assert: guarda contraseña temporal, envía correo y confirma éxito.
    expect(mockFindOne).toHaveBeenCalledWith({ email: 'ana@example.com' });
    expect(user.password).toMatch(/^[a-f0-9]{12}$/);
    expect(user.save).toHaveBeenCalledTimes(1);
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ana@example.com',
        subject: 'Recuperación de contraseña',
      })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ result: 'fine' })
    );
  });

  it('informa si el correo de recuperación no existe', async () => {
    // Arrange: simula que no hay usuario con ese correo.
    mockFindOne.mockResolvedValue(null);
    const req = { body: { email: 'nadie@example.com' } };
    const res = createResponse();

    // Act: solicita recuperar contraseña.
    await forgotPassword(req, res);

    // Assert: responde sin enviar correo ni cambiar datos.
    expect(mockSendMail).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ result: 'mistake', data: null })
    );
  });

  it('maneja errores en la recuperación de contraseña', async () => {
    // Arrange: fuerza un error de base de datos en la búsqueda.
    mockFindOne.mockRejectedValue(new Error('Database unavailable'));
    const req = { body: { email: 'ana@example.com' } };
    const res = createResponse();

    // Act: ejecuta el flujo que captura sus propios errores.
    await forgotPassword(req, res);

    // Assert: devuelve la respuesta de error esperada.
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        result: 'mistake',
        message: 'Error interno en el servidor',
        error: 'Database unavailable',
      })
    );
  });
});
