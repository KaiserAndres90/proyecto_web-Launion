import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface EvaluacionPayload {
  instructorId: string;
  tipoEvaluacion: 'teorico' | 'practico';
  respuestasInstructor: Record<'p1' | 'p2' | 'p3' | 'p4' | 'p5', number>;
  satisfaccionGeneral: Record<'p1' | 'p2' | 'p3' | 'p4' | 'p5', number>;
  comentario: string;
}

export interface EvaluacionResponse {
  success: boolean;
  message: string;
  data: unknown;
}

export interface EvaluacionInstructorEstadistica {
  instructor: { _id: string | null; nombre: string };
  fecha: string | null;
  promedioTeorico: number | null;
  promedioPractico: number | null;
  cantidadTeoricas: number;
  cantidadPracticas: number;
  totalEvaluaciones: number;
  comentariosRecientes: { fecha: string | null; comentario: string }[];
}

export interface EstadisticasEvaluaciones {
  resumen: {
    promedioTeorico: number | null;
    promedioPractico: number | null;
    totalEvaluaciones: number;
  };
  instructores: EvaluacionInstructorEstadistica[];
}

export interface EstadisticasEvaluacionesResponse {
  success: boolean;
  message: string;
  data: EstadisticasEvaluaciones;
}

@Injectable({ providedIn: 'root' })
export class EvaluacionService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = 'http://localhost:4000/api/v1/evaluaciones';

  // El interceptor de autenticación añade el token Bearer guardado en la sesión.
  crear(payload: EvaluacionPayload): Observable<EvaluacionResponse> {
    return this.http.post<EvaluacionResponse>(this.endpoint, payload);
  }

  obtenerEstadisticas(): Observable<EstadisticasEvaluacionesResponse> {
    return this.http.get<EstadisticasEvaluacionesResponse>(`${this.endpoint}/estadisticas`);
  }
}
