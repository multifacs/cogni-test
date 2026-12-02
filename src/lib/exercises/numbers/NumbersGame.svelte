<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { NumbersTrialRow, LevelReview } from './types';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';

	type Phase = 'intro' | 'memorize' | 'input' | 'review' | 'finished';
	type LevelConfig = { level: number; count: number; mode: 'single' | 'mixed' };

	let {
		gameEnd,
		sendResults
	}: {
		gameEnd: () => void;
		sendResults: (results: NumbersTrialRow[]) => void;
	} = $props();

	const studySeconds = 10;
	const levelConfigs: LevelConfig[] = Array.from({ length: 8 }, (_, index) => ({
		level: index + 1,
		count: index + 3,
		mode: index < 4 ? 'single' : 'mixed'
	}));

	let phase = $state<Phase>('intro');
	let currentLevelIndex = $state(0);
	let currentSequence = $state<number[]>([]);
	let recallInput = $state('');
	let countdown = $state(studySeconds);
	let validationMessage = $state('');
	let acceptedReviews = $state<LevelReview[]>([]);
	let currentReview = $state<LevelReview | null>(null);

	let countdownInterval: ReturnType<typeof setInterval> | null = null;
	let revealTimeout: ReturnType<typeof setTimeout> | null = null;
	let inputStartedAt = 0;

	const currentLevelNumber = () => currentLevelIndex + 1;
	const isLastLevel = () => currentLevelIndex === levelConfigs.length - 1;

	const randomInt = (min: number, max: number) =>
		Math.floor(Math.random() * (max - min + 1)) + min;

	const clearTimers = () => {
		if (countdownInterval) {
			clearInterval(countdownInterval);
			countdownInterval = null;
		}
		if (revealTimeout) {
			clearTimeout(revealTimeout);
			revealTimeout = null;
		}
	};

	const createSequence = (config: LevelConfig) => {
		const sequence = Array.from({ length: config.count }, () =>
			config.mode === 'single' ? randomInt(1, 9) : randomInt(1, 99)
		);
		if (config.mode === 'mixed') {
			if (!sequence.some((v) => v < 10))
				sequence[randomInt(0, sequence.length - 1)] = randomInt(1, 9);
			if (!sequence.some((v) => v >= 10))
				sequence[randomInt(0, sequence.length - 1)] = randomInt(10, 99);
		}
		return sequence;
	};

	const resetInput = () => {
		recallInput = '';
	};

	const startLevel = (levelIndex: number) => {
		clearTimers();
		currentLevelIndex = levelIndex;
		currentSequence = createSequence(levelConfigs[levelIndex]);
		resetInput();
		countdown = studySeconds;
		validationMessage = '';
		currentReview = null;
		phase = 'memorize';
		inputStartedAt = 0;

		countdownInterval = setInterval(() => {
			countdown = Math.max(countdown - 1, 0);
		}, 1000);
		revealTimeout = setTimeout(() => {
			clearTimers();
			phase = 'input';
			inputStartedAt = Date.now();
		}, studySeconds * 1000);
	};

	const startTest = () => {
		acceptedReviews = [];
		startLevel(0);
	};

	const repeatLevel = () => {
		startLevel(currentLevelIndex);
	};

	const updateInput = (value: string) => {
		recallInput = value.replace(/[^\d\s,;-]/g, '');
		validationMessage = '';
	};

	const submitLevel = () => {
		if (recallInput.trim() === '') {
			validationMessage = m.num_err_enter_all();
			return;
		}
		const parts = recallInput
			.trim()
			.split(/[\s,;]+/)
			.filter(Boolean);
		const submitted = parts.map((v) => Number(v));
		if (submitted.length !== currentSequence.length) {
			validationMessage = m.num_err_count({ count: String(currentSequence.length) });
			return;
		}
		if (submitted.some((v) => !Number.isInteger(v) || v < 1 || v > 99)) {
			validationMessage = m.num_err_integers();
			return;
		}
		const reactionTimeMs = inputStartedAt > 0 ? Date.now() - inputStartedAt : 0;
		currentReview = {
			level: currentLevelNumber(),
			sequence: [...currentSequence],
			submitted,
			isCorrect: submitted.every((v, i) => v === currentSequence[i]),
			reactionTimeMs
		};
		phase = 'review';
	};

	const continueAfterReview = () => {
		if (!currentReview) return;
		acceptedReviews = [...acceptedReviews, currentReview];
		if (isLastLevel()) {
			clearTimers();
			const trialRows: NumbersTrialRow[] = acceptedReviews.map((r, i) => ({
				levelIndex: i + 1,
				level: r.level,
				digitCount: levelConfigs[r.level - 1].count,
				mode: levelConfigs[r.level - 1].mode,
				sequence: JSON.stringify(r.sequence),
				submitted: JSON.stringify(r.submitted),
				isCorrect: r.isCorrect,
				reactionTimeMs: r.reactionTimeMs
			}));
			sendResults(trialRows);
			gameEnd();
			return;
		}
		startLevel(currentLevelIndex + 1);
	};

	onDestroy(() => {
		clearTimers();
	});
</script>

