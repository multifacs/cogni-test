<script lang="ts">
	import { beforeNavigate, goto } from '$app/navigation';
	import Button from './Button.svelte';
	import Modal from './Modal.svelte';

	let {
		back,
		required,
		canLeave,
		discard
	}: {
		back: string;
		required: boolean;
		canLeave: boolean;
		discard: () => void;
	} = $props();

	let blocked = $state(false);
	let showModal = $state(false);
	let pending: { url: string | URL; delta?: number } = { url: '' };
	let confirmed = false;

	function askToLeave(url: string | URL, delta?: number) {
		pending = { url, delta };
		showModal = true;
	}

	function confirmExit() {
		showModal = false;
		if (required) return;
		confirmed = true;
		discard();
		if (pending.delta !== undefined) {
			history.go(pending.delta);
		} else {
			void goto(pending.url).finally(() => (confirmed = false));
		}
	}

	beforeNavigate((navigation) => {
		if (canLeave || confirmed) {
			confirmed = false;
			return;
		}
		if (navigation.willUnload) {
			if (!required || navigation.type === 'link') navigation.cancel();
			return;
		}
		navigation.cancel();
		if (required) {
			blocked = true;
			return;
		}
		if (navigation.to) {
			askToLeave(
				navigation.to.url,
				navigation.type === 'popstate' ? navigation.delta : undefined
			);
		}
	});
</script>

{#if !required}
	<div class="flex w-full justify-end pb-2">
		<Button color="red" onclick={() => (canLeave ? void goto(back) : askToLeave(back))}
			>Назад</Button
		>
	</div>
{:else if blocked && !canLeave}
	<p role="status" class="text-center text-sm">
		Дождитесь завершения теста и сохранения результата.
	</p>
{/if}

{#if showModal}
	<Modal bind:showModal>
		{#snippet header()}
			<h2 class="text-center text-2xl">Прервать тест?</h2>
		{/snippet}
		<div class="flex flex-col gap-4">
			<p class="text-center">Результат этой попытки не будет сохранён.</p>
			<Button color="green" onclick={() => (showModal = false)}>Продолжить тест</Button>
			<Button color="red" onclick={confirmExit}>Прервать тест</Button>
		</div>
	</Modal>
{/if}
