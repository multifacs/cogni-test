import { deLocalizeUrl } from '$lib/paraglide/runtime';

export function gtoDestination(value: FormDataEntryValue | null): string | null {
	if (typeof value !== 'string' || !value.startsWith('/')) return null;
	const origin = 'https://local.invalid';
	try {
		const target = new URL(value, origin);
		if (target.origin !== origin || !/^\/gto(?:\/|$)/.test(deLocalizeUrl(target).pathname)) return null;
		return target.pathname + target.search + target.hash;
	} catch {
		return null;
	}
}

export function loginUrl(url: URL): string {
	const destination = gtoDestination(url.pathname + url.search);
	if (!destination) return '/';
	const landing = url.pathname.startsWith('/en/') ? '/en' : '/';
	return landing + '?' + new URLSearchParams({ returnTo: destination });
}
