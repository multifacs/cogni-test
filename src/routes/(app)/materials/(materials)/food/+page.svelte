<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';
</script>

{#if getLocale() === 'en'}
	<!-- EN-версия — МАШИННЫЙ ПЕРЕВОД; авторитетна русская версия ниже. -->
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<p class="italic opacity-70">{msg.arts_mt_disclaimer()}</p>

			<h2>Key findings of research</h2>
			<ul>
				<li>Diet quality directly affects the risk of cognitive impairment</li>
				<li>Whole foods are more effective than individual supplements</li>
				<li>The Western diet (fast food, sweets) accelerates brain aging</li>
			</ul>

			<h2>Best diets for the brain</h2>
			<h3>Mediterranean</h3>
			<ul>
				<li>Vegetables and fruit: 5+ servings per day</li>
				<li>Extra virgin olive oil</li>
				<li>Fish 2–3 times a week</li>
				<li>Minimal red meat</li>
			</ul>

			<h3>MIND diet</h3>
			<ul>
				<li>A combination of the Mediterranean and DASH diets</li>
				<li>10+ groups of neuroprotective foods</li>
				<li>Reduces the risk of Alzheimer’s disease by 53%</li>
			</ul>

			<h2>Top-5 foods for cognitive health</h2>
			<ol>
				<li><strong>Walnuts</strong> — record holders for polyphenols</li>
				<li><strong>Berries</strong> — a source of flavonoids</li>
				<li><strong>Oily fish</strong> — omega-3 for neurons</li>
				<li><strong>Leafy greens</strong> — folates and vitamin K</li>
				<li><strong>Cocoa</strong> — improves blood supply to the brain</li>
			</ol>

			<h2>Drinks and the brain</h2>
			<table>
				<thead>
					<tr>
						<th>Drink</th>
						<th>Effect</th>
						<th>Recommendation</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Green tea</td>
						<td>Lower dementia risk</td>
						<td>1–2 cups a day</td>
					</tr>
					<tr>
						<td>Coffee</td>
						<td>Conflicting evidence</td>
						<td>Up to 3–5 cups</td>
					</tr>
					<tr>
						<td>Alcohol</td>
						<td>Raises the risk</td>
						<td>Better to avoid</td>
					</tr>
				</tbody>
			</table>

			<h2>Main dangers</h2>
			<ul>
				<li>Ultra-processed foods</li>
				<li>Excess sugar</li>
				<li>Trans fats</li>
				<li>Alcohol in large amounts</li>
			</ul>

			<blockquote>
				<p>“We are what we eat” (Hippocrates)</p>
			</blockquote>

			<h2>Practical tips</h2>
			<ol>
				<li>80% of your plate — plant-based food</li>
				<li>Fish 2–3 times a week</li>
				<li>Nuts as a daily snack</li>
				<li>Olive oil instead of butter</li>
				<li>Completely avoid industrially produced sweets</li>
			</ol>

			<h2>A comprehensive approach</h2>
			<p>Nutrition works best in combination with:</p>
			<ul>
				<li>physical activity</li>
				<li>social activity</li>
				<li>quality sleep</li>
				<li>stress management</li>
			</ul>
		</article>
	</main>
{:else}
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<!-- <h1>Питание и здоровье мозга: научный подход</h1> -->

			<h2>Основные выводы исследований</h2>
			<ul>
				<li>Качество питания напрямую влияет на риск когнитивных нарушений</li>
				<li>Цельные пищевые продукты эффективнее отдельных добавок</li>
				<li>Западная диета (фастфуд, сладости) ускоряет старение мозга</li>
			</ul>

			<h2>Лучшие диеты для мозга</h2>
			<h3>Средиземноморская</h3>
			<ul>
				<li>Овощи и фрукты: 5+ порций в день</li>
				<li>Оливковое масло extra virgin</li>
				<li>Рыба 2–3 раза в неделю</li>
				<li>Минимум красного мяса</li>
			</ul>

			<h3>Диета MIND</h3>
			<ul>
				<li>Комбинация средиземноморской и DASH-диеты</li>
				<li>10+ групп нейропротекторных продуктов</li>
				<li>Снижает риск болезни Альцгеймера на 53%</li>
			</ul>

			<h2>Топ-5 продуктов для когнитивного здоровья</h2>
			<ol>
				<li><strong>Грецкие орехи</strong> — рекордсмены по полифенолам</li>
				<li><strong>Ягоды</strong> — источник флавоноидов</li>
				<li><strong>Жирная рыба</strong> — Омега-3 для нейронов</li>
				<li><strong>Листовая зелень</strong> — фолаты и витамин K</li>
				<li><strong>Какао</strong> — улучшает кровоснабжение мозга</li>
			</ol>

			<h2>Напитки и мозг</h2>
			<table>
				<thead>
					<tr>
						<th>Напиток</th>
						<th>Эффект</th>
						<th>Рекомендация</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Зелёный чай</td>
						<td>Снижение риска деменции</td>
						<td>1–2 чашки в день</td>
					</tr>
					<tr>
						<td>Кофе</td>
						<td>Спорные данные</td>
						<td>До 3–5 чашек</td>
					</tr>
					<tr>
						<td>Алкоголь</td>
						<td>Повышает риск</td>
						<td>Лучше исключить</td>
					</tr>
				</tbody>
			</table>

			<h2>Главные опасности</h2>
			<ul>
				<li>Ультраобработанные продукты</li>
				<li>Избыток сахара</li>
				<li>Трансжиры</li>
				<li>Алкоголь в больших количествах</li>
			</ul>

			<blockquote>
				<p>«Мы — то, что мы едим» (Гиппократ)</p>
			</blockquote>

			<h2>Практические советы</h2>
			<ol>
				<li>80% тарелки — растительная пища</li>
				<li>Рыба 2–3 раза в неделю</li>
				<li>Орехи как ежедневный перекус</li>
				<li>Оливковое масло вместо сливочного</li>
				<li>Полный отказ от промышленных сладостей</li>
			</ol>

			<h2>Комплексный подход</h2>
			<p>Питание работает эффективнее в сочетании с:</p>
			<ul>
				<li>физической активностью</li>
				<li>социальной активностью</li>
				<li>качественным сном</li>
				<li>управлением стрессом</li>
			</ul>
		</article>
	</main>
{/if}
