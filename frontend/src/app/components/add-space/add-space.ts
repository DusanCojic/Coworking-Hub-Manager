import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SpaceService } from '../../services/space.service';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';

type SpaceElementType = 'open_space' | 'office' | 'conference_room';

interface OfficeInput {
  name: string;
  capacity: number | null;
}

interface ConferenceRoomInput {
  name: string;
  equipment: string;
}

interface SpaceFormInput {
  name: string;
  city: string;
  address: string;
  description: string;
  pricePerHour: number;
  maxViolations: number;
  locationLat: number;
  locationLng: number;
  openSpaceDesks: number;
  mainImage?: string;
  gallery?: string[];
  offices: OfficeInput[];
  conferenceRooms: ConferenceRoomInput[];
}

@Component({
  selector: 'app-add-space',
  standalone: true,
  imports: [FormsModule, RouterLink, HeaderComponent, FooterComponent],
  templateUrl: './add-space.html',
  styleUrl: './add-space.css'
})
export class AddSpaceComponent {
  name = '';
  city = '';
  address = '';
  description = '';
  pricePerHour: number | null = null;
  maxViolations: number | null = null;
  locationLat: number | null = null;
  locationLng: number | null = null;
  openSpaceDesks: number | null = null;
  mainImageFile: File | null = null;
  galleryFiles: File[] = [];

  offices: OfficeInput[] = [];
  conferenceRooms: ConferenceRoomInput[] = [];

  errorMessage = '';
  successMessage = '';
  uploadMessage = '';
  isSubmitting = false;

  constructor(private spaceService: SpaceService) {}

  addOffice(): void {
    this.offices.push({ name: '', capacity: null });
  }

  removeOffice(index: number): void {
    this.offices.splice(index, 1);
  }

  addConferenceRoom(): void {
    this.conferenceRooms.push({ name: '', equipment: '' });
  }

  removeConferenceRoom(index: number): void {
    this.conferenceRooms.splice(index, 1);
  }

  onMainImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.mainImageFile = input.files && input.files.length > 0 ? input.files[0] : null;
  }

  onGallerySelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const selected = input.files ? Array.from(input.files) : [];

    if (selected.length > 5) {
      this.errorMessage = 'Galerija može imati najviše 5 slika.';
      this.galleryFiles = [];
      input.value = '';
      return;
    }

    this.galleryFiles = selected;
  }

  async onSubmit(): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';
    this.uploadMessage = '';

    const formData = this.buildCurrentFormData();
    const validationError = this.validateSpaceData(formData, true);

    if (validationError) {
      this.errorMessage = validationError;
      return;
    }

    this.isSubmitting = true;

    this.spaceService.createSpace(this.toFormData(formData, this.mainImageFile, this.galleryFiles)).subscribe({
      next: (response) => {
        this.successMessage = response.message || 'Prostor je uspešno dodat.';
        this.resetForm();
        this.isSubmitting = false;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom dodavanja prostora.';
        this.isSubmitting = false;
      }
    });
  }

  async onJsonFileSelected(event: Event): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';
    this.uploadMessage = '';

    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {
      return;
    }

    const file = input.files[0];

    try {
      const fileContent = await this.readFileAsText(file);
      const parsed = JSON.parse(fileContent) as unknown;
      const singleSpace = this.extractSingleSpace(parsed);

      if (!singleSpace) {
        this.errorMessage = 'JSON fajl mora sadržati tačno jedan prostor.';
        return;
      }

      const normalized = this.normalizeUploadedSpace(singleSpace);

      if (!normalized) {
        this.errorMessage = 'Nevalidna struktura podataka u JSON fajlu.';
        return;
      }

      const validationError = this.validateSpaceData(normalized, false);
      if (validationError) {
        this.errorMessage = validationError;
        return;
      }

      this.applyImportedSpaceToForm(normalized);
      this.mainImageFile = null;
      this.galleryFiles = [];
      this.uploadMessage = 'Podaci iz JSON fajla su učitani u formu. Dodajte slike i po potrebi izmenite podatke pre čuvanja.';
    } catch {
      this.errorMessage = 'Neuspešno čitanje JSON fajla. Proverite format.';
    } finally {
      input.value = '';
    }
  }

  private buildCurrentFormData(): SpaceFormInput {
    return {
      name: this.name.trim(),
      city: this.city.trim(),
      address: this.address.trim(),
      description: this.description.trim(),
      pricePerHour: Number(this.pricePerHour),
      maxViolations: Number(this.maxViolations),
      locationLat: Number(this.locationLat),
      locationLng: Number(this.locationLng),
      openSpaceDesks: Number(this.openSpaceDesks),
      offices: this.offices.map((office) => ({
        name: office.name.trim(),
        capacity: office.capacity === null ? null : Number(office.capacity)
      })),
      conferenceRooms: this.conferenceRooms.map((room) => ({
        name: room.name.trim(),
        equipment: room.equipment.trim()
      }))
    };
  }

  private validateSpaceData(space: SpaceFormInput, requireImageUpload: boolean): string | null {
    if (!space.name || !space.city || !space.address || !space.description) {
      return 'Naziv prostora, grad, adresa i opis su obavezni.';
    }

    if (!Number.isFinite(space.pricePerHour) || space.pricePerHour <= 0) {
      return 'Cena rezervacije po satu mora biti pozitivan broj.';
    }

    if (!Number.isInteger(space.maxViolations) || space.maxViolations <= 0) {
      return 'Maksimalan broj prekršaja mora biti pozitivan ceo broj.';
    }

    if (!Number.isFinite(space.locationLat) || space.locationLat < -90 || space.locationLat > 90) {
      return 'Geografska širina mora biti broj u opsegu od -90 do 90.';
    }

    if (!Number.isFinite(space.locationLng) || space.locationLng < -180 || space.locationLng > 180) {
      return 'Geografska dužina mora biti broj u opsegu od -180 do 180.';
    }

    if (!Number.isInteger(space.openSpaceDesks) || space.openSpaceDesks <= 0) {
      return 'Otvoreni prostor mora imati pozitivan broj stolova.';
    }

    if (requireImageUpload && !this.mainImageFile) {
      return 'Glavna slika prostora je obavezna.';
    }

    if (requireImageUpload && this.galleryFiles.length > 5) {
      return 'Galerija može imati najviše 5 slika.';
    }

    if (!requireImageUpload && space.gallery && space.gallery.length > 5) {
      return 'Galerija u JSON fajlu može imati najviše 5 slika po prostoru.';
    }

    for (const office of space.offices) {
      if (!office.name) {
        return 'Svaka kancelarija mora imati naziv.';
      }

      if (!Number.isInteger(office.capacity ?? NaN) || Number(office.capacity) <= 0) {
        return 'Svaka kancelarija mora imati pozitivan broj radnih stolova.';
      }
    }

    for (const room of space.conferenceRooms) {
      if (!room.name) {
        return 'Svaka konferencijska sala mora imati naziv.';
      }

      if (room.equipment.length > 300) {
        return 'Dodatna oprema konferencijske sale ne sme preći 300 karaktera.';
      }
    }

    const normalizedNames = [
      ...space.offices.map((office) => office.name.toLowerCase()),
      ...space.conferenceRooms.map((room) => room.name.toLowerCase())
    ];

    if (new Set(normalizedNames).size !== normalizedNames.length) {
      return 'Nazivi kancelarija i konferencijskih sala moraju biti jedinstveni u okviru prostora.';
    }

    return null;
  }

  private toFormData(space: SpaceFormInput, mainImageFile?: File | null, galleryFiles?: File[]): FormData {
    const elements: Array<{ type: SpaceElementType; name: string; capacity: number; equipment?: string }> = [
      {
        type: 'open_space',
        name: 'Otvoreni prostor',
        capacity: space.openSpaceDesks
      },
      ...space.offices.map((office) => ({
        type: 'office' as const,
        name: office.name,
        capacity: Number(office.capacity)
      })),
      ...space.conferenceRooms.map((room) => ({
        type: 'conference_room' as const,
        name: room.name,
        capacity: 10,
        equipment: room.equipment
      }))
    ];

    const formData = new FormData();
    formData.append('name', space.name);
    formData.append('city', space.city);
    formData.append('address', space.address);
    formData.append('description', space.description);
    formData.append('pricePerHour', String(space.pricePerHour));
    formData.append('maxViolations', String(space.maxViolations));
    formData.append('location.lat', String(space.locationLat));
    formData.append('location.lng', String(space.locationLng));
    formData.append('elements', JSON.stringify(elements));

    if (mainImageFile) {
      formData.append('mainImage', mainImageFile);
    } else if (space.mainImage) {
      formData.append('mainImage', space.mainImage);
    }

    if (galleryFiles && galleryFiles.length > 0) {
      galleryFiles.forEach((file) => formData.append('gallery', file));
    } else if (space.gallery && space.gallery.length > 0) {
      space.gallery.forEach((imagePath) => formData.append('gallery', imagePath));
    };

    return formData;
  }

  private extractSingleSpace(parsed: unknown): unknown | null {
    if (Array.isArray(parsed)) {
      return parsed.length === 1 ? parsed[0] : null;
    }

    if (parsed && typeof parsed === 'object') {
      const objectValue = parsed as { spaces?: unknown[] };
      if (Array.isArray(objectValue.spaces)) {
        return objectValue.spaces.length === 1 ? objectValue.spaces[0] : null;
      }
      return parsed;
    }

    return null;
  }

  private normalizeUploadedSpace(value: unknown): SpaceFormInput | null {
    if (!value || typeof value !== 'object') {
      return null;
    }

    const source = value as {
      name?: unknown;
      city?: unknown;
      address?: unknown;
      description?: unknown;
      pricePerHour?: unknown;
      maxViolations?: unknown;
      locationLat?: unknown;
      locationLng?: unknown;
      location?: { lat?: unknown; lng?: unknown };
      openSpaceDesks?: unknown;
      elements?: unknown;
      mainImage?: unknown;
      gallery?: unknown;
      offices?: unknown;
      conferenceRooms?: unknown;
    };

    const elements = Array.isArray(source.elements)
      ? source.elements.filter((element) => element && typeof element === 'object') as Array<{
          type?: unknown;
          name?: unknown;
          capacity?: unknown;
          equipment?: unknown;
        }>
      : [];

    const openSpaceFromElements = elements.find((element) => String(element.type ?? '') === 'open_space');
    const officesFromElements: OfficeInput[] = elements
      .filter((element) => String(element.type ?? '') === 'office')
      .map((element) => ({
        name: String(element.name ?? '').trim(),
        capacity: Number(element.capacity)
      }));
    const conferenceRoomsFromElements: ConferenceRoomInput[] = elements
      .filter((element) => String(element.type ?? '') === 'conference_room')
      .map((element) => ({
        name: String(element.name ?? '').trim(),
        equipment: String(element.equipment ?? '').trim()
      }));

    const gallery = Array.isArray(source.gallery)
      ? source.gallery.map((image) => String(image ?? '').trim()).filter((image) => image.length > 0)
      : [];

    const officesFromInput: OfficeInput[] = Array.isArray(source.offices)
      ? source.offices
          .filter((office) => office && typeof office === 'object')
          .map((office) => {
            const officeValue = office as { name?: unknown; capacity?: unknown };
            return {
              name: String(officeValue.name ?? '').trim(),
              capacity: officeValue.capacity === undefined || officeValue.capacity === null
                ? null
                : Number(officeValue.capacity)
            };
          })
      : [];

    const conferenceRoomsFromInput: ConferenceRoomInput[] = Array.isArray(source.conferenceRooms)
      ? source.conferenceRooms
          .filter((room) => room && typeof room === 'object')
          .map((room) => {
            const roomValue = room as { name?: unknown; equipment?: unknown };
            return {
              name: String(roomValue.name ?? '').trim(),
              equipment: String(roomValue.equipment ?? '').trim()
            };
          })
      : [];

    const offices = officesFromInput.length > 0 ? officesFromInput : officesFromElements;
    const conferenceRooms = conferenceRoomsFromInput.length > 0 ? conferenceRoomsFromInput : conferenceRoomsFromElements;
    const openSpaceDesks = source.openSpaceDesks !== undefined
      ? Number(source.openSpaceDesks)
      : Number(openSpaceFromElements?.capacity);

    return {
      name: String(source.name ?? '').trim(),
      city: String(source.city ?? '').trim(),
      address: String(source.address ?? '').trim(),
      description: String(source.description ?? '').trim(),
      pricePerHour: Number(source.pricePerHour),
      maxViolations: Number(source.maxViolations),
      locationLat: Number(source.locationLat ?? source.location?.lat),
      locationLng: Number(source.locationLng ?? source.location?.lng),
      openSpaceDesks,
      mainImage: String(source.mainImage ?? '').trim(),
      gallery,
      offices,
      conferenceRooms
    };
  }

  private applyImportedSpaceToForm(space: SpaceFormInput): void {
    this.name = space.name;
    this.city = space.city;
    this.address = space.address;
    this.description = space.description;
    this.pricePerHour = space.pricePerHour;
    this.maxViolations = space.maxViolations;
    this.locationLat = space.locationLat;
    this.locationLng = space.locationLng;
    this.openSpaceDesks = space.openSpaceDesks;
    this.offices = space.offices.map((office) => ({ ...office }));
    this.conferenceRooms = space.conferenceRooms.map((room) => ({ ...room }));
  }

  private readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Neuspešno čitanje fajla.'));
        }
      };

      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  private resetForm(): void {
    this.name = '';
    this.city = '';
    this.address = '';
    this.description = '';
    this.pricePerHour = null;
    this.maxViolations = null;
    this.locationLat = null;
    this.locationLng = null;
    this.openSpaceDesks = null;
    this.mainImageFile = null;
    this.galleryFiles = [];
    this.offices = [];
    this.conferenceRooms = [];
  }
}
