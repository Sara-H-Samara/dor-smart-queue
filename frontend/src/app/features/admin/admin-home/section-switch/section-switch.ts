import { Component, input, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

export interface SectionOption {
  value: string;
  labelKey: string;
}

@Component({
  selector: 'app-section-switch',
  imports: [TranslocoPipe],
  templateUrl: './section-switch.html',
  styleUrl: './section-switch.scss',
})
export class SectionSwitch {
  readonly sections = input.required<SectionOption[]>();
  readonly groupName = input.required<string>();
  readonly groupLabel = input.required<string>();
  readonly selectedSection = model.required<string>();
}
