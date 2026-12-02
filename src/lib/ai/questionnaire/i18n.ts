/**
 * Display-only EN translation of the AI survey («Взаимодействие с ИИ»).
 *
 * КОНТРАКТ:
 * - Ответы анкеты хранятся в БД с РУССКИМИ значениями (wire, Анкета_ИИ.htm —
 *   дословный утверждённый текст). Этот модуль переводит ТОЛЬКО отображение
 *   на этапе рендера; все сравнения/сохранения работают с оригинальными
 *   RU-строками.
 * - Перевод — МАШИННЫЙ (черновик): первая строка EN-версии интро содержит
 *   дисклеймер о машинном переводе.
 * - Ключи словаря — точные RU-строки из questions.ts. Опечатка в ключе = тишина
 *   в UI (fallback на RU) — покрытие проверяется тестом i18n.test.ts.
 */
import { getLocale } from '$lib/paraglide/runtime.js';
import { AI_SURVEY_INTRO } from './questions';

/** Дисклеймер машинного перевода — первое предложение EN-версии. */
export const AI_MACHINE_TRANSLATION_DISCLAIMER =
	'This is a machine translation of the original Russian text; the Russian version is the authoritative one.';

/** EN-варианты, сгруппированы по вопросам. Ключ — точная RU-строка из questions.ts.
 *  Экспортировано для coverage-теста (i18n.test.ts): каждая строка анкеты
 *  обязана иметь EN-вариант, иначе EN-локаль покажет русский текст. */
