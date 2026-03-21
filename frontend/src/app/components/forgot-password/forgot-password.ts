import { Component } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css'
})
export class ForgotPasswordComponent {
  form = new FormGroup({
    identifier: new FormControl('', [Validators.required])
  });

  errorMessage = '';

  constructor(private authService: AuthService, private router: Router) {}

  onSubmit(): void {
    this.errorMessage = '';

    if (this.form.invalid) {
      this.errorMessage = 'Unesite korisničko ime ili e-mail adresu.';
      return;
    }

    this.authService.forgotPassword(this.form.value.identifier!).subscribe({
      next: (response) => {
        this.router.navigate(['/reset-password'], { queryParams: { token: response.resetToken } });
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom slanja zahteva.';
      }
    });
  }
}
