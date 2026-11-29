import { randomFromSeed } from '$lib/exercises/protocol/generators';
import type { Domain, TargetFeature, Stimulus, FigureStim } from '../types';

const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hex'];
const COLORS = ['#EF4444', '#10B981', '#3B82F6', '#F59E0B', '#8B5CF6', '#14B8A6'];

function pick<T>(arr: T[]): T {
	return arr[Math.floor(Math.random() * arr.length)];
}

function randFigure(): FigureStim {
	return { shape: pick(SHAPES), color: pick(COLORS) };
}

function newFigureWithConstraint(
	prev: FigureStim,
	target: 'shape' | 'color',
	match: boolean
): FigureStim {
	let shape;
	let color;
	if (target === 'shape') {
		if (!match) {
			const others = SHAPES.filter((s) => s !== prev.shape);
			shape = pick(others);
		} else {
			shape = prev.shape;
		}
		const colors = COLORS.filter((c) => (Math.random() < 0.8 ? c !== prev.color : true));
		color = pick(colors);
	} else {
		if (!match) {
			const others = COLORS.filter((c) => c !== prev.color);
			color = pick(others);
		} else {
			color = prev.color;
		}
		const shapes = SHAPES.filter((s) => (Math.random() < 0.8 ? s !== prev.shape : true));
		shape = pick(shapes);
	}
	return { shape, color };
}

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const EMOJI = ['😀', '🐱', '🌻', '🚀', '🍎', '🎈'];

function chooseValue<T>(pool: T[], reference: T | undefined, match: boolean): T {
	return match && reference !== undefined
		? reference
		: pick(pool.filter((value) => value !== reference));
}

export function nextStimulus(
	domain: Domain,
	nBack: 1 | 2 | 3,
	target: TargetFeature,
	sequence: Stimulus[]
): Stimulus {
	const idx = sequence.length;
	const reference = sequence[idx - nBack];
	const truth = reference
		? Math.random() < 0.3 && !(sequence.at(-1)?.truth && sequence.at(-2)?.truth)
		: null;
	if (domain === 'figures') {
		const payload =
			reference?.domain === 'figures'
				? newFigureWithConstraint(
						reference.payload,
						target === 'shape' ? 'shape' : 'color',
						truth === true
					)
				: randFigure();
		return { idx, domain, payload, truth };
	}
	if (domain === 'emoji') {
		const value = chooseValue(
			EMOJI,
			reference?.domain === 'emoji' ? reference.payload.value : undefined,
			truth === true
		);
		return { idx, domain, payload: { value }, truth };
	}
	const value = chooseValue(
		NUMBERS,
		reference?.domain === 'numbers' ? reference.payload.value : undefined,
		truth === true
	);
	return { idx, domain, payload: { value }, truth };
}

export function dailyNBackDomain(day: string, userId: string): Domain {
	const materials = ['figures', 'numbers', 'emoji'] as const;
	const random = randomFromSeed(JSON.stringify([day, userId, 'nback-stream']));
	return materials[Math.floor(random() * materials.length)];
}
