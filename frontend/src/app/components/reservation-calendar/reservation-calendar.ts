import { Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, DateSelectArg, EventInput } from '@fullcalendar/core';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';

@Component({
  selector: 'app-manager-calendar',
  standalone: true,
  imports: [FullCalendarModule],
  templateUrl: './reservation-calendar.html',
  styleUrl: './reservation-calendar.css'
})
export class ManagerCalendarComponent implements OnInit, OnChanges {
  private static readonly SLOT_MINUTES = 15;

  @Input({ required: true }) spaceId = '';
  @Input({ required: true }) searchType = '';
  @Input({ required: true }) isLoggedIn = false;
  @Input({ required: true }) isMember = false;
  @Input({ required: true }) isBanned = false;

  @ViewChild('calendar') calendarComponent!: FullCalendarComponent;

  elements: any[] = [];
  currentElementIndex = 0;
  rawEvents: any[] = [];
  calendarEvents: EventInput[] = [];
  selectedStart: Date | null = null;
  selectedEnd: Date | null = null;
  reservationMessage = '';
  reservationInProgress = false;

  private calendarStart: Date | null = null;
  private calendarEnd: Date | null = null;

  calendarOptions: CalendarOptions = {
    plugins: [timeGridPlugin, interactionPlugin],
    initialView: 'timeGridWeek',
    locale: 'en',
    headerToolbar: {
      left: '',
      center: 'title',
      right: ''
    },
    slotMinTime: '08:00:00',
    slotMaxTime: '20:00:00',
    slotDuration: '00:15:00',
    snapDuration: '00:15:00',
    allDaySlot: false,
    selectable: false,
    selectMirror: true,
    selectOverlap: () => {
      if (this.searchType === 'open_space') 
        return true;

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
      if (!sameDay)
        return false;

      if (this.searchType !== 'open_space')
        return true;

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
    private spaceService: SpaceService,
    private reservationService: ReservationService
  ) {}

  ngOnInit(): void {
    if (!this.searchType || !this.spaceId) return;
    this.updateCalendarSelectable();
    this.loadElements();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isBanned'] || changes['isLoggedIn'] || changes['isMember']) {
      this.updateCalendarSelectable();
    }

    if (changes['spaceId'] || changes['searchType']) {
      this.clearSelection();
      this.reservationMessage = '';
      this.currentElementIndex = 0;
      this.elements = [];
      this.rawEvents = [];
      this.calendarEvents = [];

      if (this.searchType && this.spaceId) {
        this.updateCalendarSelectable();
        this.loadElements();
      }
    }
  }

  private updateCalendarSelectable(): void {
    this.calendarOptions = {
      ...this.calendarOptions,
      selectable: this.isLoggedIn && this.isMember && !this.isBanned
    };
  }

  private loadElements(): void {
    this.spaceService.getSpaceElements(this.spaceId).subscribe({
      next: (elements) => {
        this.elements = elements.filter((e: any) => e.type === this.searchType);
        if (this.elements.length > 0) {
          this.loadEvents();
        }
      },
      error: (err) => console.error('Greška pri učitavanju elemenata:', err)
    });
  }

