import type {
	FoldSpec,
	Line,
	OrigamiDifficulty,
	OrigamiOption,
	OrigamiStep,
	OrigamiTask,
	Piece,
	Pt
} from '../types';
import {
	applyMat,
	clipHalfPlane,
	composeMat,
	distanceToPolyEdges,
	identityMat,
	lineFromHV,
	lineFromNormalOffset,
	pointInConvex,
	polyArea,
	polyCentroid,
	reflectMat,
	reflectPoint
} from './geometry';
import { chance, createRng, int, pick, shuffle } from './random';
import type { Rng } from './random';

const SHEET_SIZE = 100;
const OPTION_COUNT = 4;
/** Ниже этой площади кусок считаем вырожденным (нулевым). */
const MIN_PIECE_AREA = 1e-6;
/** Минимальный отступ точки прокола от рёбер куска (чтобы не попадать на границу). */
const PUNCTURE_MARGIN = 5;

/** Исходный лист: квадрат SHEET_SIZE × SHEET_SIZE в координатах стола. */
function sheetPiece(): Piece {
	return {
		poly: [
			{ x: 0, y: 0 },
			{ x: SHEET_SIZE, y: 0 },
			{ x: SHEET_SIZE, y: SHEET_SIZE },
			{ x: 0, y: SHEET_SIZE }
		],
		toSheet: identityMat()
	};
}

/**
 * Единственное место материализации FoldSpec → Line (parse-don't-validate):
 * за пределами engine.ts сгибы живут только как сериализуемые spec'и.
 */
export function materializeLine(spec: FoldSpec): Line {
	switch (spec.kind) {
		case 'h':
			return lineFromHV('h', spec.at);
		case 'v':
			return lineFromHV('v', spec.at);
		case 'diag':
			// tl: диагональ (0,0)–(S,S), уравнение y − x = 0;
			// tr: диагональ (S,0)–(0,S), уравнение x + y = S.
			return spec.corner === 'tl'
				? lineFromNormalOffset((3 * Math.PI) / 4, 0)
				: lineFromNormalOffset(Math.PI / 4, SHEET_SIZE / Math.SQRT2);
		case 'free':
			return lineFromNormalOffset(spec.angle, spec.offset);
	}
}

/**
 * Сгиб: каждый piece клипается обеими сторонами прямой; большая по площади
 * сторона остаётся на месте, меньшая перегибается — её полигон отражается
 * в координатах стола, а матрица в координаты листа получает отражение
 * справа: toSheet := toSheet ∘ reflectMat(line).
 */
function applyLegacyFold(pieces: Piece[], line: Line): { pieces: Piece[]; movedPolys: Pt[][] } {
	const next: Piece[] = [];
	const movedPolys: Pt[][] = [];
	const refl = reflectMat(line);
	for (const piece of pieces) {
		const keep = clipHalfPlane(piece.poly, line, 1);
		const flip = clipHalfPlane(piece.poly, line, -1);
		const keepArea = polyArea(keep);
		const flipArea = polyArea(flip);
		if (keepArea < MIN_PIECE_AREA && flipArea < MIN_PIECE_AREA) continue;
		if (flipArea < MIN_PIECE_AREA) {
			next.push({ poly: keep, toSheet: piece.toSheet });
			continue;
		}
		if (keepArea < MIN_PIECE_AREA) {
			next.push({ poly: flip, toSheet: piece.toSheet });
			continue;
		}
		const stayPoly = keepArea >= flipArea ? keep : flip;
		const movePoly = keepArea >= flipArea ? flip : keep;
		const reflected = movePoly.map((v) => reflectPoint(line, v));
		next.push({ poly: stayPoly, toSheet: piece.toSheet });
		// Материал в новой table-позиции p' до сгиба находился в refl(p'):
		// toSheet_new = toSheet_old ∘ refl (composeMat(outer, inner): inner применяется первым).
		// Именно этот порядок гарантирует, что дырки остаются в пределах листа.
		next.push({ poly: reflected, toSheet: composeMat(piece.toSheet, refl) });
		movedPolys.push(reflected);
	}
	return { pieces: next, movedPolys };
}

