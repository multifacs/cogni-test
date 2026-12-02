<script lang="ts">
	import { localeTag } from '$lib/i18n/format';
	import SkillRadar from '$lib/components/ui/SkillRadar.svelte';
	import { metricColor, DISPLAYED_SKILL_METRICS } from '$lib/shared/metricShares';
	import { resolve } from '$app/paths';
	import { translate } from '$lib/utils/common';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	const formatter = new Intl.DateTimeFormat(localeTag(), {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	});
	const date = (day: string) => formatter.format(new Date(day));
</script>

<main class="main series-page">
	<div class="series">
		<a class="back" href={resolve('/profile')}>← {m.profile_title()}</a>
		<h1>{m.series_title()}</h1>
		{#each data.cycles as c, i (c.number)}
			{@const rows = DISPLAYED_SKILL_METRICS.map(key => {
				const skill = c.skills.find(item => item.skill === key);
				return {
					label: translate(key),
					color: metricColor(key),
					score: skill && skill.score !== null && (!c.end || skill.tests.length === skill.total) ? Math.round(skill.score) : null,
					description: skill ? [m.series_credited_tests({ x: String(skill.tests.length), y: String(skill.total) })] : []
				};
			})}
			<details class="cycle" open={i === 0}>
				<summary class="cycle-head">
					<div>
						<h2>{m.series_cycle({ n: String(c.number) })}</h2>
						<p class="meta">{date(c.start)}{c.end ? ' — ' + date(c.end) : ''}</p>
					</div>
					<div class="status">
						<b>{c.end ? m.series_completed() : m.series_in_progress()}</b><span
							>{m.series_progress({ x: String(c.completed), y: String(c.total) })}</span
						>
					</div>
					{#if c.overall !== null}<div class="overall">
							<span>{m.series_overall()}</span><strong>{c.overall}<small>/100</small></strong>
						</div>{/if}
					<span class="arrow" aria-hidden="true"></span>
				</summary>
				<div class="body">
					<div>
						<h3>{m.series_skill_scores()}</h3>
												{#if rows.some(row => row.score !== null)}
							<SkillRadar {rows} />
						{:else}
							<p class="meta">{m.series_no_skill_scores()}</p>
						{/if}
					</div>
					<div>
						<h3>{m.series_day_trainings()}</h3>
						{#each c.days.slice().reverse() as d (d.day)}
							<details class="day">
								<summary
									><span>{date(d.day)}</span><span class="count"
										>{m.series_count_done({ n: String(d.items.length) })}</span
									><span class="arrow" aria-hidden="true"></span></summary
								>
								<ul class="attempts">
									{#each d.items as t (t.id)}<li>
											<b>{t.title}</b>
											{#each t.scores as s (s.skill)}<p>
													{translate(s.skill)}
													<strong
														>{Math.round(s.score)}<small>/100</small
														></strong
													>
												</p>{:else}<p>
													{t.completedAt
														? m.series_day_passed_credit()
														: m.exercise_not_completed_short()}
												</p>{/each}
										</li>{/each}
								</ul>
							</details>
						{:else}<p class="meta">{m.series_no_trainings()}</p>{/each}
						{#if c.pending.length}<details class="day pending">
								<summary
									>{m.series_remaining()} <span class="count">{c.pending.length}</span
									><span class="arrow" aria-hidden="true"></span></summary
								>
								<ul>
									{#each c.pending as title}<li>{title}</li>{/each}
								</ul>
							</details>{/if}
					</div>
				</div>
			</details>
		{:else}<p>{m.series_empty_hint()}</p>{/each}
	</div>
</main>

<style>
	.series-page {
		width: 100%;
		font-size: 1rem;
	}
	.series {
		width: min(100%, 64rem);
		margin: auto;
		color: #20324a;
		font-variant-numeric: tabular-nums;
	}
	.back,
	.meta,
	.count,
	small,
	.overall span,
	.status span {
		font-size: 0.82rem;
		color: #526478;
	}
	.back:hover {
		text-decoration: underline;
	}
	h1 {
		font-size: clamp(1.65rem, 3vw, 2.2rem);
		line-height: 1.2;
		font-weight: 750;
		margin: 0.65rem 0 1.5rem;
	}
	.cycle {
		border: 1px solid #d9e3ed;
		background: white;
		border-radius: 1rem;
		margin-bottom: 0.85rem;
		box-shadow: 0 3px 14px #2538520a;
	}
	summary {
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:focus-visible {
		outline: 2px solid #315f9c;
		outline-offset: -3px;
		border-radius: 0.6rem;
	}
	.cycle-head {
		display: flex;
		align-items: center;
		gap: 1.4rem;
		padding: 1.15rem clamp(1rem, 2.5vw, 1.65rem);
	}
	h2 {
		font-size: 1.25rem;
		font-weight: 700;
	}
	.meta {
		margin-top: 0.2rem;
	}
	.status {
		margin-left: auto;
		text-align: right;
	}
	.status b,
	.status span,
	.overall span,
	.overall strong {
		display: block;
	}
	.status b {
		font-size: 0.9rem;
	}
	.overall {
		text-align: right;
		border-left: 1px solid #dae2eb;
		padding-left: 1.3rem;
	}
	.overall strong {
		font-size: 1.55rem;
		line-height: 1.15;
		color: #214e73;
	}
	small {
		margin-left: 2px;
		font-weight: 400;
	}
	.arrow {
		width: 0.45rem;
		height: 0.45rem;
		border: solid #526478;
		border-width: 0 2px 2px 0;
		transform: rotate(45deg);
		flex: none;
	}
	details[open] > summary > .arrow {
		transform: rotate(225deg);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		gap: clamp(1.5rem, 3vw, 2.5rem);
		padding: 1.3rem clamp(1rem, 2.5vw, 1.65rem) 1.6rem;
		border-top: 1px solid #e1e8ef;
	}
	h3 {
		font-size: 1.05rem;
		font-weight: 700;
		margin-bottom: 0.7rem;
	}
	.day {
		border-bottom: 1px solid #e1e8ef;
	}
	.day summary {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		padding: 0.62rem 0.35rem;
		font-size: 0.91rem;
		font-weight: 600;
	}
	.count {
		margin-left: auto;
		font-weight: 400;
	}
	.pending {
		margin-top: 0.8rem;
		border-radius: 0.5rem;
		background: #f2f6fa;
		padding: 0 0.5rem;
	}
	.day ul {
		list-style: none;
		margin: 0;
		padding: 0.1rem 0.65rem 0.6rem;
		font-size: 0.86rem;
	}
	.day li {
		padding: 0.38rem 0;
	}
	.attempts p {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		color: #526478;
		font-size: 0.8rem;
	}
	.attempts strong {
		color: #243e59;
		white-space: nowrap;
	}
	@media (max-width: 820px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 520px) {
		.cycle-head {
			display: grid;
			grid-template-columns: 1fr auto auto;
			gap: 0.55rem 0.75rem;
		}
		.cycle-head > div:first-child {
			grid-column: 1/3;
		}
		.cycle-head > .arrow {
			grid-column: 3;
			grid-row: 1;
		}
		.status {
			margin: 0;
			text-align: left;
		}
		.overall {
			border: 0;
			padding: 0;
		}
		.overall strong {
			font-size: 1.25rem;
		}
	}
</style>
