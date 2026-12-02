<script lang="ts">
	import {
		calendarNumber,
		butterflyCount,
		cousinJacketColor,
		breakfastHadSpoon,
		fatherSceneHadClouds
	} from './answers';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PicturesTrialRow } from './types';
	import * as m from '$lib/paraglide/messages.js';

	type Option = { value: string; label: string; correct?: boolean };
	type Question = {
		id: number;
		kind: 'binary' | 'choice' | 'observe';
		prompt: string;
		helper: string;
		image?: string;
		imageAlt?: string;
		options?: Option[];
		scored: boolean;
		buttonLabel?: string;
	};

	let {
		gameEnd,
		sendResults
	}: {
		gameEnd: () => void;
		sendResults: (results: PicturesTrialRow[]) => void;
	} = $props();

	const binaryOptions: Option[] = $derived([
		{ value: 'yes', label: m.qtype_yes() },
		{ value: 'no', label: m.qtype_no() }
	]);

	const questions: Question[] = $derived([
		{
			id: 1,
			kind: 'binary',
			prompt: m.pic_q1_prompt(),
			helper: m.pic_q1_helper(),
			image: '/exercises/pictures/calendar.jpeg',
			imageAlt: m.pic_q1_alt(),
			options: binaryOptions,
			scored: false
		},
		{
			id: 2,
			kind: 'observe',
			prompt: m.pic_q2_prompt(),
			helper: m.pic_q2_helper(),
			image: '/exercises/pictures/butterfly.jpg',
			imageAlt: m.pic_q2_alt(),
			scored: false,
			buttonLabel: m.pic_q2_button()
		},
		{
			id: 3,
			kind: 'choice',
			prompt: m.pic_q3_prompt(),
			helper: m.pic_q3_helper(),
			options: [
				{ value: '6', label: '6' },
				{ value: '4', label: '4', correct: calendarNumber === 4 },
				{ value: '3', label: '3' }
			],
			scored: true
		},
		{
			id: 4,
			kind: 'binary',
			prompt: m.pic_q4_prompt(),
			helper: '',
			image: '/exercises/pictures/breakfast.jpg',
			imageAlt: m.pic_q4_alt(),
			options: binaryOptions,
			scored: false
		},
		{
			id: 5,
			kind: 'binary',
			prompt: m.pic_q5_prompt(),
			helper: '',
			image: '/exercises/pictures/Women_jacket.png',
			imageAlt: m.pic_q5_alt(),
			options: binaryOptions,
			scored: false
		},
		{
			id: 6,
			kind: 'choice',
			prompt: m.pic_q6_prompt(),
			helper: m.pic_q6_helper(),
			options: [
				{ value: 'yes', label: m.qtype_yes(), correct: breakfastHadSpoon },
				{ value: 'no', label: m.qtype_no(), correct: !breakfastHadSpoon }
			],
			scored: true
		},
		{
			id: 7,
			kind: 'binary',
			prompt: m.pic_q7_prompt(),
			helper: '',
			image: '/exercises/pictures/father_and_clouds.jpg',
			imageAlt: m.pic_q7_alt(),
			options: binaryOptions,
			scored: false
		},
		{
			id: 8,
			kind: 'choice',
			prompt: m.pic_q8_prompt(),
			helper: m.pic_q8_helper(),
			options: [
				{
					value: 'brown',
					label: m.pic_option_brown(),
					correct: cousinJacketColor == 'brown'
				},
				{ value: 'yellow', label: m.pic_option_yellow() },
				{ value: 'red', label: m.pic_option_red() }
			],
			scored: true
		},
		{
			id: 9,
			kind: 'choice',
			prompt: m.pic_q9_prompt(),
			helper: m.pic_q9_helper(),
			options: [
				{ value: 'yes', label: m.qtype_yes(), correct: fatherSceneHadClouds },
				{ value: 'no', label: m.qtype_no(), correct: !fatherSceneHadClouds }
			],
			scored: true
		},
		{
			id: 10,
			kind: 'choice',
			prompt: m.pic_q10_prompt(),
			helper: m.pic_q10_helper(),
			options: [
				{ value: '4', label: '4' },
				{ value: '3', label: '3', correct: butterflyCount === 3 },
				{ value: '8', label: '8' }
			],
			scored: true
		}
	]);

	let currentIndex = $state(0);
	let answers = $state<Record<number, string>>({});
	let finished = $state(false);
	let questionShownAt = $state(Date.now());
	let answerTimings = $state<Record<number, number>>({});

	const currentQuestion = () => questions[currentIndex];

	const optionForValue = (question: Question, value: string) =>
		question.options?.find((o) => o.value === value);

	const answerQuestion = (value: string) => {
		const question = currentQuestion();
		const reactionTimeMs = Date.now() - questionShownAt;
		answers = { ...answers, [question.id]: value };
		answerTimings = { ...answerTimings, [question.id]: reactionTimeMs };
		if (currentIndex < questions.length - 1) {
			currentIndex++;
			questionShownAt = Date.now();
		} else {
			finished = true;
			const trialRows: PicturesTrialRow[] = questions.map((q, i) => {
				const selectedValue = answers[q.id];
				const option = selectedValue ? optionForValue(q, selectedValue) : undefined;
				return {
					questionIndex: i + 1,
					questionId: String(q.id),
					questionKind: q.kind,
					scored: q.scored,
					answer: selectedValue ?? null,
					isCorrect: q.scored ? Boolean(option?.correct) : null,
					reactionTimeMs: answerTimings[q.id] ?? 0
				};
			});
			sendResults(trialRows);
			gameEnd();
		}
	};

	const advanceObservation = () => {
		const question = currentQuestion();
		const reactionTimeMs = Date.now() - questionShownAt;
		answers = { ...answers, [question.id]: 'seen' };
		answerTimings = { ...answerTimings, [question.id]: reactionTimeMs };
		if (currentIndex < questions.length - 1) {
			currentIndex++;
			questionShownAt = Date.now();
		} else {
			finished = true;
			const trialRows: PicturesTrialRow[] = questions.map((q, i) => {
				const selectedValue = answers[q.id];
				const option = selectedValue ? optionForValue(q, selectedValue) : undefined;
				return {
					questionIndex: i + 1,
					questionId: String(q.id),
					questionKind: q.kind,
					scored: q.scored,
					answer: selectedValue ?? null,
					isCorrect: q.scored ? Boolean(option?.correct) : null,
					reactionTimeMs: answerTimings[q.id] ?? 0
				};
			});
			sendResults(trialRows);
			gameEnd();
		}
	};
