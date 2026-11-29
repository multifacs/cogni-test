export type WordMorphingResult = {
	original: string;
	modifiedAdj: string;
	modifiedNoun: string;
	recalled: string[];
	timestamp: number;
};

export type WordMorphingSession = {
	createdAtMs?: number;
	selectedDelaySeconds?: number;
	recallOpenedAt?: number;
	timerEndsAt: number; // Unix timestamp in milliseconds
	expectedCombos: string[];
	category: 'words' | 'shapes';
};

// Данные для фигур и цветов
export type Shape = {
	name: string;
	render: (color: string) => string;
};

export type Color = {
	name: string;
	value: string;
};

export type WordMorphingSummaryRow = {
	category: string;
	comboIndex: number;
	expectedCombo: string;
	recalledCombo: string | null;
	isCorrect: boolean;
	originalCombo: string;
	durationSeconds: number;
	createdAtMs?: number;
	recallOpenedAt?: number;
	recallDurationMs?: number;
	timedOut?: boolean;
};
