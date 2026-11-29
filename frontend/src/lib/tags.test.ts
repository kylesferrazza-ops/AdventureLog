import { describe, expect, it } from 'vitest';
import { matchesAnyTag, parseTagList } from './tags';

describe('parseTagList', () => {
	it('splits, trims and drops blanks and repeats', () => {
		expect(parseTagList(' food, tokyo,,food ')).toEqual(['food', 'tokyo']);
	});

	it('is empty for no value', () => {
		expect(parseTagList('')).toEqual([]);
		expect(parseTagList(null)).toEqual([]);
	});
});

describe('matchesAnyTag', () => {
	it('matches every place when nothing is selected', () => {
		expect(matchesAnyTag(null, [])).toBe(true);
		expect(matchesAnyTag(['food'], [])).toBe(true);
	});

	it('matches a place with any selected tag', () => {
		expect(matchesAnyTag(['food', 'tokyo'], ['kyoto', 'tokyo'])).toBe(true);
	});

	it('does not match a place without a selected tag, or without tags', () => {
		expect(matchesAnyTag(['food'], ['kyoto'])).toBe(false);
		expect(matchesAnyTag(null, ['kyoto'])).toBe(false);
	});

	it('compares tags exactly, like the server', () => {
		expect(matchesAnyTag(['Food'], ['food'])).toBe(false);
	});
});
