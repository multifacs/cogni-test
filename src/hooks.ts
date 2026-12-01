import type { Reroute } from '@sveltejs/kit';
import { deLocalizeUrl } from '$lib/paraglide/runtime';

// i18n (Paraglide): отрезает языковой префикс URL (/en/home → /home) до роутинга,
// канонические роуты остаются без изменений.
export const reroute: Reroute = (request) => {
	return deLocalizeUrl(request.url).pathname;
};
