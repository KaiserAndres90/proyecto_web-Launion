import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { authInterceptor } from '../../../interceptors/auth.interceptor';
import { MatriculaEstudianteComponent } from './matricula-estudiante.component';

describe('MatriculaEstudianteComponent', () => {
  let httpTesting: HttpTestingController;

  const rellenarFormulario = (
    fixture: ComponentFixture<MatriculaEstudianteComponent>,
  ): void => {
    const valores: Record<string, string> = {
      '#student-name': 'Luis Pérez',
      '#student-email': 'luis@example.com',
      '#student-phone': '3001234567',
      '#student-password': 'clave-segura',
    };

    for (const [selector, value] of Object.entries(valores)) {
      const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
  };

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('token', 'token-admin');

    await TestBed.configureTestingModule({
      imports: [MatriculaEstudianteComponent],
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('registra estudiante, asigna su rol automáticamente y muestra éxito', () => {
    const fixture = TestBed.createComponent(MatriculaEstudianteComponent);
    fixture.detectChanges();
    rellenarFormulario(fixture);
    fixture.nativeElement.querySelector('button[type="submit"]').click();

    const request = httpTesting.expectOne('http://localhost:4000/api/auth/register');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-admin');
    expect(request.request.body).toEqual({
      nombre: 'Luis Pérez',
      email: 'luis@example.com',
      telefono: '3001234567',
      password: 'clave-segura',
      categoriaCurso: 'B1',
      rol: 'estudiante',
    });

    request.flush({ success: true, data: { nombre: 'Luis Pérez' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Estudiante Luis Pérez registrado correctamente.'
    );
  });

  it('muestra un mensaje específico cuando el correo ya existe', () => {
    const fixture = TestBed.createComponent(MatriculaEstudianteComponent);
    fixture.detectChanges();
    rellenarFormulario(fixture);
    fixture.nativeElement.querySelector('button[type="submit"]').click();

    const request = httpTesting.expectOne('http://localhost:4000/api/auth/register');
    request.flush(
      { success: false, message: 'Ya existe un registro con esos datos' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Ya existe una cuenta registrada con ese correo electrónico.'
    );
  });
});
