import { Component, Input } from '@angular/core';

export type BadgeTone = 'neutral' | 'warning' | 'success' | 'error';

@Component({
  selector: 'app-status-badge',
  imports: [],
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.css',
})
export class StatusBadge {
  @Input() label = '';
  @Input() tone: BadgeTone = 'neutral';
}