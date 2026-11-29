import { browser } from '$app/environment';
import { getStreamingQueue, type TestSessionCounts } from '$lib/shared/testQueue';
import type { TestData } from '$lib/tests';

export type StreamingQueueItem = { name: string; path: string };

const queueKey = 'cognitive-age-series';

function restoredQueue(): StreamingQueueItem[] {
	if (!browser) return [];
	try {
		const stored = JSON.parse(sessionStorage.getItem(queueKey) ?? '[]');
		return Array.isArray(stored) ? stored : [];
	} catch {
		return [];
	}
}

function persistQueue() {
	try {
		sessionStorage.setItem(queueKey, JSON.stringify(streaming.queue));
	} catch {
		// The current series remains available in memory.
	}
}

export const streaming = $state({
	queue: restoredQueue(),
	pendingStart: false
});

/**
 * Снапшот очереди на старте: правила getStreamingQueue.
 * Стирает прошлую очередь.
 */
export function startStreaming(tests: readonly TestData[], counts: TestSessionCounts): void {
	if (!browser) return;
	streaming.queue = getStreamingQueue(tests, counts).map(({ name, path }) => ({ name, path }));
	streaming.pendingStart = false;
	persistQueue();
}

/**
 * home-точка входа: у home нет counts — материализует очередь /tests при заходе.
 */
export function requestStreamingStart(): void {
	if (!browser) return;
	streaming.pendingStart = true;
}

/**
 * Снять тест с очереди (idempotent, нет такого name — no-op).
 */
export function completeTest(name: string): void {
	if (!browser) return;
	streaming.queue = streaming.queue.filter((item) => item.name !== name);
	persistQueue();
}

/**
 * Стрим активен = очередь непуста.
 * Чистый read без SSR-guard: на сервере очередь пуста → false.
 */
export function isStreamingActive(): boolean {
	return streaming.queue.length > 0;
}
