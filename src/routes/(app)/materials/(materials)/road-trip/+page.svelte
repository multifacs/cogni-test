<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';
</script>

{#if getLocale() === 'en'}
	<!-- EN-версия — МАШИННЫЙ ПЕРЕВОД; авторитетна русская версия ниже. -->
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<p class="italic opacity-70">{msg.arts_mt_disclaimer()}</p>

			<p>
				Verbal skills are one of our most important everyday tools. By the age of 35–40 we
				have accumulated a huge stock of words, which depends on our lifestyle and
				profession. But over the years this skill may become slightly weaker.
			</p>

			<p>
				Every day, on your way to or from work, try playing a small game —
				<strong>“Decode the Abbreviation”</strong>!
			</p>

			<p>
				In the city we see thousands of license plates containing three-letter codes. Come
				up with what they might mean.
			</p>

			<blockquote>
				<ul>
					<li>“МО 402 Н” — Ministry of Education and Science</li>
					<li>“СА 375 Е” — Strategic Academic Unit</li>
					<li>“ЕА 564 О” — Jewish Autonomous Region</li>
				</ul>
			</blockquote>

			<p>Try to find at least 5 such codes during the day and invent their meanings.</p>

			<p>
				In the evening, try to recall at least 3 of them. This is a good exercise for memory
				and imagination!
			</p>
		</article>
	</main>
{:else}
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<!-- <h1>Расшифруй аббревиатуру</h1> -->

			<p>
				У нас есть один из главных инструментов каждого дня — наши вербальные навыки. К
				35–40 годам у нас накапливается огромный запас слов, который зависит от образа жизни
				и профессии. Но с годами этот навык может стать чуть слабее.
			</p>

			<p>
				Попробуйте каждый день по дороге на работу или обратно сыграть в небольшую игру —
				<strong>«Расшифруй аббревиатуру»</strong>!
			</p>

			<p>
				В городе мы видим тысячи номерных знаков, в которых есть трёхбуквенные коды.
				Придумайте, что они могут означать.
			</p>

			<blockquote>
				<ul>
					<li>«МО 402 Н» — Министерство образования и науки</li>
					<li>«СА 375 Е» — Стратегическая академическая единица</li>
					<li>«ЕА 564 О» — Еврейская автономная область</li>
				</ul>
			</blockquote>

			<p>Постарайтесь за день найти хотя бы 5 таких кодов и придумать их расшифровку.</p>

			<p>
				Вечером попробуйте вспомнить хотя бы 3 из них. Это хорошая тренировка памяти и
				фантазии!
			</p>
		</article>
	</main>
{/if}
