import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type EnsenanzaInstructor = 'carro' | 'moto';

export interface Instructor {
  _id: string;
  nombre: string;
  cedula: string;
  ensenanza: EnsenanzaInstructor;
}

export interface InstructorListado {
  _id: string;
  nombre: string;
  ensenanza: EnsenanzaInstructor;
}

export interface InstructorPayload {
  nombre: string;
  cedula: string;
  ensenanza: EnsenanzaInstructor;
}

export interface InstructorResponse {
  success: boolean;
  message: string;
  data: Instructor;
}

export interface InstructoresResponse {
  success: boolean;
  message: string;
  data: InstructorListado[];
}

@Injectable({ providedIn: 'root' })
export class InstructorService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = 'http://localhost:4000/api/v1/instructores';

  obtenerInstructores(): Observable<InstructoresResponse> {
    return this.http.get<InstructoresResponse>(this.endpoint);
  }

  crear(payload: InstructorPayload): Observable<InstructorResponse> {
    return this.http.post<InstructorResponse>(this.endpoint, payload);
  }

  actualizar(id: string, payload: InstructorPayload): Observable<InstructorResponse> {
    return this.http.put<InstructorResponse>(
      `${this.endpoint}/${encodeURIComponent(id)}`,
      payload
    );
  }

  eliminar(id: string): Observable<InstructorResponse> {
    return this.http.delete<InstructorResponse>(
      `${this.endpoint}/${encodeURIComponent(id)}`
    );
  }
}
