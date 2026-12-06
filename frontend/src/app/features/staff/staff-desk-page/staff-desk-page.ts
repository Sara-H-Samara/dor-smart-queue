import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  EMPTY,
  Observable,
  Subject,
  Subscription,
  catchError,
  ignoreElements,
  merge,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';

import { CONFLICT_STATUS, NOT_FOUND_STATUS, isHttpStatus } from '../../../core/api-failure';
import { FailureMessage, failureMessageOf } from '../../../core/failure-message';
import { LiveUpdateService } from '../../../core/live-updates/live-update.service';
import { AvailableCounter, CalledStudent, WaitingList } from '../../../core/models/staff-desk.model';
import { AuthService } from '../../../core/services/auth.service';
import { ChosenCounterStorage } from '../../../core/services/chosen-counter-storage';
import { LanguageService } from '../../../core/services/language.service';
import { StaffCounterService } from '../../../core/services/staff-counter.service';
import { StaffDeskService } from '../../../core/services/staff-desk.service';
import { catalogDisplayName } from '../../../core/translations/catalog-display-name';
import { isolateText } from '../../../core/translations/isolate-text';
import { PageHeader } from '../../../shared/page-header/page-header';
import { CallNextPanel } from './call-next-panel/call-next-panel';
import { CounterPickerDialog } from './counter-picker-dialog/counter-picker-dialog';
import { CurrentStudentCard } from './current-student-card/current-student-card';
import { WaitingTicketList } from './waiting-ticket-list/waiting-ticket-list';

type StaffDeskState = 'loading' | 'noCounterChosen' | 'ready' | 'failed';

const LOAD_DESK_FAILURE_KEY = 'staff.errors.loadDesk';
const LOAD_COUNTERS_FAILURE_KEY = 'staff.errors.loadCounters';
const ACTION_FAILURE_KEY = 'staff.errors.action';
const COUNTER_GONE_NOTICE_KEY = 'staff.notices.counterGone';

function ignoreWaitingListFailure(): void {
  return;
}

