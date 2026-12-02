<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';
</script>

{#if getLocale() === 'en'}
	<!-- EN-версия — МАШИННЫЙ ПЕРЕВОД; авторитетна русская версия ниже. -->
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<p class="italic opacity-70">{msg.arts_mt_disclaimer()}</p>

			<h2>Risks of digital technology</h2>
			<p>Modern devices pose threats to:</p>
			<ul>
				<li>
					<strong>cognitive health</strong>:
					<ul>
						<li>reduced concentration and performance</li>
						<li>worsening memory</li>
					</ul>
				</li>
				<li>
					<strong>mental state</strong>:
					<ul>
						<li>increased stress and anxiety</li>
						<li>risk of depression</li>
					</ul>
				</li>
				<li>
					<strong>physical health</strong>:
					<ul>
						<li>sleep disruption → metabolic problems</li>
						<li>weakened immunity</li>
						<li>risk of Alzheimer’s disease</li>
					</ul>
				</li>
			</ul>

			<h2>4 pillars of digital hygiene</h2>

			<h3>Time control</h3>
			<ul>
				<li>Take “digital detoxes” — a complete break from gadgets for a set period</li>
				<li>Use screen-time tracking apps</li>
				<li>
					Introduce “analog hours” into your schedule — replace digital devices with
					analog ones (for example, read a paper book instead of a digital one)
				</li>
			</ul>

			<h3>Minimizing distractions</h3>
			<table>
				<thead>
					<tr>
						<th>What to do</th>
						<th>How to implement</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Turn off notifications</td>
						<td>Keep only emergency alerts</td>
					</tr>
					<tr>
						<td>Block social media</td>
						<td>Use focus modes</td>
					</tr>
					<tr>
						<td>Create gadget-free zones</td>
						<td>Kitchen, bedroom, bathroom</td>
					</tr>
				</tbody>
			</table>

			<h3>Content filtering</h3>
			<ul>
				<li>Unsubscribe from toxic accounts</li>
				<li>Limit mindless scrolling</li>
				<li>
					Sort your subscriptions by category:
					<ul>
						<li>educational</li>
						<li>professional</li>
						<li>creative</li>
					</ul>
				</li>
			</ul>

			<h3>Protecting sleep (the most important!)</h3>
			<p>5 golden rules:</p>
			<ol>
				<li><strong>Digital sunset</strong> — no gadgets 30–60 minutes before bed</li>
				<li><strong>Night mode</strong> — blue light filter + dark theme</li>
				<li><strong>Calm content</strong> — no dramas or intense games</li>
				<li><strong>The perfect bedroom</strong> — complete darkness, no blinking LEDs</li>
				<li><strong>A separate alarm clock</strong> — the phone charges in another room</li>
			</ol>

			<h3>Additional tips</h3>
			<ul>
				<li>Take “technology breaks” every 45–60 minutes of work</li>
				<li>
					Try “analog” alternatives:
					<ul>
						<li>paper books instead of e-books</li>
						<li>board games instead of mobile ones</li>
					</ul>
				</li>
				<li>Introduce a one-day-a-week “digital fast”</li>
			</ul>

			<blockquote>
				<p>
					“The best technology is the one you don’t notice when you don’t need it”
					(Clifford Nass)
				</p>
			</blockquote>
		</article>
	</main>
{:else}
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<!-- <h1>Цифровая гигиена: как сохранить здоровье в эпоху гаджетов</h1> -->

			<h2>Риски цифровых технологий</h2>
			<p>Современные устройства несут угрозы для:</p>
			<ul>
				<li>
					<strong>когнитивного здоровья</strong>:
					<ul>
						<li>снижение концентрации и производительности</li>
						<li>ухудшение памяти</li>
					</ul>
				</li>
				<li>
					<strong>психического состояния</strong>:
					<ul>
						<li>повышенный стресс и тревожность</li>
						<li>риск депрессии</li>
					</ul>
				</li>
				<li>
					<strong>физического здоровья</strong>:
					<ul>
						<li>нарушение сна → проблемы с метаболизмом</li>
						<li>ослабление иммунитета</li>
						<li>риск болезни Альцгеймера</li>
					</ul>
				</li>
			</ul>

			<h2>4 столпа цифровой гигиены</h2>

			<h3>Контроль времени</h3>
			<ul>
				<li>
					Устраивать «цифровые детоксы» — полный отказ от гаджетов на определённый период
				</li>
				<li>Использовать приложения для учёта экранного времени</li>
				<li>
					Вводить «аналоговые часы» в расписании — заменять цифровые устройства
					аналоговыми (например, чтение бумажной книги вместо цифровой)
				</li>
			</ul>

			<h3>Минимизация отвлечений</h3>
			<table>
				<thead>
					<tr>
						<th>Что делать</th>
						<th>Как реализовать</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Отключить уведомления</td>
						<td>Оставить только экстренные оповещения</td>
					</tr>
					<tr>
						<td>Блокировать соцсети</td>
						<td>Использовать focus-режимы</td>
					</tr>
					<tr>
						<td>Создать зоны без гаджетов</td>
						<td>Кухня, спальня, ванная</td>
					</tr>
				</tbody>
			</table>

			<h3>Фильтрация контента</h3>
			<ul>
				<li>Отписаться от токсичных аккаунтов</li>
				<li>Ограничить бессмысленный скроллинг</li>
				<li>
					Сортировать подписки по категориям:
					<ul>
						<li>образовательные</li>
						<li>профессиональные</li>
						<li>творческие</li>
					</ul>
				</li>
			</ul>

			<h3>Защита сна (самое важное!)</h3>
			<p>5 золотых правил:</p>
			<ol>
				<li><strong>Цифровой закат</strong> — никаких гаджетов за 30–60 минут до сна</li>
				<li><strong>Ночной режим</strong> — фильтр синего света + тёмная тема</li>
				<li><strong>Спокойный контент</strong> — никаких драм и интенсивных игр</li>
				<li>
					<strong>Идеальная спальня</strong> — полная темнота, отсутствие мигающих индикаторов
				</li>
				<li><strong>Отдельный будильник</strong> — телефон заряжается в другой комнате</li>
			</ol>

			<h3>Дополнительные советы</h3>
			<ul>
				<li>Используйте «технологические перерывы» каждые 45–60 минут работы</li>
				<li>
					Попробуйте «аналоговые» альтернативы:
					<ul>
						<li>бумажные книги вместо электронных</li>
						<li>настольные игры вместо мобильных</li>
					</ul>
				</li>
				<li>Введите «цифровое голодание» на 1 день в неделю</li>
			</ul>

			<blockquote>
				<p>
					«Лучшая технология — это та, которую вы не замечаете, когда она не нужна»
					(Клиффорд Насс)
				</p>
			</blockquote>
		</article>
	</main>
{/if}
