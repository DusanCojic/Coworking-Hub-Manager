import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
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
  offices: OfficeInput[];
  conferenceRooms: ConferenceRoomInput[];
}

@Component({
  selector: 'app-edit-space',
  standalone: true,
  imports: [FormsModule, RouterLink, HeaderComponent, FooterComponent],
  templateUrl: './edit-space.html',
  styleUrl: './edit-space.css'
})
export class EditSpaceComponent implements OnInit {
  spaceId = '';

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
  currentMainImage = '';
  currentGalleryCount = 0;

  offices: OfficeInput[] = [];
  conferenceRooms: ConferenceRoomInput[] = [];

  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  constructor(
    private route: ActivatedRoute,
    private spaceService: SpaceService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading = false;
      this.errorMessage = 'ID prostora nije prosleđen.';
      return;
    }

    this.spaceId = id;
    this.loadSpace();
  }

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

  onSubmit(): void {
    this.errorMessage = '';
    this.successMessage = '';

    const formData = this.buildCurrentFormData();
    const validationError = this.validateSpaceData(formData);

    if (validationError) {
      this.errorMessage = validationError;
      return;
    }

    this.saving = true;

    this.spaceService.updateSpace(this.spaceId, this.toFormData(formData)).subscribe({
      next: (response) => {
        this.successMessage = response.message || 'Prostor je uspešno izmenjen.';
        this.saving = false;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška prilikom izmene prostora.';
        this.saving = false;
      }
    });
  }

  private loadSpace(): void {
    forkJoin({
      details: this.spaceService.getSpaceDetails(this.spaceId),
      elements: this.spaceService.getSpaceElements(this.spaceId)
    }).subscribe({
      next: ({ details, elements }) => {
        const space = details.space;
        this.name = String(space?.name ?? '');
        this.city = String(space?.city ?? '');
        this.address = String(space?.address ?? '');
        this.description = String(space?.description ?? '');
        this.pricePerHour = Number(space?.pricePerHour ?? 0);
        this.maxViolations = Number(space?.maxViolations ?? 0);
        this.locationLat = Number(space?.location?.lat ?? 0);
        this.locationLng = Number(space?.location?.lng ?? 0);
        this.currentMainImage = String(space?.mainImage ?? '');
        this.currentGalleryCount = Array.isArray(space?.gallery) ? space.gallery.length : 0;

        const openSpace = Array.isArray(elements)
          ? elements.find((element) => element?.type === 'open_space')
          : null;

        this.openSpaceDesks = openSpace ? Number(openSpace.capacity) : null;

        this.offices = Array.isArray(elements)
          ? elements
              .filter((element) => element?.type === 'office')
              .map((element) => ({
                name: String(element?.name ?? '').trim(),
                capacity: Number(element?.capacity ?? 0)
              }))
          : [];

        this.conferenceRooms = Array.isArray(elements)
          ? elements
              .filter((element) => element?.type === 'conference_room')
              .map((element) => ({
                name: String(element?.name ?? '').trim(),
                equipment: String(element?.equipment ?? '').trim()
              }))
          : [];

        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju prostora.';
        this.loading = false;
      }
    });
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

  private validateSpaceData(space: SpaceFormInput): string | null {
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

    if (!this.currentMainImage && !this.mainImageFile) {
      return 'Prostor mora imati glavnu sliku.';
    }

    if (this.galleryFiles.length > 5) {
      return 'Galerija može imati najviše 5 slika.';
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

  private toFormData(space: SpaceFormInput): FormData {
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

    if (this.mainImageFile) {
      formData.append('mainImage', this.mainImageFile);
    }

    if (this.galleryFiles.length > 0) {
      this.galleryFiles.forEach((file) => formData.append('gallery', file));
    }

    return formData;
  }
}
