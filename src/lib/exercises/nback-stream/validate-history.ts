import { ProtocolValidationError } from '$lib/exercises/protocol/validation';
import type { NBackTrialRow, Stimulus } from './types';

export function validateNBackHistory(rows: NBackTrialRow[], meta?: Record<string, string>) {
	const evidence: Record<string, string> = {};
	if (meta && meta.sequence !== undefined) {
		const { sequence, domain, n, target } = meta;
		const history: Stimulus[] = JSON.parse(sequence);
		const distance = Number(n);
		const expectedTarget =
			domain === 'figures'
				? ['shape', 'color']
				: domain === 'numbers'
					? ['number']
					: domain === 'emoji'
						? ['emoji']
						: [];
		if (
			!expectedTarget.includes(target) ||
			![1, 2, 3].includes(distance) ||
			!Array.isArray(history) ||
			!history.length ||
			history.length > 10000 ||
			rows.length > Math.max(0, history.length - distance) ||
			history.length > distance + rows.length + 1
		)
			throw new ProtocolValidationError('Invalid N-back sequence');
		const values = history.map((stimulus, index) => {
			if (stimulus?.idx !== index || stimulus.domain !== domain || !stimulus.payload)
				throw new ProtocolValidationError('Invalid N-back stimulus');
			const value =
				stimulus.domain === 'figures'
					? stimulus.payload[target === 'color' ? 'color' : 'shape']
					: stimulus.payload.value;
			if (
				domain === 'numbers' ? !Number.isFinite(value) : typeof value !== 'string' || !value
			)
				throw new ProtocolValidationError('Invalid N-back stimulus value');
			return value;
		});
		for (const [index, stimulus] of history.entries()) {
			stimulus.truth = index < distance ? null : values[index] === values[index - distance];
		}
		for (const [i, row] of rows.entries()) {
			if (
				row.stimIndex !== i + distance ||
				row.clickIndex !== i + 1 ||
				row.domain !== domain ||
				row.nBack !== distance ||
				row.target !== target ||
				row.totalStimuli !== history.length ||
				!['yes', 'no'].includes(row.answer) ||
				!Number.isFinite(row.rtMs) ||
				row.rtMs < 0
			)
				throw new ProtocolValidationError('Invalid N-back answer');
			row.truth = history[row.stimIndex].truth!;
			row.isCorrect = (row.answer === 'yes') === row.truth;
		}
		Object.assign(evidence, { sequence: JSON.stringify(history), domain, n, target });
	}
	return evidence;
}
