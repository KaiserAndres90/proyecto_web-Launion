import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-estudiante-dashboard',
  imports: [RouterLink],
  templateUrl: './estudiante-dashboard.component.html',
  styleUrl: './estudiante-dashboard.component.css',
})
export class EstudianteDashboardComponent {
  private readonly router = inject(Router);

  logout(): void {
    localStorage.removeItem('token');
    void this.router.navigate(['/estudiante/login']);
  }
}
