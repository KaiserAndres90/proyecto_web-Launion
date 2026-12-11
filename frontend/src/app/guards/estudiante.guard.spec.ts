import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { estudianteGuard } from './estudiante.guard';

const jwt = (payload: object): string => {
  const encoded = btoa(JSON.stringify(payload))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `header.${encoded}.signature`;
};

describe('estudianteGuard', () => {
  const navigate = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    navigate.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { navigate } }],
    });
  });

  it('permite un token vigente cuyo rol sea estudiante', () => {
    localStorage.setItem(
      'token',
      jwt({ rol: 'estudiante', exp: Math.floor(Date.now() / 1000) + 60 })
    );

    const permitido = TestBed.runInInjectionContext(() =>
      estudianteGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(permitido).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('redirige a login cuando el token tiene un rol distinto', () => {
    localStorage.setItem('token', jwt({ rol: 'admin' }));

    const permitido = TestBed.runInInjectionContext(() =>
      estudianteGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(permitido).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/estudiante/login']);
    expect(localStorage.getItem('token')).not.toBeNull();
  });

  it('redirige cuando falta token', () => {
    const permitido = TestBed.runInInjectionContext(() =>
      estudianteGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(permitido).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/estudiante/login']);
  });
});
