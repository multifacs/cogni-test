import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { loginUrl } from '$lib/gto/login-return';
import { m } from '$lib/paraglide/messages.js';
import { setGtoIdAndAutoAdd } from '$lib/server/db/controllers/gto';

export async function saveGtoId({ cookies, request, url }: RequestEvent) {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const form = await request.formData();
	const value = form.get('gtoId');
	const gtoId = typeof value === 'string' ? value.trim() : '';
	if (!gtoId) return fail(400, { error: m.gto_id_required() });

	const emailValue = form.get('email');
	const email = typeof emailValue === 'string' ? emailValue.trim() : null;
	if (
		emailValue !== null &&
		(email === null || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
	) {
		return fail(400, { error: m.gto_email_invalid() });
	}

	if (emailValue === null) await setGtoIdAndAutoAdd(userId, gtoId);
	else await setGtoIdAndAutoAdd(userId, gtoId, email || null);
	return { gtoIdSaved: true };
}
