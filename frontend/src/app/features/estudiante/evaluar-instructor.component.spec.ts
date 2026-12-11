import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { EvaluacionService } from '../../services/evaluacion.service';
import {
  InstructorListado,
  InstructorService,
  InstructoresResponse,
} from '../../services/instructor.service';
import { EvaluarInstructorComponent } from './evaluar-instructor.component';

const instructorCarroId = '507f1f77bcf86cd799439011';
const instructorMotoId = '507f1f77bcf86cd799439012';
const instructoresDisponibles: InstructorListado[] = [
  {
    _id: instructorCarroId,
    nombre: 'Carlos Pérez',
    ensenanza: 'carro',
  },
  {
    _id: instructorMotoId,
    nombre: 'María Gómez',
    ensenanza: 'moto',
  },
];

describe('EvaluarInstructorComponent', () => {
  async function prepararComponente(crear = vi.fn().mockReturnValue(
    of({ success: true, message: 'Evaluación enviada', data: {} })
  )) {
    await TestBed.configureTestingModule({
      imports: [EvaluarInstructorComponent],
      providers: [
        provideRouter([]),
        { provide: EvaluacionService, useValue: { crear } },
        {
          provide: InstructorService,
          useValue: {
            obtenerInstructores: () =>
              of({ success: true, message: 'Instructores consultados', data: instructoresDisponibles }),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(EvaluarInstructorComponent);
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, crear };
  }

  function seleccionar(fixture: ReturnType<typeof TestBed.createComponent>, id: string): void {
    const selector = fixture.nativeElement.querySelector('#instructorId') as HTMLSelectElement;
    selector.value = id;
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('agrupa instructores por enseñanza y solo muestra preguntas tras seleccionarlos', async () => {
    const { fixture } = await prepararComponente();
    expect(fixture.nativeElement.querySelectorAll('fieldset')).toHaveLength(0);
    expect(fixture.nativeElement.textContent).toContain(
      'Por favor, selecciona un instructor para comenzar la evaluación'
    );

    expect(
      fixture.nativeElement.querySelector('optgroup[label="Instructores de Carro"]')
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('optgroup[label="Instructores de Moto"]')
    ).not.toBeNull();

    seleccionar(fixture, instructorCarroId);
    expect(fixture.nativeElement.querySelectorAll('fieldset')).toHaveLength(10);
    expect(fixture.nativeElement.querySelectorAll('input[type="radio"]')).toHaveLength(50);
    expect(fixture.nativeElement.textContent).toContain('Evaluación del Instructor Práctico');
    expect(fixture.nativeElement.textContent).toContain('Evaluarás a Carlos Pérez (Carro)');
    expect(fixture.nativeElement.textContent).not.toContain('Evaluación del Instructor Teórico');

    seleccionar(fixture, instructorMotoId);
    expect(fixture.nativeElement.querySelectorAll('fieldset')).toHaveLength(10);
    expect(fixture.nativeElement.textContent).toContain('Evaluación del Instructor Práctico');
    expect(fixture.nativeElement.textContent).not.toContain('Evaluación del Instructor Teórico');
    expect(fixture.nativeElement.textContent).toContain('Evaluarás a María Gómez (Moto)');
  });

  it('envía el ID y tipo del instructor, sus respuestas y las respuestas generales', async () => {
    const crear = vi.fn().mockReturnValue(
      of({ success: true, message: 'Evaluación enviada', data: {} })
    );
    const { fixture, componente } = await prepararComponente(crear);
    seleccionar(fixture, instructorCarroId);

    const respuestas = { p1: 4, p2: 4, p3: 5, p4: 3, p5: 5 };
    componente.formulario.controls.respuestasInstructor.setValue(respuestas);
    componente.formulario.controls.satisfaccionGeneral.setValue(respuestas);
    componente.formulario.controls.comentario.setValue('Muy buena experiencia');
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(crear).toHaveBeenCalledWith({
      instructorId: instructorCarroId,
      tipoEvaluacion: 'practico',
      respuestasInstructor: respuestas,
      satisfaccionGeneral: respuestas,
      comentario: 'Muy buena experiencia',
    });
    expect(componente.exito).toBe('Evaluación enviada');
    expect(fixture.nativeElement.textContent).toContain('Evaluación enviada');
  });

  it('bloquea el envío si faltan respuestas', async () => {
    const crear = vi.fn();
    const { fixture } = await prepararComponente(crear);
    seleccionar(fixture, instructorCarroId);
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    fixture.detectChanges();

    expect(crear).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Selecciona una opción del 1 al 5.');
  });

  it('muestra un mensaje si no se pueden cargar los instructores', async () => {
    await TestBed.configureTestingModule({
      imports: [EvaluarInstructorComponent],
      providers: [
        provideRouter([]),
        { provide: EvaluacionService, useValue: { crear: vi.fn() } },
        {
          provide: InstructorService,
          useValue: {
            obtenerInstructores: () => throwError(() => new Error('Backend apagado')),
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(EvaluarInstructorComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'No fue posible cargar los instructores disponibles.'
    );
    expect(fixture.componentInstance.listaInstructores).toEqual([]);
  });

  it('actualiza el selector cuando la respuesta HTTP llega de forma asíncrona', async () => {
    const respuestaInstructores = new Subject<InstructoresResponse>();
    await TestBed.configureTestingModule({
      imports: [EvaluarInstructorComponent],
      providers: [
        provideRouter([]),
        { provide: EvaluacionService, useValue: { crear: vi.fn() } },
        {
          provide: InstructorService,
          useValue: { obtenerInstructores: () => respuestaInstructores.asObservable() },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(EvaluarInstructorComponent);
    fixture.autoDetectChanges();

    expect(fixture.nativeElement.querySelector('.instructor-skeleton')).not.toBeNull();
    respuestaInstructores.next({
      success: true,
      message: 'Instructores consultados',
      data: instructoresDisponibles,
    });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.instructor-skeleton')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Carlos Pérez');
    expect(fixture.nativeElement.textContent).toContain('María Gómez');
  });
});
