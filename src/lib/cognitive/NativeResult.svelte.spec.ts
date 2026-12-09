import { render } from 'vitest-browser-svelte';
import { expect, it } from 'vitest';
import Chart from 'chart.js/auto';
import NativeResult from './NativeResult.svelte';
import { nativePayload } from './native';
import '../../app.css';

it('places color swatches along the campimetry axis and colors points by signed deviation', async () => {
	const payload = nativePayload('campimetry-test', [
		{ stage: 2, color: 'black', delta: 0, op: '+', time: 900 },
		{ stage: 2, color: 'dark-red', delta: -3, op: '+', time: 900 },
		{ stage: 2, color: 'light-green', delta: -5, op: '-', time: 900 },
		{ stage: 2, color: 'light-blue', delta: 0, op: '+', time: 950, pressesAfterMerge: 2 }
	]);
	const { container } = await render(NativeResult, {
		props: { results: payload.results, meta: payload.meta }
	});
	expect(container.querySelector('table')?.textContent).toContain('1 из 4');
	expect(container.querySelector('dl')).toBeNull();
	const canvas = container.querySelector('canvas')!;
	const chart = Chart.getChart(canvas)!;
	const points = chart.data.datasets[0].data as unknown as { y: number; color: string }[];
	expect(points.map(({ y, color }) => [y, color])).toEqual([
		[0, '#22c55e'],
		[3, '#f97316'],
		[-5, '#2563eb'],
		[-2, '#2563eb']
	]);
	expect(chart.data.datasets[0]).toMatchObject({ showLine: true });
	expect(container.querySelector('figcaption')).toBeNull();
	await expect
		.poll(() => {
			const ratio = chart.currentDevicePixelRatio;
			const x = Math.round(chart.scales.x.getPixelForValue(2) * ratio);
			const y = Math.round((chart.scales.x.bottom + 11) * ratio);
			return [...chart.ctx.getImageData(x, y, 1, 1).data];
		})
		.toEqual([123, 31, 20, 255]);
});

it.each([3, 0, -3])('keeps zero away from the edge when all points are %s', async (delta) => {
	const payload = nativePayload('campimetry-test', [
		{ stage: 2, color: 'black', delta, op: '-', time: 900 }
	]);
	const { container } = await render(NativeResult, {
		props: { results: payload.results, meta: payload.meta }
	});
	const chart = Chart.getChart(container.querySelector('canvas')!)!;
	expect(chart.scales.y.min).toBeLessThan(0);
	expect(chart.scales.y.max).toBeGreaterThan(0);
	expect(chart.scales.y.ticks.every(({ value }) => Number.isInteger(value))).toBe(true);
});
