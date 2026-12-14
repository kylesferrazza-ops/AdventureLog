import { describe, expect, it } from 'vitest';
import type { Collection, CollectionItineraryItem } from '#lib/types.js';
import { buildCollectionCalendarEvents } from './events';

const labels = { eventTimezone: 'Event', localTimezone: 'Local' };
const t = (key: string) => key;

function placement(
	id: string,
	type: string,
	objectId: string,
	date: string | null,
	extra: Partial<CollectionItineraryItem> = {}
): CollectionItineraryItem {
	return {
		id,
		collection: 'c1',
		content_type: type,
		object_id: objectId,
		date,
		day_index: date ? Number(date.slice(-2)) - 9 : null,
		order: 0,
		created_at: '2026-01-01T00:00:00Z',
		start_datetime: null,
		end_datetime: null,
		...extra
	} as CollectionItineraryItem;
}

function trip(
	itinerary: CollectionItineraryItem[],
	overrides: Partial<Collection> = {}
): Collection {
	return {
		id: 'c1',
		name: 'Japan',
		timezone: 'Asia/Tokyo',
		start_date: '2026-11-10',
		end_date: '2026-11-14',
		locations: [
			{
				id: 'loc-temple',
				name: 'Kinkaku-ji',
				location: 'Kyoto',
				category: { icon: '⛩️', display_name: 'Temple' },
				visits: []
			},
			{
				id: 'loc-tower',
				name: 'Tokyo Tower',
				category: null,
				visits: [{ id: 'v1', start_date: '2026-11-12', end_date: '2026-11-12' }]
			}
		],
		notes: [{ id: 'note-1', name: 'Pack the JR pass', content: 'In the blue folder' }],
		checklists: [{ id: 'list-1', name: 'Onsen kit' }],
		lodging: [{ id: 'stay-1', name: 'Ryokan', check_in: null, check_out: null }],
		transportations: [],
		itinerary,
		itinerary_days: [],
		...overrides
	} as unknown as Collection;
}

const build = (collection: Collection) =>
	buildCollectionCalendarEvents(collection, 'event', 'UTC', labels, t);

describe('buildCollectionCalendarEvents: itinerary (#1260)', () => {
	it('shows a place planned only in the itinerary as an all-day stop', () => {
		const events = build(trip([placement('p1', 'location', 'loc-temple', '2026-11-11')]));
		const stop = events.find((event) => event.id === 'stop-p1');
		expect(stop).toBeDefined();
		expect(stop!.title).toBe('⛩️ Kinkaku-ji');
		expect(stop!.start).toBe('2026-11-11');
		expect(stop!.end).toBe('2026-11-12');
		expect(stop!.extendedProps.type).toBe('stop');
		expect(stop!.extendedProps.isAllDay).toBe(true);
		expect(stop!.extendedProps.url).toBe('/locations/loc-temple');
	});

	it('follows the placement when it moves to another day', () => {
		const moved = build(trip([placement('p1', 'location', 'loc-temple', '2026-11-13')]));
		expect(moved.find((event) => event.id === 'stop-p1')!.start).toBe('2026-11-13');
	});

	it('covers every day of a spanning placement', () => {
		const events = build(
			trip([placement('p1', 'location', 'loc-temple', '2026-11-11', { span_end_index: 4 })])
		);
		const stop = events.find((event) => event.id === 'stop-p1')!;
		expect(stop.start).toBe('2026-11-11');
		expect(stop.end).toBe('2026-11-14');
	});

	it('uses the planned time when the stop has one', () => {
		const events = build(
			trip([
				placement('p1', 'location', 'loc-temple', '2026-11-11', {
					start_time: '09:00:00',
					end_time: '11:30:00',
					timezone: 'Asia/Tokyo'
				})
			])
		);
		const stop = events.find((event) => event.id === 'stop-p1')!;
		expect(stop.extendedProps.isAllDay).toBe(false);
		expect(stop.start).toBe('2026-11-11T09:00:00.000');
		expect(stop.end).toBe('2026-11-11T11:30:00.000');
	});

	it('uses the collection timezone when the stop has none', () => {
		const events = build(
			trip([
				placement('p1', 'location', 'loc-temple', '2026-11-11', {
					start_time: '19:30',
					end_time: '21:30'
				})
			])
		);
		const stop = events.find((event) => event.id === 'stop-p1')!;
		expect(stop.extendedProps.isAllDay).toBe(false);
		expect(stop.start).toBe('2026-11-11T19:30:00.000');
		expect(stop.end).toBe('2026-11-11T21:30:00.000');
	});

	it('ends a stop that runs past midnight on the next day', () => {
		const events = build(
			trip([
				placement('p1', 'location', 'loc-temple', '2026-11-11', {
					start_time: '22:00:00',
					end_time: '01:00:00'
				})
			])
		);
		const stop = events.find((event) => event.id === 'stop-p1')!;
		expect(stop.start).toBe('2026-11-11T22:00:00.000');
		expect(stop.end).toBe('2026-11-12T01:00:00.000');
	});

	it('shows a stop with a start and no end at its start time', () => {
		const events = build(
			trip([placement('p1', 'location', 'loc-temple', '2026-11-11', { start_time: '08:15:00' })])
		);
		const stop = events.find((event) => event.id === 'stop-p1')!;
		expect(stop.extendedProps.isAllDay).toBe(false);
		expect(stop.start).toBe('2026-11-11T08:15:00.000');
	});

	it('uses the planned time for a timed note on its day', () => {
		const events = build(
			trip([
				placement('p3', 'note', 'note-1', '2026-11-10', {
					start_time: '07:00:00',
					start_datetime: '2026-11-10'
				})
			])
		);
		const note = events.find((event) => event.id === 'note-p3')!;
		expect(note.extendedProps.isAllDay).toBe(false);
		expect(note.start).toBe('2026-11-10T07:00:00.000');
	});

	it('does not repeat a stop that already has a visit on that day', () => {
		const events = build(trip([placement('p2', 'location', 'loc-tower', '2026-11-12')]));
		expect(events.some((event) => event.id === 'stop-p2')).toBe(false);
		expect(events.filter((event) => event.id.startsWith('location-loc-tower'))).toHaveLength(1);
	});

	it('shows dated notes and checklists', () => {
		const events = build(
			trip([
				placement('p3', 'note', 'note-1', '2026-11-10'),
				placement('p4', 'checklist', 'list-1', '2026-11-14')
			])
		);
		const note = events.find((event) => event.id === 'note-p3')!;
		expect(note.title).toBe('📝 Pack the JR pass');
		expect(note.extendedProps.description).toBe('In the blue folder');
		expect(events.find((event) => event.id === 'checklist-p4')!.start).toBe('2026-11-14');
	});

	it('places a stay without its own dates on its itinerary days', () => {
		const events = build(
			trip([placement('p5', 'lodging', 'stay-1', '2026-11-11', { span_end_index: 3 })])
		);
		const stay = events.find((event) => event.id === 'lodging-stay-1')!;
		expect(stay.start).toBe('2026-11-11');
		expect(stay.end).toBe('2026-11-13');
	});

	it('leaves a stay with its own dates where those dates put it', () => {
		const collection = trip([placement('p5', 'lodging', 'stay-1', '2026-11-13')]);
		(collection.lodging![0] as any).check_in = '2026-11-10';
		(collection.lodging![0] as any).check_out = '2026-11-12';
		const stays = build(collection).filter((event) => event.id === 'lodging-stay-1');
		expect(stays).toHaveLength(1);
		expect(stays[0].start).toBe('2026-11-10');
	});

	it('skips trip-wide, optional and undated placements', () => {
		const events = build(
			trip([
				placement('g', 'note', 'note-1', null, { is_global: true }),
				placement('o', 'location', 'loc-temple', '2026-11-11', { is_optional: true }),
				placement('u', 'location', 'loc-temple', null)
			])
		);
		expect(events.some((event) => /^(stop|note)-/.test(event.id))).toBe(false);
	});
});