/** A crease moves the same side of every layer, including layers entirely on that side. */
export function applyFold(pieces: Piece[], line: Line): { pieces: Piece[]; movedPolys: Pt[][] } {
	const split = pieces.map((piece) => ({
		piece,
		positive: clipHalfPlane(piece.poly, line, 1),
		negative: clipHalfPlane(piece.poly, line, -1)
	}));
	const positiveArea = split.reduce((sum, item) => sum + polyArea(item.positive), 0);
	const negativeArea = split.reduce((sum, item) => sum + polyArea(item.negative), 0);
	if (Math.min(positiveArea, negativeArea) < MIN_PIECE_AREA) return { pieces, movedPolys: [] };

	const keepPositive = positiveArea + MIN_PIECE_AREA >= negativeArea;
	const next: Piece[] = [];
	const movedPolys: Pt[][] = [];
	const reflection = reflectMat(line);
	for (const { piece, positive, negative } of split) {
		const stay = keepPositive ? positive : negative;
		const move = keepPositive ? negative : positive;
		if (polyArea(stay) >= MIN_PIECE_AREA) next.push({ poly: stay, toSheet: piece.toSheet });
		if (polyArea(move) >= MIN_PIECE_AREA) {
			const reflected = move.map((vertex) => applyMat(reflection, vertex));
			next.push({ poly: reflected, toSheet: composeMat(piece.toSheet, reflection) });
			movedPolys.push(reflected);
		}
	}
	return { pieces: next, movedPolys };
}
/**
 * Прокол в точке p (координаты стола): дырка появляется в каждом слое,
 * содержащем p, на позиции toSheet(p) — уже в координатах листа.
 * Дальнейшие сгибы дырки не двигают.
 */
export function punctureHoles(pieces: Piece[], p: Pt): Pt[] {
	const holes: Pt[] = [];
	for (const piece of pieces) {
		if (pointInConvex(p, piece.poly)) holes.push(applyMat(piece.toSheet, p));
	}
	return holes;
}

function clonePieces(pieces: Piece[]): Piece[] {
	return pieces.map((p) => ({
		poly: p.poly.map((v) => ({ ...v })),
		toSheet: { ...p.toSheet }
	}));
}

function bboxOfPieces(pieces: Piece[]): {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
} {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const piece of pieces) {
		for (const v of piece.poly) {
			if (v.x < minX) minX = v.x;
			if (v.y < minY) minY = v.y;
			if (v.x > maxX) maxX = v.x;
			if (v.y > maxY) maxY = v.y;
		}
	}
	return { minX, minY, maxX, maxY };
}

function samplePointInBox(
	rng: Rng,
	box: { minX: number; minY: number; maxX: number; maxY: number }
): Pt {
	const loX = Math.ceil(box.minX);
	const hiX = Math.floor(box.maxX);
	const loY = Math.ceil(box.minY);
	const hiY = Math.floor(box.maxY);
	if (loX > hiX || loY > hiY) return { x: box.minX, y: box.minY };
	return { x: int(rng, loX, hiX), y: int(rng, loY, hiY) };
}

function intersectConvex(subject: Pt[], clip: Pt[]): Pt[] {
	const center = polyCentroid(clip);
	let result = subject;
	for (const [index, a] of clip.entries()) {
		const b = clip[(index + 1) % clip.length];
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const length = Math.hypot(dx, dy);
		if (length < 1e-9) continue;
		const line = { a: -dy / length, b: dx / length, c: (dy * a.x - dx * a.y) / length };
		const sign = line.a * center.x + line.b * center.y + line.c >= 0 ? 1 : -1;
		result = clipHalfPlane(result, line, sign);
		if (result.length < 3) return [];
	}
	return result;
}

/** Find the deepest overlap with positive area, then choose a point in its interior. */
export function deepestPuncturePoint(pieces: Piece[]): Pt | null {
	let best = { depth: 0, area: 0, poly: [] as Pt[] };
	function visit(index: number, depth: number, overlap: Pt[]) {
		for (let i = index; i < pieces.length && depth + pieces.length - i >= best.depth; i++) {
			const poly = depth ? intersectConvex(overlap, pieces[i].poly) : pieces[i].poly;
			const area = polyArea(poly);
			if (area < MIN_PIECE_AREA) continue;
			const layerCount = depth + 1;
			if (layerCount > best.depth || (layerCount === best.depth && area > best.area))
				best = { depth: layerCount, area, poly };
			visit(i + 1, layerCount, poly);
		}
	}
	visit(0, 0, []);
	return best.depth ? polyCentroid(best.poly) : null;
}
function hasPunctureClearance(point: Pt, pieces: Piece[]): boolean {
	return pieces.every((piece) => distanceToPolyEdges(point, piece.poly) >= PUNCTURE_MARGIN);
}
/** Точка прокола: внутри стопки, с отступом от рёбер (безопасно для подсчёта слоёв). */
function samplePuncturePoint(
	rng: Rng,
	pieces: Piece[],
	avoid: Pt[] = [],
	minLayers = 1,
	requireClearance = false
): Pt | null {
	if (!pieces.length) return null;
	const box = bboxOfPieces(pieces);
	const isEligible = (point: Pt) =>
		(!requireClearance || hasPunctureClearance(point, pieces)) &&
		avoid.every((dot) => Math.hypot(point.x - dot.x, point.y - dot.y) >= PUNCTURE_MARGIN) &&
		(minLayers === 1 ||
			pieces.filter(
				(piece) =>
					pointInConvex(point, piece.poly) &&
					distanceToPolyEdges(point, piece.poly) > 1e-6
			).length >= minLayers);
	for (let attempt = 0; attempt < 120; attempt += 1) {
		const p = samplePointInBox(rng, box);
		if (!isEligible(p)) continue;
		for (const piece of pieces) {
			if (
				pointInConvex(p, piece.poly) &&
				distanceToPolyEdges(p, piece.poly) >= PUNCTURE_MARGIN
			) {
				return p;
			}
		}
	}
	for (let attempt = 0; attempt < 120; attempt += 1) {
		const p = samplePointInBox(rng, box);
		if (!isEligible(p)) continue;
		for (const piece of pieces) {
			if (pointInConvex(p, piece.poly)) return p;
		}
	}
	return null;
}

