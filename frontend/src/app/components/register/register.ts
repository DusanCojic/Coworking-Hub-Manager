import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class RegisterComponent {
  username = '';
  password = '';
  firstName = '';
  lastName = '';
  email = '';
  phone = '';
  role: 'member' | 'manager' = 'member';

  companyName = '';
  companyAddress = '';
  companyId = '';
  pib = '';

  profilePicture: File | null = null;

  errorMessage = '';
  successMessage = '';

  constructor(private authService: AuthService, private router: Router) {}

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.profilePicture = input.files[0];
    }
  }

  validateImage(file: File): Promise<boolean> {
    return new Promise((resolve) => {
      const validTypes = ['image/jpeg', 'image/png'];
      if (!validTypes.includes(file.type)) {
        this.errorMessage = 'Slika mora biti u JPG ili PNG formatu.';
        resolve(false);
        return;
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        if (img.width < 100 || img.height < 100) {
          this.errorMessage = 'Slika mora biti minimalno 100x100 piksela.';
          resolve(false);
        } else if (img.width > 300 || img.height > 300) {
          this.errorMessage = 'Slika mora biti maksimalno 300x300 piksela.';
          resolve(false);
        } else {
          resolve(true);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        this.errorMessage = 'Nevalidna slika.';
        resolve(false);
      };
      img.src = objectUrl;
    });
  }

  async onSubmit(): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.username.trim() || !this.password.trim() || !this.firstName.trim() ||
        !this.lastName.trim() || !this.email.trim() || !this.phone.trim()) {
      this.errorMessage = 'Sva polja su obavezna.';
      return;
    }

    const passwordRegex = /^(?=[A-Za-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,12}$/;
    if (!passwordRegex.test(this.password)) {
      this.errorMessage = 'Lozinka mora imati 8-12 karaktera, počinjati slovom, sadržati veliko slovo, broj i specijalni karakter.';
      return;
    }

    if (this.role === 'manager') {
      if (!this.companyName.trim() || !this.companyAddress.trim() || !this.companyId.trim() || !this.pib.trim()) {
        this.errorMessage = 'Sva polja za menadžera su obavezna.';
        return;
      }

      if (!/^\d{8}$/.test(this.companyId)) {
        this.errorMessage = 'Matični broj mora imati tačno 8 cifara.';
        return;
      }

      if (!/^[1-9]\d{8}$/.test(this.pib)) {
        this.errorMessage = 'PIB mora imati tačno 9 cifara i ne sme počinjati nulom.';
        return;
      }
    }

    if (this.profilePicture) {
      const isValidImage = await this.validateImage(this.profilePicture);
      if (!isValidImage) return;
    }

    const formData = new FormData();
    formData.append('username', this.username);
    formData.append('password', this.password);
    formData.append('firstName', this.firstName);
    formData.append('lastName', this.lastName);
    formData.append('email', this.email);
    formData.append('phone', this.phone);
    formData.append('role', this.role);

    if (this.profilePicture) {
      formData.append('profilePicture', this.profilePicture);
    }

    if (this.role === 'manager') {
      formData.append('companyName', this.companyName);
      formData.append('companyAddress', this.companyAddress);
      formData.append('companyId', this.companyId);
      formData.append('pib', this.pib);
    }

    this.authService.register(formData).subscribe({
      next: (response) => {
        this.successMessage = response.message;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom registracije.';
      }
    });
  }
}
