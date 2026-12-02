<script lang="ts">
	import ExercisePage from '../../../../exercises/[slug]/playground/+page.svelte';
	let { data } = $props();
</script>

<ExercisePage data={data as never} />
