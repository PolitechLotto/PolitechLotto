import {
	Calendar,
	DateField,
	DatePicker,
	DateRangePicker,
	Label,
	RangeCalendar,
	TimeField,
} from "@heroui/react";
import type { CalendarDate, Time } from "@internationalized/date";

export interface DateRange {
	start: CalendarDate;
	end: CalendarDate;
}

/** HeroUI DateRangePicker: typed start and end dates, or pick them in a calendar. */
export function DateRangeField({
	label,
	value,
	onChange,
	maxValue,
}: {
	label: string;
	value: DateRange;
	onChange: (value: DateRange) => void;
	maxValue?: CalendarDate;
}) {
	return (
		<DateRangePicker
			value={value}
			maxValue={maxValue}
			onChange={(v) => {
				if (v) onChange({ start: v.start, end: v.end });
			}}
			className="w-72"
		>
			<Label>{label}</Label>
			<DateField.Group fullWidth>
				<DateField.Input slot="start">
					{(segment) => <DateField.Segment segment={segment} />}
				</DateField.Input>
				<DateRangePicker.RangeSeparator />
				<DateField.Input slot="end">
					{(segment) => <DateField.Segment segment={segment} />}
				</DateField.Input>
				<DateField.Suffix>
					<DateRangePicker.Trigger>
						<DateRangePicker.TriggerIndicator />
					</DateRangePicker.Trigger>
				</DateField.Suffix>
			</DateField.Group>
			<DateRangePicker.Popover>
				<RangeCalendar aria-label={label}>
					<RangeCalendar.Header>
						<RangeCalendar.NavButton slot="previous" />
						<RangeCalendar.Heading />
						<RangeCalendar.NavButton slot="next" />
					</RangeCalendar.Header>
					<RangeCalendar.Grid>
						<RangeCalendar.GridHeader>
							{(day) => (
								<RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>
							)}
						</RangeCalendar.GridHeader>
						<RangeCalendar.GridBody>
							{(date) => <RangeCalendar.Cell date={date} />}
						</RangeCalendar.GridBody>
					</RangeCalendar.Grid>
				</RangeCalendar>
			</DateRangePicker.Popover>
		</DateRangePicker>
	);
}

/** HeroUI DatePicker for a single day. */
export function DateInput({
	label,
	value,
	onChange,
	minValue,
}: {
	label: string;
	value: CalendarDate | null;
	onChange: (value: CalendarDate | null) => void;
	minValue?: CalendarDate;
}) {
	return (
		<DatePicker
			value={value}
			onChange={onChange}
			minValue={minValue}
			className="w-full"
		>
			<Label>{label}</Label>
			<DateField.Group fullWidth>
				<DateField.Input>
					{(segment) => <DateField.Segment segment={segment} />}
				</DateField.Input>
				<DateField.Suffix>
					<DatePicker.Trigger>
						<DatePicker.TriggerIndicator />
					</DatePicker.Trigger>
				</DateField.Suffix>
			</DateField.Group>
			<DatePicker.Popover>
				<Calendar aria-label={label}>
					<Calendar.Header>
						<Calendar.NavButton slot="previous" />
						<Calendar.Heading />
						<Calendar.NavButton slot="next" />
					</Calendar.Header>
					<Calendar.Grid>
						<Calendar.GridHeader>
							{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
						</Calendar.GridHeader>
						<Calendar.GridBody>
							{(date) => <Calendar.Cell date={date} />}
						</Calendar.GridBody>
					</Calendar.Grid>
				</Calendar>
			</DatePicker.Popover>
		</DatePicker>
	);
}

/** HeroUI TimeField, 24-hour clock. */
export function TimeInput({
	label,
	value,
	onChange,
}: {
	label: string;
	value: Time | null;
	onChange: (value: Time | null) => void;
}) {
	return (
		<TimeField value={value} onChange={onChange} hourCycle={24} fullWidth>
			<Label>{label}</Label>
			<TimeField.Group fullWidth>
				<TimeField.Input>
					{(segment) => <TimeField.Segment segment={segment} />}
				</TimeField.Input>
			</TimeField.Group>
		</TimeField>
	);
}
