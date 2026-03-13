import { Component, OnInit, AfterViewChecked, ViewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SpaceService } from '../../services/space.service';
import { AuthService } from '../../services/auth.service';
import { ReservationService } from '../../services/reservation.service';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, EventInput, DateSelectArg } from '@fullcalendar/core';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';

declare var L: any;

@Component({
  selector: 'app-space-detail',
  standalone: true,
  imports: [RouterLink, FormsModule, FullCalendarModule],
  templateUrl: './space-detail.html'
})
export class SpaceDetailComponent implements OnInit, AfterViewChecked {
  @ViewChild('calendar') calendarComponent!: FullCalendarComponent;

  space: any = null;
  lastComments: any[] = [];
  selectedImage = '';
  currentUserId: string | null = null;
  private mapInitialized = false;

  isLoggedIn = false;
  isMember = false;
  canComment = false;
  canReact = false;
  isBanned = false;
  commentText = '';
  interactionMessage = '';
  reactMessage = '';

  // Calendar fields
  searchType = '';
  elements: any[] = [];
  currentElementIndex = 0;
  rawEvents: any[] = [];
  calendarEvents: EventInput[] = [];
  selectedStart: Date | null = null;
  selectedEnd: Date | null = null;
  reservationMessage = '';
  reservationInProgress = false;

  calendarOptions: CalendarOptions = {
    plugins: [timeGridPlugin, interactionPlugin],
    initialView: 'timeGridWeek',
    locale: 'sr',
    headerToolbar: {
      left: '',
      center: 'title',
      right: ''
    },
    slotMinTime: '08:00:00',
    slotMaxTime: '20:00:00',
    allDaySlot: false,
    selectable: false,
    selectMirror: true,
    selectOverlap: (event: any) => {
      if (this.searchType === 'open_space') return true;
      return false;
    },
    selectConstraint: 'businessHours',
    businessHours: {
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startTime: '08:00',
      endTime: '20:00'
    },
    selectAllow: (selectInfo) => {
      const start = selectInfo.start;
      const end = selectInfo.end;
      const sameDay = start.toDateString() === new Date(end.getTime() - 1).toDateString();
      if (!sameDay) return false;
      if (this.searchType !== 'open_space') return true;
      return this.isOpenSpaceSelectionAvailable(start, end);
    },
    select: (info: DateSelectArg) => this.onCalendarSelect(info),
    datesSet: (info) => this.onDatesSet(info),
    eventDidMount: (info) => {
      if (this.searchType === 'open_space' && info.event.extendedProps?.['isOccupancy']) {
        info.el.style.pointerEvents = 'none';
      }
    },
    height: 'auto'
  };

  constructor(
    private route: ActivatedRoute,
    private spaceService: SpaceService,
    private authService: AuthService,
    private reservationService: ReservationService
  ) {}

