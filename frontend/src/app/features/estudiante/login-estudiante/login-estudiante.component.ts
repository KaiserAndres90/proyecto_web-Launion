import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Credential, LoginService } from '../../../services/login-service';

@Component({
  selector: 'app-login-estudiante',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login-estudiante.component.html',
  styleUrl: './login-estudiante.component.css',
})
export class LoginEstudianteComponent {
  private readonly loginService = inject(LoginService);
  private readonly router = inject(Router);

  protected readonly credentialsForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', Validators.required),
  });

  protected errorMessage = '';
  protected isSubmitting = false;

  protected onSubmit(): void {
    this.credentialsForm.markAllAsTouched();
    this.errorMessage = '';
    if (this.credentialsForm.invalid) return;

    const { email, password } = this.credentialsForm.getRawValue();
    if (!email || !password) return;

    // Nunca se registra la contraseña; las credenciales se envían al endpoint seguro del servidor.
    console.info('Inicio de sesión del campus solicitado para:', email);
    this.isSubmitting = true;

    const credentials: Credential = { username: email, password };
    this.loginService.loginEstudiante(credentials).subscribe({
      next: (response) => {
        const token = response?.token;
        const rolRespuesta = response?.usuario?.rol;

        try {
          const rolToken = typeof token === 'string'
            ? this.loginService.decodeToken(token)?.rol
            : undefined;

          if (typeof token !== 'string' || (rolRespuesta !== 'estudiante' && rolToken !== 'estudiante')) {
            this.errorMessage = 'No fue posible validar el acceso de estudiante.';
            this.isSubmitting = false;
            return;
          }

          // Solo se persiste el JWT emitido por el backend tras validar el rol estudiante.
          localStorage.setItem('token', token);
          void this.router.navigateByUrl('/estudiante/dashboard');
        } catch {
          this.errorMessage = 'El servidor devolvió una sesión no válida. Inténtalo nuevamente.';
        } finally {
          this.isSubmitting = false;
        }
      },
      error: (error) => {
        this.errorMessage = error.status === 403
          ? 'Acceso denegado. Esta plataforma es solo para estudiantes.'
          : error.error?.message ?? 'No fue posible iniciar sesión. Verifica tus datos.';
        this.isSubmitting = false;
      },
    });
  }
}
