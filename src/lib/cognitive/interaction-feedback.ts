import type { Action } from 'svelte/action';

const pulses = new WeakMap<Element, Animation>();

export function flashInteraction(element: Element) {
	if (typeof element.animate !== 'function') return;
	pulses.get(element)?.cancel();
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const glow = '0 0 0 3px #0284c7, 0 0 10px 4px #38bdf866';
	const animation = element.animate(
		[{ boxShadow: glow }, { boxShadow: reducedMotion ? glow : '0 0 0 3px #0284c700' }],
		{ duration: reducedMotion ? 160 : 240, easing: 'ease-out' }
	);
	pulses.set(element, animation);
}

// Use the presentation number as the key. Identical content can be presented twice.
export const stimulusFeedback: Action<HTMLElement, number> = (node, initial) => {
	let previous = initial;
	return {
		update(next) {
			if (next === previous) return;
			previous = next;
			flashInteraction(node);
		},
		destroy() {
			pulses.get(node)?.cancel();
		}
	};
};

export const interactionFeedback: Action<HTMLElement> = (node) => {
	function press(event: MouseEvent) {
		const target =
			event.target instanceof Element
				? event.target.closest('button, [role="button"]')
				: null;
		if (
			target &&
			!target.closest('[data-word-search], [data-custom-feedback]') &&
			node.contains(target) &&
			!target.matches(':disabled, [aria-disabled="true"]')
		) {
			// The game timestamps its answer before any visual work runs.
			requestAnimationFrame(() => {
				if (target.isConnected) flashInteraction(target);
			});
		}
	}
	node.addEventListener('click', press, true);
	return { destroy: () => node.removeEventListener('click', press, true) };
};