/** Случайный FoldSpec; free-сгиб допустим только на не-первом сгибе medium/hard. */
function sampleFoldSpec(rng: Rng, allowFree: boolean): FoldSpec {
	if (allowFree && chance(rng, 0.25)) {
		const angle = (int(rng, 0, 11) * Math.PI) / 6;
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const projections = [0, SHEET_SIZE].flatMap((cx) =>
			[0, SHEET_SIZE].map((cy) => cos * cx + sin * cy)
		);
		const lo = Math.ceil(Math.min(...projections)) + 10;
		const hi = Math.floor(Math.max(...projections)) - 10;
		if (lo <= hi) return { kind: 'free', angle, offset: int(rng, lo, hi) };
	}
	const kind = pick(rng, ['h', 'v', 'diag'] as const);
	if (kind === 'h') return { kind: 'h', at: int(rng, 25, 75) };
	if (kind === 'v') return { kind: 'v', at: int(rng, 25, 75) };
	return { kind: 'diag', corner: pick(rng, ['tl', 'tr'] as const) };
}

function round4(v: number): number {
	return Math.round(v * 1e4) / 1e4;
}

/** Ключ набора дырок для дедупликации опций. */
function holesKey(holes: Pt[]): string {
	return holes
		.slice()
		.sort((a, b) => a.x - b.x || a.y - b.y)
		.map((h) => `${round4(h.x)},${round4(h.y)}`)
		.join(';');
}

function uniquePoints(points: Pt[]): Pt[] {
	const seen = new Map<string, Pt>();
	for (const point of points) {
		const key = holesKey([point]);
		if (!seen.has(key)) seen.set(key, point);
	}
	return [...seen.values()];
}

