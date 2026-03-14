import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { AdminUserManagementComponent } from '../admin-user-management/admin-user-management';

@Component({
  selector: 'app-admin-landing-page',
  standalone: true,
  imports: [AdminUserManagementComponent],
  templateUrl: './admin-landing-page.html'
})
export class AdminLandingPageComponent {
  constructor(private authService: AuthService) {}

  logout(): void {
    this.authService.logout();
  }
}
