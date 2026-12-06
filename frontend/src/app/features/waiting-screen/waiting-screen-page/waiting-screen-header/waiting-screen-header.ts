import { Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-waiting-screen-header',
  imports: [TranslocoPipe],
  templateUrl: './waiting-screen-header.html',
  styleUrl: './waiting-screen-header.scss',
})
export class WaitingScreenHeader {}
