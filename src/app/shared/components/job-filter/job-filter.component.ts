import { TitleCasePipe } from '@angular/common';
import {
	Component, input, output, ChangeDetectionStrategy,
	signal, computed, inject, DestroyRef
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { debounceTime, distinctUntilChanged, switchMap, catchError, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../../services/api.service';

export interface JobFilterConfig {
	searchQuery: string;
	selectedLocation: string;
	selectedExperience: string;
	selectedEmploymentType?: string;
	selectedStatus?: string;
}

export interface JobFilterOptions {
	locations: string[];
	experience_levels: string[];
	employment_types?: string[];
}

interface LocationSuggestion {
	city: string;
	state: string;
	tier: number;
	category: string;
	display: string;
}

@Component({
	selector: 'app-job-filter',
	imports: [
		FormsModule,
		ReactiveFormsModule,
		MatCardModule,
		MatFormFieldModule,
		MatInputModule,
		MatSelectModule,
		MatButtonModule,
		MatIconModule,
		MatAutocompleteModule,
		TitleCasePipe,
	],
	template: `
		<mat-card class="search-filters">
			<mat-card-content>
				<div class="filter-row">
					<mat-form-field appearance="fill" class="search-field">
						<mat-label>{{searchLabel()}}</mat-label>
						<input matInput [placeholder]="searchPlaceholder()"
							[ngModel]="filterConfig().searchQuery"
							(ngModelChange)="onSearchQueryChange($event)"
							(keyup.enter)="search.emit()">
						<mat-icon matSuffix>search</mat-icon>
					</mat-form-field>

					<button class="filter-toggle-btn" (click)="filtersExpanded.set(!filtersExpanded())" [class.active]="hasActiveFilters()" aria-label="Toggle filters">
						<mat-icon>tune</mat-icon>
						@if (hasActiveFilters()) { <span class="filter-dot"></span> }
					</button>
				</div>

				<div class="expandable-filters" [class.expanded]="filtersExpanded()">
					<!-- Location typeahead -->
					<mat-form-field appearance="fill">
						<mat-label>Location</mat-label>
						<input matInput
							[formControl]="locationCtrl"
							[matAutocomplete]="locationAuto"
							placeholder="City or state"
							(blur)="onLocationBlur()">
						<mat-icon matSuffix>location_on</mat-icon>
						<mat-autocomplete #locationAuto="matAutocomplete"
							[displayWith]="displayLocation"
							(optionSelected)="onLocationSelected($event.option.value)">
							<mat-option value="">All Locations</mat-option>
							@for (loc of locationSuggestions(); track loc.city) {
								<mat-option [value]="loc">
									<span class="loc-city">{{ loc.city }}</span>
									<span class="loc-state">, {{ loc.state }}</span>
								</mat-option>
							}
						</mat-autocomplete>
					</mat-form-field>

					<mat-form-field appearance="fill">
						<mat-label>Experience Level</mat-label>
						<mat-select [value]="filterConfig().selectedExperience"
							(selectionChange)="onExperienceChange($event.value)">
							<mat-option value="all">All Experience Levels</mat-option>
							@for (experience of filterOptions().experience_levels; track experience) {
								<mat-option [value]="experience.toLowerCase().replaceAll(' ', '-')">
									{{experience | titlecase}}
								</mat-option>
							}
						</mat-select>
					</mat-form-field>

					@if (showEmploymentType()) {
						<mat-form-field appearance="fill">
							<mat-label>Employment Type</mat-label>
							<mat-select [value]="filterConfig().selectedEmploymentType || 'all'"
								(selectionChange)="onEmploymentTypeChange($event.value)">
								<mat-option value="all">All Employment Types</mat-option>
								@for (type of filterOptions().employment_types || []; track type) {
									<mat-option [value]="type.toLowerCase().replaceAll(' ', '-')">
										{{type | titlecase}}
									</mat-option>
								}
							</mat-select>
						</mat-form-field>
					}

					@if (showStatus()) {
						<mat-form-field appearance="fill">
							<mat-label>Job Status</mat-label>
							<mat-select [value]="filterConfig().selectedStatus || 'all'"
								(selectionChange)="onStatusChange($event.value)">
								<mat-option value="all">All Status</mat-option>
								<mat-option value="active">Active</mat-option>
								<mat-option value="inactive">Inactive</mat-option>
							</mat-select>
						</mat-form-field>
					}
				</div>

				<div class="search-button-container">
					<div class="results-summary">
						{{resultsCount()}} {{resultsLabel()}}{{resultsCount() !== 1 ? 's' : ''}} found
					</div>
					<button mat-raised-button color="primary" class="search-button" (click)="search.emit()">
						<mat-icon>search</mat-icon>
						{{searchButtonLabel()}}
					</button>
				</div>
			</mat-card-content>
		</mat-card>
	`,
	styles: [`
		.search-filters {
			margin-bottom: 24px;
			box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
			border-radius: 12px;
		}

		.filter-row {
			display: flex;
			gap: 16px;
			flex-wrap: wrap;
			align-items: center;
		}

		.search-field {
			flex: 2;
			min-width: 200px;
		}

		.filter-row mat-form-field {
			flex: 1;
			min-width: 150px;
		}

		.filter-toggle-btn {
			display: none;
		}

		.expandable-filters {
			display: flex;
			gap: 16px;
			flex-wrap: wrap;
			align-items: center;
			margin-top: 12px;
		}

		.expandable-filters mat-form-field {
			flex: 1;
			min-width: 150px;
		}

		.search-button-container {
			display: flex;
			justify-content: space-between;
			align-items: center;
			margin-top: 16px;
		}

		.search-button {
			padding: 12px 24px;
			font-weight: 500;
			border-radius: 8px;
		}

		.results-summary {
			font-size: 0.9rem;
			font-weight: 500;
		}

		.loc-city { font-weight: 600; color: #111827; }
		.loc-state { font-size: 12px; color: #6b7280; }

		@media (max-width: 768px) {
			.search-filters { margin-bottom: 12px; box-sizing: border-box; }

			.filter-row { flex-wrap: nowrap; gap: 8px; }

			.search-field { flex: 1; min-width: 0; }

			.filter-toggle-btn {
				display: flex;
				align-items: center;
				justify-content: center;
				position: relative;
				width: 44px;
				height: 44px;
				border-radius: 10px;
				border: 1px solid #d1d5db;
				background: #fff;
				cursor: pointer;
				flex-shrink: 0;
				margin-top: 4px;
			}
			.filter-toggle-btn.active { border-color: #4831af; background: #ede9fe; }
			.filter-toggle-btn mat-icon { font-size: 20px; width: 20px; height: 20px; color: #374151; }
			.filter-toggle-btn.active mat-icon { color: #4831af; }

			.filter-dot {
				position: absolute;
				top: 6px;
				right: 6px;
				width: 7px;
				height: 7px;
				border-radius: 50%;
				background: #4831af;
			}

			.expandable-filters {
				display: none;
				flex-direction: column;
				gap: 0;
				margin-top: 8px;
			}
			.expandable-filters.expanded { display: flex; }
			.expandable-filters mat-form-field { width: 100%; min-width: unset; }

			.search-button-container { flex-direction: column; gap: 8px; align-items: stretch; margin-top: 8px; }
		}
	`],
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class JobFilterComponent {
	filterConfig = input.required<JobFilterConfig>();
	filterOptions = input.required<JobFilterOptions>();
	resultsCount = input<number>(0);
	searchLabel = input<string>('Search jobs');
	searchPlaceholder = input<string>('Enter job title, skills, or company');
	searchButtonLabel = input<string>('Search Jobs');
	resultsLabel = input<string>('job');
	showEmploymentType = input<boolean>(true);
	showStatus = input<boolean>(false);

	filterChange = output<JobFilterConfig>();
	search = output<void>();

	private readonly api = inject(ApiService);
	private readonly destroyRef = inject(DestroyRef);

	filtersExpanded = signal(false);
	hasActiveFilters = computed(() => {
		const c = this.filterConfig();
		return c.selectedLocation !== 'all' || c.selectedExperience !== 'all' ||
			(!!c.selectedEmploymentType && c.selectedEmploymentType !== 'all') ||
			(!!c.selectedStatus && c.selectedStatus !== 'all');
	});

	locationCtrl = new FormControl<string | LocationSuggestion>('');
	locationSuggestions = signal<LocationSuggestion[]>([]);

	constructor() {
		this.locationCtrl.valueChanges.pipe(
			debounceTime(200),
			distinctUntilChanged(),
			switchMap(val => {
				const q = typeof val === 'string' ? val : '';
				return this.api.get<{ data: LocationSuggestion[] }>(
					'/api/v1/locations/search', { q }
				).pipe(catchError(() => of({ data: [] })));
			}),
			takeUntilDestroyed(this.destroyRef)
		).subscribe(res => this.locationSuggestions.set(res.data));
	}

	displayLocation = (val: LocationSuggestion | string | null): string => {
		if (!val) return '';
		if (typeof val === 'string') return val;
		return val.display;
	};

	onLocationSelected(val: LocationSuggestion | ''): void {
		const location = val === '' ? 'all' : val.city.toLowerCase().replace(/\s+/g, '-');
		this.filterChange.emit({ ...this.filterConfig(), selectedLocation: location });
	}

	/** If user clears the field manually, reset filter to 'all' */
	onLocationBlur(): void {
		const val = this.locationCtrl.value;
		if (!val || val === '') {
			this.filterChange.emit({ ...this.filterConfig(), selectedLocation: 'all' });
		}
	}

	onSearchQueryChange(value: string): void {
		this.filterChange.emit({ ...this.filterConfig(), searchQuery: value });
	}

	onExperienceChange(value: string): void {
		this.filterChange.emit({ ...this.filterConfig(), selectedExperience: value });
	}

	onEmploymentTypeChange(value: string): void {
		this.filterChange.emit({ ...this.filterConfig(), selectedEmploymentType: value });
	}

	onStatusChange(value: string): void {
		this.filterChange.emit({ ...this.filterConfig(), selectedStatus: value });
	}
}
