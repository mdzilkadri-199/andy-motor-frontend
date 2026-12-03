import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-modal',
  imports: [CommonModule],
  templateUrl: './modal.html',
  styleUrl: './modal.css',
})
export class Modal {
  @Input() open = false;
  @Input() title = '';
  // 'default' (480px) untuk form kecil, 'wide' (720px) untuk form/detail yang lebih lebar.
  @Input() size: 'default' | 'wide' = 'default';
  @Output() closed = new EventEmitter<void>();

  onPanelClick(event: MouseEvent): void {
    event.stopPropagation();
  }
}