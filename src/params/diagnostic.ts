import { GTO_TEST_ORDER } from '$lib/tests';
import type { ParamMatcher } from '@sveltejs/kit';

export const match: ParamMatcher = (param) =>
	GTO_TEST_ORDER.some(({ type }) => param === `${type}2`);
