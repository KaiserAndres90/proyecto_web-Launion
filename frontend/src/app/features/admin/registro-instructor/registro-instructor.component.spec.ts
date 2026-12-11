import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { InstructorService } from '../../../services/instructor.service';
import { RegistroInstructorComponent } from './registro-instructor.component';

describe('RegistroInstructorComponent', () => {
  async function prepararComponente(crear = vi.fn().mockReturnValue(
    of({ success: true, message: 'Instructor registrado', data: {} })
  )) {
    await TestBed.configureTestingModule({
      imports: [RegistroInstructorComponent],
      providers: [{ provide: InstructorService, useValue: { crear } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(RegistroInstructorComponent);
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, crear };
  }

  it('guarda el instructor, muestra éxito y limpia el formulario', async () => {
    const crear = vi.fn().mockReturnValue(
      of({ success: true, message: 'Instructor registrado', data: {} })
    );
    const { fixture, componente } = await prepararComponente(crear);
    componente.formulario.setValue({
      nombre: '  Carlos Pérez ',
      cedula: ' 123456789 ',
      ensenanza: 'carro',
    });

    componente.guardarInstructor();
    fixture.detectChanges();

    expect(crear).toHaveBeenCalledWith({
      nombre: 'Carlos Pérez',
      cedula: '123456789',
      ensenanza: 'carro',
    });
    expect(componente.exito).toBe('Instructor registrado');
    expect(componente.formulario.getRawValue()).toEqual({
      nombre: '',
      cedula: '',
      ensenanza: '',
    });
    expect(fixture.nativeElement.textContent).toContain('Instructor registrado');
  });

  it('no envía el formulario si falta un campo obligatorio', async () => {
    const crear = vi.fn();
    const { fixture, componente } = await prepararComponente(crear);

    componente.guardarInstructor();
    fixture.detectChanges();

    expect(crear).not.toHaveBeenCalled();
    expect(componente.formulario.controls.nombre.touched).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Selecciona Carro o Moto.');
  });

  it('muestra un mensaje específico cuando la cédula ya existe', async () => {
    const crear = vi.fn().mockReturnValue(
      throwError(() => ({
        status: 409,
        error: { message: 'Ya existe un instructor registrado con esa cédula.' },
      }))
    );
    const { fixture, componente } = await prepararComponente(crear);
    componente.formulario.setValue({
      nombre: 'Carlos Pérez',
      cedula: '123456789',
      ensenanza: 'moto',
    });

    componente.guardarInstructor();
    fixture.detectChanges();

    expect(componente.error).toContain('cédula');
    expect(componente.guardando).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Ya existe un instructor');
  });
});
