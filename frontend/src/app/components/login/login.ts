import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class LoginComponent {
  username = '';
  password = '';
  errorMessage = '';

  constructor(private authService: AuthService, private router: Router) {}

  onSubmit(): void {
    this.errorMessage = '';

    if (!this.username.trim() || !this.password.trim()) {
      this.errorMessage = 'Korisničko ime i lozinka su obavezni.';
      return;
    }

    this.authService.login(this.username, this.password).subscribe({
      next: () => {
        this.authService.navigateByRole();
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom prijave.';
      }
    });
  }
}
