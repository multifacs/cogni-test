import * as m from '$lib/paraglide/messages.js';

// i18n (Фаза 2): подписи полей анкеты — типизированные сообщения Paraglide.
// SURVEY_FIELD_LABELS остаётся Record<string, string> для совместимости
// потребителей, но значения ленивые (getters): модуль кешируется на сервере
// между запросами, а локаль Paraglide request-scoped (AsyncLocalStorage) —
// инлайн значений захватил бы локаль первого запроса навсегда.
const LABELS: Record<string, () => string> = {
	birthCity: m.survey_field_birth_city,
	currentCityType: m.survey_field_current_city_type,
	education: m.survey_field_education,
	yearsNotQualified: m.survey_field_years_not_qualified,
	yearsQualifiedApplied: m.survey_field_years_qualified_applied,
	yearsQualifiedNonApplied: m.survey_field_years_qualified_non_applied,
	yearsProfessional: m.survey_field_years_professional,
	yearsHighResponsibility: m.survey_field_years_high_responsibility,
	currentOccupation: m.survey_field_current_occupation,
	jobPosition: m.survey_field_job_position,
	weeklyReading: m.survey_field_weekly_reading,
	weeklyHousework: m.survey_field_weekly_housework,
	weeklyHobby: m.survey_field_weekly_hobby,
	weeklyTech: m.survey_field_weekly_tech,
	monthlySocial: m.survey_field_monthly_social,
	monthlyCulture: m.survey_field_monthly_culture,
	monthlyGardening: m.survey_field_monthly_gardening,
	monthlyCaring: m.survey_field_monthly_caring,
	monthlyVolunteer: m.survey_field_monthly_volunteer,
	monthlyArtistic: m.survey_field_monthly_artistic,
	yearlyEvents: m.survey_field_yearly_events,
	yearlyTravel: m.survey_field_yearly_travel,
	yearlyBookReading: m.survey_field_yearly_book_reading,
	height: m.survey_field_height,
	weight: m.survey_field_weight,
	dominantHand: m.survey_field_dominant_hand,
	isAmbidextrous: m.survey_field_is_ambidextrous,
	chronicDiseases: m.survey_field_chronic_diseases,
	smoking: m.survey_field_smoking,
	alcohol: m.survey_field_alcohol,
	sports: m.survey_field_sports,
	isGamer: m.survey_field_is_gamer,
	gtoId: m.survey_field_gto_id
};

export const SURVEY_FIELD_LABELS: Record<string, string> = Object.defineProperties(
	{},
	Object.fromEntries(
		Object.entries(LABELS).map(([key, fn]) => [
			key,
			{
				get: () => fn(),
				enumerable: true
			}
		])
	)
) as Record<string, string>;

export function missingFieldLabels(fields: string[]): string {
	if (fields.length === 0) return m.survey_all_fields_filled();
	return fields.map((key) => SURVEY_FIELD_LABELS[key] ?? key).join(', ');
}
