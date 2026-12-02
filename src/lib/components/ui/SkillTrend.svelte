<script lang="ts">
	import type { SkillPoint } from '$lib/cognitive/daily';
	import * as m from '$lib/paraglide/messages.js';
	let { points, end, period }: { points: SkillPoint[]; end: string; period: number } = $props();
	const start = $derived(Date.parse(end) - (period - 1) * 86400000);
	const shown = $derived(points.filter((p) => Date.parse(p.day) >= start && p.day <= end));
	const offset = (day: string) => (Date.parse(day) - start) / 86400000;
	const x = (day: string) => (100 * offset(day)) / (period - 1);
	const date = (day: string) => day.split('-').reverse().join('.');
	const gradient = $props.id();
	let chosen = $state('');
	const selected = $derived(shown.find((p) => p.day === chosen) ?? shown.at(-1));
	const trend = $derived.by(() => {
		if (shown.length < 2) return null;
		const mx = shown.reduce((v, p) => v + offset(p.day), 0) / shown.length;
		const my = shown.reduce((v, p) => v + p.score, 0) / shown.length;
		const slope =
			shown.reduce((v, p) => v + (offset(p.day) - mx) * (p.score - my), 0) /
			shown.reduce((v, p) => v + (offset(p.day) - mx) ** 2, 0);
		const first = shown[0].day,
			last = shown[shown.length - 1].day;
		return {
			x1: x(first),
			x2: x(last),
			y1: 100 - my - slope * (offset(first) - mx),
			y2: 100 - my - slope * (offset(last) - mx)
		};
	});
</script>

{#if shown.length}
	<section class="trend-panel">
		<header>
			<div>
				<span class="caption">{m.trend_cycle_total({ cycle: selected?.cycle ?? '' })}</span>
				<p class="value">{selected?.score}<small> / 100</small></p>
			</div>
			<div class="legend">
				<span class="sample"></span>{m.trend_score()} {#if trend}<span class="sample dashed"
					></span>{m.trend_trend()}{/if}
			</div>
		</header>
		<div class="plot">
			{#each [0, 25, 50, 75, 100] as tick (tick)}
				<div class="gridline" style:bottom={tick + '%'}><span>{tick}</span></div>
			{/each}
			<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
				<defs
					><linearGradient
						id={gradient}
						x1="0"
						x2="0"
						y1="0"
						y2="1"
						gradientUnits="objectBoundingBox"
					>
						<stop offset="0%" stop-color="#339387" stop-opacity=".27" /><stop
							offset="100%"
							stop-color="#339387"
							stop-opacity=".02"
						/>
					</linearGradient></defs
				>
				<polygon
					fill={'url(#' + gradient + ')'}
					points={[
						x(shown[0].day) + ',100',
						...shown.map((p) => x(p.day) + ',' + (100 - p.score)),
						x(shown[shown.length - 1].day) + ',100'
					].join(' ')}
				/>
				{#if trend}<line
						{...trend}
						stroke="#9e6843"
						stroke-dasharray="4 5"
						stroke-width="2"
						vector-effect="non-scaling-stroke"
					/>{/if}
				<polyline
					points={shown.map((p) => x(p.day) + ',' + (100 - p.score)).join(' ')}
					fill="none"
					stroke="#12685f"
					stroke-width="2.5"
					stroke-linejoin="round"
					vector-effect="non-scaling-stroke"
				/>
			</svg>
			{#each shown as p (p.day)}
				<button
					class="dot"
					style:left={x(p.day) + '%'}
					style:top={100 - p.score + '%'}
					aria-label={date(p.day) + ' · ' + m.score_of_100({ score: p.score })}
					aria-pressed={selected === p}
					onclick={() => (chosen = p.day)}><span></span></button
				>
			{/each}
		</div>
		<div class="dates">
			<span>{date(new Date(start).toISOString().slice(0, 10))}</span><span>{date(end)}</span>
		</div>
		{#if selected}<div class="breakdown" aria-live="polite">
				<b>{m.trend_measurement({ date: date(selected.day) })}</b>
				<ul>
					{#each selected.tests as t (t.id)}<li>
							<span>{t.title} <small>{date(t.date.slice(0, 10))}</small></span><strong
								>{Math.round(t.score)}/100</strong
							>
						</li>{/each}
				</ul>
			</div>{/if}
	</section>
{:else}<p class="trend-panel caption">
		{m.trend_empty()}
	</p>{/if}

<style>
	.trend-panel {
		margin: 0.8rem 0;
		padding: clamp(0.85rem, 3vw, 1.4rem);
		border: 1px solid #d2e3e0;
		border-radius: 1rem;
		background: linear-gradient(160deg, #f1f8f6, white 72%);
		color: #173c3a;
		font-variant-numeric: tabular-nums;
	}
	header,
	.legend,
	.dates,
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	header {
		flex-wrap: wrap;
	}
	.caption,
	.dates,
	small,
	.legend {
		color: #526d69;
		font-size: 0.78rem;
	}
	.value {
		font-size: 1.9rem;
		font-weight: 700;
		line-height: 1.2;
	}
	.value small {
		font-weight: 500;
	}
	.legend {
		justify-content: start;
	}
	.sample {
		width: 1.1rem;
		border-top: 3px solid #12685f;
	}
	.sample.dashed {
		margin-left: 0.35rem;
		border-top: 2px dashed #9e6843;
	}
	.plot {
		height: 10rem;
		position: relative;
		margin: 1.35rem 0.65rem 0.65rem 2rem;
	}
	.plot svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.gridline {
		position: absolute;
		width: 100%;
		border-top: 1px solid #d7e6e3;
	}
	.gridline span {
		position: absolute;
		right: calc(100% + 0.4rem);
		transform: translateY(-50%);
		font-size: 0.7rem;
		color: #526d69;
	}
	.dot {
		position: absolute;
		width: 1.5rem;
		height: 1.5rem;
		display: grid;
		place-items: center;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		cursor: pointer;
	}
	.dot span {
		width: 0.65rem;
		height: 0.65rem;
		border: 2px solid white;
		border-radius: 50%;
		background: #12685f;
		box-shadow: 0 0 0 1px #12685f;
	}
	.dot[aria-pressed='true'] span,
	.dot:focus-visible span {
		box-shadow: 0 0 0 4px #a5d8ce;
	}
	.dates {
		margin-left: 2rem;
	}
	.breakdown {
		margin-top: 1rem;
		border-top: 1px solid #d2e3e0;
		padding-top: 0.7rem;
		font-size: 0.85rem;
	}
	li {
		padding: 0.3rem 0;
		align-items: baseline;
	}
	li small {
		margin-left: 0.3rem;
	}
</style>