@Component({
  selector: 'app-staff-desk-page',
  imports: [
    CallNextPanel,
    CurrentStudentCard,
    CounterPickerDialog,
    PageHeader,
    TranslocoPipe,
    WaitingTicketList,
  ],
  templateUrl: './staff-desk-page.html',
  styleUrl: './staff-desk-page.scss',
})
export class StaffDeskPage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly staffCounterService = inject(StaffCounterService);
  private readonly staffDeskService = inject(StaffDeskService);
  private readonly chosenCounterStorage = inject(ChosenCounterStorage);
  private readonly destroyRef = inject(DestroyRef);
  private readonly liveUpdateService = inject(LiveUpdateService);
  private readonly languageService = inject(LanguageService);

  private readonly counterPicker = viewChild.required(CounterPickerDialog);

  protected readonly screenState = signal<StaffDeskState>('loading');
  protected readonly availableCounters = signal<AvailableCounter[]>([]);
  protected readonly chosenCounterId = signal<number | null>(this.chosenCounterStorage.read());
  protected readonly currentStudent = signal<CalledStudent | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly failureMessage = signal<FailureMessage | null>(null);
  protected readonly actionFailureMessage = signal<FailureMessage | null>(null);
  protected readonly counterNoticeKey = signal<string | null>(null);
  protected readonly waitingList = signal<WaitingList | null>(null);
  protected readonly isLoadingCounters = signal(false);
  protected readonly counterListFailureMessage = signal<FailureMessage | null>(null);

  protected readonly chosenCounter = computed(() =>
    this.availableCounters().find((counter) => counter.id === this.chosenCounterId()),
  );
  protected readonly counterSummaryParameters = computed(() => ({
    counterName: this.isolatedDisplayNameOf(this.chosenCounter()?.name ?? ''),
    serviceName: this.isolatedDisplayNameOf(this.chosenCounter()?.serviceName ?? ''),
  }));
  protected readonly chosenServiceName = computed(() => this.chosenCounter()?.serviceName ?? '');
  protected readonly waitingCount = computed(() => this.waitingList()?.waitingCount ?? null);
  protected readonly waitingTickets = computed(() => this.waitingList()?.tickets ?? []);
  protected readonly canCallNext = computed(
    () => this.screenState() === 'ready' && this.currentStudent() === null,
  );

  private waitingListRequest: Subscription | null = null;
  private readonly deskReloaded = new Subject<void>();

  constructor() {
    this.loadAfterStreamIsReadyAndRefreshWaitingListOnLiveUpdates();
  }

  private isolatedDisplayNameOf(englishName: string): string {
    return isolateText(catalogDisplayName(englishName, this.languageService.activeLanguage()));
  }

  protected changeCounter(): void {
    this.counterPicker().open();
    this.refreshAvailableCounters();
  }

  protected chooseCounter(counterId: number): void {
    this.chosenCounterStorage.save(counterId);
    this.chosenCounterId.set(counterId);
    this.counterNoticeKey.set(null);
    this.actionFailureMessage.set(null);
    this.discardWaitingList();
    this.currentStudent.set(null);
    this.screenState.set('loading');
    this.loadCurrentStudent(counterId);
  }

  protected callNextStudent(): void {
    const counterId = this.chosenCounterId();
    if (counterId === null) {
      return;
    }
    this.startAction();
    this.staffDeskService.callNextStudent(counterId).subscribe({
      next: () => this.loadCurrentStudent(counterId),
      error: (error: unknown) => this.handleActionFailure(error),
    });
  }

  protected markCurrentStudentDone(): void {
    this.finishCurrentStudent((ticketId) => this.staffDeskService.markTicketDone(ticketId));
  }

  protected markCurrentStudentNoShow(): void {
    this.finishCurrentStudent((ticketId) => this.staffDeskService.markTicketNoShow(ticketId));
  }

  protected retryAfterFailure(): void {
    this.failureMessage.set(null);
    this.screenState.set('loading');
    this.loadDesk();
  }

  protected signOut(): void {
    this.chosenCounterStorage.clear();
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }

  private finishCurrentStudent(markTicket: (ticketId: number) => Observable<CalledStudent>): void {
    const counterId = this.chosenCounterId();
    const student = this.currentStudent();
    if (counterId === null || student === null) {
      return;
    }
    this.startAction();
    markTicket(student.id).subscribe({
      next: () => this.loadCurrentStudent(counterId),
      error: (error: unknown) => this.handleActionFailure(error),
    });
  }

  private loadDesk(): void {
    this.isSubmitting.set(true);
    this.staffCounterService.listAvailableCounters().subscribe({
      next: (counters) => {
        this.availableCounters.set(counters);
        this.resumeWithChosenCounter();
      },
      error: (error: unknown) => this.showLoadFailure(error, LOAD_DESK_FAILURE_KEY),
    });
  }

  private resumeWithChosenCounter(): void {
    if (this.chosenCounterId() === null) {
      this.showNoCounterChosen();
    } else if (this.chosenCounter() === undefined) {
      this.chosenCounterStorage.clear();
      this.chosenCounterId.set(null);
      this.counterNoticeKey.set(COUNTER_GONE_NOTICE_KEY);
      this.showNoCounterChosen();
    } else {
      this.loadCurrentStudent(this.chosenCounterId()!);
    }
  }

  private loadCurrentStudent(counterId: number): void {
    if (!this.isChosenCounter(counterId)) {
      return;
    }
    this.isSubmitting.set(true);
    this.staffDeskService.fetchCurrentStudent(counterId).subscribe({
      next: (student) => {
        if (!this.isChosenCounter(counterId)) {
          return;
        }
        this.currentStudent.set(student);
        this.screenState.set('ready');
        this.isSubmitting.set(false);
        this.loadWaitingList(counterId);
      },
      error: (error: unknown) => {
        if (this.isChosenCounter(counterId)) {
          this.showLoadFailure(error, LOAD_DESK_FAILURE_KEY);
        }
      },
    });
  }

  private loadWaitingList(counterId: number): void {
    this.cancelWaitingListRequest();
    this.requestWaitingList(counterId);
  }

  private loadAfterStreamIsReadyAndRefreshWaitingListOnLiveUpdates(): void {
    const liveUpdateWatch = this.liveUpdateService.watch('staff', this.destroyRef);
    liveUpdateWatch.firstLoadRequest
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDesk());
    liveUpdateWatch.refreshRequests
      .pipe(
        switchMap(() => this.refreshDeskWhenIdle()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private refreshDeskWhenIdle(): Observable<void> {
    const counterId = this.chosenCounterId();
    if (counterId === null || !this.isDeskIdleAt(counterId)) {
      return EMPTY;
    }
    this.cancelWaitingListRequest();
    return merge(
      this.applyWhenDeskIsIdle(
        this.staffDeskService.fetchCurrentStudent(counterId),
        counterId,
        (student) => this.currentStudent.set(student),
      ),
      this.applyWhenDeskIsIdle(
        this.staffDeskService.fetchWaitingList(counterId),
        counterId,
        (waitingList) => this.waitingList.set(waitingList),
      ),
    ).pipe(takeUntil(this.deskReloaded));
  }

  private applyWhenDeskIsIdle<T>(
    request: Observable<T>,
    counterId: number,
    applyAnswer: (answer: T) => void,
  ): Observable<void> {
    return request.pipe(
      tap((answer) => {
        if (this.isDeskIdleAt(counterId)) {
          applyAnswer(answer);
        }
      }),
      catchError(() => EMPTY),
      ignoreElements(),
    );
  }

  private isDeskIdleAt(counterId: number): boolean {
    return (
      this.isChosenCounter(counterId) && this.screenState() === 'ready' && !this.isSubmitting()
    );
  }

  private isChosenCounter(counterId: number): boolean {
    return this.chosenCounterId() === counterId;
  }

  private requestWaitingList(counterId: number): void {
    this.waitingListRequest = this.staffDeskService.fetchWaitingList(counterId).subscribe({
      next: (waitingList) => this.waitingList.set(waitingList),
      error: ignoreWaitingListFailure,
    });
  }

  private cancelWaitingListRequest(): void {
    this.waitingListRequest?.unsubscribe();
    this.waitingListRequest = null;
    this.deskReloaded.next();
  }

  private discardWaitingList(): void {
    this.cancelWaitingListRequest();
    this.waitingList.set(null);
  }

  private refreshAvailableCounters(): void {
    this.isLoadingCounters.set(true);
    this.counterListFailureMessage.set(null);
    this.staffCounterService.listAvailableCounters().subscribe({
      next: (counters) => {
        this.availableCounters.set(counters);
        this.isLoadingCounters.set(false);
      },
      error: (error: unknown) => {
        this.counterListFailureMessage.set(failureMessageOf(error, LOAD_COUNTERS_FAILURE_KEY));
        this.isLoadingCounters.set(false);
      },
    });
  }

  private showNoCounterChosen(): void {
    this.discardWaitingList();
    this.currentStudent.set(null);
    this.screenState.set('noCounterChosen');
    this.isSubmitting.set(false);
    afterNextRender(() => this.counterPicker().open(), { injector: this.injector });
  }

  private startAction(): void {
    this.actionFailureMessage.set(null);
    this.isSubmitting.set(true);
  }

  private handleActionFailure(error: unknown): void {
    this.actionFailureMessage.set(failureMessageOf(error, ACTION_FAILURE_KEY));
    if (isHttpStatus(error, NOT_FOUND_STATUS) || isHttpStatus(error, CONFLICT_STATUS)) {
      this.loadDesk();
    } else {
      this.isSubmitting.set(false);
    }
  }

  private showLoadFailure(error: unknown, fallbackKey: string): void {
    this.failureMessage.set(failureMessageOf(error, fallbackKey));
    this.screenState.set('failed');
    this.isSubmitting.set(false);
  }
}
