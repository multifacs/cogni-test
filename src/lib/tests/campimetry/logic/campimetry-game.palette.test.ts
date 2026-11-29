import { describe, it, expect } from 'vitest';
import { CampimetryGame } from './campimetry-game';
import { colors, LabColor } from './lab-color.svelte';

const silhouettes = ['bird', 'butterfly', 'cat', 'dog', 'shark'];

it('merges each background with the silhouette on either channel and in either direction', () => {
	for (const name of Object.keys(colors)) {
		const background = new LabColor();
		background.setColor(name);
		for (const channel of ['a', 'b'] as const) {
			for (const offset of [-125, 125]) {
				const silhouette = new LabColor(background);
				silhouette.shiftChannel(channel, offset);
				const steps = Math.abs(silhouette.getDelta(background));
				for (let i = 0; i < steps; i++)
					expect(silhouette.stepTowards(background, channel)).toBe(true);
				expect(silhouette.toString()).toBe(background.toString());
				expect(silhouette.stepTowards(background, channel)).toBe(false);
				expect(silhouette.toString()).toBe(background.toString());
			}
		}
	}
});

describe('CampimetryGame palette modes', () => {
	it('fullPalette=true generates one task pair per color', () => {
		const game = new CampimetryGame(silhouettes, { fullPalette: true });
		const total = Object.keys(colors).length;
		expect(game.getTotalTasks()).toBe(total * 2); // 2 stages per color
	});

	it('fullPalette=false (default) generates exactly 6 unique colors (12 tasks)', () => {
		const game = new CampimetryGame(silhouettes);
		const total = Object.keys(colors).length;
		const taskColors = game.getTaskColors();

		// pickColorSubset: 3 colors from index pairs 4-9 + 3 from the first 4
		// (disjoint index ranges) => always exactly 6 unique colors × 2 stages.
		expect(game.getTotalTasks()).toBe(12);
		expect(taskColors).toHaveLength(6);

		const palette = new Set(Object.keys(colors));
		expect(taskColors.length).toBeLessThan(total); // strict subset of the full palette
		for (const name of taskColors) {
			expect(palette.has(name)).toBe(true);
		}
	});
});