function visibleHoles(pieces: Piece[], holes: Pt[]): Pt[] {
	return uniquePoints(
		pieces.flatMap(({ poly, toSheet: m }) =>
			holes.flatMap((hole) => {
				// Folding composes reflections, so the inverse linear part is its transpose.
				const dx = hole.x - m.e;
				const dy = hole.y - m.f;
				const point = { x: m.a * dx + m.b * dy, y: m.c * dx + m.d * dy };
				return pointInConvex(point, poly) ? [point] : [];
			})
		)
	);
}
function tryBuild(
	rng: Rng,
	seed: string,
	taskIndex: number,
	difficulty: OrigamiDifficulty,
	legacy: boolean,
	legacyFold: boolean,
	legacyPuncture: boolean,
	legacySecondPuncture: boolean,
	legacyClearance: boolean
): OrigamiTask | null {
	const twice = difficulty === 'hard' && !legacy;
	const fold = legacy || legacyFold ? applyLegacyFold : applyFold;
	const requireClearance =
		!legacy && !legacyFold && !legacyPuncture && !legacySecondPuncture && !legacyClearance;
	const foldCount = twice && chance(rng, 0.5) ? 3 : difficulty === 'simple' ? 1 : 2;
	const punctureAfter = twice
		? [foldCount - 1, foldCount]
		: [difficulty === 'hard' ? 1 : foldCount];

	const folds: FoldSpec[] = [];
	const steps: OrigamiStep[] = [];
	let dots: Pt[] = [];
	let pieces = [sheetPiece()];
	let puncturePoint: Pt | null = null;
	let correctHoles: Pt[] = [];
	let earlierHoles: Pt[] = [];
	let earlierDots: Pt[] = [];
	let piecesAtPuncture: Piece[] | null = null;

	steps.push({ kind: 'sheet', pieces: clonePieces(pieces), dots: [] });

	for (let i = 0; i < foldCount; i += 1) {
		const allowFree = difficulty !== 'simple' && i > 0;
		let spec: FoldSpec | null = null;
		for (let attempt = 0; attempt < 30; attempt += 1) {
			const candidate = sampleFoldSpec(rng, allowFree);
			if (fold(pieces, materializeLine(candidate)).movedPolys.length) {
				spec = candidate;
				break;
			}
		}
		if (!spec) return null;
		folds.push(spec);

		const line = materializeLine(spec);
		const { pieces: folded, movedPolys } = fold(pieces, line);
		pieces = folded;
		if (twice) dots = visibleHoles(pieces, correctHoles);
		steps.push({
			kind: 'fold',
			pieces: clonePieces(pieces),
			crease: line,
			movedPolys,
			dots: [...dots]
		});

		if (punctureAfter.includes(i + 1)) {
			const minLayers =
				twice &&
				!legacyFold &&
				!legacyPuncture &&
				!legacySecondPuncture &&
				i + 1 === punctureAfter[1]
					? 3
					: 1;
			const deepest =
				twice && !legacyFold && !legacyPuncture && i + 1 === punctureAfter[0]
					? deepestPuncturePoint(pieces)
					: null;
			const p =
				deepest && (!requireClearance || hasPunctureClearance(deepest, pieces))
					? deepest
					: samplePuncturePoint(
							rng,
							pieces,
							twice ? dots : [],
							deepest ? punctureHoles(pieces, deepest).length : minLayers,
							requireClearance
						);
			if (!p) return null;
			const holes = punctureHoles(pieces, p);
			if (!holes.length) return null;
			puncturePoint = p;
			earlierHoles = correctHoles;
			earlierDots = [...dots];
			correctHoles = twice ? uniquePoints([...earlierHoles, ...holes]) : holes;
			piecesAtPuncture = pieces;
			dots.push(p);
			steps.push({ kind: 'puncture', pieces: clonePieces(pieces), dots: [...dots] });
		}
	}

	if (!puncturePoint || !correctHoles.length || !piecesAtPuncture) return null;

	// Дистракторы: та же последовательность действий, другая финальная точка прокола.
	const stack = piecesAtPuncture;
	const used = new Set([holesKey(correctHoles)]);
	const distractors: OrigamiOption[] = [];
	const offsets = shuffle(rng, [
		{ x: -22, y: 0 },
		{ x: 22, y: 0 },
		{ x: 0, y: -22 },
		{ x: 0, y: 22 },
		{ x: -16, y: -16 },
		{ x: 16, y: -16 },
		{ x: -16, y: 16 },
		{ x: 16, y: 16 }
	] as Pt[]);
	const box = bboxOfPieces(stack);
	let guard = 0;
	while (distractors.length < OPTION_COUNT - 1 && guard < 300) {
		const candidate: Pt =
			guard < offsets.length
				? { x: puncturePoint.x + offsets[guard].x, y: puncturePoint.y + offsets[guard].y }
				: samplePointInBox(rng, box);
		guard += 1;
		if (
			twice &&
			earlierDots.some(
				(dot) => Math.hypot(candidate.x - dot.x, candidate.y - dot.y) < PUNCTURE_MARGIN
			)
		)
			continue;
		const lastHoles = punctureHoles(stack, candidate);
		if (!lastHoles.length) continue;
		const holes = twice ? uniquePoints([...earlierHoles, ...lastHoles]) : lastHoles;
		const key = holesKey(holes);
		if (used.has(key)) continue;
		used.add(key);
		distractors.push({ holes });
	}
	if (distractors.length < OPTION_COUNT - 1) return null;

	const marked = shuffle(rng, [
		{ holes: correctHoles, correct: true },
		...distractors.map((d) => ({ holes: d.holes, correct: false }))
	]);
	const options: OrigamiOption[] = marked.map((m) => ({ holes: m.holes }));
	const correctIndex = marked.findIndex((m) => m.correct);

	return { seed, taskIndex, difficulty, folds, steps, options, correctIndex };
}

/** Генерация задачи «Оригами» из seed + сложности. Чистая, детерминированная. */
export function generateOrigamiTask(params: {
	seed: string;
	difficulty: OrigamiDifficulty;
	taskIndex?: number;
	legacy?: boolean;
	legacyFold?: boolean;
	legacyPuncture?: boolean;
	legacySecondPuncture?: boolean;
	legacyClearance?: boolean;
}): OrigamiTask {
	const taskIndex = params.taskIndex ?? 1;
	for (let attempt = 0; attempt < 40; attempt += 1) {
		const rng = createRng(`${params.seed}:${params.difficulty}:${taskIndex}:${attempt}`);
		const task = tryBuild(
			rng,
			params.seed,
			taskIndex,
			params.difficulty,
			params.legacy ?? false,
			params.legacyFold ?? false,
			params.legacyPuncture ?? false,
			params.legacySecondPuncture ?? false,
			params.legacyClearance ?? false
		);
		if (task) return task;
	}
	throw new Error(`generateOrigamiTask: не удалось построить задачу (seed=${params.seed})`);
}
