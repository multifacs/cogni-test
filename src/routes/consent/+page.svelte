<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';
</script>

{#if getLocale() === 'en'}
	<!-- EN-версия — МАШИННЫЙ ПЕРЕВОД; первая строка — дисклеймер. Юридически
	     значима только русская версия ниже. -->
	<section
		class="mx-auto flex max-w-3xl flex-col items-center gap-2 space-y-4 overflow-y-auto p-6 text-justify text-sm leading-relaxed"
	>
		<h1 class="mb-6 text-center text-2xl font-semibold">
			Consent to participate in the research and to the processing of personal data
		</h1>

		<p class="italic opacity-80">
			This is a machine translation of the original Russian consent document; the Russian
			version is the authoritative one.
		</p>

		<p>
			Your participation in the research involves taking tests aimed at determining cognitive
			abilities.
		</p>

		<p>
			The research is expected to produce results that may be applicable to improving human
			cognitive functions, performance, and stress resistance.
		</p>

		<p>
			The information obtained during the research
			<strong> will not contain personal data of the participants.</strong>
			All information is used exclusively for scientific research purposes in an anonymized form.
			Your personal data will not be mentioned anywhere in connection with the results of the research.
			All data collected during the experiment will be presented only in aggregated form and will
			be available exclusively to the research group.
		</p>

		<p>
			By agreeing to participate in the research, you give the researchers consent to access
			your personal data and to process it in accordance with the current legislation, as well
			as to transfer such information to third parties in cases provided for by the
			legislation of the Russian Federation, or in an anonymized form.
		</p>

		<p>
			By pressing the <strong>“I Agree”</strong> button, you consent to the processing of your personal
			data, that is, the performance, among other things, of the following actions: processing (including
			collection, systematization, accumulation, storage, clarification (updating, modification),
			use, anonymization, blocking, and destruction of personal data).
		</p>

		<p>
			A general description of these processing methods is given in Federal Law No. 152-FZ of
			27.07.2006 “On Personal Data”. You also consent to the transfer of such information to
			third parties in cases established by regulatory documents of higher authorities and by
			the legislation.
		</p>

		<p>
			This consent is <strong>valid indefinitely</strong> and may be withdrawn by you at any time
			by the personal data subject submitting a written statement.
		</p>

		<Button color="red" goto="/">{msg.exr_back()}</Button>
	</section>
{:else}
	<section
		class="mx-auto flex max-w-3xl flex-col items-center gap-2 space-y-4 overflow-y-auto p-6 text-justify text-sm leading-relaxed"
	>
		<h1 class="mb-6 text-center text-2xl font-semibold">
			Согласие на участие в исследовании и обработку персональных данных
		</h1>

		<p>
			Ваше участие в исследовании предполагает прохождение тестов, направленных на определение
			когнитивных способностей.
		</p>

		<p>
			В ходе исследования ожидается получение результатов, которые могут быть применимы для
			улучшения когнитивных функций человека, повышения работоспособности и
			стрессоустойчивости.
		</p>

		<p>
			Полученная в ходе исследования информация
			<strong> не будет содержать персональных данных участников.</strong>
			Все сведения используются исключительно в научно-исследовательских целях в обезличенном виде.
			Ваши персональные данные не будут упомянуты где-либо в связи с результатами исследования.
			Все данные, собранные в ходе эксперимента, будут представлены только в агрегированном виде
			и доступны исключительно исследовательской группе.
		</p>

		<p>
			Соглашаясь на участие в исследовании, Вы даёте согласие исследователям на ознакомление с
			Вашими персональными данными и их обработку в соответствии с действующим
			законодательством, а также на передачу такой информации третьим лицам в случаях,
			предусмотренных законодательством Российской Федерации либо в обезличенном виде.
		</p>

		<p>
			Нажимая на кнопку <strong>«Согласен»</strong>, Вы даёте согласие на обработку своих
			персональных данных, то есть совершение, в том числе, следующих действий: обработку
			(включая сбор, систематизацию, накопление, хранение, уточнение (обновление, изменение),
			использование, обезличивание, блокирование, уничтожение персональных данных).
		</p>

		<p>
			Общее описание указанных способов обработки приведено в Федеральном законе от 27.07.2006
			№ 152-ФЗ «О персональных данных». Также Вы даёте согласие на передачу такой информации
			третьим лицам в случаях, установленных нормативными документами вышестоящих органов и
			законодательством.
		</p>

		<p>
			Настоящее согласие действует <strong>бессрочно</strong> и может быть отозвано Вами в любое
			время путём подачи письменного заявления субъектом персональных данных.
		</p>

		<Button color="red" goto="/">{msg.exr_back()}</Button>
	</section>
{/if}
