import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';

export const estudianteGuard: CanActivateFn = () => {
  const router = inject(Router);

  // La navegación exige un JWT legible y el rol estudiante; la API vuelve a validar ambos.
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');

    if (token?.trim()) {
      try {
        const payload = jwtDecode<{ rol?: string; exp?: number }>(token);
        const vigente = payload.exp === undefined || payload.exp * 1000 > Date.now();
        if (payload.rol === 'estudiante' && vigente) return true;
      } catch {
        localStorage.removeItem('token');
      }
    }
  }

  void router.navigate(['/estudiante/login']);
  return false;
};
