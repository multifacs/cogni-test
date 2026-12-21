import { deLocalizeUrl } from '$lib/paraglide/runtime';
import { getPageLocale } from '$lib/i18n/page-locale';
import { loginUrl } from '$lib/gto/login-return';
import { getUserById } from '$lib/server/db';
import type { User } from '$lib/types/index.js';
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import type { InsertProfileSurvey, SelectProfileSurvey } from '$lib/server/db/schema';
import { getProfileSurvey } from '$lib/server/db/controllers/survey';
import { ageTests, GTO_TEST_ORDER } from '$lib/tests';
import { getTestSessionCounts } from '$lib/server/db/controllers/test';
import { getActiveGtoSessionsForUser } from '$lib/server/db/controllers/gto';
import { env } from '$env/dynamic/private';

export const load: LayoutServerLoad = async ({ cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) {
		redirect(307, loginUrl(url));
	}

	const user: User | null = await getUserById(userId);
	let profileSurvey: SelectProfileSurvey | InsertProfileSurvey | null =
		await getProfileSurvey(userId);
	if (!user) {
		cookies.delete('user_id', { path: '/' });
		redirect(307, loginUrl(url));
	}
	if (url.searchParams.get('from') === 'ai' && getPageLocale(url) === 'en') {
		redirect(307, '/en/ai');
	}

	// Kinda repeats logic from the load in /tests route
	// here we gonna use it to check if user has unfinished tests and disallow access to most of the pages
	const testSessionCounts = await getTestSessionCounts(userId);

	const hasUnfinishedTests = ageTests.some((test) => !testSessionCounts[test.name]);
	const loggedInAdmin = cookies.get('logged_in_admin'); // logged in admins should be able to access all pages

	const undiagnosed = hasUnfinishedTests && !loggedInAdmin;

	// As user will be eventually redirected to /tests page to start diagnostic it's required to allow /tests.
	// As well it's probably a good idea to allow /profile so user can logout for example.
	const allowedPaths = [
		'/home',
		'/tests',
		'/profile',
		'/admin',
		'/gto',
		'/ranking',
		'/questionary',
		'/ai'
	];
	if (undiagnosed) {
		const { pathname } = deLocalizeUrl(url);
		const allowed = allowedPaths.some(
			(path) => pathname === path || pathname.startsWith(`${path}/`)
		);
		const gtoSessionId = url.searchParams.get('gtoSessionId');
		const gtoTestIndex = GTO_TEST_ORDER.findIndex(
			({ route }) => pathname === `${route}/about` || pathname === `${route}/playground`
		);
		const canPlayGtoExercise =
			gtoSessionId &&
			gtoTestIndex >= 0 &&
			(await getActiveGtoSessionsForUser(userId)).some(
				(participant) =>
					participant.gtoSessionId === gtoSessionId &&
					participant.status === 'active' &&
					!participant.hasCompletedTests &&
					gtoTestIndex <= participant.currentTestIndex
			);
		if (!allowed && !canPlayGtoExercise) {
			redirect(307, '/');
		}
	}

	// Дефолтные значения для всех полей
	const getDefaultValues = () => ({
		// Tab 1
		birthCity: null,
		currentCityType: null,
		gtoId: null,

		// Tab 2
		education: null,
		yearsNotQualified: null,
		yearsQualifiedApplied: null,
		yearsQualifiedNonApplied: null,
		yearsProfessional: null,
		yearsHighResponsibility: null,

		// Tab 3
		currentOccupation: null,
		jobPosition: null,

		// Еженедельные активности
		weeklyReading: null,
		weeklyHousework: null,
		weeklyHobby: null,
		weeklyTech: null,

		// Ежемесячные активности
		monthlySocial: null,
		monthlyCulture: null,
		monthlyGardening: null,
		monthlyCaring: null,
		monthlyVolunteer: null,
		monthlyArtistic: null,

		// Ежегодные активности
		yearlyEvents: null,
		yearlyTravel: null,
		yearlyBookReading: null,

		// Tab 4
		height: null,
		weight: null,
		dominantHand: null,
		isAmbidextrous: null,
		chronicDiseases: null,
		smoking: null,
		alcohol: null,
		sports: null,
		isGamer: null
	});

	if (!profileSurvey) {
		profileSurvey = { ...getDefaultValues(), userId };
	}

	return {
		user,
		profileSurvey,
		undiagnosed,
		allowedPaths,
		isDevMode: env.MODE === 'DEV'
	};
};