export const AI_SURVEY_EN_LABELS: Record<string, string> = {
	/* ---------- Блоки ---------- */
	'Блок 1. Опыт использования социальных сетей и мессенджеров':
		'Block 1. Experience of using social networks and messengers',
	'Блок 2. Опыт взаимодействия с искусственным интеллектом':
		'Block 2. Experience of interacting with artificial intelligence',
	'Блок 3. Биография': 'Block 3. Biography',

	/* ---------- Общие варианты/подписи ---------- */
	'Затрудняюсь ответить': 'Difficult to answer',
	Затрудняюсь: 'Not sure',
	'Ваш ответ': 'Your answer',
	Число: 'Number',
	'Другое': 'Other',
	'Другое (что именно?)': 'Other (what exactly?)',
	'Другое (укажите, сколько)': 'Other (please specify how much)',
	'Ничего из этого': 'None of these',
	'Ничего не привлекает': 'Nothing attracts me',
	'Ни в каких': 'In none of these',
	Да: 'Yes',
	Нет: 'No',
	Женский: 'Female',
	Мужской: 'Male',

	/* ---------- Q1 ---------- */
	'Как часто вы заходите в социальные сети и мессенджеры?':
		'How often do you use social networks and messengers?',
	'Несколько раз в час': 'Several times an hour',
	'Несколько раз в день': 'Several times a day',
	'Примерно раз в день': 'About once a day',
	'Несколько раз в неделю': 'Several times a week',
	'Очень редко или никогда': 'Very rarely or never',

	/* ---------- Q2 ---------- */
	'Сколько времени в день у Вас уходит на социальные сети и мессенджеры в среднем?':
		'On average, how much time per day do you spend on social networks and messengers?',
	'Менее 1 часа': 'Less than 1 hour',
	'От 1 до 3 часов': 'From 1 to 3 hours',
	'От 3 до 5 часов': 'From 3 to 5 hours',
	'Более 5 часов': 'More than 5 hours',

	/* ---------- Q3 ---------- */
	'Для каких целей Вы чаще всего используете социальные сети? (Оцените по шкале от 1 до 5, где 1 – никогда, 5 – постоянно).':
		'What purposes do you most often use social networks for? (Rate on a scale from 1 to 5, where 1 — never, 5 — constantly).',
	'Коммуникация: общение с друзьями, семьей, коллегами, групповые чаты':
		'Communication: talking with friends, family, colleagues, group chats',
	'Потребление контента: просмотр развлекательных видео (Reels/Shorts), мемов':
		'Content consumption: watching entertainment videos (Reels/Shorts), memes',
	'Новости: чтение новостных каналов': 'News: reading news channels',
	'Обучение/Саморазвитие: просмотр лекций, чтение экспертных блогов, поиск материалов для учебы':
		'Learning/Self-development: watching lectures, reading expert blogs, looking for study materials',
	'Профессиональная деятельность: поиск работы, нетворкинг, ведение портфолио':
		'Professional activity: job search, networking, maintaining a portfolio',
	'Самовыражение: публикация своих фото, мыслей, творчества':
		'Self-expression: posting your photos, thoughts, creative work',
	'Поиск информации: поиск отзывов, мест, рекомендаций (где поесть, что купить)':
		'Information search: looking for reviews, places, recommendations (where to eat, what to buy)',
	'Отдых и скука: «залипание» в ленте, когда нечем заняться':
		'Rest and boredom: scrolling the feed when there is nothing to do',

	/* ---------- Q4 ---------- */
	'Сколько времени в день Вы осознанно проводите без уведомлений и фоновых приложений?':
		'How much time per day do you deliberately spend without notifications and background apps?',
	'Почти всегда: у меня «тихие часы», уведомления включены только для близких':
		'Almost always: I have “quiet hours”, notifications are enabled only for close ones',
	'Стараюсь 1–2 часа в день проводить без лишних сигналов':
		'I try to spend 1–2 hours a day without extra signals',
	'Редко получается: уведомления включены, но стараюсь не реагировать сразу':
		'It rarely works out: notifications are on, but I try not to respond immediately',
	'Практически никогда: все должно быть «под рукой» и сразу видно':
		'Almost never: everything must be “at hand” and immediately visible',

	/* ---------- Q5 ---------- */
	'Как Вы справляетесь с информационным шумом?': 'How do you cope with information noise?',
	'Фильтрую источники, отписываюсь, использую правила сортировки':
		'I filter sources, unsubscribe, use sorting rules',
	'Время от времени «разгребаю» подписки, но быстро снова накапливается':
		'From time to time I “dig out” my subscriptions, but they pile up again quickly',
	'Терплю, полагаюсь на алгоритмы': 'I tolerate it and rely on algorithms',
	'Не замечаю шума, мне нравится много контента':
		'I do not notice the noise, I like having a lot of content',

	/* ---------- Q6 ---------- */
	'Используете ли Вы технологии генеративного искусственного интеллекта (ИИ), умных алгоритмов и нейросетей?':
		'Do you use generative artificial intelligence (AI) technologies, smart algorithms and neural networks?',
	'Да, ежедневно': 'Yes, every day',
	'Да, несколько раз в неделю': 'Yes, several times a week',
	'Да, несколько раз в месяц': 'Yes, several times a month',
	'Да, но реже раза в месяц': 'Yes, but less often than once a month',
	'Пробовал(а) всего несколько раз': 'I have tried it only a few times',
	'Нет, не использую': 'No, I do not use them',
	'Несколько раз в месяц': 'Several times a month',

	/* ---------- Q7 ---------- */
	'Какими именно технологиями ИИ Вы пользуетесь?': 'Which specific AI technologies do you use?',

	/* ---------- Q8 ---------- */
	'Почему Вы не используете нейросети? (Выберете любое количество вариантов)':
		'Why do you not use neural networks? (Select any number of options)',
	'Незачем ими пользоваться, нет таких задач': 'There is no need to use them, I have no such tasks',
	'Недостаток собственных знаний о возможностях нейросетей':
		'Lack of my own knowledge about the capabilities of neural networks',
	'Неуверенность в безопасности данных': 'Uncertainty about data security',
	'Не знаю, как воспользоваться': 'I do not know how to use them',

	/* ---------- Q9 ---------- */
	'В каких сферах Вы используете нейросети? (Выберете любое количество вариантов)':
		'In which areas do you use neural networks? (Select any number of options)',
	'Для работы': 'For work',
	'Для учебы': 'For study',
	'Для развлечения': 'For entertainment',
	'Для общения': 'For communication',

	/* ---------- Q10 ---------- */
	'Какие задачи Вы решаете при помощи нейросетей? (Выберете любое количество вариантов)':
		'What tasks do you solve with the help of neural networks? (Select any number of options)',
	'Поиск информации': 'Searching for information',
	'Поиск советов по бытовым житейским вопросам': 'Looking for advice on everyday household questions',
	'Объяснение сложных тем простыми словами': 'Explaining complex topics in simple words',
	'Создание и редактирование текстов': 'Creating and editing texts',
	'Работа с данными: анализ и обобщение информации, составление отчетов':
		'Working with data: analyzing and summarizing information, preparing reports',
	'Получения быстрого саммари (выжимки) текста, аудио или видео':
		'Getting a quick summary of text, audio or video',
	'Поиск, генерация новых идей': 'Finding and generating new ideas',
	'Консультация по вопросам здоровья, питания, занятий спортом':
		'Consultations on health, nutrition and sports',
	'Переводы текстов': 'Translating texts',
	'Решение учебных задач, разбор домашних заданий, подготовка к экзаменам':
		'Solving study tasks, working through homework, exam preparation',
	'Создание и редактирование мультимедиа: изображений, видео, презентаций, музыки':
		'Creating and editing multimedia: images, videos, presentations, music',
	'Автоматизация рутинных задач (в том числе рабочих)':
		'Automating routine tasks (including work-related ones)',
	'Консультация по финансовым вопросам: по банковским продуктам, налогам, инвестициям, управлению своим бюджетом':
		'Consultations on financial matters: banking products, taxes, investments, personal budget management',
	'Программирование и написание кода': 'Programming and writing code',
	'Непринужденная беседа (чтобы было с кем поговорить)':
		'Casual conversation (to have someone to talk to)',
	'Поиск психологической поддержки': 'Looking for psychological support',
	'Развлечение': 'Entertainment',

	/* ---------- Q11 ---------- */
	'Что Вас больше всего привлекает в нейросетях? (Выберете любое количество вариантов)':
		'What attracts you most in neural networks? (Select any number of options)',
	'Упрощение рутинных задач': 'Simplification of routine tasks',
	'Скорость обработки данных': 'Data processing speed',
	'Быстрое получение информации, экономия времени': 'Quick access to information, saving time',
	'Доступность информации': 'Availability of information',
	'Простота и удобство': 'Simplicity and convenience',
	'Качество / точность / экспертность / аргументированность ответа':
		'Quality / accuracy / expertise / reasoned argumentation of the answer',
	'Анализ данных': 'Data analysis',
	'Быстрая скорость генерации / написания и/или исправления текста':
		'Fast speed of generating / writing and/or correcting text',
	'Возможность получить помощь, совет': 'Ability to get help or advice',
	'Креативность / творчество / создание контента': 'Creativity / artistry / content creation',
	'Генерация мультимедиа (изображений, видео, аудио)': 'Multimedia generation (images, videos, audio)',
	'Возможности для саморазвития / получение новых знаний':
		'Opportunities for self-development / gaining new knowledge',
	'Общение, психологическая поддержка': 'Communication, psychological support',

	/* ---------- Q12 ---------- */
	'Как бы Вы описали Ваш уровень использования нейросетей?':
		'How would you describe your level of neural network usage?',
	'Минимальный – я почти не пользуюсь нейросети для досуга, учебы или работы':
		'Minimal — I hardly use neural networks for leisure, study or work',
	'Базовый – я активно использую нейросети для досуга, учебы или работы, зная базовые настройки':
		'Basic — I actively use neural networks for leisure, study or work, knowing the basic settings',
	'Продвинутый – я активно использую нейросети для досуга, учебы или работы, умею настраивать их под себя':
		'Advanced — I actively use neural networks for leisure, study or work and can customize them for myself',

	/* ---------- Q13 ---------- */
	'Как часто Вы используете нейросети для учебных задач (подготовки домашней работы/курсовых работ/рефератов)?':
		'How often do you use neural networks for study tasks (homework/term papers/essays)?',
	'Ежедневно': 'Every day',
	'Реже раза в месяц': 'Less often than once a month',
	'Не использую вовсе': 'I do not use them at all',

	/* ---------- Q14 ---------- */
	'Как Вы видите роль нейросетей в своей учебе/работе?':
		'How do you see the role of neural networks in your study/work?',
	'Инструмент поддержки: помогает, но финальные решения и ответственность – за мной':
		'A support tool: it helps, but the final decisions and responsibility are mine',
	'Помощник в рутине: автоматизирую повторяющиеся задачи':
		'A routine helper: I automate repetitive tasks',
	'Экспериментирую, но пока не доверяю': 'I experiment, but do not trust it yet',
	'Основной рабочий инструмент: без него уже сложно':
		'The main working tool: it is already hard without it',
	'Не использую для решения подобных задач': 'I do not use it for such tasks',

	/* ---------- Q15 ---------- */
	'Насколько Вы доверяете ответам и решениям, которые дают нейросети по учебным/рабочим задачам?':
		'How much do you trust the answers and decisions that neural networks give for study/work tasks?',
	'Полностью доверяю и использую ответы без изменений':
		'I fully trust them and use the answers without changes',
	'Доверяю, но всегда перепроверяю факты, формулы и источники':
		'I trust them, but always double-check facts, formulas and sources',
	'Использую только как основу для черновика или источник идей':
		'I use them only as a draft basis or a source of ideas',
	'Воспринимаю как пример структуры, но не доверяю фактическому содержанию':
		'I treat them as an example of structure, but do not trust the factual content',
	'Вообще не доверяю для учебы/работы, использую только для развлечения':
		'I do not trust them at all for study/work, I use them only for entertainment',

	/* ---------- Q16 ---------- */
	'В каких ситуациях Вы с наибольшей вероятностью обратитесь к нейросети для личного разговора? (Выберете любое количество ответов)':
		'In which situations are you most likely to turn to a neural network for a personal conversation? (Select any number of answers)',
	'Когда мне одиноко или скучно': 'When I feel lonely or bored',
	'Когда я испытываю сильный стресс или тревогу': 'When I am under severe stress or anxiety',
	'Когда мне нужно принять важное решение': 'When I need to make an important decision',
	'Когда я поссорился(ась) с близкими и хочу выговориться':
		'When I have quarreled with close ones and want to vent',
	'Когда я хочу обсудить идеи, которыми не готов делиться с друзьями':
		'When I want to discuss ideas I am not ready to share with friends',
	'Когда мне нужен быстрый ответ в любое время суток':
		'When I need a quick answer at any time of day',
	'Просто ради эксперимента или развлечения': 'Just for the sake of experiment or entertainment',

	/* ---------- Q17 ---------- */
	'Насколько Вы доверяете советам, которые дают нейросети по личным темам?':
		'How much do you trust the advice that neural networks give on personal topics?',
	'Полностью доверяю и стараюсь следовать рекомендациям':
		'I fully trust it and try to follow the recommendations',
	'Доверяю, но всегда перепроверяю информацию или думаю своей головой':
		'I trust it, but always double-check the information or think for myself',
	'Воспринимаю как одно из мнений, но не как истину':
		'I treat it as one opinion, not as the truth',
	'Вообще не доверяю, использую только для развлечения':
		'I do not trust it at all, I use it only for entertainment',

	/* ---------- Q18 ---------- */
	'Как Вы оцениваете вероятность появления следующих проблем в Вашей жизни? (Оцените по шкале от 1 до 5, где 1 – низкая вероятность, 5 – высокая вероятность).':
		'How do you rate the likelihood of the following problems appearing in your life? (Rate on a scale from 1 to 5, where 1 — low probability, 5 — high probability).',
	'Утечка или похищение персональных данных': 'Leak or theft of personal data',
	'Распространение фейковых новостей, риск не суметь отличить правду от вымысла':
		'Spread of fake news, the risk of not being able to tell truth from fiction',
	'Взлом гаджетов, которые подключаются к интернету': 'Hacking of internet-connected gadgets',
	'Утрата личного пространства из-за постоянного сбора и анализа цифровых следов':
		'Loss of personal space due to constant collection and analysis of digital footprints',
	'Зависимость от стабильной работы интернета и цифровых платформ':
		'Dependence on the stable operation of the internet and digital platforms',
	'Сбой или недоступность коммерческих и других услуг (банки, соцсети, почта и прочее)':
		'Failure or unavailability of commercial and other services (banks, social networks, email, etc.)',
	'Сбои или недоступность государственных услуг через интернет (Госуслуги, запись к врачу, налоги)':
		'Failures or unavailability of public services online (government services portal, doctor appointments, taxes)',
	'Психологическая зависимость от ИИ, гаджетов, интернета, социальных сетей':
		'Psychological dependence on AI, gadgets, the internet, social networks',
	'Слишком большая вовлеченность в скроллинг ленты в социальных сетях':
		'Being too absorbed in scrolling social network feeds',
	'Цифровое выгорание и усталость от потока информации':
		'Digital burnout and fatigue from the flow of information',
	'Ухудшение навыков анализа и критического мышления из-за привычки применять нейросети':
		'Decline of analysis and critical thinking skills due to the habit of using neural networks',
	'Снижение памяти из-за того, что информация всегда «под рукой»':
		'Memory decline because information is always “at hand”',
	'Снижение концентрации внимания из-за потоков цифровой информации':
		'Decline of concentration due to flows of digital information',
	'Снижение способности мыслить творчески из-за привычки применять нейросети':
		'Decline of the ability to think creatively due to the habit of using neural networks',
	'Потеря или снижение социальных контактов из-за того, что я и мои друзья все больше времени взаимодействуют с нейросетями':
		'Loss or reduction of social contacts because my friends and I increasingly interact with neural networks',
	'Уменьшение движения, прогулок из-за того, что многие дела перешли онлайн':
		'Less physical movement and walks because many activities have moved online',
	'Сложности в принятии решений из-за привычки постоянно использовать нейросети':
		'Difficulty making decisions due to the habit of constantly using neural networks',
	'Нехватка цифровых навыков для работы или учебы, решения повседневных задач':
		'Lack of digital skills for work or study, solving everyday tasks',
	'Потеря работы из-за автоматизации и роботизации труда, использования ИИ':
		'Job loss due to automation and robotization of labor, the use of AI',

	/* ---------- Q19 ---------- */
	'Как Вы оцениваете вероятность появления следующих возможностей в Вашей жизни из-за использования нейросетей? (Оцените по шкале от 1 до 5, где 1 – низкая вероятность, 5 – высокая вероятность).':
		'How do you rate the likelihood of the following opportunities appearing in your life due to the use of neural networks? (Rate on a scale from 1 to 5, where 1 — low probability, 5 — high probability).',
	'Освобождается время для творчества, так как нейросети берут на себя рутину':
		'Time is freed for creativity, as neural networks take over the routine',
	'Развиваются навыки формирования четкого запроса (промпт-инжиниринг)':
		'Prompt engineering skills develop (formulating clear requests)',
	'Процесс обучения становится более индивидуальным':
		'The learning process becomes more individual',
	'Ускоряется процесс усвоения знаний, так как нейросети объясняют сложные вещи простым языком':
		'Knowledge acquisition speeds up, as neural networks explain complex things in simple language',
	'Улучшается моя способность структурировать информацию и видеть логические связи':
		'My ability to structure information and see logical connections improves',
	'Развивается навык решения проблем: я использую нейросети для генерации вариантов, а сам(а) выбираю лучший путь':
		'Problem-solving skills develop: I use neural networks to generate options and choose the best path myself',
	'Улучшаются мои навыки живого общения, так как нейросети помогают мне репетировать диалоги (собеседования, переговоры, свидания)':
		'My live communication skills improve, as neural networks help me rehearse dialogues (interviews, negotiations, dates)',
	'Снижается языковой барьер при общении с иностранцами благодаря мгновенному переводу':
		'The language barrier in communication with foreigners decreases thanks to instant translation',
	'Я легко осваиваю новые навыки или инструменты (например, дизайн, монтаж, анализ данных), которые раньше казались слишком сложными':
		'I easily master new skills or tools (for example, design, editing, data analysis) that used to seem too complicated',
	'Улучшаются навыки тайм-менеджмента: нейросети помогают планировать день и расставлять приоритеты':
		'Time management skills improve: neural networks help plan the day and set priorities',
	'Растет уверенность в себе при выполнении сложных задач, так как у меня есть «безопасная» возможность спросить совета у бота':
		'Self-confidence grows when performing complex tasks, since I have a “safe” way to ask a bot for advice',

	/* ---------- Q20 ---------- */
	'Как часто Вы сталкиваетесь со следующими ситуациями при использовании нейросетей? (Оцените по шкале от 1 до 5, где 1 – никогда, 2 – редко, 3 – иногда, 4 – часто, 5 – постоянно).':
		'How often do you encounter the following situations when using neural networks? (Rate on a scale from 1 to 5, where 1 — never, 2 — rarely, 3 — sometimes, 4 — often, 5 — constantly).',
	'Я замечаю, что трачу на общение с нейросетями гораздо больше времени, чем планировал(а) изначально':
		'I notice that I spend much more time communicating with neural networks than I originally planned',
	'Если у меня нет доступа к нейросетям (например, нет интернета), я чувствую раздражение, тревогу или беспокойство':
		'When I have no access to neural networks (for example, no internet), I feel irritation, anxiety or worry',
	'Я откладывал(а) сон, еду или важные дела, чтобы продолжить переписку с чат-ботом или генерацию контента':
		'I have postponed sleep, food or important matters to continue chatting with a bot or generating content',
	'Мне становится сложнее решать привычные задачи (написать письмо, придумать идею) «вручную», без помощи нейросети':
		'It becomes harder for me to do familiar tasks (write a letter, come up with an idea) “manually”, without a neural network’s help',
	'Я использую нейросети, чтобы отвлечься от неприятных чувств (одиночества, скуки, тревоги)':
		'I use neural networks to distract myself from unpleasant feelings (loneliness, boredom, anxiety)',
	'Я ловлю себя на том, что мысленно проговариваю свои проблемы в формате промпта (запроса) для нейросети, даже когда не нахожусь перед экраном':
		'I catch myself mentally formulating my problems as a prompt (request) for a neural network, even when I am not in front of a screen',
	'Если мне нужно выговориться или получить поддержку, я с такой же вероятностью напишу чат-боту, как и близкому другу':
		'If I need to vent or get support, I am equally likely to write to a chatbot as to a close friend',
	'Общение с чат-ботом кажется мне менее утомительным, чем живая встреча с друзьями':
		'Communicating with a chatbot seems less tiring to me than meeting friends in person',
	'Мои близкие жалуются, что я «постоянно в телефоне» общаюсь с нейросетями вместо того, чтобы уделять им внимание':
		'My close ones complain that I am “constantly on my phone” interacting with neural networks instead of paying attention to them',
	'Когда мне нужен совет, я спрашиваю его у нейросети, не советуясь с друзьями':
		'When I need advice, I ask a neural network without consulting friends',
	'Я проверяю и перерабатываю текст, сгенерированный нейросетью, чтобы он не выглядел «слишком идеальным» или искусственным':
		'I check and rework text generated by a neural network so that it does not look “too perfect” or artificial',
	'Я не упоминаю в разговоре с одногруппниками, что нейросеть помогла мне придумать идею для проекта или решить задачу':
		'I do not mention in conversations with classmates that a neural network helped me come up with a project idea or solve a task',
	'Я использую нейросети только тогда, когда меня никто не видит':
		'I use neural networks only when nobody sees me',
	'Я очищаю историю чатов или использую режим «Инкогнито», чтобы скрыть свои запросы':
		'I clear chat history or use “Incognito” mode to hide my requests',
	'Я прошу нейросеть упростить или сделать текст более человечным, чтобы скрыть факт машинной генерации':
		'I ask the neural network to simplify the text or make it more human to hide the fact of machine generation',
	'Мне трудно справляться с учебными задачами без подсказок нейросети':
		'It is hard for me to handle study tasks without hints from a neural network',
	'Мне трудно справляться с личными задачами без подсказок нейросети':
		'It is hard for me to handle personal tasks without hints from a neural network',

	/* ---------- Q21 ---------- */
	'Были ли в Вашей жизни случаи, когда использование нейросетей привело к негативным последствиям, но Вы все равно продолжили ими пользоваться? (Например: получили низкую оценку из-за галлюцинаций ИИ, потратили время на исправление его ошибок, получили неверный совет и т.п.).':
		'Have there been cases in your life when the use of neural networks led to negative consequences, but you continued using them anyway? (For example: you received a low grade because of AI hallucinations, spent time fixing its errors, received bad advice, etc.).',
	'Да, неоднократно': 'Yes, more than once',
	'Да, один раз': 'Yes, once',
	'Нет, такого не было': 'No, that has not happened',

	/* ---------- Q22 ---------- */
	'Как Вы думаете, насколько часто Ваши одногруппники проводят время в нейросетях?':
		'How often do you think your classmates spend time with neural networks?',
	'Большинство моих одногруппников вообще не пользуются нейросети для личных или учебных задач':
		'Most of my classmates do not use neural networks at all for personal or study tasks',
	'Используют редко, только для конкретных задач (решить задачу, перевести текст)':
		'They use them rarely, only for specific tasks (solving a problem, translating a text)',
	'Многие используют нейросети часто, но как нормальный рабочий инструмент':
		'Many use neural networks often, but as a normal working tool',
	'Почти все сидят в чат-ботах в свободное время, это стало частью досуга':
		'Almost everyone spends free time in chatbots, it has become part of leisure',
	'Многие не могут прожить без нейросети и получаса, это похоже на зависимость':
		'Many cannot go half an hour without a neural network, it resembles addiction',

	/* ---------- Q23 ---------- */
	'Как Вы думаете, почему многие студенты предпочитают не афишировать использование нейросетей в учебе? (Выберете любое количество вариантов ответа)':
		'Why do you think many students prefer not to publicize their use of neural networks in their studies? (Select any number of answers)',
	'Они боятся осуждения со стороны преподавателей': 'They fear condemnation from teachers',
	'Они боятся санкций со стороны университета': 'They fear sanctions from the university',
	'Они стесняются, что не могут сделать это сами': 'They are embarrassed that they cannot do it themselves',
	'Они считают это личным делом': 'They consider it a private matter',
	'В этом нет ничего стыдного, просто не было повода рассказать':
		'There is nothing shameful about it, there was simply no occasion to mention it',

	/* ---------- Q24 / Q25 ---------- */
	'Как Вам кажется, развитие нейросетей приносит больше пользы или вреда обществу?':
		'Do you think the development of neural networks brings more benefit or harm to society?',
	'Точно больше пользы': 'Definitely more benefit',
	'Скорее больше пользы': 'Rather more benefit',
	'В равной степени приносит и пользу, и вред': 'It brings both benefit and harm equally',
	'Скорее больше вреда': 'Rather more harm',
	'Точно больше вреда': 'Definitely more harm',
	'А лично Вам нейросети больше помогают или вредят?':
		'And personally, do neural networks help you more or harm you more?',
	'Точно больше помогают': 'They definitely help more',
	'Скорее больше помогают': 'They rather help more',
	'В равной степени помогают и вредят': 'They help and harm equally',
	'Скорее больше вредят': 'They rather harm more',
	'Точно больше вредят': 'They definitely harm more',

	/* ---------- Q26 / Q27 ---------- */
	'Изменят ли в будущем жизнь человечества нейросети?':
		'Will neural networks change the life of humanity in the future?',
	'Точно да': 'Definitely yes',
	'Скорее да': 'Rather yes',
	'Скорее нет': 'Rather no',
	'Точно нет': 'Definitely no',
	'В какую сторону, по Вашему мнению, в будущем нейросети изменят жизнь человечества?':
		'In which direction, in your opinion, will neural networks change the life of humanity in the future?',
	'Точно в положительную': 'Definitely for the better',
	'Скорее в положительную': 'Rather for the better',
	'Скорее в отрицательную': 'Rather for the worse',
	'Точно в отрицательную': 'Definitely for the worse',
	'Не изменит': 'It will not change',

	/* ---------- Q28 / Q29 ---------- */
	'Укажите, пожалуйста, год Вашего рождения?': 'Please indicate your year of birth.',
	'Укажите, пожалуйста, Ваш пол.': 'Please indicate your gender.',

	/* ---------- Q30 ---------- */
	'Какой из вариантов наилучшим образом описывает место, где Вы жили до поступления в ВУЗ?':
		'Which of the following best describes the place where you lived before entering university?',
	'Cтоличный город (Москва или Санкт-Петербург)': 'Capital city (Moscow or Saint Petersburg)',
	'Областной центр': 'Regional center',
	'Районный центр': 'District center',
	'Малый город или поселок городского типа': 'Small town or urban-type settlement',
	'Деревня/село': 'Village/rural settlement',

	/* ---------- Q31 / Q32 ---------- */
	'Сколько в Вашей родительской семье было детей, включая Вас?':
		'How many children were there in your parental family, including you?',
	'На каком курсе ВУЗа Вы обучаетесь сейчас': 'Which year of university are you currently in',
	'1 курс': '1st year',
	'2 курс': '2nd year',
	'3 курс': '3rd year',
	'4 курс': '4th year',
	'1 год магистратуры': "1st year of master's program",
	'2 год магистратуры': "2nd year of master's program",

	/* ---------- Q33 ---------- */
	'Какой профиль Вашего образования?': 'What is the profile of your education?',
	'Математические науки': 'Mathematical sciences',
	'Естественные науки (Физика и астрономия, Химия, Науки о Земле, Биологические науки)':
		'Natural sciences (Physics and astronomy, Chemistry, Earth sciences, Biological sciences)',
	'Инженерное дело, технологии и технические науки (включая информационные технологии)':
		'Engineering, technology and technical sciences (including information technology)',
	'Здравоохранение и медицинские науки': 'Healthcare and medical sciences',
	'Сельское хозяйство и сельскохозяйственные науки': 'Agriculture and agricultural sciences',
	'Науки об обществе (Социальные и гуманитарные науки)':
		'Social sciences (Social sciences and humanities)',
	'Образование и педагогические науки': 'Education and pedagogical sciences',
	'Физическая культура и спорт': 'Physical education and sport',
	'Искусство и культура': 'Art and culture',
	'Оборона и безопасность государства. Военные науки': 'State defense and security. Military sciences',

	/* ---------- Q34 ---------- */
	'Совмещаете ли Вы учебу в ВУЗе с работой?': 'Do you combine your university studies with work?',
	'Нет, только учусь в ВУЗе': 'No, I only study at university',
	'Да, совмещаю учебу в ВУЗе с работой на постоянной основе':
		'Yes, I combine university studies with permanent employment',
	'Да, учусь в ВУЗе и имею подработки время от времени':
		'Yes, I study at university and take occasional side jobs',

	/* ---------- Q35 ---------- */
	'К какой из нижеперечисленных групп по уровню дохода Вы бы могли отнести свою семью?':
		'Which of the following income groups could you attribute your family to?',
	'Не хватает денег даже на еду': 'Not enough money even for food',
	'Хватает на еду, но не хватает на покупку одежды и обуви':
		'Enough for food, but not enough to buy clothes and shoes',
	'Хватает на одежду и обувь, но не хватает на покупку мелкой бытовой техники':
		'Enough for clothes and shoes, but not enough to buy small household appliances',
	'Хватает денег на различные мелкие покупки, но покупка дорогих вещей (смартфона, ноутбука, стиральной машины, холодильника) требует кредита':
		'Enough money for various small purchases, but buying expensive items (a smartphone, laptop, washing machine, refrigerator) requires a loan',
	'Хватает денег на все, но на покупку квартиры, машины, дачи необходимо накапливать денежные средства':
		'Enough money for everything, but buying an apartment, car or country house requires saving up',
	'Можем позволить себе все необходимое': 'We can afford everything we need',

	/* ---------- Q36 / Q37 ---------- */
	'Каково Ваше семейное положение?': 'What is your marital status?',
	'Состою в отношениях/браке': 'In a relationship/marriage',
	'Не состою в отношениях/браке': 'Not in a relationship/marriage',
	'Есть ли у Вас дети?': 'Do you have children?',

	/* ---------- Q38 ---------- */
	'Вообразите, пожалуйста, лестницу, ступеньки которой пронумерованы от 1 внизу до 10 наверху. Самая верхняя ступенька лестницы представляет наилучшую возможную для Вас жизнь, а самая нижняя – наихудшую возможную для Вас жизнь. На какой ступени этой лестницы Вы находитесь в настоящий момент?':
		'Please imagine a ladder with steps numbered from 1 at the bottom to 10 at the top. The top step represents the best possible life for you, and the bottom step — the worst possible life for you. On which step of this ladder are you at the moment?',
	'Не хочу отвечать': 'I prefer not to answer'
};

