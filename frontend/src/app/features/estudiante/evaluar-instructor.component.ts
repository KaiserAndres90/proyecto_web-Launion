import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EvaluacionPayload, EvaluacionService } from '../../services/evaluacion.service';
import { InstructorListado, InstructorService } from '../../services/instructor.service';

type TipoEvaluacion = 'teorico' | 'practico';
type PreguntaId = 'p1' | 'p2' | 'p3' | 'p4' | 'p5';
type RespuestasForm = FormGroup<{
  p1: FormControl<number>;
  p2: FormControl<number>;
  p3: FormControl<number>;
  p4: FormControl<number>;
  p5: FormControl<number>;
}>;

function crearGrupoRespuestas(): RespuestasForm {
  const pregunta = () =>
    new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(5)],
    });

  return new FormGroup({
    p1: pregunta(),
    p2: pregunta(),
    p3: pregunta(),
    p4: pregunta(),
    p5: pregunta(),
  });
}

@Component({
  selector: 'app-evaluar-instructor',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './evaluar-instructor.component.html',
  styleUrl: './evaluar-instructor.component.css',
})
export class EvaluarInstructorComponent implements OnInit {
  private readonly evaluacionService = inject(EvaluacionService);
  private readonly instructorService = inject(InstructorService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly opciones = [
    { valor: 1, descripcion: 'Totalmente en desacuerdo' },
    { valor: 2, descripcion: 'En desacuerdo' },
    { valor: 3, descripcion: 'Neutral' },
    { valor: 4, descripcion: 'De acuerdo' },
    { valor: 5, descripcion: 'Totalmente de acuerdo' },
  ];

  readonly bloquesInstructor: {
    id: TipoEvaluacion;
    titulo: string;
    preguntas: { id: PreguntaId; texto: string }[];
  }[] = [
    {
      id: 'teorico',
      titulo: 'Evaluación del Instructor Teórico',
      preguntas: [
        { id: 'p1', texto: 'El instructor demuestra dominio y claridad al explicar las normas de tránsito.' },
        { id: 'p2', texto: 'El material de apoyo (diapositivas, talleres) es de fácil comprensión.' },
        { id: 'p3', texto: 'El instructor resuelve las dudas de los estudiantes de manera oportuna.' },
        { id: 'p4', texto: 'Las clases teóricas se desarrollan en el horario y tiempo estipulado.' },
        { id: 'p5', texto: 'La metodología utilizada facilita la preparación para el examen teórico.' },
      ],
    },
    {
      id: 'practico',
      titulo: 'Evaluación del Instructor Práctico',
      preguntas: [
        { id: 'p1', texto: 'El instructor transmite confianza y seguridad durante las prácticas de conducción.' },
        { id: 'p2', texto: 'El vehículo asignado para las clases se encuentra en óptimas condiciones mecánicas y de aseo.' },
        { id: 'p3', texto: 'El instructor corrige los errores de conducción de forma respetuosa y pedagógica.' },
        { id: 'p4', texto: 'Se respetan los tiempos de práctica y las horas asignadas a cada estudiante.' },
        { id: 'p5', texto: 'El instructor fomenta la conducción responsable y el respeto por las normas viales.' },
      ],
    },
  ];

  readonly preguntasSatisfaccionGeneral = [
    { id: 'p1' as const, texto: 'La atención recibida por parte del personal administrativo es cordial y eficiente.' },
    { id: 'p2' as const, texto: 'La comunicación sobre horarios y cambios de última hora es oportuna.' },
    { id: 'p3' as const, texto: 'Las instalaciones y aulas donde se reciben las clases son adecuadas.' },
    { id: 'p4' as const, texto: 'Los canales digitales (página web, WhatsApp) facilitan los trámites de la escuela.' },
    { id: 'p5' as const, texto: 'En general, recomendaría el CEA Conductores La Unión a un familiar o amigo.' },
  ];

  listaInstructores: InstructorListado[] = [];
  instructoresCarro: InstructorListado[] = [];
  instructoresMoto: InstructorListado[] = [];
  instructorSeleccionado: InstructorListado | null = null;
  cargandoInstructores = true;
  errorCargaInstructores = '';

  readonly formulario = new FormGroup({
    instructorId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    respuestasInstructor: crearGrupoRespuestas(),
    satisfaccionGeneral: crearGrupoRespuestas(),
    comentario: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
  });

  error = '';
  exito = '';
  enviando = false;

  get bloqueInstructorSeleccionado() {
    return this.bloquesInstructor.find(
      (bloque) => bloque.id === 'practico'
    );
  }

  ngOnInit(): void {
    this.instructorService.obtenerInstructores().subscribe({
      next: (respuesta) => {
        this.listaInstructores = respuesta.data;
        this.instructoresCarro = this.listaInstructores.filter(
          (instructor) => instructor.ensenanza === 'carro'
        );
        this.instructoresMoto = this.listaInstructores.filter(
          (instructor) => instructor.ensenanza === 'moto'
        );
        this.cargandoInstructores = false;
        this.changeDetector.markForCheck();
      },
      error: (respuesta: HttpErrorResponse) => {
        this.errorCargaInstructores = 'No fue posible cargar los instructores disponibles.';
        if (respuesta.error?.message) {
          this.errorCargaInstructores = respuesta.error.message;
        }
        this.cargandoInstructores = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  trackByInstructorId(_index: number, instructor: InstructorListado): string {
    return instructor._id;
  }

  seleccionarInstructor(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.instructorSeleccionado =
      this.listaInstructores.find((instructor) => instructor._id === id) ?? null;
    this.formulario.controls.respuestasInstructor.reset({ p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 });
    this.formulario.controls.satisfaccionGeneral.reset({ p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 });
    this.formulario.controls.instructorId.setValue(this.instructorSeleccionado?._id ?? '');
    this.formulario.controls.instructorId.markAsTouched();
    this.error = '';
  }

  calificar(
    bloque: 'respuestasInstructor' | 'satisfaccionGeneral',
    pregunta: PreguntaId,
    valor: number
  ): void {
    const control = this.formulario.controls[bloque].controls[pregunta];
    control.setValue(valor);
    control.markAsTouched();
  }

  enviar(): void {
    this.error = '';
    this.exito = '';
    this.formulario.markAllAsTouched();

    if (this.formulario.invalid || !this.instructorSeleccionado || this.enviando) return;

    const payload: EvaluacionPayload = {
      instructorId: this.instructorSeleccionado._id,
      tipoEvaluacion: 'practico',
      respuestasInstructor: this.formulario.controls.respuestasInstructor.getRawValue(),
      satisfaccionGeneral: this.formulario.controls.satisfaccionGeneral.getRawValue(),
      comentario: this.formulario.controls.comentario.getRawValue(),
    };

    this.enviando = true;
    this.evaluacionService.crear(payload).subscribe({
      next: (respuesta) => {
        this.exito = respuesta.message || 'Evaluación enviada correctamente.';
        this.instructorSeleccionado = null;
        this.formulario.reset({
          instructorId: '',
          respuestasInstructor: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 },
          satisfaccionGeneral: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 },
          comentario: '',
        });
        this.enviando = false;
        this.changeDetector.markForCheck();
      },
      error: (respuesta: HttpErrorResponse) => {
        this.error =
          respuesta.error?.message || 'No fue posible enviar la evaluación. Inténtalo nuevamente.';
        this.enviando = false;
        this.changeDetector.markForCheck();
      },
    });
  }

}