{#if phase === 'intro'}
	<div class="flex flex-col items-center justify-center gap-4">
		<p class="text-justify text-lg">
			{m.num_intro_text()}
		</p>
		<div class="rounded-2xl bg-white/5 px-6 py-5">
			<h2 class="mb-3 text-center text-base font-semibold">{m.num_instruction_title()}</h2>
			<ol class="flex list-disc flex-col gap-1.5 pl-5">
				<li class="text-base leading-normal">
					{m.num_intro_1()}
				</li>
				<li class="text-base leading-normal">{m.num_intro_2()}</li>
				<li class="text-base leading-normal">{m.num_intro_3()}</li>
				<li class="text-base leading-normal">
					{m.num_intro_4()}
				</li>
			</ol>
		</div>
		<Button color="green" onclick={startTest}>{m.num_start_test()}</Button>
	</div>
{:else}
	<div class="flex flex-col items-center justify-center gap-4">
		<section class="flex w-full flex-col gap-6 rounded-3xl p-8 backdrop-blur-sm">
			<h1 class="text-center text-3xl font-bold">
				{m.trial_level({ level: String(currentLevelNumber()) })}
			</h1>

			{#key `${phase}-${currentLevelIndex}`}
				{#if phase === 'memorize'}
					<div
						class="flex flex-col items-center justify-center gap-4 rounded-2xl bg-white/5 p-6"
					>
						<div class="flex w-full flex-col items-center justify-between gap-3">
							<h2 class="text-center text-xl font-semibold">
								{m.num_memorize_numbers()}
							</h2>
							<div
								class="min-w-15 rounded-full bg-white px-3.5 py-1 text-center text-sm font-bold whitespace-nowrap text-[#0c1452]"
							>
								{countdown}
								{m.num_seconds()}
							</div>
						</div>

						<ProgressBar
							min={0}
							max={studySeconds}
							progress={studySeconds - countdown}
							remainingSeconds={countdown}
						/>
						<p class="text-sm leading-normal">
							{m.num_memorize_hint()}
						</p>
						<div class="flex flex-wrap gap-3" aria-label={m.num_sequence_aria()}>
							{#each currentSequence as value, index (index)}
								<div
									class="min-w-13 rounded-xl bg-white px-4 py-3 text-center text-2xl font-bold text-[#0c1452]"
								>
									{value}
								</div>
							{/each}
						</div>
					</div>
				{:else if phase === 'input'}
					<div class="flex flex-col gap-4 rounded-2xl p-6">
						<div class="flex flex-col items-center justify-between gap-3">
							<h2 class="text-center text-xl font-semibold">
								{m.num_input_title()}
							</h2>
							<div
								class="min-w-15 rounded-full px-3.5 py-1 text-center text-sm font-normal whitespace-nowrap"
							>
								{m.num_no_limit()}
							</div>
						</div>
						<p class="text-sm leading-normal">
							{m.num_input_hint()}
						</p>
						<div class="flex flex-col gap-3">
							<label class="flex flex-col gap-2" for="sequence-input">
								<span class="text-sm"
									>{m.num_sequence_of({
										count: String(currentSequence.length)
									})}</span
								>
								<input
									id="sequence-input"
									type="text"
									inputmode="text"
									placeholder={m.num_input_placeholder()}
									value={recallInput}
									oninput={(e) =>
										updateInput((e.currentTarget as HTMLInputElement).value)}
									class="rounded-xl border border-white/20 bg-white p-3 px-4 text-base transition-colors duration-200 outline-none placeholder:text-white/30 focus:border-white/50"
								/>
							</label>
						</div>
						{#if validationMessage}<p class="text-sm text-red-300">
								{validationMessage}
							</p>{/if}
						<Button color="green" onclick={submitLevel}>{m.num_check_level()}</Button>
					</div>
				{/if}
			{/key}
		</section>

		{#if phase === 'review' && currentReview}
			<div
				class="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm"
				role="presentation"
			>
				<div
					class="flex w-full max-w-xl flex-col items-center justify-center gap-5 rounded-3xl border border-white/10 bg-white p-8 shadow-2xl"
					role="dialog"
					aria-modal="true"
				>
					<h2 class="text-center text-2xl font-bold">
						{m.trial_level({ level: String(currentReview.level) })}
					</h2>
					<p
						class="text-sm {currentReview.isCorrect
							? 'text-green-200'
							: 'text-red-300'}"
					>
						{currentReview.isCorrect ? m.num_review_correct() : m.num_review_wrong()}
					</p>
					<div class="grid grid-cols-2 gap-5">
						<div class="flex flex-col items-center justify-center">
							<h3
								class="mb-2.5 text-center text-sm font-medium tracking-widest uppercase"
							>
								{m.num_source_numbers()}
							</h3>
							<div class="flex flex-wrap gap-2">
								{#each currentReview.sequence as value, idx (idx)}
									<div
										class="rounded-lg bg-white/10 px-3.5 py-2 text-lg font-semibold"
									>
										{value}
									</div>
								{/each}
							</div>
						</div>
						<div class="flex flex-col items-center justify-center">
							<h3
								class="mb-2.5 text-center text-sm font-medium tracking-widest uppercase"
							>
								{m.num_your_input()}
							</h3>
							<div class="flex flex-wrap gap-2">
								{#each currentReview.submitted as value, idx (idx)}
									<div
										class="rounded-lg px-3.5 py-2 text-lg font-semibold {value ===
										currentReview.sequence[idx]
											? 'bg-green-500/35 '
											: 'bg-red-500/30 '}"
									>
										{value}
									</div>
								{/each}
							</div>
						</div>
					</div>
					<div class="flex gap-3">
						<Button color="red" onclick={repeatLevel}>{m.action_retry()}</Button>
						<Button color="green" onclick={continueAfterReview}>
							{isLastLevel() ? m.num_finish() : m.action_continue()}
						</Button>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}