describe('buildCollectionCalendarEvents: trip timezone', () => {
	// Leaves Los Angeles at 11:00 (PST) on Nov 10 and lands in Tokyo at 16:00 (JST) on Nov 11: 12 hours.
	const flight = {
		id: 'f1',
		name: 'Outbound',
		type: 'plane',
		date: '2026-11-10T19:00:00Z',
		end_date: '2026-11-11T07:00:00Z',
		start_timezone: 'America/Los_Angeles',
		end_timezone: 'Asia/Tokyo'
	};
	// Two hours at the temple from 10:00 Tokyo time on Nov 12.
	const visit = {
		id: 'v-timed',
		start_date: '2026-11-12T01:00:00Z',
		end_date: '2026-11-12T03:00:00Z',
		timezone: 'Asia/Tokyo'
	};
	const collection = () =>
		trip([], {
			transportations: [flight],
			locations: [{ id: 'loc-temple', name: 'Kinkaku-ji', category: null, visits: [visit] }]
		} as unknown as Partial<Collection>);
	const labels = {
		eventTimezone: 'Event',
		localTimezone: 'Local',
		tripTimezone: 'Trip'
	};
	const inMode = (mode: 'trip' | 'local') =>
		buildCollectionCalendarEvents(collection(), mode, 'America/Los_Angeles', labels, t);
	// Times are wall-clock times on the calendar's clock; read them all the same way.
	const wall = (time: string) => Date.parse(`${time.slice(0, 19)}Z`);
	const hours = (event: { start: string; end: string }) =>
		(wall(event.end) - wall(event.start)) / 3_600_000;

	it('shows every event on the collection clock', () => {
		const events = inMode('trip');
		const journey = events.find((event) => event.id === 'transport-f1')!;
		const stay = events.find((event) => event.id.includes('v-timed'))!;
		expect(journey.start).toBe('2026-11-11T04:00:00.000');
		expect(journey.end).toBe('2026-11-11T16:00:00.000');
		expect(stay.start).toBe('2026-11-12T10:00:00.000');
		expect(journey.extendedProps.timezoneLabel).toBe('Trip (Asia/Tokyo)');
		expect(journey.extendedProps.timezoneMode).toBe('trip');
	});

	it('keeps a flight at its real length', () => {
		expect(hours(inMode('trip').find((event) => event.id === 'transport-f1')!)).toBe(12);
	});

	it('moves a flight by as much as everything else when switching clocks', () => {
		const shift = (id: string) => {
			const pick = (mode: 'trip' | 'local') =>
				inMode(mode).find((event) => event.id.includes(id))!.start;
			return (wall(pick('trip')) - wall(pick('local'))) / 3_600_000;
		};
		expect(shift('transport-f1')).toBe(shift('v-timed'));
	});

	it('still names the local time where a flight leaves and lands', () => {
		const journey = inMode('trip').find((event) => event.id === 'transport-f1')!;
		expect(journey.extendedProps.formattedStart).toContain('(11:00 AM PST)');
		expect(journey.extendedProps.formattedEnd).not.toContain('(');
	});

	it('falls back to the viewer clock for a collection without a timezone', () => {
		const events = buildCollectionCalendarEvents(
			{ ...collection(), timezone: null } as unknown as Collection,
			'trip',
			'America/Los_Angeles',
			labels,
			t
		);
		expect(events.find((event) => event.id === 'transport-f1')!.start).toBe(
			'2026-11-10T11:00:00.000'
		);
	});
});
