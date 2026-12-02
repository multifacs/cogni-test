import { describe, expect, it } from 'vitest';
import { match } from './diagnostic';
import { ageTests, GTO_TEST_ORDER } from '$lib/tests';

describe('diagnostic test routes', () => {
	it('recognizes the 2.0 routes and leaves legacy slugs to their existing routes', () => {
		for (const { type } of GTO_TEST_ORDER) {
			expect(match(`${type}2`)).toBe(true);
			expect(match(type)).toBe(false);
			expect(ageTests.find((test) => test.name === type)?.path).toBe(
				`/tests/${type}2/about`
			);
		}
		expect(match('unknown2')).toBe(false);
	});
});