  ngOnInit(): void {
    const user = this.authService.getUser();
    this.isLoggedIn = this.authService.isLoggedIn();
    if (user) {
      this.currentUserId = user.id;
      this.isMember = user.role === 'member';
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.spaceService.getSpaceDetails(id).subscribe({
      next: (data) => {
        this.space = data.space;
        this.lastComments = data.lastComments;

        const savedImage = this.getCookie('space_image_' + id);
        if (savedImage && this.isValidImage(savedImage)) {
          this.selectedImage = savedImage;
        } else {
          this.selectedImage = this.space.mainImage;
        }
      },
      error: (err) => console.error('Greška:', err)
    });

    if (this.isLoggedIn && this.isMember) {
      this.checkPermissions(id);
    }

    this.searchType = this.route.snapshot.queryParamMap.get('type') || '';
    if (this.searchType && id) {
      this.updateCalendarSelectable();
      this.loadElements(id);
    }
  }

  private checkPermissions(spaceId: string): void {
    this.spaceService.isBanned(spaceId).subscribe({
      next: (data) => {
        this.isBanned = data.banned;
        if (this.isBanned) {
          this.interactionMessage = 'Banovani ste sa ovog prostora zbog višestrukih nepojavljivanja.';
        }
      },
      error: (err) => console.error('Greška pri proveri bana:', err)
    });

    this.spaceService.canComment(spaceId).subscribe({
      next: (data) => {
        this.canComment = data.canComment;
        if (!data.canComment && !this.isBanned) {
          this.interactionMessage = 'Nemate pravo na komentar. Potrebna je potvrđena rezervacija.';
        }
      },
      error: (err) => console.error('Greška pri proveri komentara:', err)
    });

    this.spaceService.canReact(spaceId).subscribe({
      next: (data) => {
        this.canReact = data.canReact;
        if (!data.canReact && !this.isBanned) {
          this.reactMessage = 'Nemate pravo na lajk/dislajk. Potrebna je potvrđena rezervacija.';
        }
      },
      error: (err) => console.error('Greška pri proveri reakcije:', err)
    });
  }

  ngAfterViewChecked(): void {
    if (this.space && !this.mapInitialized) {
      const mapContainer = document.getElementById('space-map');
      if (mapContainer) {
        this.mapInitialized = true;
        const lat = this.space.location?.lat;
        const lng = this.space.location?.lng;
        if (lat && lng) {
          const map = L.map('space-map').setView([lat, lng], 15);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
          }).addTo(map);
          L.marker([lat, lng]).addTo(map).bindPopup(this.space.name).openPopup();
        }
      }
    }
  }

  isCurrentUserComment(comment: any): boolean {
    return this.currentUserId !== null && comment.memberId === this.currentUserId;
  }

  onLike(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.space.likes++;
    this.spaceService.likeSpace(id).subscribe({
      next: () => this.checkPermissions(id),
      error: () => this.space.likes--
    });
  }

  onDislike(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.space.dislikes++;
    this.spaceService.dislikeSpace(id).subscribe({
      next: () => this.checkPermissions(id),
      error: () => this.space.dislikes--
    });
  }

  onSubmitComment(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id || !this.commentText.trim()) return;

    this.spaceService.addReview(id, this.commentText.trim()).subscribe({
      next: () => {
        this.commentText = '';
        this.spaceService.getSpaceDetails(id).subscribe({
          next: (data) => {
            this.space = data.space;
            this.lastComments = data.lastComments;
          }
        });
        this.checkPermissions(id);
      },
      error: (err) => console.error('Greška pri slanju komentara:', err)
    });
  }

  // Calendar methods

  private updateCalendarSelectable(): void {
    this.calendarOptions = {
      ...this.calendarOptions,
      selectable: this.isLoggedIn && this.isMember && !this.isBanned
    };
  }

  private loadElements(spaceId: string): void {
    this.spaceService.getSpaceElements(spaceId).subscribe({
      next: (elements) => {
        this.elements = elements.filter((e: any) => e.type === this.searchType);
        if (this.elements.length > 0) {
          this.loadEvents();
        }
      },
      error: (err) => console.error('Greška pri učitavanju elemenata:', err)
    });
  }

  private calendarStart: Date | null = null;
  private calendarEnd: Date | null = null;

  loadEvents(): void {
    const spaceId = this.route.snapshot.paramMap.get('id');
    if (!spaceId || this.elements.length === 0) return;

    let start: string;
    let end: string;

    if (this.calendarStart && this.calendarEnd) {
      start = this.calendarStart.toISOString();
      end = this.calendarEnd.toISOString();
    } else {
      const today = new Date();
      const dayOfWeek = today.getDay();
      const monday = new Date(today);
      monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));
      monday.setHours(0, 0, 0, 0);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      sunday.setHours(23, 59, 59, 999);
      start = monday.toISOString();
      end = sunday.toISOString();
    }

    if (this.searchType === 'open_space') {
      this.reservationService.getCalendarEvents(spaceId, null, start, end, this.searchType).subscribe({
        next: (events) => {
          this.rawEvents = events;
          this.buildCalendarEvents();
        },
        error: (err) => console.error('Greška pri učitavanju događaja:', err)
      });
    } else {
      const elementId = this.elements[this.currentElementIndex]._id;
      this.reservationService.getCalendarEvents(spaceId, elementId, start, end).subscribe({
        next: (events) => {
          this.rawEvents = events;
          this.buildCalendarEvents();
        },
        error: (err) => console.error('Greška pri učitavanju događaja:', err)
      });
    }
  }

  private buildCalendarEvents(): void {
    if (this.searchType === 'open_space') {
      const totalCapacity = this.getOpenSpaceTotalCapacity();
      if (totalCapacity <= 0) {
        this.calendarEvents = [];
        this.calendarOptions = {
          ...this.calendarOptions,
          events: this.calendarEvents
        };
        return;
      }

      const hourlyOccupancy = this.getOpenSpaceHourlyOccupancy();
      const occupiedSlots = Array.from(hourlyOccupancy.entries())
        .filter(([, count]) => count > 0)
        .map(([key, count]) => ({ start: this.slotKeyToDate(key), count }))
        .sort((a, b) => a.start.getTime() - b.start.getTime());

      const mergedBlocks: Array<{ start: Date; end: Date; count: number }> = [];
      for (const slot of occupiedSlots) {
        const slotEnd = new Date(slot.start);
        slotEnd.setHours(slotEnd.getHours() + 1);

        const lastBlock = mergedBlocks[mergedBlocks.length - 1];
        if (lastBlock && lastBlock.end.getTime() === slot.start.getTime() && lastBlock.count === slot.count) {
          lastBlock.end = slotEnd;
        } else {
          mergedBlocks.push({ start: slot.start, end: slotEnd, count: slot.count });
        }
      }

      this.calendarEvents = mergedBlocks.map((block) => ({
        title: `${block.count}/${totalCapacity}`,
        start: block.start.toISOString(),
        end: block.end.toISOString(),
        color: block.count >= totalCapacity ? '#e74c3c' : '#ffcccc',
        editable: false,
        extendedProps: {
          isFull: block.count >= totalCapacity,
          isOccupancy: true
        }
      }));
    } else {
      this.calendarEvents = this.rawEvents.map(e => ({
        title: 'Zauzeto',
        start: e.startTime,
        end: e.endTime,
        color: '#e74c3c',
        editable: false
      }));
    }

    this.calendarOptions = {
      ...this.calendarOptions,
      events: this.calendarEvents
    };
  }

  onCalendarSelect(info: DateSelectArg): void {
    if (!this.isLoggedIn || !this.isMember || this.isBanned) return;
    this.reservationMessage = '';

    if (info.start <= new Date()) {
      this.reservationMessage = 'Rezervacija mora biti u budućnosti.';
      return;
    }

    this.selectedStart = info.start;
    this.selectedEnd = info.end;
  }

  get selectionComplete(): boolean {
    return this.selectedStart !== null && this.selectedEnd !== null;
  }

  formatSelection(): string {
    if (!this.selectedStart || !this.selectedEnd) return '';
    const d = this.selectedStart;
    const dayStr = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${dayStr}, ${pad(this.selectedStart.getHours())}:00 - ${pad(this.selectedEnd.getHours())}:00`;
  }

  onReserve(): void {
    if (!this.selectedStart || !this.selectedEnd) return;

    const spaceId = this.route.snapshot.paramMap.get('id');
    if (!spaceId) return;

    let elementId: string;
    if (this.searchType === 'open_space') {
      const availableElement = this.findAvailableOpenSpaceElement(this.selectedStart, this.selectedEnd);
      if (!availableElement) {
        this.reservationMessage = 'Nema slobodnih mesta u izabranom terminu.';
        return;
      }
      elementId = availableElement._id;
    } else {
      elementId = this.elements[this.currentElementIndex]._id;
    }

    this.reservationInProgress = true;
    this.reservationService.createReservation({
      spaceId,
      elementId,
      startTime: this.selectedStart.toISOString(),
      endTime: this.selectedEnd.toISOString()
    }).subscribe({
      next: (res) => {
        this.reservationMessage = res.message;
        this.reservationInProgress = false;
        this.clearSelection();
        this.loadEvents();
      },
      error: (err) => {
        this.reservationMessage = err.error?.message || 'Greška pri rezervaciji.';
        this.reservationInProgress = false;
      }
    });
  }

  private findAvailableOpenSpaceElement(start: Date, end: Date): any {
    return this.elements.find((el: any) => {
      const capacity = Number(el.capacity) || 0;
      if (capacity <= 0) return false;

      const occupiedSeats = this.rawEvents.filter((e: any) => {
        if (String(e.elementId) !== String(el._id)) return false;
        const eStart = new Date(e.startTime);
        const eEnd = new Date(e.endTime);
        return eStart < end && eEnd > start;
      }).length;

      return occupiedSeats < capacity;
    }) || null;
  }

  get openSpaceTotalCapacity(): number {
    return this.getOpenSpaceTotalCapacity();
  }

  private getOpenSpaceTotalCapacity(): number {
    return this.elements.reduce((sum: number, el: any) => sum + (Number(el.capacity) || 0), 0);
  }

  private getOpenSpaceHourlyOccupancy(): Map<string, number> {
    const occupancy = new Map<string, number>();

    for (const event of this.rawEvents) {
      const start = new Date(event.startTime);
      const end = new Date(event.endTime);
      for (let hour = start.getHours(); hour < end.getHours(); hour++) {
        const key = this.buildSlotKey(start, hour);
        occupancy.set(key, (occupancy.get(key) || 0) + 1);
      }
    }

    return occupancy;
  }

  private isOpenSpaceSelectionAvailable(start: Date, end: Date): boolean {
    const totalCapacity = this.getOpenSpaceTotalCapacity();
    if (totalCapacity <= 0) return false;

    const occupancy = this.getOpenSpaceHourlyOccupancy();
    for (let hour = start.getHours(); hour < end.getHours(); hour++) {
      const key = this.buildSlotKey(start, hour);
      const occupied = occupancy.get(key) || 0;
      if (occupied >= totalCapacity) return false;
    }

    return true;
  }

  private buildSlotKey(date: Date, hour: number): string {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${hour}`;
  }

  private slotKeyToDate(key: string): Date {
    const [year, month, day, hour] = key.split('-').map(Number);
    return new Date(year, month, day, hour, 0, 0, 0);
  }

  clearSelection(): void {
    this.selectedStart = null;
    this.selectedEnd = null;
  }

  private onDatesSet(info: any): void {
    this.calendarStart = info.start;
    this.calendarEnd = info.end;
    if (this.elements.length > 0) {
      this.loadEvents();
    }
  }

  prevWeek(): void {
    this.calendarComponent.getApi().prev();
  }

  nextWeek(): void {
    this.calendarComponent.getApi().next();
  }

  prevElement(): void {
    if (this.currentElementIndex > 0) {
      this.currentElementIndex--;
      this.clearSelection();
      this.loadEvents();
    }
  }

  nextElement(): void {
    if (this.currentElementIndex < this.elements.length - 1) {
      this.currentElementIndex++;
      this.clearSelection();
      this.loadEvents();
    }
  }

  private isValidImage(url: string): boolean {
    if (!this.space) return false;
    if (url === this.space.mainImage) return true;
    return this.space.gallery?.includes(url) || false;
  }

  selectImage(imageUrl: string): void {
    this.selectedImage = imageUrl;
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.setCookie('space_image_' + id, imageUrl, 30);
    }
  }

  private setCookie(name: string, value: string, days: number): void {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + expires + '; path=/';
  }

  private getCookie(name: string): string | null {
    const nameEq = name + '=';
    const cookies = document.cookie.split(';');
    for (const c of cookies) {
      const trimmed = c.trim();
      if (trimmed.startsWith(nameEq)) {
        return decodeURIComponent(trimmed.substring(nameEq.length));
      }
    }
    return null;
  }
}
