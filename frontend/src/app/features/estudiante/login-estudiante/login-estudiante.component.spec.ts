import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LoginService } from '../../../services/login-service';
import { LoginEstudianteComponent } from './login-estudiante.component';

describe('LoginEstudianteComponent', () => {
  const rellenarCredenciales = (fixture: ComponentFixture<LoginEstudianteComponent>) => {
    const email = fixture.nativeElement.querySelector('#student-email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#student-password') as HTMLInputElement;

    email.value = 'alumno@example.com';
    email.dispatchEvent(new Event('input'));
    password.value = 'clave-segura';
    password.dispatchEvent(new Event('input'));
  };

  beforeEach(() => localStorage.clear());

  it('valida con el backend y navega al dashboard con token de estudiante', async () => {
    const loginEstudiante = vi.fn().mockReturnValue(
      of({
        token: 'jwt-de-estudiante',
        usuario: { rol: 'estudiante' },
      })
    );
    await TestBed.configureTestingModule({
      imports: [LoginEstudianteComponent],
      providers: [
        provideRouter([]),
        {
          provide: LoginService,
          useValue: {
            loginEstudiante,
            decodeToken: () => ({ rol: 'estudiante' }),
          },
        },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginEstudianteComponent);
    fixture.detectChanges();
    rellenarCredenciales(fixture);
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    await fixture.whenStable();

    expect(loginEstudiante).toHaveBeenCalledWith({
      username: 'alumno@example.com',
      password: 'clave-segura',
    });
    expect(localStorage.getItem('token')).toBe('jwt-de-estudiante');
    expect(navegar).toHaveBeenCalledWith('/estudiante/dashboard');
  });

  it('no guarda sesión ni navega si el backend devuelve rol de administrador', async () => {
    const loginEstudiante = vi.fn().mockReturnValue(
      of({
        token: 'jwt-de-admin',
        usuario: { rol: 'admin' },
      })
    );
    await TestBed.configureTestingModule({
      imports: [LoginEstudianteComponent],
      providers: [
        provideRouter([]),
        {
          provide: LoginService,
          useValue: {
            loginEstudiante,
            decodeToken: () => ({ rol: 'admin' }),
          },
        },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginEstudianteComponent);
    fixture.detectChanges();
    rellenarCredenciales(fixture);
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    await fixture.whenStable();

    expect(localStorage.getItem('token')).toBeNull();
    expect(navegar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'No fue posible validar el acceso de estudiante.'
    );
  });
});
