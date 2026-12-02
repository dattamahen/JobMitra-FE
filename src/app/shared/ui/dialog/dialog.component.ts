import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatDialogModule } from '@angular/material/dialog';

/**
 * Reusable dialog shell with header / body / footer content projection.
 *
 * Usage:
 *   <ui-dialog title="My Title" badge="86.67% Match" badgeColor="green">
 *     <ng-container dialog-body>…content…</ng-container>
 *     <ng-container dialog-footer>…buttons…</ng-container>
 *   </ui-dialog>
 */
@Component({
  selector: 'ui-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule],
  templateUrl: './dialog.component.html',
  styleUrl: './dialog.component.css',
})
export class UiDialogComponent {
  title      = input.required<string>();
  badge      = input<string>();
  badgeColor = input<'green' | 'blue' | 'orange' | 'red'>('green');
}
