import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { SpaceService } from '../../services/space.service';
import { ReservationService } from '../../services/reservation.service';

@Component({
  selector: 'app-manager-calender',
  standalone: true,
  imports: [FormsModule, FullCalendarModule],
  templateUrl: './manager-calender.html',
  styleUrl: './manager-calender.css'
})
export class ManagerCalenderComponent implements OnInit {
  managedSpaces: any[] = [];
  elements: any[] = [];
  calendarEvents: EventInput[] = [];

  selectedSpaceId = '';
  selectedElementId = '';
  selectedElementType = '';

  message = '';
  error = '';

  private calendarStart: Date | null = null;
  private calendarEnd: Date | null = null;

  calendarOptions: CalendarOptions = {
    plugins: [timeGridPlugin, interactionPlugin],
    initialView: 'timeGridWeek',
    locale: 'en',
    headerToolbar: {
      left: 'prev,next',
      center: 'title',
      right: ''
    },
    slotMinTime: '08:00:00',
    slotMaxTime: '20:00:00',
    slotDuration: '00:15:00',
    snapDuration: '00:15:00',
    allDaySlot: false,
    editable: false,
    eventStartEditable: false,
    eventDurationEditable: false,
    datesSet: (info) => this.onDatesSet(info),
    eventDrop: (info) => this.onEventDrop(info),
    height: 'auto'
  };

  constructor(
    private spaceService: SpaceService,
    private reservationService: ReservationService
  ) {}

  ngOnInit(): void {
    this.loadManagedSpaces();
  }

  loadManagedSpaces(): void {
    this.spaceService.getManagedSpaces().subscribe({
      next: (spaces) => {
        this.managedSpaces = spaces;
      },
      error: (err) => {
        console.error('Greška pri učitavanju prostora menadžera:', err);
        this.error = 'Greška pri učitavanju prostora.';
      }
    });
  }

  onSpaceChange(): void {
    this.selectedElementId = '';
    this.selectedElementType = '';
    this.elements = [];
    this.calendarEvents = [];
    this.message = '';
    this.error = '';

    this.calendarOptions = {
      ...this.calendarOptions,
      events: this.calendarEvents,
      editable: false,
      eventStartEditable: false,
      eventDurationEditable: false
    };

    if (!this.selectedSpaceId) {
      return;
    }

    this.spaceService.getSpaceElements(this.selectedSpaceId).subscribe({
      next: (elements) => {
        this.elements = elements;
      },
      error: (err) => {
        console.error('Greška pri učitavanju elemenata prostora:', err);
        this.error = 'Greška pri učitavanju elemenata prostora.';
      }
    });
  }

  onElementChange(): void {
    this.message = '';
    this.error = '';

    const selectedElement = this.elements.find((element: any) => String(element._id) === this.selectedElementId);
    this.selectedElementType = selectedElement?.type || '';

    const canMove = this.canMoveReservations();
    this.calendarOptions = {
      ...this.calendarOptions,
      editable: canMove,
      eventStartEditable: canMove,
      eventDurationEditable: canMove
    };

    this.loadEvents();
  }

  private onDatesSet(info: any): void {
    this.calendarStart = info.start;
    this.calendarEnd = info.end;

    if (this.selectedSpaceId && this.selectedElementId) {
      this.loadEvents();
    }
  }

  private loadEvents(): void {
    this.calendarEvents = [];

    if (!this.selectedSpaceId || !this.selectedElementId) {
      this.calendarOptions = {
        ...this.calendarOptions,
        events: this.calendarEvents
      };
      return;
    }

    const range = this.resolveRange();

    const selectedElement = this.elements.find((element: any) => String(element._id) === this.selectedElementId);
    const selectedType = selectedElement?.type || '';

    const eventsRequest = selectedType === 'open_space'
      ? this.reservationService.getCalendarEvents(this.selectedSpaceId, null, range.start, range.end, 'open_space')
      : this.reservationService.getCalendarEvents(this.selectedSpaceId, this.selectedElementId, range.start, range.end);

    eventsRequest.subscribe({
      next: (events) => {
        const canMove = this.canMoveReservations();

        this.calendarEvents = events.map((event: any) => ({
          id: String(event._id),
          title: 'Zauzeto',
          start: event.startTime,
          end: event.endTime,
          color: '#e74c3c',
          editable: canMove
        }));

        this.calendarOptions = {
          ...this.calendarOptions,
          events: this.calendarEvents
        };
      },
      error: (err) => {
        console.error('Greška pri učitavanju rezervacija:', err);
        this.error = 'Greška pri učitavanju rezervacija.';
      }
    });
  }

  private resolveRange(): { start: string; end: string } {
    if (this.calendarStart && this.calendarEnd) {
      return {
        start: this.calendarStart.toISOString(),
        end: this.calendarEnd.toISOString()
      };
    }

    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    return {
      start: monday.toISOString(),
      end: sunday.toISOString()
    };
  }

  private canMoveReservations(): boolean {
    return this.selectedElementType === 'office' || this.selectedElementType === 'conference_room';
  }

  getElementLabel(element: any): string {
    if (!element) {
      return '';
    }

    if (element.name) {
      return element.name;
    }

    if (element.type === 'open_space') {
      return 'Otvoreni prostor';
    }

    return String(element.type || 'Element');
  }

  private onEventDrop(info: any): void {
    if (!this.canMoveReservations()) {
      info.revert();
      return;
    }

    const eventId = String(info.event.id || '');
    const newStart = info.event.start;
    const newEnd = info.event.end;

    if (!eventId || !newStart || !newEnd) {
      info.revert();
      this.error = 'Pomeranje nije moguće.';
      return;
    }

    this.message = '';
    this.error = '';

    this.reservationService.moveReservation(eventId, {
      newStartTime: newStart.toISOString(),
      newEndTime: newEnd.toISOString(),
      newElementId: this.selectedElementId
    }).subscribe({
      next: (response) => {
        this.message = response.message;
        this.loadEvents();
      },
      error: (err) => {
        info.revert();
        this.error = err.error?.message || 'Greška pri pomeranju termina.';
      }
    });
  }
}
