import { describe, expect, it } from 'vitest';
import { GTO_TEST_ORDER } from '$lib/tests';
import { sessionToTask } from '$lib/cognitive/tasks';
import { validateStream } from '$lib/cognitive/validation';
import { generateGtoAutoplay } from './gto-autoplay';

describe('GTO autoplay', () => {
	it.each(GTO_TEST_ORDER)('generates a completed valid result for $type', ({ type }) => {
		const payload = generateGtoAutoplay(type);
		expect(payload.meta.completed).toBe('true');
		expect(validateStream(sessionToTask[type] ?? type, payload).results.length).toBeGreaterThan(
			0
		);
	});
});
