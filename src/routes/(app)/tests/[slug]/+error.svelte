<script>
	import Button from '$lib/components/ui/Button.svelte';
	import { page } from '$app/state';
	import { withFromAi } from '$lib/ai/flow';
	import * as m from '$lib/paraglide/messages.js';
</script>

<main class="main flex flex-col items-center justify-center gap-4">
	<p>{m.error_test_not_found()}</p>
</main>

<section class="low-content grid grid-cols-1">
	<Button color="red" goto={withFromAi('/tests', page.url)}>{m.error_back_to_tests()}</Button>
</section>
