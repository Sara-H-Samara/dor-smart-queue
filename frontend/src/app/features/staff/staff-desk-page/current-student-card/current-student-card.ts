import { Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { CalledStudent } from '../../../../core/models/staff-desk.model';
import { LanguageService } from '../../../../core/services/language.service';
import { catalogDisplayName } from '../../../../core/translations/catalog-display-name';
import { isolateText } from '../../../../core/translations/isolate-text';
import { NoShowCountdown } from '../../../../shared/no-show-countdown/no-show-countdown';
import { noShowCountdownTimingOf } from '../../../../shared/no-show-countdown/no-show-countdown-timing';

@Component({
  selector: 'app-current-student-card',
  imports: [NoShowCountdown, TranslocoPipe],
  templateUrl: './current-student-card.html',
  styleUrl: './current-student-card.scss',
})
export class CurrentStudentCard {
  private readonly languageService = inject(LanguageService);

  readonly student = input.required<CalledStudent | null>();
  readonly isSubmitting = input(false);
  readonly doneRequested = output<void>();
  readonly noShowRequested = output<void>();

  protected readonly calledToKey = computed(() =>
    this.student()?.counterName ? 'staff.currentStudent.calledTo' : 'common.ticket.states.called',
  );
  protected readonly calledToParameters = computed(() => ({
    counterName: isolateText(
      catalogDisplayName(this.student()?.counterName ?? '', this.languageService.activeLanguage()),
    ),
  }));
  protected readonly ticketLabelParameters = computed(() => ({
    ticketCode: isolateText(this.student()?.ticketCode ?? ''),
  }));

  protected readonly noShowCountdownTiming = computed(() => {
    const student = this.student();
    return student === null ? null : noShowCountdownTimingOf(student);
  });
}
