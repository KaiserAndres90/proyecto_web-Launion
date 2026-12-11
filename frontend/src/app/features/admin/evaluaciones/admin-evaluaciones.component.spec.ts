import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import {
  EvaluacionService,
  EstadisticasEvaluacionesResponse,
} from '../../../services/evaluacion.service';
import { AdminEvaluacionesComponent } from './admin-evaluaciones.component';

describe('AdminEvaluacionesComponent', () => {
  it('muestra estadísticas y filtra resultados por nombre de instructor', async () => {
    const response: EstadisticasEvaluacionesResponse = {
      success: true,
      message: 'ok',
      data: {
        resumen: { promedioTeorico: null, promedioPractico: null, totalEvaluaciones: 3 },
        instructores: [
          {
            instructor: { _id: 'instructor-1', nombre: 'Ana Ruiz' },
            fecha: '2026-12-10T12:00:00.000Z',
            promedioTeorico: 4.25,
            promedioPractico: 3.75,
            cantidadTeoricas: 2,
            cantidadPracticas: 1,
            totalEvaluaciones: 3,
            comentariosRecientes: [{ fecha: '2026-12-10T12:00:00.000Z', comentario: 'Muy buena clase' }],
          },
          {
            instructor: { _id: 'instructor-2', nombre: 'Luis Mora' },
            fecha: null,
            promedioTeorico: null,
            promedioPractico: 5,
            cantidadTeoricas: 0,
            cantidadPracticas: 1,
            totalEvaluaciones: 1,
            comentariosRecientes: [],
          },
        ],
      },
    };
    const evaluacionServiceStub = {
      obtenerEstadisticas: () => of(response),
    };

    await TestBed.configureTestingModule({
      imports: [AdminEvaluacionesComponent],
      providers: [
        provideRouter([]),
        { provide: EvaluacionService, useValue: evaluacionServiceStub },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminEvaluacionesComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    let element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('4.25');
    expect(element.textContent).toContain('4.38');
    expect(element.textContent).toContain('Muy buena clase');
    expect(element.querySelectorAll('tbody tr')).toHaveLength(2);

    const search = element.querySelector('#search-instructor') as HTMLInputElement;
    search.value = 'Luis';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(element.textContent).toContain('Luis Mora');
    expect(element.textContent).not.toContain('Ana Ruiz');
  });
});
