import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

interface RegistroEstudianteResponse {
  success: boolean;
  data?: { nombre?: string };
}

@Component({
  selector: 'app-matricula-estudiante',
  imports: [ReactiveFormsModule],
  templateUrl: './matricula-estudiante.component.html',
  styleUrl: './matricula-estudiante.component.css',
})
export class MatriculaEstudianteComponent {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:4000/api/auth/register';

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/^[0-9+\-\s()]{7,15}$/),
      ],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
    categoriaCurso: new FormControl('B1', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  protected isSubmitting = false;
  protected successMessage = '';
  protected errorMessage = '';

  protected registrarEstudiante(): void {
    this.formulario.markAllAsTouched();
    this.successMessage = '';
    this.errorMessage = '';
    if (this.formulario.invalid || this.isSubmitting) return;

    if (!localStorage.getItem('token')?.trim()) {
      this.errorMessage = 'La sesión administrativa expiró. Inicia sesión nuevamente.';
      return;
    }

    this.isSubmitting = true;
    this.http
      .post<RegistroEstudianteResponse>(this.apiUrl, {
        ...this.formulario.getRawValue(),
        rol: 'estudiante',
      })
      .subscribe({
        next: (response) => {
          this.successMessage = `Estudiante ${response.data?.nombre ?? ''} registrado correctamente.`;
          this.formulario.reset({
            nombre: '',
            email: '',
            telefono: '',
            password: '',
            categoriaCurso: 'B1',
          });
          this.isSubmitting = false;
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.status === 409
              ? 'Ya existe una cuenta registrada con ese correo electrónico.'
              : error.status === 401 || error.status === 403
                ? 'Tu sesión no tiene permiso para registrar estudiantes.'
                : error.error?.message ||
                  'No fue posible registrar al estudiante. Inténtalo nuevamente.';
          this.isSubmitting = false;
        },
      });
  }
}