/** EN-перевод интро (машиный, с дисклеймером первой строкой). */
const EN_INTRO = `Good day!
The research team of the Institute of Biology and Biomedicine of the Lobachevsky State University of Nizhny Novgorod invites you to take part in a survey devoted to students' interaction with artificial intelligence.
This survey is anonymous. The names of study participants, and everything they mark or write, will not be disclosed publicly and will not be passed on to other people. The questionnaire you fill in will be analyzed only as part of the general data set, and all results will be presented in aggregated form.
The survey will take you about 10–15 minutes. We would be grateful if you answer the questions of our questionnaire as fully as possible. Your opinion is very valuable to us, and the survey results may prove useful for Russian fundamental science.`;

/**
 * Display-only перевод строки анкеты: в ru-локали и при пропуске в словаре
 * возвращает оригинал. Ответы в БД всегда RU — перевод не затрагивает wire.
 */
export function aiSurveyLabel(text: string): string {
	if (getLocale() !== 'en') return text;
	return AI_SURVEY_EN_LABELS[text] ?? text;
}

/** Локализованное интро анкеты: EN-версия начинается с дисклеймера машинного перевода. */
export function aiSurveyIntro(intro: string = AI_SURVEY_INTRO): string {
	if (getLocale() !== 'en') return intro;
	return `${AI_MACHINE_TRANSLATION_DISCLAIMER}\n\n${EN_INTRO}`;
}
