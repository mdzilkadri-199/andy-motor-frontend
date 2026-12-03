import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-toast',
  imports: [CommonModule],
  templateUrl: './toast.html',
  styleUrl: './toast.css',
})
export class Toast implements OnChanges {
  @Input() message: string | null = null;
  @Output() dismissed = new EventEmitter<void>();

  visible = false;
  private hideTimeout: ReturnType<typeof setTimeout> | undefined;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['message'] && this.message) {
      this.visible = true;
      clearTimeout(this.hideTimeout);
      this.hideTimeout = setTimeout(() => {
        this.visible = false;
        this.dismissed.emit();
      }, 3000);
    }
  }
}