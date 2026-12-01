import { getLocale } from '$lib/paraglide/runtime';

/**
 * i18n: BCP-47 тег локали для Intl-форматирования (даты, числа, проценты).
 * Вызывать в момент форматирования — локаль Paraglide request-scoped.
 */
export function localeTag(): string {
	return getLocale() === 'en' ? 'en-US' : 'ru-RU';
}
