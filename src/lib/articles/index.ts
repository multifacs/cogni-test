/**
 * Каталог статей раздела «Материалы».
 *
 * title — русские заголовки (wire: по ним работает header-фолбэк layout'а
 * и реестр articleRegistry); titleEn — машинный черновик для EN-локали,
 * display-only. Время (time) — минуты, рендерится с плюрализацией в UI.
 */
export type ArticleData = {
	slug: string;
	title: string;
	/** EN-заголовок (машинный перевод, требует ревью методиста). */
	titleEn: string;
	emoji: string;
	time: string; // время чтения, минуты
};

export const articles: ArticleData[] = [
	{
		slug: 'food',
		title: 'Питание и здоровье мозга: научный подход',
		titleEn: 'Nutrition and brain health: a science-based approach',
		emoji: '/materials/brain.svg',
		time: '5'
	},
	{
		slug: 'gymnastics',
		title: 'Гимнастика для шейного отдела',
		titleEn: 'Exercises for the cervical spine',
		emoji: '/materials/heart.svg',
		time: '8'
	},
	{
		slug: 'hygiene',
		title: 'Цифровая гигиена: как сохранить здоровье в эпоху гаджетов',
		titleEn: 'Digital hygiene: how to stay healthy in the age of gadgets',
		emoji: '/materials/tablet.svg',
		time: '5'
	},
	{
		slug: 'sleep',
		title: 'Сон: зачем он нужен и как его улучшить',
		titleEn: 'Sleep: why we need it and how to improve it',
		emoji: '/materials/sleep.svg',
		time: '5'
	},
	{
		slug: 'road-trip',
		title: 'Расшифруй аббревиатуру',
		titleEn: 'Decode the abbreviation',
		emoji: '/materials/road-trip.svg',
		time: '2'
	},
	{
		slug: 'not-lost',
		title: 'Ориентация без навигатора',
		titleEn: 'Finding your way without a navigator',
		emoji: '/materials/not-lost.svg',
		time: '3'
	}
];

export const articleRegistry: Record<string, ArticleData> = Object.fromEntries(
	articles.map((a) => [a.slug, a])
);
