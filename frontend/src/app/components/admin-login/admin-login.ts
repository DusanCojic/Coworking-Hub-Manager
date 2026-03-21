import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css'
})
export class AdminLoginComponent {
  username = '';
  password = '';
  errorMessage = '';

  constructor(private authService: AuthService) {}

  onSubmit(): void {
    this.errorMessage = '';

    if (!this.username.trim() || !this.password.trim()) {
      this.errorMessage = 'Korisničko ime i lozinka su obavezni.';
      return;
    }

    this.authService.adminLogin(this.username, this.password).subscribe({
      next: () => {
        this.authService.navigateByRole();
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom prijave.';
      }
    });
  }
}
