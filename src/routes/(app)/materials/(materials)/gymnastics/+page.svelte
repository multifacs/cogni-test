<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';

	let { data } = $props();
	const sex = data.user?.sex ?? 'male';
	const src = (n: number) => `/materials/ex${n}-${sex === 'female' ? 'f' : 'm'}.mp4`;
</script>

{#snippet video(n: number)}
	<video class="mx-auto rounded-xl" width="400" height="400" autoplay loop muted playsinline>
		<source src={src(n)} type="video/mp4" />
		{msg.arts_video_unsupported()}
	</video>
{/snippet}

{#if getLocale() === 'en'}
	<!-- EN-версия — МАШИННЫЙ ПЕРЕВОД; авторитетна русская версия ниже. -->
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<p class="italic opacity-70">{msg.arts_mt_disclaimer()}</p>

			<p>
				Regular exercise (not professional sport) improves cognitive functions by
				normalizing blood supply and increasing overall body tone.
			</p>

			<p><strong>Benefits of cervical spine exercises:</strong></p>
			<ul>
				<li>normalizes intracranial pressure</li>
				<li>improves vision, hearing, and memory</li>
				<li>increases performance</li>
				<li>restores the vestibular apparatus</li>
				<li>improves the condition of the thyroid gland</li>
				<li>normalizes sleep</li>
				<li>improves nutrition of the brain</li>
			</ul>

			<hr />

			<h2>Exercise 1</h2>
			<p><strong>Starting position:</strong> torso straight, chin lowered onto the chest.</p>
			<p><strong>Technique:</strong></p>
			<ol>
				<li>The chin lowers and reaches toward the chest</li>
				<li>Alternate tension and light relaxation</li>
				<li>Increase the effort slightly with each repetition</li>
			</ol>
			<blockquote>
				<p>
					<strong>Important!</strong> There should be tension in the neck, but no pain. If you
					have cervical spine problems, replace this with pushing the chin forward.
				</p>
			</blockquote>
			<p><strong>Repetitions:</strong> 15 (after 1–2 weeks you can increase to 30)</p>
			{@render video(1)}

			<hr />

			<h2>Exercise 2</h2>
			<p><strong>Starting position:</strong> torso straight, shoulders straightened.</p>
			<p><strong>Technique:</strong></p>
			<ol>
				<li>Tilt the head slightly back (do not throw it back!)</li>
				<li>Pull the chin up</li>
				<li>Hold for 1 second</li>
				<li>Release the tension slightly and pull up again</li>
			</ol>
			<p><strong>Repetitions:</strong> 15</p>
			{@render video(2)}

			<hr />

			<h2>Exercise 3</h2>
			<p><strong>Starting position:</strong> spine straight, shoulders motionless.</p>
			<p><strong>Technique:</strong></p>
			<ol>
				<li>Tilt the head to the right (do not turn it!)</li>
				<li>Try to touch the right shoulder</li>
				<li>Return to the starting position</li>
				<li>Repeat to the left side</li>
			</ol>
			<p>The range of motion will increase over time.</p>
			<p><strong>Repetitions:</strong> 10 in each direction</p>
			{@render video(3)}

			<hr />

			<h2>Exercise 4 (“Puppy”)</h2>
			<p><strong>Starting position:</strong> torso straight, head facing forward.</p>
			<p><strong>Technique:</strong></p>
			<ol>
				<li>
					Rotate the head around the nose as around an axis:
					<ul>
						<li>chin → up and to the right</li>
						<li>crown of the head → down and to the left</li>
						<li>eyes look up</li>
					</ul>
				</li>
				<li>Repeat in the opposite direction</li>
			</ol>
			<p><strong>Variations:</strong></p>
			<ul>
				<li>head level (looking straight ahead)</li>
				<li>head lowered (looking at the floor)</li>
				<li>head tilted back (looking at the ceiling)</li>
			</ul>
			<p><strong>Repetitions:</strong> 15</p>
			{@render video(4)}

			<hr />

			<h2>Exercise 5</h2>
			<p><strong>Starting position:</strong> torso straight, head in line with the spine.</p>
			<p><strong>Technique:</strong></p>
			<ol>
				<li>Slowly move your gaze to the right</li>
				<li>Turn the head as far as it will go</li>
				<li>Try to see what is behind you</li>
				<li>Return smoothly</li>
			</ol>
			<p><strong>Repetitions:</strong> 5–10 in each direction</p>
			{@render video(5)}

			<hr />

			<h2>Exercise 6 (circular movements)</h2>
			<p><strong>Technique:</strong></p>
			<ol>
				<li>
					Slow rolls of the head:
					<ul>
						<li>chin → toward the sternum</li>
						<li>to the right shoulder</li>
						<li>back of the head → toward the back</li>
						<li>to the left shoulder</li>
					</ul>
				</li>
				<li>Repeat in the reverse direction</li>
			</ol>
			<p>
				<strong>If you have neck problems:</strong> perform without tilting back, only side bends.
			</p>
			<p><strong>Repetitions:</strong> 5–7 in each direction</p>
			{@render video(6)}
		</article>
	</main>
{:else}
	<main class="main w-full">
		<article class="mx-auto prose prose-sm max-w-3xl md:prose-base">
			<!-- <h1>Гимнастика для шейного отдела</h1> -->

			<p>
				Регулярная зарядка (не профессиональный спорт) улучшает когнитивные функции за счёт
				нормализации кровоснабжения и увеличения тонуса организма.
			</p>

			<p><strong>Польза гимнастики для шейного отдела:</strong></p>
			<ul>
				<li>нормализует внутричерепное давление</li>
				<li>улучшает зрение, слух и память</li>
				<li>повышает работоспособность</li>
				<li>восстанавливает вестибулярный аппарат</li>
				<li>улучшает состояние щитовидной железы</li>
				<li>нормализует сон</li>
				<li>улучшает питание мозга</li>
			</ul>

			<hr />

			<h2>Упражнение 1</h2>
			<p><strong>Исходное положение:</strong> корпус прямой, подбородок опущен на грудь.</p>
			<p><strong>Техника выполнения:</strong></p>
			<ol>
				<li>Подбородок опускается и стремится к груди</li>
				<li>Чередуем напряжение и лёгкое расслабление</li>
				<li>С каждым повтором немного увеличиваем усилие</li>
			</ol>
			<blockquote>
				<p>
					<strong>Важно!</strong> В шее должно быть напряжение, но не боль. При проблемах с
					шейным отделом замените на вытягивание подбородка вперёд.
				</p>
			</blockquote>
			<p><strong>Повторения:</strong> 15 раз (через 1–2 недели можно увеличить до 30)</p>
			{@render video(1)}

			<hr />

			<h2>Упражнение 2</h2>
			<p><strong>Исходное положение:</strong> корпус прямой, плечи выпрямлены.</p>
			<p><strong>Техника выполнения:</strong></p>
			<ol>
				<li>Слегка отклоняем голову назад (не запрокидываем!)</li>
				<li>Тянем подбородок вверх</li>
				<li>Задерживаем на 1 секунду</li>
				<li>Чуть отпускаем напряжение и снова тянемся</li>
			</ol>
			<p><strong>Повторения:</strong> 15 раз</p>
			{@render video(2)}

			<hr />

			<h2>Упражнение 3</h2>
			<p><strong>Исходное положение:</strong> позвоночник прямой, плечи неподвижны.</p>
			<p><strong>Техника выполнения:</strong></p>
			<ol>
				<li>Наклоняем голову вправо (не поворачиваем!)</li>
				<li>Пытаемся коснуться правого плеча</li>
				<li>Возвращаемся в исходное положение</li>
				<li>Повторяем в левую сторону</li>
			</ol>
			<p>Со временем амплитуда увеличится.</p>
			<p><strong>Повторения:</strong> 10 раз в каждую сторону</p>
			{@render video(3)}

			<hr />

			<h2>Упражнение 4 («Щенок»)</h2>
			<p><strong>Исходное положение:</strong> корпус прямой, голова перед собой.</p>
			<p><strong>Техника выполнения:</strong></p>
			<ol>
				<li>
					Вращаем голову вокруг носа как вокруг оси:
					<ul>
						<li>подбородок → вправо-вверх</li>
						<li>макушка → влево-вниз</li>
						<li>глаза смотрят вверх</li>
					</ul>
				</li>
				<li>Повторяем в противоположную сторону</li>
			</ol>
			<p><strong>Варианты выполнения:</strong></p>
			<ul>
				<li>голова ровно (смотрим перед собой)</li>
				<li>голова опущена (смотрим в пол)</li>
				<li>голова отклонена назад (смотрим в потолок)</li>
			</ul>
			<p><strong>Повторения:</strong> 15 раз</p>
			{@render video(4)}

			<hr />

			<h2>Упражнение 5</h2>
			<p>
				<strong>Исходное положение:</strong> корпус прямой, голова на линии с позвоночником.
			</p>
			<p><strong>Техника выполнения:</strong></p>
			<ol>
				<li>Медленно уводим взгляд вправо</li>
				<li>Поворачиваем голову до упора</li>
				<li>Пытаемся увидеть, что за спиной</li>
				<li>Плавно возвращаемся</li>
			</ol>
			<p><strong>Повторения:</strong> 5–10 раз в каждую сторону</p>
			{@render video(5)}

			<hr />

			<h2>Упражнение 6 (круговые движения)</h2>
			<p><strong>Техника выполнения:</strong></p>
			<ol>
				<li>
					Медленные перекаты головы:
					<ul>
						<li>подбородок → к грудине</li>
						<li>к правому плечу</li>
						<li>затылок → к спине</li>
						<li>к левому плечу</li>
					</ul>
				</li>
				<li>Повторяем в обратном направлении</li>
			</ol>
			<p>
				<strong>При проблемах с шеей:</strong> выполняем без наклона назад, только боковые наклоны.
			</p>
			<p><strong>Повторения:</strong> 5–7 раз в каждую сторону</p>
			{@render video(6)}
		</article>
	</main>
{/if}
