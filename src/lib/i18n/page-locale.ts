import { extractLocaleFromUrl, getLocale, localizeHref } from '$lib/paraglide/runtime';

export function getPageLocale(url: URL) {
	return extractLocaleFromUrl(url.pathname) === 'en' ? 'en' : getLocale();
}

export function localizePageHref(href: string, url: URL) {
	return localizeHref(href, { locale: getPageLocale(url) });
}
