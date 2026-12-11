import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  EnsenanzaInstructor,
  InstructorPayload,
  InstructorService,
} from '../../../services/instructor.service';

@Component({
  selector: 'app-registro-instructor',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './registro-instructor.component.html',
  styleUrl: './registro-instructor.component.css',
})
export class RegistroInstructorComponent {
  private readonly instructorService = inject(InstructorService);

  readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    cedula: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(30)],
    }),
    ensenanza: new FormControl<EnsenanzaInstructor | ''>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  error = '';
  exito = '';
  guardando = false;

  guardarInstructor(): void {
    this.error = '';
    this.exito = '';
    this.formulario.markAllAsTouched();

    if (this.formulario.invalid || this.guardando) return;

    const { nombre, cedula, ensenanza } = this.formulario.getRawValue();
    if (!ensenanza) return;

    const payload: InstructorPayload = {
      nombre: nombre.trim(),
      cedula: cedula.trim(),
      ensenanza,
    };

    this.guardando = true;
    this.instructorService.crear(payload).subscribe({
      next: (respuesta) => {
        this.exito = respuesta.message || 'Instructor guardado correctamente.';
        this.formulario.reset({ nombre: '', cedula: '', ensenanza: '' });
        this.guardando = false;
      },
      error: (respuesta: HttpErrorResponse) => {
        this.error =
          respuesta.status === 409
            ? respuesta.error?.message || 'Ya existe un instructor registrado con esa cédula.'
            : respuesta.error?.message || 'No fue posible guardar el instructor.';
        this.guardando = false;
      },
    });
  }
}
