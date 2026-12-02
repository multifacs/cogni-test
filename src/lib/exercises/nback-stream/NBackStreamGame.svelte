<script lang="ts">
	import { onDestroy } from 'svelte';
	import StreamBoard from './StreamBoard.svelte';
	import type {
		Domain,
		TargetFeature,
		Stimulus,
		ClickEvent,
		NBackTrialRow,
		NBackResult
	} from './types';
	import { nextStimulus } from './logic/generator';
	import { domainLabel } from './results-adapter';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		gameEnd,
		sendResults,
		dailyDomain
	}: {
		gameEnd: () => void;
		sendResults: (results: NBackResult) => void;
		dailyDomain?: Domain;
	} = $props();

	let selectedDomain = $state<Domain>('figures');
	let selectedN = $state<1 | 2 | 3>(1);
	const domain = $derived(dailyDomain ?? selectedDomain);
	const nBack = $derived(dailyDomain ? 2 : selectedN);
	let target = $state<TargetFeature>('shape');
	const DURATION_MS = 60_000;

	let phase = $state<'config' | 'running' | 'done'>('config');
	let seq: Stimulus[] = [];
	let idx = 0;
	let current = $state<Stimulus | null>(null);
	let clicks: ClickEvent[] = [];
	let lastClickTs: number | null = null;
	let startAt = 0;
	let stimShownAt = 0;
	let remainingMs = $state(DURATION_MS);
	let tickTimer: ReturnType<typeof setInterval> | undefined;

	function pickTargetForFigures(): TargetFeature {
		return Math.random() < 0.5 ? 'shape' : 'color';
	}

	function start() {
		target =
			domain === 'figures' ? pickTargetForFigures() : domain === 'emoji' ? 'emoji' : 'number';
		seq = [nextStimulus(domain, nBack, target, [])];
		phase = 'running';
		startAt = Date.now();
		idx = 0;
		current = seq[idx];
		stimShownAt = Date.now();
		remainingMs = DURATION_MS;
		tickTimer = setInterval(() => {
			const left = Math.max(0, DURATION_MS - (Date.now() - startAt));
			remainingMs = left;
			if (left <= 0) finish();
		}, 200);
	}

	function advance() {
		if (Date.now() - startAt >= DURATION_MS) {
			finish();
			return;
		}
		seq.push(nextStimulus(domain, nBack, target, seq));
		idx += 1;
		current = seq[idx];
		stimShownAt = Date.now();
	}

	function onAnswer(ans: 'yes' | 'no') {
		if (phase !== 'running' || !current) return;
		if (current.truth === null) {
			advance();
			return;
		}

		const has = clicks.length && clicks[clicks.length - 1].stimIndex === current.idx;
		if (has) return;

		const now = Date.now();
		if (now - startAt >= DURATION_MS) {
			finish();
			return;
		}
		const truth = current.truth!;
		const isYes = ans === 'yes';
		const isCorrect = (isYes && truth) || (!isYes && !truth);
		const rtMs = now - stimShownAt;
		const interClickMs = lastClickTs == null ? now - startAt : now - lastClickTs;

		const ce: ClickEvent = {
			ts: now,
			stimIndex: current.idx,
			domain,
			nBack,
			target: target,
			answer: ans,
			truth,
			isCorrect,
			rtMs,
			interClickMs
		};
		clicks = [...clicks, ce];
		lastClickTs = now;

		advance();
	}

	function finish() {
		if (phase === 'done') return;
		clearInterval(tickTimer);
		phase = 'done';
		const totalStimuli = seq.length;
		const actualDurationMs = Math.min(DURATION_MS, Date.now() - startAt);
		const actualTarget = target;

		const trialRows: NBackTrialRow[] = clicks.map((c, i) => ({
			clickIndex: i + 1,
			stimIndex: c.stimIndex,
			answer: c.answer,
			truth: c.truth,
			isCorrect: c.isCorrect,
			rtMs: c.rtMs,
			interClickMs: c.interClickMs,
			domain,
			nBack,
			target: actualTarget,
			durationMs: actualDurationMs,
			totalStimuli
		}));

		sendResults({
			results: trialRows,
			meta: { sequence: JSON.stringify(seq), domain, n: String(nBack), target }
		});
		gameEnd();
	}

	onDestroy(() => {
		clearInterval(tickTimer);
	});
</script>

