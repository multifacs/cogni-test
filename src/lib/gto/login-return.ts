export function gtoDestination(value: FormDataEntryValue | null): string | null {
	if (typeof value !== 'string' || !value.startsWith('/')) return null;
	const origin = 'https://local.invalid';
	try {
		const target = new URL(value, origin);
		if (target.origin !== origin || !/^\/gto(?:\/|$)/.test(target.pathname)) return null;
		return target.pathname + target.search + target.hash;
	} catch {
		return null;
	}
}

export function loginUrl(url: URL): string {
	const destination = gtoDestination(url.pathname + url.search);
	return destination ? '/?' + new URLSearchParams({ returnTo: destination }) : '/';
}
