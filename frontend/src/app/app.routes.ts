import { Routes } from '@angular/router';
import { adminGuard, authGuard, auxiliarGuard } from './guards/auth.guard';
import { estudianteGuard } from './guards/estudiante.guard';
import { AuxiliarDashboardComponent } from './features/auxiliar/auxiliar-dashboard.component';
import { DashboardComponent } from './features/admin/dashboard/dashboard.component';
import { DashboardHomeComponent } from './features/admin/dashboard-home/dashboard-home.component';
import { CursosComponent } from './features/admin/cursos/cursos.component';
import { LoginComponent } from './features/admin/login/login.component';
import { Recover } from './features/admin/recover/recover.component';
import { ReportesComponent } from './features/admin/reportes/reportes.component';
import { SolicitudesComponent } from './features/admin/solicitudes/solicitudes.component';
import { HorariosAdminComponent } from './features/admin/horarios/horarios-admin.component';
import { MatriculaEstudianteComponent } from './features/admin/matricula-estudiante/matricula-estudiante.component';
import { ContactoComponent } from './features/public/contacto/contacto.component';
import { HorariosComponent } from './features/public/horarios/horarios.component';
import { InicioComponent } from './features/public/inicio/inicio.component';
import { ServiciosComponent } from './features/public/servicios/servicios.component';
import { NotFoundComponent } from './features/not-found/not-found.component';
import { SolicitudComponent } from './features/public/solicitud/solicitud.component';
import { TramitesComponent } from './features/public/tramites/tramites.component';

// 👇 Imports de Sedes (Verifica que estos nombres coincidan con tus archivos reales)
import { SedesComponent } from './features/public/sedes/sedes';
import { SedeDetalleComponent } from './features/public/sede-detalle/sede-detalle';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  { path: 'inicio', component: InicioComponent },
  { path: 'servicios', component: ServiciosComponent },
  { path: 'horarios', component: HorariosComponent },
  { path: 'tramites', component: TramitesComponent },
  { path: 'contacto', component: ContactoComponent },
  { path: 'solicitud', component: SolicitudComponent },

  // 👇 Rutas de Sedes
  { path: 'sedes', component: SedesComponent },
  { path: 'sedes/:id', component: SedeDetalleComponent },

  { path: 'admin/login', component: LoginComponent },
  { path: 'admin/recover', component: Recover },
  {
    path: 'estudiante/login',
    loadComponent: () =>
      import('./features/estudiante/login-estudiante/login-estudiante.component').then(
        (component) => component.LoginEstudianteComponent,
      ),
  },
  { path: 'auxiliar', redirectTo: 'auxiliar/inicio', pathMatch: 'full' },
  { path: 'estudiante', redirectTo: 'estudiante/inicio', pathMatch: 'full' },
  {
    path: 'estudiante/dashboard',
    canActivate: [estudianteGuard],
    loadComponent: () =>
      import('./features/estudiante/estudiante-dashboard.component').then(
        (component) => component.EstudianteDashboardComponent,
      ),
  },
  {
    path: 'estudiante/inicio',
    canActivate: [estudianteGuard],
    loadComponent: () =>
      import('./features/estudiante/estudiante-dashboard.component').then(
        (component) => component.EstudianteDashboardComponent,
      ),
  },
  {
    path: 'estudiante/evaluar',
    canActivate: [estudianteGuard],
    loadComponent: () =>
      import('./features/estudiante/evaluar-instructor.component').then(
        (component) => component.EvaluarInstructorComponent,
      ),
  },
  {
    path: 'auxiliar/inicio',
    component: AuxiliarDashboardComponent,
    canActivate: [authGuard, auxiliarGuard],
  },
  {
    path: 'admin',
    component: DashboardComponent,
    canActivate: [authGuard, adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', component: DashboardHomeComponent },
      { path: 'solicitudes', component: SolicitudesComponent },
      { path: 'cursos', component: CursosComponent },
      { path: 'horarios', component: HorariosAdminComponent },
      { path: 'reportes', component: ReportesComponent },
      {
        path: 'evaluaciones',
        loadComponent: () =>
          import('./features/admin/evaluaciones/admin-evaluaciones.component').then(
            (component) => component.AdminEvaluacionesComponent,
          ),
      },
      { path: 'matricula-estudiante', component: MatriculaEstudianteComponent },
      {
        path: 'registro-instructor',
        loadComponent: () =>
          import('./features/admin/registro-instructor/registro-instructor.component').then(
            (component) => component.RegistroInstructorComponent,
          ),
      },
    ],
  },
  { path: '**', component: NotFoundComponent },
];