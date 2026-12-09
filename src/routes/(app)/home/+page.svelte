<script lang="ts">
	import DailyTraining from '$lib/components/ui/DailyTraining.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { getContext, onMount } from 'svelte';
	import { browser } from '$app/environment';
	import localforage from 'localforage';
	import { goto } from '$app/navigation';
	import { userStore } from '$lib/stores/user';
	import AgeCard from '$lib/components/ui/AgeCard.svelte';
	import RecommendationCard from '$lib/components/ui/RecommendationCard.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { LocalizedString } from '$lib/paraglide/runtime';
	import CognitiveSkillsChart from '$lib/components/ui/CognitiveSkillsChart.svelte';
	import { resolve } from '$app/paths';
	import { requestStreamingStart } from '$lib/stores/streaming.svelte';
	import { localizeHref } from '$lib/paraglide/runtime';

	interface BeforeInstallPromptEvent extends Event {
		prompt(): Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
	}

	let { data } = $props();

	function capitalize(str: LocalizedString | string): string {
		if (!str) return str;
		return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
	}

	let diferredInstallEvent = $state<BeforeInstallPromptEvent | null>(null);
	let showInstallButton = $state(true);
	let showInstallModal = $state(false);
	let undiagnosed = $state(false);
	let userName = $state<string>(m.home_default_name());
	let greeting = $state<string>(m.home_greeting_afternoon());
	let realAge = $state<number | null>(null);

	const headerContext = getContext<{ value: string }>('headerText');

	function updateGreetingAndHeader() {
		const hour = new Date().getHours();
		let newGreeting;
		if (hour < 12) newGreeting = m.home_greeting_morning();
		else if (hour < 18) newGreeting = m.home_greeting_afternoon();
		else newGreeting = m.home_greeting_evening();

		greeting = newGreeting;

		if (headerContext) {
			headerContext.value = m.home_greeting_header({ greeting, name: userName });
		}
	}

	onMount(() => {
		if (data.hasUnfinishedTests && !data.loggedInAdmin) {
			undiagnosed = true;
		}

		window.addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			diferredInstallEvent = e as BeforeInstallPromptEvent;
			showInstallButton = true;
			localforage.setItem('showInstallButton', true);
		});

		window.addEventListener('appinstalled', () => {
			showInstallButton = false;
			localforage.setItem('showInstallButton', false);
			showInstallModal = false;
		});

		if (checkStandaloneMode()) {
			showInstallButton = false;
			localforage.setItem('showInstallButton', false);
		}

		updateGreetingAndHeader();
		const unsubscribeUser = userStore.subscribe((user) => {
			if (user) {
				const rawName = user.firstname || m.home_default_name();
				userName = capitalize(rawName);

				const userBirthday = user.birthday || null;
				if (userBirthday) {
					const birthDate = new Date(userBirthday);
					const today = new Date();
					let age = today.getFullYear() - birthDate.getFullYear();
					const monthDiff = today.getMonth() - birthDate.getMonth();
					if (
						monthDiff < 0 ||
						(monthDiff === 0 && today.getDate() < birthDate.getDate())
					) {
						age--;
					}
					realAge = age;
				}
				updateGreetingAndHeader();
			}
		});

		// Асинхронная часть — не блокирует монтирование
		localforage.getItem<boolean | null>('showInstallButton').then((lfShowInstallButton) => {
			if (lfShowInstallButton === false) {
				showInstallButton = false;
			} else if (lfShowInstallButton === null) {
				showInstallButton = true;
			}
		});

		return () => {
			unsubscribeUser();
		};
	});

	async function handleInstall() {
		if (diferredInstallEvent) {
			diferredInstallEvent.prompt();
			const { outcome } = await diferredInstallEvent.userChoice;
			console.log('user responded with', outcome);
			if (outcome === 'accepted') {
				showInstallButton = false;
				diferredInstallEvent = null;
				showInstallButton = false;
				localforage.setItem('showInstallButton', false);
			}
		} else {
			showInstallModal = true;
		}
	}

	function handleRunAll() {
		requestStreamingStart();
		goto(resolve('/tests'));
	}

	const checkStandaloneMode = () => {
		if (!browser) return false;
		return (
			window.matchMedia('(display-mode: standalone)').matches ||
			(window.navigator as Navigator & { standalone?: boolean }).standalone === true
		);
	};
</script>

<main
	class="main flex flex-col items-center gap-4 sm:gap-6 lg:justify-center-safe"
	class:has-ai-shortcut={data.isDevMode}
