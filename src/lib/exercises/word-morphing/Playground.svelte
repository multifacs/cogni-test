<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import IntervalWorker from '$lib/workers/interval_worker.ts?worker';
	import { shuffle } from '$lib/utils';
	import { isSubscribed } from '$lib/utils/push';
	import { pushService } from '$lib/pushService';
	import { activeAdjectives, activeNouns } from './logic/data';
	import localforage from 'localforage';
	import type { Color, Shape, WordMorphingSession, WordMorphingSummaryRow } from './types';

	import { v7 as uuid } from 'uuid';
	import Recall from './components/Recall.svelte';
	import ReplaceNoun from './components/ReplaceNoun.svelte';
	import ReplaceAdj from './components/ReplaceAdj.svelte';
	import CategorySelect from './components/CategorySelect.svelte';
	import TimeSelect from './components/TimeSelect.svelte';
	import Initial from './components/Initial.svelte';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';

	// Добавляем выбор категории
	let category: 'words' | 'shapes' = $state('words');

	// Добавляем выбор времени
	type TimeOption = {
		name: string;
		seconds: number;
	};

	const timeOptions: TimeOption[] = [
		{ name: 'Быстрый (30 сек)', seconds: 30 },
		{ name: 'Средний (10 мин)', seconds: 600 },
		{ name: 'Долгий (1 час)', seconds: 3600 },
		{ name: 'Пользовательский', seconds: 0 } // Особый случай
	];

	let subscribed = $state(false);
	let showModal = $state(false);

	// Веб воркер для отслеживания интервала
	// Нужно, для корректной работы таймера, когда страница не в фокусе
	let intervalWorker = new IntervalWorker();
	intervalWorker.onmessage = (e) => {
		console.log('Interval worker message:', e.data);
		if (e.data === 'tick') {
			currentTime = Date.now();
			if (timerEndsAt && currentTime > timerEndsAt) {
				intervalWorker.postMessage('stop');
				intervalWorker.terminate();
				openRecall();
				timerEndsAt = null;
				showLocalNotification();
			}
		}
	};

	let {
		gameEnd,
		sendResults,
		onWaitingChange,
		allowLeaveDuringWait = false
	}: {
		gameEnd: () => void;
		sendResults: (results: WordMorphingSummaryRow[]) => void;
		onWaitingChange?: (waiting: boolean) => void;
		allowLeaveDuringWait?: boolean;
	} = $props();

	let selectedTimeOption: TimeOption = $state(timeOptions[0]);
	let customTimeInSeconds = $state(60); // По умолчанию 1 минута
	let customTimeInput = $state('1'); // Для ввода в минутах

	// Данные для слов
	let originalAdjective = $state('');
	let originalNoun = $state('');
	let currentAdj = $state('');
	let currentNoun = $state('');
	let adjectiveChoices = $state(['громкий', 'сетчатый', 'яркий', 'скучный']);
	let nounChoices = $state(['подвал', 'эклер', 'телефон', 'рука']);

	const shapes: Shape[] = [
		{
			name: 'круг',
			render: (color) => `<circle cx="50" cy="50" r="40" fill="${color}" />`
		},
		{
			name: 'квадрат',
			render: (color) => `<rect x="10" y="10" width="80" height="80" fill="${color}" />`
		},
		{
			name: 'треугольник',
			render: (color) => `<polygon points="50,10 10,90 90,90" fill="${color}" />`
		},
		{
			name: 'ромб',
			render: (color) => `<polygon points="50,10 90,50 50,90 10,50" fill="${color}" />`
		},
		{
			name: 'овал',
			render: (color) => `<ellipse cx="50" cy="50" rx="45" ry="30" fill="${color}" />`
		},
		{
			name: 'прямоугольник',
			render: (color) => `<rect x="10" y="25" width="80" height="50" fill="${color}" />`
		}
	];

	const colors: Color[] = [
		{ name: 'красный', value: '#FF0000' },
		{ name: 'синий', value: '#0000FF' },
		{ name: 'зеленый', value: '#00AA00' },
		{ name: 'желтый', value: '#FFCC00' },
		{ name: 'оранжевый', value: '#FFA500' },
		{ name: 'фиолетовый', value: '#800080' }
	];

	let originalShape: Shape = $state(shapes[0]);
	let originalColor: Color = $state(colors[0]);
	let currentShape: Shape = $state(shapes[0]);
	let currentColor: Color = $state(colors[0]);
	let shapeChoices: Shape[] = $state(shapes.slice(0, 4));
	let colorChoices: Color[] = $state(colors.slice(0, 4));

	let phase:
		| 'category-select'
		| 'time-select'
		| 'initial'
		| 'replace-adj'
		| 'replace-noun'
		| 'wait'
		| 'recall'
		| 'finished' = $state('category-select');

	let recalledCombos: string[] = $state([]);
	let input1 = $state('');
	let input2 = $state('');
	let input3 = $state('');

	// let countdown = $state(30);
	let timerEndsAt = $state<number | null>(null);
	let createdAtMs = $state(0);
	let recallOpenedAt = $state(0);
	let selectedDelaySeconds = $state(0);
	let recallDeadline = $state(0);
	let finishing = false;
	let waitingPersisted = $state(false);

	function setWaitingPersisted(waiting: boolean) {
		waitingPersisted = waiting;
		onWaitingChange?.(waiting);
	}
	function openRecall(savedOpenedAt?: number) {
		if (phase === 'recall' || phase === 'finished') return;
		recallOpenedAt = savedOpenedAt ?? Date.now();
		recallDeadline = recallOpenedAt + 120000;
		setWaitingPersisted(false);
		phase = 'recall';
		if (savedOpenedAt === undefined && timerEndsAt !== null) {
			void localforage
				.setItem('wordMorphingSession', {
					timerEndsAt,
					expectedCombos: [...expectedCombos],
					category,
					createdAtMs,
					selectedDelaySeconds,
					recallOpenedAt
				} satisfies WordMorphingSession)
				.catch(console.error);
		}
	}
	onMount(() => {
		const timer = setInterval(() => {
			currentTime = Date.now();
			if (phase === 'recall' && currentTime >= recallDeadline) void finishRecall();
		}, 100);
		return () => clearInterval(timer);
	});
	let currentTime = $state(Date.now());

	const isOnline = $state(navigator.onLine);

	// Функция для обработки изменения кастомного времени
	function handleCustomTimeChange() {
		const minutes = parseFloat(customTimeInput);
		if (!isNaN(minutes) && minutes > 0) {
			customTimeInSeconds = Math.round(minutes * 60);
		}
	}

	// Функция для отправки локального уведомления
	async function showLocalNotification() {
		if ('Notification' in window && !isOnline) {
			// Запрашиваем разрешение, если еще не получено
			if (Notification.permission === 'default') {
				await Notification.requestPermission();
			}

			// Показываем уведомление, если разрешено
			if (Notification.permission === 'granted') {
				new Notification('Время вышло!', {
					body: 'Пора вспомнить сочетания.',
					icon: '/icon.png',
					tag: `word-morphing-timer-${uuid()}` // Тег для замены предыдущих уведомлений
				});
			}
		}
	}

	async function subscribe() {
		if (!pushService) {
			console.error('Push service not initialized');
			return;
		}

		try {
			await pushService.subscribe();
			subscribed = true;
			showModal = false;
			console.log('Subscribed successfully');
		} catch (error) {
			console.error('Failed to subscribe:', error);
		}
	}

	function selectCategory(selected: 'words' | 'shapes') {
		category = selected;
		phase = 'time-select';
	}

	async function selectTime(timeOption: TimeOption) {
		selectedTimeOption = timeOption;
		if (timeOption.name !== 'Пользовательский') {
			prepareData();
			phase = 'initial';
		}
	}

	function confirmCustomTime() {
		handleCustomTimeChange();
		prepareData();
		phase = 'initial';
	}

	function prepareData() {
		if (category === 'words') {
			// Перемешиваем и выбираем уникальные слова (i18n: банк — по текущей локали)
			// shuffle мутирует вход, поэтому копируем, чтобы не портить общий банк
			const adjectives = [...activeAdjectives()];
			const nouns = [...activeNouns()];
			shuffle(adjectives);
			shuffle(nouns);

			originalAdjective = adjectives[0];
			currentAdj = originalAdjective;
			adjectiveChoices = adjectives.slice(1, 6);

			originalNoun = nouns[0];
			currentNoun = originalNoun;
			nounChoices = nouns.slice(1, 6);
		} else {
			// Перемешиваем и выбираем уникальные фигуры и цвета
			const shuffledShapes = [...shapes];
			const shuffledColors = [...colors];
			shuffle(shuffledShapes);
			shuffle(shuffledColors);

			originalShape = shuffledShapes[0];
			currentShape = originalShape;
			shapeChoices = shuffledShapes.slice(1, 6);

			originalColor = shuffledColors[0];
			currentColor = originalColor;
			colorChoices = shuffledColors.slice(1, 6);
		}
	}
	const waitDuration = $derived(
		selectedTimeOption.name === 'Пользовательский'
			? customTimeInSeconds
			: selectedTimeOption.seconds
	);
	async function nextPhase() {
		if (phase === 'initial') phase = 'replace-adj';
		else if (phase === 'replace-adj') phase = 'replace-noun';
		else if (phase === 'replace-noun') {
			phase = 'wait';
			// Устанавливаем время на основе выбранной опции
			const waitTime = waitDuration;

			setExpectedCombos();

			// Calculate timer end time (Unix timestamp in milliseconds)
			const now = Date.now();
			createdAtMs = now;
			selectedDelaySeconds = waitTime;
			timerEndsAt = now + waitTime * 1000;
			currentTime = now;

			// Save session to localforage
			// Create a plain object with a copy of the array to avoid DataCloneError
			const session: WordMorphingSession = {
				timerEndsAt,
				expectedCombos: [...expectedCombos], // Create a plain array copy
				category,
				createdAtMs,
				selectedDelaySeconds
			};
			await localforage.setItem('wordMorphingSession', session);
			setWaitingPersisted(true);

			// Schedule notifications: web push if online and subscribed, local as fallback

			if (isOnline && subscribed) {
				// Schedule web push notification
				try {
					// Get current subscription to send endpoint
					const subscription = await pushService.getSubscription();
					if (subscription) {
						await fetch('/api/push/schedule', {
							method: 'POST',
							headers: {
								'Content-Type': 'application/json'
							},
							body: JSON.stringify({
								endpoint: subscription.endpoint,
								payload: {
									id: `word-morphing-${uuid()}`,
									title: 'Время вышло!',
									body: 'Пора вспомнить сочетания.'
								},
								scheduledFor: timerEndsAt
							})
						});
					}
				} catch (error) {
					console.error('Failed to schedule web push notification:', error);
					// Fall back to local notification
					// Local notification will be shown when timer expires
				}
			}

			// Always set up local notification as fallback (works offline)
			// This will be triggered when timer expires in showLocalNotification()

			intervalWorker.postMessage('start');
		}
	}

	function setAdjective(value: string | Shape) {
		if (category === 'words') {
			currentAdj = value as string;
		} else {
			currentShape = value as Shape;
		}
		nextPhase();
	}

	function setNoun(value: string | Color) {
		if (category === 'words') {
			currentNoun = value as string;
		} else {
			currentColor = value as Color;
		}
		nextPhase();
	}

	let expectedCombos: string[] = $state([]);

	function setExpectedCombos() {
		if (category === 'words') {
			expectedCombos = [
				`${originalAdjective} ${originalNoun}`,
				`${currentAdj} ${originalNoun}`,
				`${currentAdj} ${currentNoun}`
			];
		} else {
			expectedCombos = [
				`${originalShape.name} ${originalColor.name}`,
				`${currentShape.name} ${originalColor.name}`,
				`${currentShape.name} ${currentColor.name}`
			];
		}
	}

	function setRecalledCombos() {
		recalledCombos = [input1.trim(), input2.trim(), input3.trim()];
	}

	async function finishRecall() {
		if (finishing || phase !== 'recall') return;
		finishing = true;
		setRecalledCombos();

		const originalCombo = expectedCombos[0];

		const detailRows: WordMorphingSummaryRow[] = expectedCombos.map((expected, i) => {
			const recalled = recalledCombos[i] || '';
			const isCorrect =
				recalled.toLocaleLowerCase().replace('ё', 'е') ===
				expected.toLocaleLowerCase().replace('ё', 'е');
			return {
				category,
				comboIndex: i + 1,
				expectedCombo: expected,
				recalledCombo: recalled || null,
				isCorrect,
				originalCombo,
				durationSeconds: selectedDelaySeconds,
				createdAtMs,
				recallOpenedAt,
				recallDurationMs: Math.min(120000, Date.now() - recallOpenedAt),
				timedOut: Date.now() >= recallDeadline
			};
		});

		phase = 'finished';
		sendResults(detailRows);
		gameEnd();

		try {
			await localforage.removeItem('wordMorphingSession');
			timerEndsAt = null;
		} catch (error) {
			console.error('Error clearing session:', error);
		}
	}

	function setOriginalShapeAndColor(shapeName: string, colorName: string) {
		const foundShape = shapes.find((s) => s.name === shapeName);
		const foundColor = colors.find((c) => c.name === colorName);

		if (foundShape) {
			originalShape = foundShape;
		}
		if (foundColor) {
			originalColor = foundColor;
		}
	}

	function setCurrentShapeAndColor(shapeName: string, colorName: string) {
		const foundShape = shapes.find((s) => s.name === shapeName);
		const foundColor = colors.find((c) => c.name === colorName);

		if (foundShape) {
			currentShape = foundShape;
		}
		if (foundColor) {
			currentColor = foundColor;
		}
	}

	async function getSession() {
		try {
			const session: WordMorphingSession | null =
				await localforage.getItem('wordMorphingSession');

			if (session) {
				timerEndsAt = session.timerEndsAt;
				currentTime = Date.now();
				createdAtMs = session.createdAtMs ?? session.timerEndsAt - 30000;
				selectedDelaySeconds = session.selectedDelaySeconds ?? 30;
				customTimeInSeconds = selectedDelaySeconds;
				selectedTimeOption = timeOptions[3];
				expectedCombos = session.expectedCombos;
				category = session.category;

				if (category === 'shapes') {
					const [origShapeName, origColorName] = expectedCombos[0].split(' ');
					const [currentShapeName, currentColorName] = expectedCombos[2].split(' ');
					setOriginalShapeAndColor(origShapeName, origColorName);
					setCurrentShapeAndColor(currentShapeName, currentColorName);
				}

				// Check if timer has already expired
				if (currentTime > timerEndsAt || session.recallOpenedAt !== undefined) {
					openRecall(session.recallOpenedAt);
					timerEndsAt = null;
					// Clear expired session

					return;
				}

				phase = 'wait';
				setWaitingPersisted(true);
				intervalWorker.postMessage('start');
			}
		} catch (error) {
			console.error('Error loading session from localforage:', error);
		}
	}

	onMount(() => {
		void getSession();
		void isSubscribed().then((value) => {
			subscribed = value;
			showModal = !value && phase === 'category-select';
		});
	});

	onDestroy(() => {
		intervalWorker.postMessage('stop');
		intervalWorker.terminate();
	});