</script>

{#if !finished}
	<div class="progress-block mb-4 flex flex-col gap-2">
		<div class="progress-copy text-[0.9rem]">
			<span
				>{m.pic_question_of({
					current: String(currentIndex + 1),
					total: String(questions.length)
				})}</span
			>
		</div>
		<div class="progress-track h-1.5 overflow-hidden rounded-full bg-white" aria-hidden="true">
			<div
				class="progress-value h-full rounded-full bg-[#6fcf97] transition-[width] duration-300"
				style={`width: ${((currentIndex + 1) / questions.length) * 100}%`}
			></div>
		</div>
	</div>

	<div class="question-grid grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
		<div
			class="visual-panel relative flex max-h-[300px] min-h-[200px] items-center justify-center overflow-hidden rounded-2xl"
		>
			{#if currentQuestion().image}
				<img
					class="block h-auto max-h-[300px] w-full rounded-2xl object-cover"
					src={currentQuestion().image}
					alt={currentQuestion().imageAlt ?? ''}
				/>
			{:else}
				<div class="memory-callout w-full rounded-2xl p-6 text-center">
					<p class="mb-2 text-base">{m.pic_memory_callout_1()}</p>
					<span class="text-[0.85rem]">{m.pic_memory_callout_2()}</span>
				</div>
			{/if}
		</div>

		<div class="content-panel relative z-[1] flex flex-col gap-3">
			<p class="question-index m-0 text-[0.8rem] tracking-[0.1em] uppercase">
				{m.pic_step({ n: String(currentQuestion().id) })}
			</p>
			<h2 class="m-0 text-center text-xl leading-[1.4] font-semibold">
				{currentQuestion().prompt}
			</h2>
			<p class="question-helper m-0 text-[0.9rem]">{currentQuestion().helper}</p>

			{#if currentQuestion().kind === 'observe'}
				<Button color="green" onclick={advanceObservation}>
					{currentQuestion().buttonLabel}
				</Button>
			{:else}
				<div class="answers-grid flex flex-col gap-2.5">
					{#each currentQuestion().options ?? [] as option (option.value)}
						<Button color="blue" onclick={() => answerQuestion(option.value)}>
							{option.label}
						</Button>
					{/each}
				</div>
			{/if}
		</div>
	</div>
{/if}
