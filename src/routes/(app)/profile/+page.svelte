<!-- src/routes/profile/+page.svelte -->
<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { userStore } from '$lib/stores/user';
	import Button from '$lib/components/ui/Button.svelte';
	import GtoIdForm from '$lib/components/ui/GtoIdForm.svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import { pushService } from '$lib/pushService';
	import { isSubscribed } from '$lib/utils/push';
	import MetricTile from './components/MetricTile.svelte';
	import CognitiveSkillsChart from '$lib/components/ui/CognitiveSkillsChart.svelte';

	let {
		data,
		form
	}: {
		data: {
			predictedAge: number | null;
			profileSurvey?: { gtoId?: string | null; gtoIds?: string[] | null; email?: string | null } | null;
			lastDay?: string;
			trendEnd?: string;
			trends?: Record<string, import('$lib/cognitive/daily').SkillPoint[]>;
			total?: number;
			streak?: number;
			cognitiveSkills?: import('$lib/cognitive/daily').SkillState[];
		};
		form?: { error?: string; gtoIdSaved?: boolean } | null;
	} = $props();
	const user = $derived($userStore);
	const headerContext = getContext<{ value: string }>('headerText');
	let subscribed = $state(false);
	let showSpinner = $state(false);
	let subscribeError = $state('');
	onMount(async () => {
		if (headerContext) {
			headerContext.value = m.profile_title();
		}
		subscribed = await isSubscribed();
	});

	function formatAge(inputDate: Date) {
		const today = new Date();
		const birthDate = new Date(inputDate);

		let age = today.getFullYear() - birthDate.getFullYear();

		const hasHadBirthdayThisYear =
			today.getMonth() > birthDate.getMonth() ||
			(today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate());

		if (!hasHadBirthdayThisYear) {
			age--;
		}

		return age;
	}

	function pluralAge(n: number): string {
		const n10 = n % 10;
		const n100 = n % 100;
		if (n10 === 1 && n100 !== 11) return m.age_year();
		if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return m.age_year_few();
		return m.age_year_many();
	}

	// Names are stored uppercase in the DB — display as-is, no re-casing
	function displayName(str: string): string {
		return str || m.home_default_name();
	}

	function getInitials(firstname?: string, lastname?: string): string {
		const f = firstname?.[0] ?? '';
		const l = lastname?.[0] ?? '';
		const initials = (f + l).trim();
		return initials ? initials.toUpperCase() : '?';
	}

	// Deterministic pastel hue from user id — same user always gets same color
	function avatarStyle(id: string | number): string {
		let h = 0;
		for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
		const hue = h % 360;
		return `--avatar-bg-color: hsl(${hue} 45% 78%); --avatar-text-color: hsl(${hue} 45% 22%);`;
	}

	async function subscribe() {
		try {
			showSpinner = true;
			subscribeError = '';
			await pushService.subscribe();
			subscribed = true;
		} catch (error) {
			console.error('Failed to subscribe:', error);
			subscribeError = m.profile_subscribe_failed();
		} finally {
			showSpinner = false;
		}
	}

	async function unsubscribe() {
		try {
			await pushService.unsubscribe();
			subscribed = false;
		} catch (error) {
			console.error('Failed to unsubscribe:', error);
		}
	}
</script>