>
	<DailyTraining />
	{#if !undiagnosed}
		<div class="flex w-full max-w-5xl shrink-0 flex-col items-center gap-4 sm:gap-6">
			<div class="main-content w-full gap-4 sm:gap-6">
				<div class="age-slot grid">
					<AgeCard age={data.predictedAge} {realAge} />
				</div>
				<div class="skills-slot flex min-w-0 flex-col gap-4 sm:gap-6">
					<RecommendationCard
						title={m.home_tip_title()}
						text={m.home_tip_text()}
						icon="/icons/book-open.svg"
						goto="/materials"
						button_text={m.home_read_article()}
					/>
					<CognitiveSkillsChart skills={data.cognitiveSkills ?? []} preview />
				</div>
			</div>

			{#if showInstallButton}
				<div class="flex w-full max-w-xs flex-col gap-4 text-center">
					<h3 class="text-center text-lg">
						{m.home_install_hint()}
					</h3>
					<Button color="green" onclick={handleInstall}>{m.home_install_app()}</Button>
				</div>
			{/if}
			{#if showInstallModal}
				<Modal bind:showModal={showInstallModal}>
					{#snippet header()}
						<div class="flex flex-col gap-4">
							<h2 class="text-center text-2xl">
								{m.home_install_modal_title()}
							</h2>
							<p>{m.home_install_ff_safari()}</p>
							<p>
								{m.home_install_safari_manual_prefix()} <b>Safari</b>,
								{m.home_install_safari_manual_suffix()}
							</p>
							<ol class="list-inside list-decimal">
								<li>
									<b>{m.home_install_share_label()}</b>{m.home_install_share_text()}
								</li>
								<li>
									<b>{m.home_install_home_label()}</b>{m.home_install_home_text()}
								</li>
								<li>
									<b>{m.home_install_confirm_label()}</b>{m.home_install_confirm_text()}
								</li>
								<li>
									<b>{m.home_install_done_label()}</b>{m.home_install_done_text()}
								</li>
							</ol>
							<p class="">
								<b>Firefox</b> {m.home_install_firefox_text()}
							</p>
						</div>
					{/snippet}
					<div class="flex flex-col gap-4">
						<Button color="green" onclick={() => (showInstallModal = false)}
							>{m.home_action_got_it()}</Button
						>
						<Button
							color="red"
							onclick={() => {
								localforage.setItem('showInstallButton', false);
								showInstallModal = false;
							}}>{m.home_action_dont_show()}</Button
						>
					</div>
				</Modal>
			{/if}
		</div>
	{:else}
		<div class="mx-auto flex w-full max-w-xs flex-col gap-4 text-center lg:shrink-0">
			<h2 class="text-center">
				{m.home_diagnosis_title()}
			</h2>
			<p class="text-base">
				{m.home_diagnosis_text()}
			</p>
			<Button color="green" onclick={handleRunAll}>{m.home_action_run_diagnosis()}</Button>
		</div>
	{/if}
</main>

{#if data.isDevMode}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- Resolve the route before adding its locale prefix. -->
	<a class="ai-shortcut" href={localizeHref(resolve('/ai'))} aria-label={m.ai_header()}>
		<span aria-hidden="true">✦</span>
	</a>
{/if}

<style>
	.ai-shortcut {
		grid-area: main;
		z-index: 10;
		place-self: end start;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		margin: 1rem;
		border: 1px solid rgb(255 255 255 / 55%);
		border-radius: 50%;
		background: radial-gradient(
			circle at 30% 20%,
			rgb(125 211 252 / 65%),
			rgb(37 99 235 / 74%) 54%,
			rgb(30 64 175 / 78%) 100%
		);
		box-shadow:
			0 0 0.85rem rgb(37 99 235 / 36%),
			0 0 0.35rem rgb(56 189 248 / 42%);
		color: white;
		font-size: 1.5rem;
		line-height: 1;
		text-decoration: none;
	}

	.ai-shortcut:hover {
		box-shadow:
			0 0 1.35rem rgb(37 99 235 / 65%),
			0 0 0.5rem rgb(56 189 248 / 70%);
	}

	.ai-shortcut:focus-visible {
		outline: 2px solid #1e40af;
		outline-offset: 3px;
	}

	.main-content {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}
	@media (min-width: 1024px) {
		.has-ai-shortcut {
			--scroll-cue-bottom-offset: 4rem;
		}

		.ai-shortcut {
			justify-self: end;
		}

		.main-content {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-areas: 'age skills';
		}
		.age-slot {
			grid-area: age;
		}
		.skills-slot {
			grid-area: skills;
		}
		.skills-slot > :global(section) {
			flex-grow: 1;
		}
	}
</style>
