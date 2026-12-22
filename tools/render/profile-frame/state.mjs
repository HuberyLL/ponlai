// tools/render/profile-frame.mjs's state that several of its modules set during a run.
//
// An ES module's own `let` can be set only by that module, so what main and the other modules both
// set lives here, one field each.

import { IDLE_WAIT } from './options.mjs';

export const state = {
	// the wait for an idle GPU before a page load (s); 0 once the run found the GPU busy for a
	// minute, so it does not wait again before every load
	idleWaitLoad: Math.min( IDLE_WAIT, 20 ),
	// the run's own idle check (main), taken just before the first load: it stands for that load's
	// check
	startIdle: null,
	headedAnnounced: false,
	// the run's browser process, whose clients the idle check leaves out
	runChromePid: null,
	timeline: null,
	// --scales: added to every page's url as `dpr`
	renderScale: null,
	// whether a second lost scene, or an idle check that found the GPU busy, stopped the run
	stopRun: false,
	// closes the browser and opens it again; `openPages` gives the pages open in it
	reopen: null,
	openPages: () => [],
	// <out>/scenes.jsonl, appended as each scene finishes, so a run that dies still leaves what it
	// measured
	scenesFile: null,
	// the lock's label, and when the current hold started (set by main when it first holds the lock)
	lockLabel: null,
	holdStart: 0,
	// set by main once it holds the lock: the first runner's first scene goes on under that hold
	// (main has just checked the GPU for idle)
	freshHold: false,
};
