<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import * as m from '$lib/paraglide/messages.js';

	let { undiagnosed, allowedPaths } = $props();

	import type { PathnameWithSearchOrHash, ResolvedPathname } from '$app/types';
	// resolve() has a variadic conditional signature (ResolveArgs<T>) that
	// cannot accept the full route union — narrow it to the pathname overload.
	const resolvePathname = resolve as (path: PathnameWithSearchOrHash) => ResolvedPathname;

	// i18n: тексты пунктов — сообщения Paraglide в момент рендера.
	const paths: { href: PathnameWithSearchOrHash; icon: string; text: string }[] = [
		{
			href: '/home',
			icon: '/nav_icons/home.svg',
			text: m.nav_home()
		},
		{
			href: '/tests',
			icon: '/nav_icons/brain.svg',
			text: m.nav_age()
		},
		{
			href: '/exercises',
			icon: '/nav_icons/exercises.svg',
			text: m.nav_trainer()
		},
		{
			href: '/gto',
			icon: '/nav_icons/gto.svg',
			text: m.nav_gto()
		},
		{
			href: '/materials',
			icon: '/nav_icons/materials.svg',
			text: m.nav_articles()
		},
		{
			href: '/profile',
			icon: '/nav_icons/profile.svg',
			text: m.nav_profile()
		}
	];

	function isAllowed(href: string) {
		return !undiagnosed || allowedPaths.includes(href);
	}

	function isActive(href: string): boolean {
		if (href === '/home') {
			return page.url.pathname === href || page.url.pathname === '/';
		}
		return page.url.pathname.startsWith(href);
	}
</script>

<nav class="nav">
	{#each paths as path (path.href)}
		<a
			href={resolvePathname(path.href)}
			class="nav-link"
			class:active={isActive(path.href)}
			class:pointer-events-none={!isAllowed(path.href)}
			class:cursor-not-allowed={!isAllowed(path.href)}
			class:disabled={!isAllowed(path.href)}
		>
			<img src={path.icon} alt={path.text} />
			<h4 class="nav-text text-center">{path.text}</h4>
		</a>
	{/each}
</nav>

<style>
	.nav {
		grid-area: nav;
		background-color: #fff;
		padding: 0.5rem;
		text-align: center;
		align-items: center;
		display: flex;
		justify-content: space-around;
		width: 100%;
	}

	.nav-link {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-decoration: none;
	}

	.nav-link img {
		width: 1.5rem;
		height: 1.5rem;
	}

	.nav-text {
		margin: 0;
	}

	.nav-link.active .nav-text {
		color: #d48c7a;
		font-weight: bolder;
	}

	.nav-link.active img {
		opacity: 1;
		filter: brightness(0) saturate(100%) invert(67%) sepia(18%) saturate(1048%)
			hue-rotate(325deg) brightness(95%) contrast(92%);
	}

	.nav-link.disabled img,
	.nav-link.disabled .nav-text {
		opacity: 0.4;
	}

	@media (min-width: 1024px) {
		.nav {
			flex-direction: column;
			justify-content: start;
			padding-top: 100%;
			gap: 10%;
		}
	}
</style>
