import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { GuestMemberLandingPageComponent } from '../guest-member-landing-page/guest-member-landing-page';
import { ManagerLandingPageComponent } from '../manager-landing-page/manager-landing-page';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [GuestMemberLandingPageComponent, ManagerLandingPageComponent],
  templateUrl: './landing-page.html'
})
export class LandingComponent {
  constructor(private authService: AuthService) {}

  get isManager(): boolean {
    return this.authService.getUser()?.role === 'manager';
  }
}
