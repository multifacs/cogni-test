export type PendingAttempt<Result> = { sessionId: string; results: Result };

export function readRequiredAttempt<Result>(key: string): PendingAttempt<Result> | null {
	try {
		const raw = sessionStorage.getItem(key);
		if (!raw) return null;
		const value = JSON.parse(raw) as PendingAttempt<Result>;
		return typeof value?.sessionId === 'string' && value.results != null ? value : null;
	} catch {
		return null;
	}
}

export function storeRequiredAttempt<Result>(key: string, attempt: PendingAttempt<Result> | null) {
	try {
		if (attempt) sessionStorage.setItem(key, JSON.stringify(attempt));
		else sessionStorage.removeItem(key);
	} catch {
		// A completed result can still be retried on the current screen.
	}
}
