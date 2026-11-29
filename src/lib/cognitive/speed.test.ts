import { describe, expect, it } from 'vitest';
import type { StreamTrial } from './stream';
import { splitMetrics } from './speed';

function trials(label: string, n: number, good: number, rt: number, part = 1): StreamTrial[] {
	return Array.from({ length: n }, (_, i) => ({
		trial: i + 1,
		part,
		correct: i < good,
		rt,
		timeout: false,
		response: 'a',
		deadline: 60000,
		stimulus: { text: '', expected: 'a', options: ['a', 'b'], rule: label }
	}));
}
describe('separate daily skill and speed scores', () => {
	it('weights rules equally despite unequal counts', () => {
		const result = splitMetrics(
			'swallow',
			[...trials('A', 20, 18, 800), ...trials('B', 10, 8, 1000)],
			true
		);
		expect(result.score).toBeCloseTo(85);
		expect(result.speed).toBe(75);
	});
	it('preserves low accuracy and omits speed', () => {
		const result = splitMetrics(
			'flanker',
			[...trials('A', 6, 3, 800), ...trials('B', 6, 3, 800)],
			true
		);
		expect(result.score).toBe(50);
		expect(result.speed).toBeNull();
	});
	it('excludes the first Simon block from both scores', () => {
		const result = splitMetrics(
			'simon',
			[
				...trials('base', 5, 4, 300),
				...trials('a', 6, 6, 600, 2),
				...trials('b', 12, 12, 1800, 3)
			],
			true
		);
		expect(result.score).toBe(100);
		expect(result.speed).toBe(50);
	});
	it('reports math accuracy without awarding reaction speed', () => {
		const result = splitMetrics('math', trials('math', 12, 6, 800), true);
		expect(result.score).toBe(50);
		expect(result.speed).toBeNull();
	});
});
