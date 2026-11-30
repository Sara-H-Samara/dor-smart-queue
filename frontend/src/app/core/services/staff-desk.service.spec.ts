import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { AsReceivedFromServer } from '../../shared/no-show-countdown/no-show-deadline';
import { CalledStudent, WaitingList } from '../models/staff-desk.model';
import { StaffDeskService } from './staff-desk.service';

const calledStudent: CalledStudent = {
  id: 14,
  ticketCode: 'R-014',
  studentName: 'Sample Student',
  status: 'CALLED',
  calledAt: '2026-11-16T09:30:00',
  counterName: 'Counter 2',
  millisecondsUntilNoShow: null,
  noShowTimeoutSeconds: null,
  noShowDeadline: null,
};

describe('StaffDeskService', () => {
  let staffDeskService: StaffDeskService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    staffDeskService = TestBed.inject(StaffDeskService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends a GET request for the called student and returns them', () => {
    let received: CalledStudent | null = null;

    staffDeskService.fetchCurrentStudent(2).subscribe((student) => (received = student));

    const request = httpTesting.expectOne(`${environment.apiUrl}/api/counters/2/current`);
    expect(request.request.method).toBe('GET');
    request.flush(calledStudent);
    expect(received).toEqual(calledStudent);
  });

  it('returns null when the server answers with no content', () => {
    let received: CalledStudent | null = calledStudent;

    staffDeskService.fetchCurrentStudent(2).subscribe((student) => (received = student));

    httpTesting
      .expectOne(`${environment.apiUrl}/api/counters/2/current`)
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(received).toBeNull();
  });

  it('sends a GET request for the waiting list of a counter and returns it', () => {
    const waitingList: WaitingList = {
      waitingCount: 2,
      tickets: [
        { ticketCode: 'R-015', createdAt: '2026-11-16T09:31:00' },
        { ticketCode: 'R-016', createdAt: '2026-11-16T09:32:00' },
      ],
    };
    let received: WaitingList | null = null;

    staffDeskService.fetchWaitingList(2).subscribe((list) => (received = list));

    const request = httpTesting.expectOne(`${environment.apiUrl}/api/counters/2/waiting`);
    expect(request.request.method).toBe('GET');
    request.flush(waitingList);
    expect(received).toEqual(waitingList);
  });

  it('sends a POST request to call the next student and returns them', () => {
    let received: CalledStudent | null = null;

    staffDeskService.callNextStudent(2).subscribe((student) => (received = student));

    const request = httpTesting.expectOne(`${environment.apiUrl}/api/counters/2/call-next`);
    expect(request.request.method).toBe('POST');
    request.flush(calledStudent);
    expect(received).toEqual(calledStudent);
  });

  it('returns null when nobody is waiting', () => {
    let received: CalledStudent | null = calledStudent;

    staffDeskService.callNextStudent(2).subscribe((student) => (received = student));

    httpTesting
      .expectOne(`${environment.apiUrl}/api/counters/2/call-next`)
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(received).toBeNull();
  });

  describe('no-show deadline', () => {
    const answerTime = new Date('2026-11-30T09:30:00Z').getTime();
    const calledStudentFromServer: AsReceivedFromServer<CalledStudent> = {
      id: 14,
      ticketCode: 'R-014',
      studentName: 'Sample Student',
      status: 'CALLED',
      calledAt: '2026-11-30T11:29:30',
      counterName: 'Counter 2',
      millisecondsUntilNoShow: 90_000,
      noShowTimeoutSeconds: 120,
    };

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(answerTime);
    });

    afterEach(() => vi.useRealTimers());

    it('adds the no-show deadline to the current student when the answer arrives', () => {
      let received: CalledStudent | null = null;

      staffDeskService.fetchCurrentStudent(2).subscribe((student) => (received = student));

      httpTesting
        .expectOne(`${environment.apiUrl}/api/counters/2/current`)
        .flush(calledStudentFromServer);
      expect(received).toEqual({ ...calledStudentFromServer, noShowDeadline: answerTime + 90_000 });
    });

    it('adds the no-show deadline to the student called by call next', () => {
      let received: CalledStudent | null = null;

      staffDeskService.callNextStudent(2).subscribe((student) => (received = student));

      httpTesting
        .expectOne(`${environment.apiUrl}/api/counters/2/call-next`)
        .flush(calledStudentFromServer);
      expect(received).toEqual({ ...calledStudentFromServer, noShowDeadline: answerTime + 90_000 });
    });
  });

  it('sends a POST request to mark a ticket as done', () => {
    staffDeskService.markTicketDone(14).subscribe();

    const request = httpTesting.expectOne(`${environment.apiUrl}/api/tickets/14/done`);
    expect(request.request.method).toBe('POST');
    request.flush({ ...calledStudent, status: 'DONE' });
  });

  it('sends a POST request to mark a ticket as a no-show', () => {
    staffDeskService.markTicketNoShow(14).subscribe();

    const request = httpTesting.expectOne(`${environment.apiUrl}/api/tickets/14/no-show`);
    expect(request.request.method).toBe('POST');
    request.flush({ ...calledStudent, status: 'NO_SHOW' });
  });
});
