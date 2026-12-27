// The project's values that the generic tools in tools/kit/ read, so that a kit tool names no part
// of this project, no page global and no output folder.
//
// A kit tool imports this file and nothing else outside tools/kit/; the kit's Python tools read it
// through tools/kit/project.py. Paths are written from the repository's root. Another project may
// set `tables` (or one of its two) and `pipelines` to null: a tool that needs one then fails saying
// the project has none. `sceneOptions` null makes the captures load a page per distinct query
// (tools/kit/parity/adhoc.mjs).
import { DEFAULT_QUALITY } from '../packages/render/QualityTiers.ts';
import { worldGeneratorDigest } from './repo/vite-world-generator.mjs';

export default Object.freeze( {

	page: Object.freeze( {
		handle: '__PONLAI__',
		diagnostics: '__THREE_GAME_DIAGNOSTICS__',
		// the loading screen's element: the scene is shown once it is gone or faded out
		loading: 'loading',
		// what the page holds once its start failed, as a selector; null: it shows no such thing,
		// and a tool waits its time out
		failed: '#loading.failed',
		// `ready` and `ms`: app/WorldBoot.ts
		world: '__PONLAI_WORLD__',
		// `timeline()`: app/LoadingScreen.ts; null: the page keeps none
		load: '__PONLAI_LOAD__',
		// the named crop anchors a view's eval defines (tools/island/parity/views.mjs)
		crops: '__PONLAI_CROPS__',
		// the capture's hold on the page's GPU device until the world is generated (tools/kit/capture.mjs)
		gpuGate: '__PONLAI_GPU_GATE__',
		// the stepped clip a clips table's clipEval installs, and the notes it leaves (the app reads
		// the first too: packages/render/post/Pipeline.ts freezes the exposure while it is set)
		clip: '__PONLAI_CLIP__',
		clipNotes: '__PONLAI_CLIP_NOTES__',
		// the option that rests a paused temporal page for fewer frames, for pictures to look at
		// (tools/kit/parity/capture-set.mjs --rest); null: it has none
		shortRest: 'tier.taa.restSequence=32',
	} ),

	// the title of the notices the tools post (tools/kit/display-gate.mjs)
	name: 'Ponlai',

	// where the tools write: the folder `root` under a checkout's top, and each kind of output in a
	// folder under it (`profiles`, `storage` and `worlds` under the main checkout's). The project's
	// git-ignore holds `root`.
	output: Object.freeze( {
		root: 'artifacts',
		// tools/kit/capture.mjs, by name
		captures: 'captures',
		// tools/kit/parity/capture-clip.mjs, by clip
		clips: 'clips',
		// tools/kit/finish.mjs, by branch
		finish: 'finish',
		// the logs of tools/kit/job.mjs and tools/kit/serve.mjs
		jobs: 'jobs',
		// tools/kit/look.mjs's pictures and sheets, a folder per bench
		look: 'look',
		// the reference store of tools/kit/parity/baseline.mjs and carry.mjs
		parity: 'parity',
		// the capture browsers' (tools/kit/capture-browser.mjs)
		profiles: '.capture-profiles',
		// the disk clean's settings, state and log (tools/kit/storage.mjs)
		storage: '.storage',
		// the generated worlds the dev servers share (tools/repo/vite-world-store.mjs)
		worlds: '.world-store',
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

	// the dev server a page tool opens without a URL, and the query of a capture or probe without one
	url: 'http://127.0.0.1:5190/',
	query: 'paused&t=12&dpr=1',
	// without `--quality` or `--tiers`: the reference tier
	quality: DEFAULT_QUALITY,
	// without `--size`, of trials and checks: a quarter of the 4K output the look is judged at
	// (`--size 1920x1080@2`), whose frames cost several times as much
	size: '1920x1080@1',

	reference: Object.freeze( {
		// the sources whose change can change a stored reference's pixels, per kind of reference
		// (tools/kit/reference.mjs, TOOL_FILES)
		toolFiles: Object.freeze( {
			set: Object.freeze( [ 'tools/kit/capture.mjs', 'tools/kit/capture-browser.mjs', 'tools/kit/parity/capture-set.mjs', 'tools/island/parity/views.mjs', 'tools/kit/parity/adhoc.mjs', 'tools/kit/parity/camera-eval.mjs' ] ),
			clip: Object.freeze( [ 'tools/kit/parity/capture-clip.mjs', 'tools/kit/capture-browser.mjs', 'tools/island/parity/views.mjs', 'tools/island/parity/clips.mjs' ] ),
		} ),
		// what a production build reads (tools/kit/reference.mjs, BUILD_INPUTS)
		buildInputs: Object.freeze( [ 'packages', 'app', 'index.html', 'assets.lock.json', 'vite.config.ts', 'package.json', 'package-lock.json', 'tsconfig.json' ] ),
		// the build inputs whose change can alter what a stored capture shows without touching a
		// paused frame (tools/kit/parity/carry.mjs; an entry ending in '/' is a folder)
		watch: Object.freeze( {
			// what moves: the frame loop, weather, the islanders, the sea, the creatures; the
			// dependencies because a three.js upgrade can change any shader, motion vectors included
			motion: Object.freeze( [ 'app/main.ts', 'packages/render/RenderStages.ts', 'packages/render/FrameStages.ts', 'packages/island/IslandStages.ts', 'app/', 'packages/render/weather/', 'packages/island/world/FallingLeaves.ts', 'packages/island/characters/', 'packages/render/lighting/MovingShadows.ts', 'packages/render/ocean/', 'packages/game/view/', 'packages/motion/', 'packages/island/life/', 'package.json', 'package-lock.json' ] ),
			// the temporal graph aa=gt renders through: the ground truth, its rest and jitter, the mode
			// switch, motion vectors, the frame graph and the events that reset history
			gt: Object.freeze( [ 'packages/render/post/GroundTruth.ts', 'packages/render/post/TemporalRest.ts', 'packages/render/post/Jitter.ts', 'packages/render/post/Antialiasing.ts', 'packages/render/post/Motion.ts', 'packages/render/post/Pipeline.ts',
				'packages/render/post/PipelinePasses.ts', 'packages/render/post/PipelineDisplay.ts', 'packages/render/post/SceneEvents.ts', 'package.json', 'package-lock.json' ] ),
		} ),
	} ),

	// what they export: tools/kit/parity/tables.mjs
	tables: Object.freeze( { views: 'tools/island/parity/views.mjs', clips: 'tools/island/parity/clips.mjs' } ),

	// the module whose `SCENE_OPTIONS = [ ... ]` lists the query options a scene jump may change,
	// read as text; null: every option is a load-time one
	sceneOptions: 'app/Scene.ts',

	// what an open page takes without a reload (tools/kit/look-page.mjs `rebuild`): an edit of a file
	// that `file` matches has the page load `module` anew and hand its exports to the handle's
	// function `call`; null: every edit reloads
	rebuild: Object.freeze( { file: /^packages\/island\/things\/([^/]+)\/Materials\.ts$/, module: 'packages/island/things/$1/Draw.ts', call: 'rebuildThing' } ),

	// the module whose installScript() gives an eval's `pipelines` (tools/kit/page-eval.mjs)
	pipelines: 'tools/render/pipeline-trace.mjs',

	// what the disk clean reads (tools/kit/storage.mjs)
	storage: Object.freeze( {
		// the folders under artifacts/ that hold the tools' output: their bulk files and reference
		// stores age out. A checkout adds its own in the clean's settings (storage.mjs's header).
		folders: Object.freeze( [ 'captures', 'clips', 'finish', 'look', 'perf', 'verification', 'crops', 'parity' ] ),
		// what the project's tools leave in the system's temp folder: run folders, by the prefix of
		// their names, removed a day after their last change, and browser profiles, kept but trimmed
		// as the capture profiles are (both profile-frame's)
		temp: Object.freeze( {
			runs: Object.freeze( [ 'ponlai-profile-frame-' ] ),
			profiles: Object.freeze( [ 'ponlai-profile-frame-chrome' ] ),
		} ),
	} ),

	// what tools/kit/finish.mjs proves a branch with
	finish: Object.freeze( {
		main: 'main',
		// a merge's checks
		check: Object.freeze( [ 'npm', 'run', '--silent', 'check', '--', '--full' ] ),
		// the ports of the build before, the build after and the dev server
		ports: Object.freeze( [ 6497, 6498, 6499 ] ),
		// the page of the views, and the parts it loads only as the game or the title (Vite's manifest
		// keys): a build that differs in nothing else gives the same views and scenes
		page: 'index.html',
		apart: Object.freeze( [ 'packages/game/index.ts', 'app/TitlePage.ts' ] ),
		// what a comment changes in a build of the checkout `dir`: the world generator's hash, the
		// key of its cache. And the files that nothing of the page reads
		marks: ( dir ) => [ worldGeneratorDigest( dir ) ],
		ignore: /^licenses\//,
		// the views (every kept one, compared at `size`), the size of the few that differ on the sheet
		// (the 4K the look is judged at), and where a thing keeps its own
		views: 'all',
		shownSize: '1920x1080@2',
		ownViews: /^packages\/island\/things\/[^/]+\//,
		// drawn by the game alone, which no view and no scene shows
		unseen: /^packages\/game\/(view|ui|front)\//,
		// the profiler (at 4K), its scenes, and the change of a frame's time (%) a run must be able to see
		profiler: Object.freeze( [ 'tools/render/profile-frame.mjs', '--w', '1920', '--h', '1080', '--scale', '2' ] ),
		scenes: Object.freeze( [ 'island-fair-noon', 'island-night-clear', 'meadow-close' ] ),
		tell: 3,
		// The checks that render, by the kind of change (`after`). One runs when, among the changed
		// files of `code`, one's path matches `files`, one's text matches `text`, or a changed line
		// matches `lines`. `dev`: it needs the dev server; `apart`: it checks the game's page, so it
		// runs though the views' page is the same.
		code: /^(packages|app)\/.*\.ts$/,
		checks: Object.freeze( [
			{ name: 'verify-scene-jump', after: 'the scene jump, a history or the build order',
				files: /^packages\/render\/(assemble\/|post\/Scene\w+\.ts)|Stages\.ts$|^packages\/island\/things\/\w+\.ts$|^app\/(main|Scene)\.ts$/, lines: /\bon(Jump|Cut)\(|history/i,
				run: ( { url, out, head } ) => [ 'tools/island/verify-scene-jump.mjs', url, out, '--check', `${ out }/store/${ head }/fresh`, '--views', 'parity' ] },
			{ name: 'verify-first-use', after: 'a draw, a material or a pass',
				text: /from 'three\/(tsl|webgpu)'/,
				run: ( { url } ) => [ 'tools/render/verify-first-use.mjs', '--url', url, '--strict' ] },
			{ name: 'verify-frame-graph-gpu', after: 'a pass', dev: true,
				files: /^packages\/render\/(post\/(graph\/|Pipeline|Motion)|three\/)/, lines: /pass\(|ExtraPass|\bmrt\(/i,
				run: ( { url } ) => [ 'tools/render/verify-frame-graph-gpu.mjs', url ] },
			{ name: 'verify-storage-realloc', after: 'a storage buffer that grows',
				files: /^packages\/render\/vegetation\/(VegetationCull|PlantInstances)\.ts$/, lines: /Storage(Instanced)?Buffer|instancedArray/,
				run: () => [ 'tools/render/verify-storage-realloc.mjs' ] },
			{ name: 'verify-live-options', after: 'a graphics option or what it reaches',
				files: /Quality\w*\.ts$|Graphics\w*\.ts$|PostOptions\.ts$/, lines: /quality/i,
				run: ( { url, out } ) => [ 'tools/render/verify-live-options.mjs', url, out ] },
			{ name: 'verify-solar-shadows', after: 'the sun\'s shadow', dev: true,
				files: /^packages\/render\/lighting\/(SunShadow|SolarShadow|SunDisc|CasterFormat)\.ts$/,
				run: ( { url } ) => [ 'tools/render/verify-solar-shadows.mjs', url ] },
			{ name: 'verify-plant-amounts', after: 'the plants\' instances or what draws them at their amounts',
				files: /^packages\/island\/(world\/ResourceView|things\/\w+\/Draw)\.ts$|\/PlantInstances\.ts$/,
				run: ( { url, out } ) => [ 'tools/island/verify-plant-amounts.mjs', url, out ] },
			{ name: 'verify-saved-island', after: 'how the page hands a saved island over', apart: true,
				files: /^app\/(WorldBoot|main)\.ts$|^packages\/game\/Game\.ts$/,
				run: ( { url } ) => [ 'tools/game/verify-saved-island.mjs', url ] },
		] ),
	} ),

	// the servers tools/kit/serve.mjs starts
	serve: Object.freeze( {
		// the command that builds what a preview serves: the build with the render pipeline's test
		// scenes (vite.config.ts; the arguments reach `vite build`, the build script's last
		// command, and an older commit's config, which builds them anyway, ignores the mode), and
		// with the manifest of its chunks, by which tools/kit/finish.mjs compares two builds
		build: Object.freeze( [ 'npm', 'run', 'build', '--', '--mode', 'scenes', '--manifest' ] ),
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
