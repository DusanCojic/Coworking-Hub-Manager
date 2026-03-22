import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { AdminUserManagementComponent } from '../admin-user-management/admin-user-management';
import { AdminSpaceManagementComponent } from '../admin-space-management/admin-space-management';
import { AdminStatsComponent } from '../admin-stats/admin-stats';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';

@Component({
  selector: 'app-admin-landing-page',
  standalone: true,
  imports: [AdminUserManagementComponent, AdminSpaceManagementComponent, AdminStatsComponent, HeaderComponent, FooterComponent],
  templateUrl: './admin-landing-page.html',
  styleUrl: './admin-landing-page.css'
})
export class AdminLandingPageComponent {
  constructor(private authService: AuthService) {}

  logout(): void {
    this.authService.logout();
  }
}
