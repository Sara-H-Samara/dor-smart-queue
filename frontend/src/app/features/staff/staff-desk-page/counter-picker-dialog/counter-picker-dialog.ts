import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { FailureMessage } from '../../../../core/failure-message';
import { AvailableCounter } from '../../../../core/models/staff-desk.model';
import { CatalogDisplayNamePipe } from '../../../../core/translations/catalog-display-name.pipe';

@Component({
  selector: 'app-counter-picker-dialog',
  imports: [CatalogDisplayNamePipe, TranslocoPipe],
  templateUrl: './counter-picker-dialog.html',
  styleUrl: './counter-picker-dialog.scss',
})
export class CounterPickerDialog {
  readonly counters = input<AvailableCounter[]>([]);
  readonly chosenCounterId = input<number | null>(null);
  readonly isLoading = input(false);
  readonly failureMessage = input<FailureMessage | null>(null);

  readonly counterChosen = output<number>();
  readonly closed = output<void>();

  private readonly counterPickerElement =
    viewChild.required<ElementRef<HTMLDialogElement>>('counterPickerElement');

  open(): void {
    this.counterPickerElement().nativeElement.showModal();
  }

  private counterWasChosen = false;

  protected chooseCounter(counter: AvailableCounter): void {
    this.counterWasChosen = true;
    this.counterPickerElement().nativeElement.close();
    this.counterChosen.emit(counter.id);
  }

  protected closeWithoutChoosing(): void {
    this.counterPickerElement().nativeElement.close();
  }

  protected emitClosedUnlessCounterWasChosen(): void {
    const wasDismissedWithoutChoice = !this.counterWasChosen;
    this.counterWasChosen = false;
    if (wasDismissedWithoutChoice) {
      this.closed.emit();
    }
  }
}
