import { Component, OnInit, OnDestroy } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css'
})
export class ResetPasswordComponent implements OnInit, OnDestroy {
  form = new FormGroup({
    newPassword: new FormControl('', [
      Validators.required,
      Validators.pattern(/^(?=[A-Za-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,12}$/)
    ])
  });

  token = '';
  errorMessage = '';
  successMessage = '';

  remainingMinutes = 30;
  remainingSeconds = 0;
  private timerInterval: ReturnType<typeof setInterval> | null = null;

  constructor(private authService: AuthService, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.token = params['token'] || '';
    });
    this.startTimer();
  }

  ngOnDestroy(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
  }

  private startTimer(): void {
    let totalSeconds = 30 * 60;
    this.updateTimerDisplay(totalSeconds);

    this.timerInterval = setInterval(() => {
      totalSeconds--;
      if (totalSeconds <= 0) {
        clearInterval(this.timerInterval!);
        this.timerInterval = null;
        this.remainingMinutes = 0;
        this.remainingSeconds = 0;
        this.errorMessage = 'Vreme za resetovanje lozinke je isteklo. Pošaljite novi zahtev.';
      } else {
        this.updateTimerDisplay(totalSeconds);
      }
    }, 1000);
  }

  private updateTimerDisplay(totalSeconds: number): void {
    this.remainingMinutes = Math.floor(totalSeconds / 60);
    this.remainingSeconds = totalSeconds % 60;
  }

  onSubmit(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.token) {
      this.errorMessage = 'Token za resetovanje nije pronađen.';
      return;
    }

    if (this.form.invalid) {
      this.errorMessage = 'Lozinka mora imati 8-12 karaktera, počinjati slovom, sadržati veliko slovo, broj i specijalni karakter.';
      return;
    }

    if (this.remainingMinutes === 0 && this.remainingSeconds === 0) {
      this.errorMessage = 'Vreme za resetovanje lozinke je isteklo. Pošaljite novi zahtev.';
      return;
    }

    this.authService.resetPassword(this.token, this.form.value.newPassword!).subscribe({
      next: (response) => {
        this.successMessage = response.message;
        if (this.timerInterval) {
          clearInterval(this.timerInterval);
          this.timerInterval = null;
        }
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom resetovanja lozinke.';
      }
    });
  }
}
