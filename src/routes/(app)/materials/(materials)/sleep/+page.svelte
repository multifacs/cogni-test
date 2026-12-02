<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';
</script>

{#if getLocale() === 'en'}
	<!-- EN-версия — МАШИННЫЙ ПЕРЕВОД; авторитетна русская версия ниже. -->
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<p class="italic opacity-70">{msg.arts_mt_disclaimer()}</p>

			<blockquote>
				<p>
					“No one knows exactly why we sleep, but without sleep a person dies within a few
					days”
				</p>
			</blockquote>

			<h2>Basic facts about sleep</h2>
			<ul>
				<li>All animals sleep, obeying <strong>circadian rhythms</strong></li>
				<li>
					Consequences of sleep deprivation:
					<ul>
						<li>loss of attention and worsening memory</li>
						<li>development of Alzheimer’s disease</li>
						<li>increased risk of cardiovascular diseases</li>
						<li>weakened immunity</li>
						<li>irritability and stress</li>
					</ul>
				</li>
			</ul>

			<h3>Gender differences</h3>
			<ul>
				<li>60% of older women suffer from insomnia</li>
				<li>Women need more sleep (especially during hormonal changes)</li>
				<li>After the age of 50, the need for quality sleep increases</li>
			</ul>

			<h2>The ideal sleep schedule</h2>
			<table>
				<thead>
					<tr>
						<th>Parameter</th>
						<th>Recommendation</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Duration</td>
						<td>7–9 hours</td>
					</tr>
					<tr>
						<td>Best time</td>
						<td>22:00–2:00 (the deepest sleep)</td>
					</tr>
					<tr>
						<td>Conditions</td>
						<td>Complete darkness (for melatonin production)</td>
					</tr>
					<tr>
						<td>Temperature</td>
						<td>18–22 °C</td>
					</tr>
				</tbody>
			</table>

			<h2>4 golden rules of healthy sleep</h2>
			<ol>
				<li>
					<strong>Go to bed before 22:00</strong> — you will get more done during the day with
					a clear head
				</li>
				<li><strong>Digital detox</strong> — put the gadgets away an hour before bed</li>
				<li>
					<strong>The perfect atmosphere</strong> — a ventilated room, complete darkness
				</li>
				<li>
					<strong>An evening ritual</strong> — a signal to your body to prepare for sleep
				</li>
			</ol>

			<hr />

			<h2>Additional materials</h2>

			<h3>Why do we sleep?</h3>
			<p>The brain never rests completely. During sleep:</p>
			<ul>
				<li>the intercellular space is cleared</li>
				<li>short-term memory is transferred into long-term memory</li>
				<li>emotional reactivity is normalized</li>
			</ul>

			<h3>Why do women need more sleep?</h3>
			<ol>
				<li><strong>Hormonal fluctuations</strong> (cycle, pregnancy, menopause)</li>
				<li><strong>Light sleep</strong> — they wake up more often from irritants</li>
				<li>
					<strong>Emotional processing</strong> — a greater load on the nervous system
				</li>
				<li><strong>Multitasking</strong> — leads to “mental fatigue”</li>
			</ol>

			<h3>Melatonin — the hormone of youth and sleep</h3>
			<p><strong>How to boost it naturally:</strong></p>
			<ul>
				<li>sleep in complete darkness</li>
				<li>go to bed before 22:00</li>
				<li>
					eat foods containing tryptophan:
					<ul>
						<li>cottage cheese</li>
						<li>nuts</li>
						<li>bananas</li>
						<li>cherries</li>
					</ul>
				</li>
				<li>give up gadgets 1.5–2 hours before bed</li>
			</ul>

			<h3>Why can’t you fall asleep early?</h3>
			<p><strong>5 main reasons:</strong></p>
			<ol>
				<li>a habit of going to bed late</li>
				<li>blue light from gadgets</li>
				<li>stress and anxiety</li>
				<li>lack of physical activity during the day</li>
				<li>an irregular schedule</li>
			</ol>
			<p>
				<strong>Solution:</strong> gradually shift your bedtime by 15–30 minutes every 2–3 days
				+ digital hygiene.
			</p>

			<blockquote>
				<p>Healthy sleep is the foundation of physical and mental well-being!</p>
			</blockquote>
		</article>
	</main>
{:else}
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<blockquote>
				<p>
					«Никто точно не знает, зачем мы спим, но без сна человек умирает через несколько
					дней»
				</p>
			</blockquote>

			<h2>Основные факты о сне</h2>
			<ul>
				<li>Все животные спят, подчиняясь <strong>циркадным ритмам</strong></li>
				<li>
					Последствия недосыпа:
					<ul>
						<li>потеря внимания и ухудшение памяти</li>
						<li>развитие болезни Альцгеймера</li>
						<li>повышенный риск сердечно-сосудистых заболеваний</li>
						<li>ослабленный иммунитет</li>
						<li>раздражительность и стресс</li>
					</ul>
				</li>
			</ul>

			<h3>Гендерные различия</h3>
			<ul>
				<li>60% женщин старшего возраста страдают бессонницей</li>
				<li>Женщинам нужно больше сна (особенно при гормональных изменениях)</li>
				<li>После 50 лет потребность в качественном сне возрастает</li>
			</ul>

			<h2>Идеальный режим сна</h2>
			<table>
				<thead>
					<tr>
						<th>Параметр</th>
						<th>Рекомендация</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Продолжительность</td>
						<td>7–9 часов</td>
					</tr>
					<tr>
						<td>Лучшее время</td>
						<td>22:00–2:00 (самый глубокий сон)</td>
					</tr>
					<tr>
						<td>Условия</td>
						<td>Полная темнота (для выработки мелатонина)</td>
					</tr>
					<tr>
						<td>Температура</td>
						<td>18–22 °C</td>
					</tr>
				</tbody>
			</table>

			<h2>4 золотых правила здорового сна</h2>
			<ol>
				<li><strong>Ложиться до 22:00</strong> — успеете больше днём с ясной головой</li>
				<li><strong>Цифровой детокс</strong> — убрать гаджеты за час до сна</li>
				<li><strong>Идеальная атмосфера</strong> — проветренная комната, полная темнота</li>
				<li><strong>Вечерний ритуал</strong> — сигнал организму для подготовки ко сну</li>
			</ol>

			<hr />

			<h2>Дополнительные материалы</h2>

			<h3>Зачем мы спим?</h3>
			<p>Мозг никогда не отдыхает полностью. Во сне:</p>
			<ul>
				<li>очищается межклеточное пространство</li>
				<li>кратковременная память переходит в долговременную</li>
				<li>нормализуется эмоциональная реактивность</li>
			</ul>

			<h3>Почему женщинам нужно больше сна?</h3>
			<ol>
				<li><strong>Гормональные колебания</strong> (цикл, беременность, менопауза)</li>
				<li><strong>Чуткий сон</strong> — чаще просыпаются от раздражителей</li>
				<li>
					<strong>Эмоциональная переработка</strong> — большая нагрузка на нервную систему
				</li>
				<li><strong>Многозадачность</strong> — приводит к «умственной усталости»</li>
			</ol>

			<h3>Мелатонин — гормон молодости и сна</h3>
			<p><strong>Как повысить естественно:</strong></p>
			<ul>
				<li>спать в полной темноте</li>
				<li>ложиться до 22:00</li>
				<li>
					употреблять продукты с триптофаном:
					<ul>
						<li>творог</li>
						<li>орехи</li>
						<li>бананы</li>
						<li>вишня</li>
					</ul>
				</li>
				<li>отказ от гаджетов за 1,5–2 часа до сна</li>
			</ul>

			<h3>Почему не получается заснуть рано?</h3>
			<p><strong>5 основных причин:</strong></p>
			<ol>
				<li>привычка позднего отхода ко сну</li>
				<li>синий свет от гаджетов</li>
				<li>стресс и тревожность</li>
				<li>недостаток физической активности днём</li>
				<li>нерегулярный график</li>
			</ol>
			<p>
				<strong>Решение:</strong> постепенно сдвигать время засыпания на 15–30 минут каждые 2–3
				дня + цифровая гигиена.
			</p>

			<blockquote>
				<p>Здоровый сон — основа физического и психического благополучия!</p>
			</blockquote>
		</article>
	</main>
{/if}