  loadEvents(): void {
    if (!this.spaceId || this.elements.length === 0) return;

    let start: string;
    let end: string;

    if (this.calendarStart && this.calendarEnd) {
      start = this.calendarStart.toISOString();
      end = this.calendarEnd.toISOString();
    }
    else {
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
      this.reservationService.getCalendarEvents(this.spaceId, null, start, end, this.searchType).subscribe({
        next: (events) => {
          this.rawEvents = events;
          this.buildCalendarEvents();
        },
        error: (err) => console.error('Greška pri učitavanju događaja:', err)
      });
    }
    else {
      const elementId = this.elements[this.currentElementIndex]._id;
      this.reservationService.getCalendarEvents(this.spaceId, elementId, start, end).subscribe({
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

      const boundaries = new Set<number>();
      for (const event of this.rawEvents) {
        boundaries.add(new Date(event.startTime).getTime());
        boundaries.add(new Date(event.endTime).getTime());
      }

      const sortedBoundaries = Array.from(boundaries.values()).sort((a, b) => a - b);
      const segments: Array<{ start: Date; end: Date; count: number; confirmedCount: number; pendingCount: number }> = [];

      for (let i = 0; i < sortedBoundaries.length - 1; i++) {
        const start = new Date(sortedBoundaries[i]);
        const end = new Date(sortedBoundaries[i + 1]);
        if (start >= end) {
          continue;
        }

        const overlapping = this.rawEvents.filter((event: any) => {
          const eventStart = new Date(event.startTime);
          const eventEnd = new Date(event.endTime);
          return eventStart < end && eventEnd > start;
        });

        const count = overlapping.length;
        if (count > 0) {
          const confirmedCount = overlapping.filter((e: any) => e.status === 'confirmed').length;
          const pendingCount = overlapping.filter((e: any) => e.status === 'pending').length;
          segments.push({ start, end, count, confirmedCount, pendingCount });
        }
      }

      this.calendarEvents = segments.map((block) => {
        let color: string;
        if (block.count >= totalCapacity) {
          color = '#e74c3c';
        } else if (block.confirmedCount > 0 && block.pendingCount > 0) {
          color = '#e67e22';
        } else if (block.pendingCount > 0) {
          color = '#f39c12';
        } else {
          color = '#27ae60';
        }
        return {
          title: `${block.count}/${totalCapacity}`,
          start: block.start.toISOString(),
          end: block.end.toISOString(),
          color,
          editable: false,
          extendedProps: {
            isFull: block.count >= totalCapacity,
            isOccupancy: true
          }
        };
      });
    } else {
      this.calendarEvents = this.rawEvents.map(e => ({
        title: e.status === 'confirmed' ? 'Odobreno' : 'Na čekanju',
        start: e.startTime,
        end: e.endTime,
        color: e.status === 'confirmed' ? '#27ae60' : '#f39c12',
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
    const start = this.selectedStart;
    const end = this.selectedEnd;
    const dayStr = `${start.getDate()}.${start.getMonth() + 1}.${start.getFullYear()}`;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${dayStr}, ${pad(start.getHours())}:${pad(start.getMinutes())} - ${pad(end.getHours())}:${pad(end.getMinutes())}`;
  }

  onReserve(): void {
    if (!this.selectedStart || !this.selectedEnd) return;
    if (!this.spaceId) return;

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
      spaceId: this.spaceId,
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

      const elementEvents = this.rawEvents.filter((e: any) => String(e.elementId) === String(el._id));

      for (const slotStart of this.iterateSlots(start, end)) {
        const slotEnd = new Date(slotStart.getTime() + ManagerCalendarComponent.SLOT_MINUTES * 60 * 1000);

        const occupiedSeats = elementEvents.filter((e: any) => {
          const eStart = new Date(e.startTime);
          const eEnd = new Date(e.endTime);
          return eStart < slotEnd && eEnd > slotStart;
        }).length;

        if (occupiedSeats >= capacity) {
          return false;
        }
      }

      return true;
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
      for (const slotStart of this.iterateSlots(start, end)) {
        const key = this.buildSlotKey(slotStart);
        occupancy.set(key, (occupancy.get(key) || 0) + 1);
      }
    }

    return occupancy;
  }

  private isOpenSpaceSelectionAvailable(start: Date, end: Date): boolean {
    const totalCapacity = this.getOpenSpaceTotalCapacity();
    if (totalCapacity <= 0) return false;

    const occupancy = this.getOpenSpaceHourlyOccupancy();
    for (const slotStart of this.iterateSlots(start, end)) {
      const key = this.buildSlotKey(slotStart);
      const occupied = occupancy.get(key) || 0;
      if (occupied >= totalCapacity) return false;
    }

    return true;
  }

  private buildSlotKey(date: Date): string {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}-${date.getMinutes()}`;
  }

  private slotKeyToDate(key: string): Date {
    const [year, month, day, hour, minute] = key.split('-').map(Number);
    return new Date(year, month, day, hour, minute, 0, 0);
  }

  private iterateSlots(start: Date, end: Date): Date[] {
    const slots: Date[] = [];
    const current = this.floorToSlot(start);

    while (current < end) {
      slots.push(new Date(current));
      current.setMinutes(current.getMinutes() + ManagerCalendarComponent.SLOT_MINUTES, 0, 0);
    }

    return slots;
  }

  private floorToSlot(date: Date): Date {
    const result = new Date(date);
    const minutes = result.getMinutes();
    const flooredMinutes = Math.floor(minutes / ManagerCalendarComponent.SLOT_MINUTES) * ManagerCalendarComponent.SLOT_MINUTES;
    result.setMinutes(flooredMinutes, 0, 0);
    return result;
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
}
