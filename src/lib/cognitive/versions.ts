export const trainerTests: readonly string[] = [
	'stroop',
	'math',
	'munsterberg',
	'campimetry',
	'memory',
	'swallow',
	'numericStroop'
];

export function trainerTestSlug(type: string): string {
	return type === 'campimetry' ? 'campimetry-v2' : type;
}

export function trainerTestType(slug: string): string | undefined {
	return trainerTests.find((type) => trainerTestSlug(type) === slug);
}

export function isVersionedResult(result: unknown): boolean {
	if (!result || typeof result !== 'object' || !('meta' in result)) return false;
	const { meta } = result;
	return (
		!!meta &&
		typeof meta === 'object' &&
		'catalog_version' in meta &&
		meta.catalog_version === '1'
	);
}

export function isAgeCatalogResult(result: { meta?: unknown }): boolean {
	return isVersionedResult(result) && (result.meta as { battery?: unknown }).battery === 'age';
}

const standaloneOnlyExercises = new Set(['rhythm', 'motor_button', 'pictures', 'campimetry-v2']);

export function isStandaloneOnlyExercise(slug: string): boolean {
	return standaloneOnlyExercises.has(slug);
}
