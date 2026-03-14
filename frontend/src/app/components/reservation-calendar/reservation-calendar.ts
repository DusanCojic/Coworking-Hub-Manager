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
  templateUrl: './reservation-calendar.html'
})
export class ManagerCalendarComponent implements OnInit, OnChanges {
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
}
