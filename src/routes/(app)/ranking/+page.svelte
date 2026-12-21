<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { localizePageHref } from '$lib/i18n/page-locale';
	import { localeTag } from '$lib/i18n/format';
	import * as m from '$lib/paraglide/messages.js';
	import { DEMOTION_START, LEAGUE_COUNT, PROMOTION_COUNT, XP } from '$lib/ranking/rules';
	import { getContext, onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const ranking = $derived(data.ranking);
	const leagueNames = $derived([
		m.ranking_bronze(),
		m.ranking_silver(),
		m.ranking_gold(),
		m.ranking_platinum(),
		m.ranking_diamond()
	]);
	const you = $derived(ranking.standings.find((row) => row.you));
	const number = $derived(new Intl.NumberFormat(localeTag()));
	const header = getContext<{ value: string }>('headerText');
	let now = $state(Date.now());
	const minutesLeft = $derived(
		Math.max(0, Math.ceil((Date.parse(ranking.endsAt) - now) / 60000))
	);
	const daysLeft = $derived(Math.floor(minutesLeft / 1440));
	const hoursLeft = $derived(Math.floor((minutesLeft % 1440) / 60));
	const remainingMinutes = $derived(minutesLeft % 60);

	onMount(() => {
		if (header) header.value = m.nav_ranking();
		const timer = setInterval(() => {
			now = Date.now();
			void invalidate('app:ranking');
		}, 60000);
		return () => clearInterval(timer);
	});
</script>

<main class="main overflow-y-auto">
	<div class="mx-auto flex w-full max-w-6xl flex-col gap-5 sm:gap-6">
		<section class="glass-card flex flex-col gap-4 p-4 sm:p-6" aria-labelledby="league-heading">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="text-sm font-medium text-(--main-accent-color)">
						{m.ranking_weekly()}
					</p>
					<h1 id="league-heading" class="text-2xl font-bold sm:text-3xl">
						{leagueNames[ranking.league]}
					</h1>
				</div>
				<div class="rounded-xl bg-(--main-bg-color) px-4 py-2 text-right">
					<p class="text-xs">{m.ranking_reset()}</p>
					<p class="font-semibold text-(--main-accent-color) tabular-nums">
						{m.ranking_time_left({
							days: String(daysLeft),
							hours: String(hoursLeft),
							minutes: String(remainingMinutes)
						})}
					</p>
				</div>
			</div>
			<div class="grid grid-cols-5 gap-2" aria-label={m.ranking_leagues()}>
				{#each leagueNames as name, index (name)}
					<div class="flex min-w-0 flex-col items-center gap-2 text-center">
						<div
							class={[
								'league-tile',
								{
									current: index === ranking.league,
									reached: index <= ranking.league
								}
							]}
						>
							<span
								class={[
									'league-gem',
									{
										bronze: index === 0,
										silver: index === 1,
										gold: index === 2,
										platinum: index === 3,
										diamond: index === 4
									}
								]}
							>
								{index + 1}
							</span>
						</div>
						<span
							class="text-[0.65rem] leading-tight font-medium wrap-anywhere sm:text-xs"
						>
							{name}
						</span>
					</div>
				{/each}
			</div>
			{#if ranking.previous}
				<p class="rounded-xl bg-(--button-green)/35 px-3 py-2 text-sm">
					{m.ranking_previous({
						position: String(ranking.previous.position),
						league: leagueNames[ranking.previous.league]
					})}
					{#if ranking.previous.nextLeague > ranking.previous.league}
						<strong>{m.ranking_promoted()}</strong>
					{:else if ranking.previous.nextLeague < ranking.previous.league}
						<strong>{m.ranking_demoted()}</strong>
					{:else}
						<strong>{m.ranking_retained()}</strong>
					{/if}
				</p>
			{/if}
		</section>

		<div
			class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"
		>
			<section class="glass-card min-w-0 p-4 sm:p-6" aria-labelledby="leaderboard-heading">
				<div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
					<h2
						id="leaderboard-heading"
						class="text-lg font-semibold text-(--main-accent-color)"
					>
						{m.ranking_leaderboard()}
					</h2>
					<span class="text-sm font-medium">
						{m.ranking_your_place({ place: String(you?.position ?? '—') })}
					</span>
				</div>
				<div class="flex flex-col gap-1.5">
					{#each ranking.standings as row (row.position)}
						{#if row.position === 1 && ranking.league < LEAGUE_COUNT - 1}
							<p class="zone promotion">{m.ranking_promotion_zone()}</p>
						{:else if row.position === PROMOTION_COUNT + 1 && ranking.league < LEAGUE_COUNT - 1}
							<div class="my-2 border-t border-(--main-accent-color)/15"></div>
						{:else if row.position === DEMOTION_START && ranking.league > 0}
							<p class="zone demotion">{m.ranking_demotion_zone()}</p>
						{/if}
						<div class={['standing-row', { own: row.you }]}>
							<span class="text-sm font-semibold tabular-nums">{row.position}</span>
							<div class={['avatar', { virtual: row.virtual }]}>
								{row.virtual ? 'V' : row.you ? '★' : '#'}
							</div>
							<div class="min-w-0">
								<p class="text-sm font-medium wrap-anywhere sm:text-base">
									{row.you
										? m.ranking_you()
										: row.virtual
											? m.ranking_virtual({ number: String(row.number) })
											: m.ranking_participant({ number: String(row.number) })}
								</p>
								{#if row.virtual}<p class="text-xs text-(--main-text-color)/70">
										{m.ranking_simulated()}
									</p>{/if}
							</div>
							<strong class="text-sm whitespace-nowrap tabular-nums">
								{number.format(row.points)} XP
							</strong>
						</div>
					{/each}
				</div>
			</section>

			<div class="flex min-w-0 flex-col gap-4">
				<section class="glass-card p-4 sm:p-5" aria-labelledby="progress-heading">
					<h2
						id="progress-heading"
						class="mb-3 text-lg font-semibold text-(--main-accent-color)"
					>
						{m.ranking_progress()}
					</h2>
					<div class="grid grid-cols-2 gap-3">
						<div class="stat">
							<strong>{number.format(ranking.weeklyXp)}</strong><span>
								{m.ranking_week_xp()}
							</span>
						</div>
						<div class="stat">
							<strong>{number.format(ranking.totalXp)}</strong><span>
								{m.ranking_total_xp()}
							</span>
						</div>
						<div class="stat">
							<strong>{number.format(ranking.todayXp)}</strong><span>
								{m.ranking_today_xp()}
							</span>
						</div>
						<div class="stat">
							<strong>{ranking.streak}</strong><span>{m.ranking_streak_days()}</span>
						</div>
					</div>
					<a
						class="mt-4 flex w-full justify-center rounded-lg bg-(--button-blue) px-4 py-3 text-center text-sm font-medium text-(--button-blue-text) hover:bg-(--button-blue-hover)"
						href={localizePageHref(
							resolve(data.undiagnosed ? '/tests' : '/exercises'),
							page.url
						)}
					>
						{m.ranking_train()}
					</a>
				</section>
				<section class="glass-card p-4 sm:p-5">
					<h2 class="mb-3 text-lg font-semibold text-(--main-accent-color)">
						{m.ranking_daily_goal()}
					</h2>
					<p
						class="rounded-xl p-3 text-sm font-medium {ranking.dailyDone
							? 'bg-(--button-green)/50 text-(--button-green-text)'
							: 'bg-(--main-bg-color)'}"
					>
						{ranking.dailyDone
							? m.ranking_daily_done()
							: m.ranking_daily_pending({ xp: String(XP.daily) })}
					</p>
				</section>
				<section class="glass-card p-4 sm:p-5">
					<h2 class="mb-3 text-lg font-semibold text-(--main-accent-color)">
						{m.ranking_achievements()}
					</h2>
					<div class="flex flex-col gap-2">
						<div class={['achievement', { unlocked: ranking.exerciseCount > 0 }]}>
							<span>{m.ranking_first_achievement()}</span><strong>
								{ranking.exerciseCount > 0 ? '✓' : '—'}
							</strong>
						</div>
						<div class={['achievement', { unlocked: ranking.longestStreak >= 3 }]}>
							<span>{m.ranking_three_achievement()}</span><strong>
								{Math.min(ranking.longestStreak, 3)}/3
							</strong>
						</div>
						<div class={['achievement', { unlocked: ranking.longestStreak >= 7 }]}>
							<span>{m.ranking_seven_achievement()}</span><strong>
								{Math.min(ranking.longestStreak, 7)}/7
							</strong>
						</div>
						<div class={['achievement', { unlocked: ranking.records > 0 }]}>
							<span>{m.ranking_record_achievement()}</span><strong>
								{ranking.records}
							</strong>
						</div>
					</div>
				</section>
				<details class="glass-card p-4 sm:p-5">
					<summary class="cursor-pointer font-semibold text-(--main-accent-color)">
						{m.ranking_rules()}
					</summary>
					<dl class="mt-3 flex flex-col gap-2 text-sm">
						{#each [{ label: m.ranking_reward_exercise(), xp: XP.exercise }, { label: m.ranking_reward_first(), xp: XP.first }, { label: m.ranking_reward_record(), xp: XP.record }, { label: m.ranking_daily_goal(), xp: XP.daily }, { label: m.ranking_three_achievement(), xp: XP.streak3 }, { label: m.ranking_seven_achievement(), xp: XP.streak7 }] as reward (reward.label)}
							<div class="flex justify-between gap-3">
								<dt>{reward.label}</dt>
								<dd class="font-semibold whitespace-nowrap">+{reward.xp} XP</dd>
							</div>
						{/each}
					</dl>
					<p class="mt-3 text-sm">{m.ranking_rules_description()}</p>
				</details>
			</div>
		</div>
	</div>
</main>

<style>
	.league-tile {
		display: grid;
		place-items: center;
		width: 100%;
		min-height: 3.5rem;
		border-radius: 0.75rem;
		background: var(--main-bg-color);
		opacity: 0.55;
	}
	.league-tile.reached {
		opacity: 1;
	}
	.league-tile.current {
		outline: 2px solid var(--main-accent-color);
	}
	.league-gem {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.65rem;
		font-weight: 700;
		color: var(--main-text-color);
		background: var(--input-bg-color);
	}
	.bronze {
		background: var(--avatar-bg-color);
	}
	.silver {
		background: #d0dae6;
	}
	.gold {
		background: #f0d89a;
	}
	.platinum {
		background: var(--button-green);
	}
	.diamond {
		background: var(--button-blue);
	}
	.standing-row {
		display: grid;
		grid-template-columns: 1.5rem 2rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		padding: 0.55rem;
		border-radius: 0.75rem;
	}
	.standing-row.own {
		background: var(--button-blue);
		color: var(--button-blue-text);
		outline: 1px solid var(--main-accent-color);
	}
	.avatar {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: var(--main-bg-color);
		font-weight: 700;
	}
	.avatar.virtual {
		background: var(--input-bg-color);
	}
	.zone {
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.5rem;
		border-radius: 0.5rem;
		margin-top: 0.25rem;
	}
	.promotion {
		background: var(--button-green);
		color: var(--button-green-text);
	}
	.demotion {
		background: var(--button-red);
		color: var(--button-red-text);
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		background: var(--main-bg-color);
		border-radius: 0.75rem;
		padding: 0.75rem;
	}
	.stat strong {
		font-size: 1.5rem;
		color: var(--main-accent-color);
		font-variant-numeric: tabular-nums;
	}
	.stat span {
		font-size: 0.75rem;
	}
	.achievement {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		background: var(--main-bg-color);
		padding: 0.65rem;
		border-radius: 0.6rem;
		font-size: 0.85rem;
	}
	.achievement.unlocked {
		background: color-mix(in srgb, var(--button-green) 50%, white);
		color: var(--button-green-text);
	}
</style>
