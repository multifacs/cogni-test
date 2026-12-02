<script>
	import Button from '$lib/components/ui/Button.svelte';
	import * as m from '$lib/paraglide/messages.js';
</script>

<main class="main flex flex-col items-center justify-center gap-4">
	<p>{m.error_exercise_not_found()}</p>
</main>

<section class="low-content grid grid-cols-1">
	<Button color="red" goto="/exercises">{m.error_back_to_exercises()}</Button>
</section>
