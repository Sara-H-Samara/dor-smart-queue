import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { AsReceivedFromServer } from '../../shared/no-show-countdown/no-show-deadline';
import { ActiveTicket } from '../models/ticket.model';
import { TicketService } from './ticket.service';

describe('TicketService', () => {
  let ticketService: TicketService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    ticketService = TestBed.inject(TicketService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends the chosen distance together with the service id when taking a ticket', () => {
    ticketService.takeTicket(3, 'FAR').subscribe();

    const request = httpTesting.expectOne(`${environment.apiUrl}/api/tickets`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ serviceId: 3, distance: 'FAR' });
  });

  describe('no-show deadline', () => {
    const answerTime = new Date('2026-11-30T09:30:00Z').getTime();
    const calledTicketFromServer: AsReceivedFromServer<ActiveTicket> = {
      ticketCode: 'R-014',
      serviceName: 'Registration',
      status: 'CALLED',
      position: null,
      peopleAhead: null,
      estimatedWaitMinutes: null,
      counterName: 'Counter 2',
      hasOpenCounter: true,
      distance: 'NEAR',
      turnIsNear: false,
      alertAtPeopleAhead: null,
      millisecondsUntilNoShow: 45_500,
      noShowTimeoutSeconds: 120,
    };

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(answerTime);
    });

    afterEach(() => vi.useRealTimers());

    it('adds the no-show deadline to my active ticket when the answer arrives', () => {
      let received: ActiveTicket | null = null;

      ticketService.fetchMyActiveTicket().subscribe((ticket) => (received = ticket));

      httpTesting.expectOne(`${environment.apiUrl}/api/tickets/me`).flush(calledTicketFromServer);
      expect(received).toEqual({ ...calledTicketFromServer, noShowDeadline: answerTime + 45_500 });
    });
  });
});