{#if phase === 'config' && dailyDomain}
	<div class="flex flex-col items-center gap-4 text-center">
		<h2 class="text-xl font-semibold">{m.exercise_title_nback_stream()}</h2>
		<p>{m.nbs_daily_hint({ label: domainLabel(dailyDomain) })}</p>
		<button class="btn" onclick={start}>{m.action_ready()}</button>
	</div>
{:else if phase === 'config'}
	<div class="flex flex-col gap-4">
		<h2 class="text-center text-xl font-semibold">{m.nbs_choose_mode()}</h2>
		<div class="grid max-w-xl grid-cols-3 gap-2">
			<button
				class="card {domain === 'figures' ? 'selected' : ''}"
				aria-pressed={domain === 'figures'}
				onclick={() => (selectedDomain = 'figures')}
			>
				<div class="mb-2 text-3xl">⬢</div>
				<div class="font-medium">{m.mat_figures()}</div>
			</button>
			<button
				class="card {domain === 'numbers' ? 'selected' : ''}"
				aria-pressed={domain === 'numbers'}
				onclick={() => (selectedDomain = 'numbers')}
			>
				<div class="mb-2 text-3xl">7</div>
				<div class="font-medium">{m.mat_numbers()}</div>
			</button>
			<button
				class="card {domain === 'emoji' ? 'selected' : ''}"
				aria-pressed={domain === 'emoji'}
				onclick={() => (selectedDomain = 'emoji')}
			>
				<div class="mb-2 text-3xl" aria-hidden="true">😀</div>
				<div class="font-medium">{m.mat_emoji()}</div>
			</button>
		</div>

		<div class="grid max-w-xl grid-cols-3 gap-2">
			<button class="card {nBack === 1 ? 'selected' : ''}" onclick={() => (selectedN = 1)}
				><div class="text-sm sm:text-lg">{m.nbs_steps_back({ n: 1 })}</div></button
			>
			<button class="card {nBack === 2 ? 'selected' : ''}" onclick={() => (selectedN = 2)}
				><div class="text-sm sm:text-lg">{m.nbs_steps_back({ n: 2 })}</div></button
			>
			<button class="card {nBack === 3 ? 'selected' : ''}" onclick={() => (selectedN = 3)}
				><div class="text-sm sm:text-lg">{m.nbs_steps_back({ n: 3 })}</div></button
			>
		</div>

		<div class="flex w-full justify-center gap-4 pt-2">
			<button class="btn" onclick={start}>{m.action_ready()}</button>
		</div>
	</div>
{:else if phase === 'running'}
	<div class="w-full max-w-sm space-y-4 px-2 text-center">
		<div class="text-center text-lg font-semibold">
			{#if domain === 'figures'}
				{target === 'shape'
					? m.nbs_question_shape({ n: nBack })
					: m.nbs_question_color({ n: nBack })}
			{:else if domain === 'emoji'}
				{m.nbs_question_emoji({ n: nBack })}
			{:else}
				{m.nbs_question_number({ n: nBack })}
			{/if}
		</div>

		<ProgressBar
			min={0}
			max={DURATION_MS}
			progress={remainingMs}
			remainingSeconds={remainingMs / 1000}
		/>
		<StreamBoard {current} />

		<div class="flex justify-center gap-4 pt-2">
			{#if current?.truth === null}
				<button class="btn primary" onclick={advance}>{m.nbs_memo_next()}</button>
			{:else}
				<button class="ans yes" onclick={() => onAnswer('yes')}>{m.qtype_yes()}</button>
				<button class="ans no" onclick={() => onAnswer('no')}>{m.qtype_no()}</button>
			{/if}
		</div>
	</div>
{/if}

<svelte:window
	onkeydown={(e) => {
		if (phase !== 'running' || e.repeat) return;
		if (current?.truth === null) {
			if (e.code === 'Space') {
				e.preventDefault();
				advance();
			}
			return;
		}
		if (e.key === 'j' || e.key === 'J') onAnswer('yes');
		if (e.key === 'f' || e.key === 'F') onAnswer('no');
	}}
/>

<style>
	/* Карточки выбора */
	.card {
		padding: 0.6rem;
		border: 1px solid rgba(0, 0, 0, 0.18);
		border-radius: 1rem;
		background: #fff;

		display: grid;
		place-items: center;
		cursor: pointer;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
		transition:
			box-shadow 0.15s,
			transform 0.15s;
	}
	.card:hover {
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
		transform: translateY(-1px);
	}
	.card.selected {
		outline: 2px solid #3b82f6;
		box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.15);
	}

	/* Основные кнопки ответа — контрастные */
	.ans {
		padding: 0.9rem 1.5rem;
		border-radius: 12px;
		border: 0;
		font-size: 1.05rem;
		font-weight: 600;
		cursor: pointer;
		color: #fff;
	}
	.yes {
		background: #16a34a;
	}
	.yes:hover {
		background: #15803d;
	}
	.no {
		background: #dc2626;
	}
	.no:hover {
		background: #b91c1c;
	}

	/* Универсальная кнопка (например, “Далее”) */
	.btn {
		padding: 0.7rem 1.1rem;
		border-radius: 0.8rem;
		border: 1px solid rgba(0, 0, 0, 0.2);
		color: #fff;
		background-color: #6fcf97;
		cursor: pointer;
	}

	.btn.primary {
		border-color: #3b82f6;
	}
</style>