<main class="main flex flex-col items-center justify-center-safe gap-4 sm:gap-6">
	{#await user}
		<div class="flex justify-center p-8">
			<p>{m.loading()}</p>
		</div>
	{:then u}
		{#if u && u.id}
			<div class="flex w-full flex-col items-center justify-center">
				<div class="flex w-full max-w-5xl flex-col gap-4 sm:gap-6">
					<div class="profile-panels glass-card contents lg:grid lg:grid-cols-2">
						<!-- Identity -->
						<div class="glass-card flex min-w-0 flex-col gap-4 p-6 sm:gap-6">
							<div class="flex items-center gap-4 sm:gap-6">
								<div
									style={avatarStyle(u.id)}
									class="flex
										h-16
										w-16
										shrink-0
										items-center
										justify-center
										rounded-[50%]
										bg-(--avatar-bg-color)
										text-2xl
										font-bold
										text-(--avatar-text-color)
										uppercase
										max-sm:h-14
										max-sm:w-14
										max-sm:text-xl
										"
								>
									{getInitials(u.firstname, u.lastname)}
								</div>
								<div class="identity-text">
									<h2 class="text-3xl font-extrabold max-sm:text-2xl">
										{displayName(u.firstname)}
										{displayName(u.lastname)}
									</h2>
									<p class="text-base opacity-80">
										{formatAge(u.birthday)}
										{pluralAge(formatAge(u.birthday))}
									</p>
								</div>
							</div>
							<p class="text-sm text-gray-500">
								{m.profile_fill_survey()}
							</p>
							<Button color="green" goto="/questionary">{m.profile_go_to_survey()}</Button>
						</div>

						<div class="glass-card flex min-w-0 flex-col gap-3 p-6 lg:border-l lg:border-(--main-accent-color)/15">
							<p class="text-sm">{m.gto_id_session_hint()}</p>
							<GtoIdForm
								currentId={data.profileSurvey?.gtoId}
								currentEmail={data.profileSurvey?.email}
								savedIds={data.profileSurvey?.gtoIds}
								error={form?.error}
							/>
							{#if form?.gtoIdSaved}<p role="status">{m.gto_id_saved()}</p>{/if}
						</div>
					</div>

					<CognitiveSkillsChart
						skills={data.cognitiveSkills ?? []}
						trends={data.trends}
						end={data.trendEnd}
					/>

					<!-- Metrics -->
					<div class="grid grid-cols-3 gap-4 max-sm:grid-cols-[repeat(2,1fr)] sm:gap-6">
						<MetricTile
							title={m.profile_metric_age()}
							value={data.predictedAge !== null && data.predictedAge !== undefined
								? `${Math.round(data.predictedAge)} ${pluralAge(Math.round(data.predictedAge))}`
								: undefined}
						/>
						<MetricTile
							title={m.profile_metric_date()}
							value={data.lastDay?.split('-').reverse().join('.')}
						/>
						<a href={resolve('/profile/series')}
							><MetricTile title={m.profile_metric_streak()} value={data.streak} /></a
						>
					</div>

					<!-- Settings -->
					<div class="glass-card flex w-full justify-between gap-4 p-6 max-sm:flex-col">
						<div class="flex items-center gap-3 max-sm:w-full">
							{#if subscribed}
								<Button color="blue" onclick={unsubscribe} class="max-sm:w-full">
									{m.action_unsubscribe()}
								</Button>
							{:else}
								{#if showSpinner}
									<div class="flex items-center justify-center gap-2">
										<Spinner />
										<p class="text-sm">{m.profile_subscribing()}</p>
									</div>
								{:else}
									<Button color="green" onclick={subscribe} class="max-sm:w-full"
										>{m.action_subscribe_notifications()}</Button
									>
								{/if}
							{/if}
							{#if subscribeError}
								<p class="text-sm text-red-600">{subscribeError}</p>
							{/if}
						</div>
						<form method="POST" action="/?/logout" use:enhance>
							<Button color="red" class="max-sm:w-full" type="submit">{m.action_logout()}</Button>
						</form>
					</div>
				</div>
			</div>
		{:else}
			<div class="flex justify-center p-8">
				<p class="text-red-500">{m.profile_user_missing()}</p>
			</div>
		{/if}
	{:catch}
		<div class="flex justify-center p-8">
			<p class="text-red-500">{m.profile_load_failed()}</p>
		</div>
	{/await}
</main>

<style>
	@media (width >= 64rem) {
		.profile-panels > .glass-card {
			border-radius: 0;
			background: transparent;
			backdrop-filter: none;
			box-shadow: none;
		}
	}
</style>
