import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  EvaluacionInstructorEstadistica,
  EvaluacionService,
  EstadisticasEvaluaciones,
} from '../../../services/evaluacion.service';

@Component({
  selector: 'app-admin-evaluaciones',
  imports: [CommonModule],
  templateUrl: './admin-evaluaciones.component.html',
  styleUrl: './admin-evaluaciones.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminEvaluacionesComponent implements OnInit {
  private readonly evaluacionService = inject(EvaluacionService);
  protected readonly estadisticas = signal<EstadisticasEvaluaciones | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly busqueda = signal('');

  protected readonly evaluacionesFiltradas = computed(() => {
    const termino = this.busqueda().trim().toLocaleLowerCase();
    const instructores = this.estadisticas()?.instructores ?? [];
    return termino
      ? instructores.filter((item) =>
          item.instructor.nombre.toLocaleLowerCase().includes(termino)
        )
      : instructores;
  });

  protected readonly promedioTeorico = computed(() => {
    const data = this.estadisticas();
    return data?.resumen.promedioTeorico ?? this.calcularPromedio('promedioTeorico', 'cantidadTeoricas');
  });

  protected readonly promedioPractico = computed(() => {
    const data = this.estadisticas();
    return data?.resumen.promedioPractico ?? this.calcularPromedio('promedioPractico', 'cantidadPracticas');
  });

  protected readonly totalEvaluaciones = computed(() => {
    const data = this.estadisticas();
    return data?.resumen.totalEvaluaciones
      ?? (data?.instructores.reduce((total, item) => total + item.totalEvaluaciones, 0) ?? 0);
  });

  ngOnInit(): void {
    this.evaluacionService.obtenerEstadisticas().subscribe({
      next: ({ data }) => {
        this.estadisticas.set(data);
        this.cargando.set(false);
      },
      error: (error: { error?: { message?: string } }) => {
        this.error.set(error.error?.message ?? 'No fue posible cargar las evaluaciones.');
        this.cargando.set(false);
      },
    });
  }

  protected actualizarBusqueda(event: Event): void {
    this.busqueda.set((event.target as HTMLInputElement).value);
  }

  private calcularPromedio(
    campo: 'promedioTeorico' | 'promedioPractico',
    cantidad: 'cantidadTeoricas' | 'cantidadPracticas',
  ): number | null {
    const instructores = this.estadisticas()?.instructores ?? [];
    let sumaPonderada = 0;
    let cantidadTotal = 0;

    for (const instructor of instructores) {
      const promedio = instructor[campo];
      const respuestas = instructor[cantidad];
      if (promedio !== null && respuestas > 0) {
        sumaPonderada += promedio * respuestas;
        cantidadTotal += respuestas;
      }
    }

    return cantidadTotal > 0 ? sumaPonderada / cantidadTotal : null;
  }

  protected trackByInstructor(_index: number, item: EvaluacionInstructorEstadistica): string {
    return item.instructor._id ?? item.instructor.nombre;
  }
}
