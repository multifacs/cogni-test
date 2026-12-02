import { StreamEngine, type StreamType } from '$lib/cognitive/stream';
import { SearchEngine } from '$lib/cognitive/search';
import { ChoiceEngine } from '$lib/cognitive/choice';
import { nativePayload } from '$lib/cognitive/native';

export function generateGtoAutoplay(type: string) {
	const seed = crypto.randomUUID();

	if (type === 'munsterberg') {
		const engine = new SearchEngine('munsterberg', seed);
		engine.start(0);
		let now = 0;
		while (engine.phase !== 'finished') {
			const targets = engine.board!.targets.map((target) => target.path);
			for (const target of targets) engine.select(target, (now += 1000));
		}
		return engine.payload();
	}

	if (type === 'ravenMatrices') {
		const engine = new ChoiceEngine('raven-matrices', seed);
		let now = 0;
		engine.start(now);
		while (engine.phase !== 'finished') {
			engine.answer(engine.tasks[engine.index].correctIndex, (now += 1000));
			engine.tick((now += 500));
		}
		return engine.payload();
	}

	if (type === 'campimetry') {
		const colors = ['dark-green', 'dark-red', 'light-blue', 'yellow', 'purple', 'orange'];
		const results = colors.flatMap((color, index) =>
			[1, 2].map((stage) => ({
				attempt: index * 2 + stage - 1,
				stage,
				silhouette: 'bird',
				color,
				channel: 'a',
				op: stage === 1 ? '+' : '-',
				delta: 1,
				time: 1000
			}))
		);
		return nativePayload('campimetry-test', results);
	}

	if (!['stroop', 'math', 'memory', 'swallow'].includes(type)) {
		throw new Error('Unsupported GTO test');
	}
	const engine = new StreamEngine(type as StreamType, seed);
	let now = 0;
	engine.start(now);
	if (type === 'memory') {
		engine.tick(20000);
		engine.tick((now = 23000));
	}
	while (engine.phase !== 'finished') {
		if (engine.phase === 'intro') engine.start(now);
		if (engine.phase === 'answer') {
			now += 700;
			engine.answer(engine.stimulus!.expected, now);
			if (type !== 'memory' && now + 700 >= engine.deadline) {
				engine.tick((now = engine.deadline));
			}
		}
	}
	return engine.payload();
}
