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
				One of the brain areas that notably suffers with age is the
				<strong>hippocampus</strong>. It is responsible for spatial orientation, but not
				only that!
			</p>

			<p>
				This part of the brain is also involved in transferring short-term memories into
				long-term memory and is responsible for critical thinking. Training this brain area
				is extremely important!
			</p>

			<p>
				Today we all rely on navigators and online maps. But if you are heading to a new
				place, try
				<strong>not using a map</strong>.
			</p>

			<ol>
				<li>Look up in advance how to get to your destination.</li>
				<li>
					If it is hard to remember — draw a map (and leave it at home!). By drawing it,
					you will remember the route better.
				</li>
				<li>Get to your destination from memory!</li>
				<li>
					On the way, pay attention to vivid details so it is easier to find your way
					back.
				</li>
			</ol>

			<p>
				The first time, allow yourself a little extra time so that you have a chance to “get
				slightly lost and found again” without the help of gadgets.
			</p>

			<p>
				Don’t be afraid — your phone is always with you. But give your brain a chance to
				remember what it is like to find your way on your own!
			</p>
		</article>
	</main>
{:else}
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<!-- <h1>Ориентация без навигатора</h1> -->

			<p>
				Одна из областей мозга, которая значимо страдает с возрастом, — это <strong
					>гиппокамп</strong
				>. Он отвечает за пространственную ориентацию, но не только!
			</p>

			<p>
				Этот отдел мозга также связан с переходом кратковременной памяти в долговременную и
				отвечает за критическое мышление. Тренировка этой области мозга крайне важна!
			</p>

			<p>
				Сегодня мы все полагаемся на навигаторы и онлайн-карты. Но если вы отправляетесь в
				новое место, попробуйте <strong>не использовать карту</strong>.
			</p>

			<ol>
				<li>Посмотрите заранее, как добраться до места назначения.</li>
				<li>
					Если запомнить сложно — нарисуйте карту (и оставьте её дома!). Рисуя, вы лучше
					запомните путь.
				</li>
				<li>Доберитесь до намеченного места по памяти!</li>
				<li>По пути обращайте внимание на яркие детали, чтобы легче было вернуться.</li>
			</ol>

			<p>
				В первый раз заложите себе немного больше времени, чтобы иметь возможность
				«чуть-чуть заблудиться и найтись» без помощи гаджетов.
			</p>

			<p>
				Не бойтесь — ваш телефон всегда с вами. Но дайте мозгу шанс вспомнить, как это —
				ориентироваться самому!
			</p>
		</article>
	</main>
{/if}
