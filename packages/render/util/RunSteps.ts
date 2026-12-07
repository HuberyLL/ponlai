// Runs a builder's steps, a generator's, to the end at once.
//
// Builders that run in idle time are generators of small steps (Steps.ts, characters/FigureAge.ts,
// the sea's life's layout); a first build, and a node tool, runs the same generator to the end in
// one go. Plain code, free of three.js, so the headless entry point (data.ts) exports it.

/** Runs a builder's steps to the end at once, and returns its result. */
export function runSteps<T>( steps: Generator<unknown, T> ): T {

	let next = steps.next();
	while ( ! next.done ) next = steps.next();
	return next.value;

}