</script>

{#if showModal}
	<Modal bind:showModal>
		{#snippet header()}
			<h2 class="text-[var(--main-text-color) text-center text-2xl">
				Подпишитесь на пуш-уведомления
			</h2>
		{/snippet}
		<div class="flex flex-col gap-4">
			<p>
				Для корректной работы некоторых функций требуется подписка на уведомления. Например,
				мы сможем отправлять вам напоминания о прохождении тестов.
			</p>
			<p>Для подписки достаточно нажать зелёную кнопочку.</p>
			<p>
				Вы сможете подписаться или отписаться от push-уведомлений в любое время на странице
				профиля.
			</p>
			<Button color="green" onclick={subscribe}>Подписаться</Button>
			<Button color="red" onclick={() => (showModal = false)}>Нет, спасибо</Button>
		</div>
	</Modal>
{/if}

<div class="flex w-3/4 flex-col items-center gap-6">
	{#if phase === 'category-select'}
		<h1 class="text-center text-xl font-semibold">Сочетания</h1>
		<CategorySelect {selectCategory} />
	{:else if phase === 'time-select'}
		<TimeSelect
			{timeOptions}
			{selectedTimeOption}
			{selectTime}
			bind:customTimeInput
			{handleCustomTimeChange}
			{customTimeInSeconds}
			{confirmCustomTime}
		/>
	{:else if phase === 'initial'}
		<Initial
			{category}
			{originalAdjective}
			{originalNoun}
			{originalShape}
			{originalColor}
			{nextPhase}
		/>
	{:else if phase === 'replace-adj'}
		<ReplaceAdj {category} {adjectiveChoices} {shapeChoices} {originalColor} {setAdjective} />
	{:else if phase === 'replace-noun'}
		<ReplaceNoun {category} {nounChoices} {colorChoices} {currentShape} {setNoun} />
	{:else if phase === 'wait'}
		<ProgressBar
			min={0}
			max={waitDuration}
			remainingSeconds={((timerEndsAt ?? currentTime) - currentTime) / 1000}
			progress={Math.min(
				waitDuration,
				Math.max(0, waitDuration - ((timerEndsAt ?? 0) - currentTime) / 1000)
			)}
		/>
		{#if waitingPersisted && allowLeaveDuringWait}
			<p class="text-center text-sm">Отсчёт продолжится, если вы уйдёте с этой страницы.</p>
			<Button color="secondary" goto="/exercises">Вернуться в тренажёр</Button>
		{/if}
	{:else if phase === 'recall'}
		<p>
			Задержка: {selectedDelaySeconds} с · Фактическая задержка: {Math.round(
				(recallOpenedAt - createdAtMs) / 1000
			)} с
		</p>
		<ProgressBar
			min={0}
			max={120000}
			progress={Math.max(0, recallDeadline - currentTime)}
			remainingSeconds={(recallDeadline - currentTime) / 1000}
		/>
		<Recall {category} bind:input1 bind:input2 bind:input3 onFinishRecall={finishRecall} />
	{/if}
</div>
