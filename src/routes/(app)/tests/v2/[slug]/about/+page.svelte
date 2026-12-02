<script lang="ts">
	import ExercisePage from '../../../../exercises/[slug]/about/+page.svelte';
	let { data } = $props();
</script>

<ExercisePage {data} />
