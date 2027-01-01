// The project's values that the generic tools in tools/kit/ read, so that a kit tool names no part
// of this project, no page global and no output folder.
//
// A kit tool imports this file and nothing else outside tools/kit/; the kit's Python tools read it
// through tools/kit/project.py. Paths are written from the repository's root.
export default Object.freeze( {

	page: Object.freeze( {
		// what a tool opens whose URL names no page (tools/kit/page-query.mjs)
		path: 'world.html',
		handle: '__PONLAI__',
		diagnostics: '__THREE_GAME_DIAGNOSTICS__',
		// the loading screen's element: the scene is shown once it is gone or faded out
		loading: 'loading',
		// what the page holds once its start failed, as a selector
		failed: '#loading.failed',
	} ),

	// the title of the notices the tools post (tools/kit/display-gate.mjs)
	name: 'Ponlai',

	// where the tools write: the folder `root` under a checkout's top, and each kind of output in a
	// folder under it (`profiles` and `storage` under the main checkout's). The project's
	// git-ignore holds `root`.
	output: Object.freeze( {
		root: 'artifacts',
		// pictures and sheets, by name
		captures: 'captures',
		// tools/kit/finish.mjs, by branch
		finish: 'finish',
		// the logs of tools/kit/job.mjs and tools/kit/serve.mjs
		jobs: 'jobs',
		// the capture browsers' (tools/kit/capture-browser.mjs)
		profiles: '.capture-profiles',
		// the disk clean's settings, state and log (tools/kit/storage.mjs)
		storage: '.storage',
	} ),

	// the library of assets, in the main checkout and git-ignored (tools/repo/library.mjs)
	library: 'local/assets',

	// the names the tools give what they share across the checkouts on this machine; changing one
	// parts the sessions that still use the old one, so a running machine keeps them
	machine: Object.freeze( {
		// in the user's temp folder (tools/kit/gpu-lock-impl.mjs); its files are named after it.
		// Two projects that render on one GPU may share it by naming the same lock.
		gpuLock: 'ponlai-gpu.lock',
		// the jobs' registry, beside the lock (tools/kit/job.mjs)
		jobs: 'ponlai-jobs',
		// the run folders the tools make in the system's temp folder and remove
		tempPrefix: 'ponlai-',
		// under the home folder: the display gate's permission
		home: '.ponlai',
		// of the environment variables the tools read and pass to their children
		envPrefix: 'PONLAI_',
	} ),

	// what the disk clean reads (tools/kit/storage.mjs)
	storage: Object.freeze( {
		// the folders under artifacts/ that hold the tools' output: their bulk files and reference
		// stores age out. A checkout adds its own in the clean's settings (storage.mjs's header).
		folders: Object.freeze( [ 'captures', 'clips', 'finish', 'look', 'perf', 'verification', 'crops', 'parity' ] ),
		// what the project's tools leave in the system's temp folder: run folders, by the prefix of
		// their names, removed a day after their last change, and browser profiles, kept but trimmed
		// as the capture profiles are
		temp: Object.freeze( { runs: Object.freeze( [] ), profiles: Object.freeze( [] ) } ),
	} ),

	// what tools/kit/finish.mjs proves a branch with
	finish: Object.freeze( {
		main: 'main',
		// a merge's checks
		check: Object.freeze( [ 'npm', 'run', '--silent', 'check', '--', '--full' ] ),
		// the ports of the build before and the build after
		ports: Object.freeze( [ 6497, 6498 ] ),
		// the page of the views (Vite's manifest key): a build that differs in nothing it loads gives the
		// same views. And the files that nothing of a page reads
		page: 'world.html',
		ignore: /^licenses\//,
		// the tool that takes the pictures and the times, its jobs, what they are drawn from (made on this
		// machine and not in git), and how many of the jobs are timed
		pictures: 'tools/world/look.mjs',
		views: 'tools/world/views.json',
		data: Object.freeze( [ 'artifacts/world' ] ),
		timed: 2,
		// a view differs when more than `share` of its pixels are off by more than `levels` of 255: the
		// leaves and the water of two runs of one build are never quite in step
		off: Object.freeze( { levels: 8, share: 0.005 } ),
		// the change of a picture's time (%) a run must be able to see
		tell: 3,
		// what has a page of its own, which no view shows
		unseen: /^packages\/(ui|camera|sound|motion|beasts|figure|terrain|state)\/|^packages\/render\/people\/|^game\/|^demos\/(ui|motions|cameras|beasts|create|scenes)\//,
	} ),

	// the servers tools/kit/serve.mjs starts
	serve: Object.freeze( {
		// the command that builds what a preview serves: the build with the manifest of its
		// chunks, by which tools/kit/finish.mjs compares two builds (the arguments reach `vite build`,
		// the build script's last command)
		build: Object.freeze( [ 'npm', 'run', 'build', '--', '--manifest' ] ),
		// serve.mjs adds the host, the port and --strictPort, and waits for vite's `Local:` line
		vite: Object.freeze( { dev: 'npx vite', preview: 'npx vite preview' } ),
		// the first free one from the first to the last
		ports: Object.freeze( [ 6400, 6499 ] ),
		// where `--sha` puts a commit's detached worktree, in the main checkout
		worktrees: '.claude/worktrees',
		// the module whose prepareCheckout() fills a commit's worktree with what git does not hold,
		// once its dependencies are in
		prepare: 'tools/repo/serve-checkout.mjs',
	} ),

} );
