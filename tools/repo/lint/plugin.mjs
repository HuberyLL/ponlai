// The project's own ESLint rules, loaded by eslint.config.mjs as the `ponlai` plugin.
//
// Each rule turns a mechanical rule of the project into a check, and its message tells whoever wrote
// the line what is wrong, what to write instead and which file explains why. `npm run lint` runs
// ESLint over packages/ and app/ with these rules and nothing else: no recommended sets and no style
// rules (the code style is three.js's and is not linted). It reads the code with type information
// (typescript-eslint's project service over tsconfig.json), takes a few seconds and is one of the
// checks every commit passes (tools/check.mjs). The scopes are in eslint.config.mjs.
//
// The rules, what each reports and where:
// - `ponlai/tsl-method-order`: TSL's `.mix`, `.step` and `.smoothstep` method forms, which take
//   their receiver out of order (a call whose receiver is typed as a TSL node or is untyped). All
//   code.
// - `ponlai/tsl-only`: shader code in strings: `wgslFn`, `glslFn`, `nativeFn`, `wgsl`, `glsl`, `js`,
//   `code`, `CodeNode`, `FunctionNode`. All code.
// - `ponlai/history-on-graph`: `copyTextureToTexture` outside a pass added with `addPass`. All code
//   but packages/render/post/graph/ and packages/render/three/.
// - `ponlai/pass-on-graph`: `rtt()` and `convertToTexture()`, all code; and, outside
//   packages/render/post/graph/ and packages/render/three/, a draw into a render target: any
//   `.setRenderTarget(` call, and `.render(` or `.renderAsync(` on an object named `renderer` or
//   ending in `.renderer`, unless the file is on the rule's shrink-only list (`OFF_GRAPH_DRAWS`; a
//   listed file without such a call is reported too). It does not see a draw on a renderer by
//   another name (`r.render(`, `quad.render( renderer )`): only its `.setRenderTarget(` catches it.
// - `ponlai/chunk-normals`: `computeVertexNormals`. packages/island/world/ only.
// - `ponlai/no-dynamic-draw`: `DynamicDrawUsage`. All code.
// - `ponlai/timestamp-owner`: `trackTimestamp` and three's timestamp pools (`timestampPools`,
//   `takeTimestamps`, `resolveTimestamps`, `resolveTimestampsAsync`). All code but
//   packages/render/post/DynamicResolution.ts, packages/render/debug/FrameProfiler.ts and
//   packages/render/three/.
// - `ponlai/scene-clock`: the wall clock: `performance.now()`, `Date.now()`, `new Date()`, `Date()`.
//   All code but the debug folders (packages/render/debug/, packages/island/debug/),
//   packages/game/GameDebug.ts and app/QualityDetect.ts.
// - `ponlai/vegetation-tag`: reading `alphaToCoverage` (setting it is fine). All code.
//
// An exception is a comment on the line above the one it excepts, naming the rule and a reason a
// reader can check:
//   // eslint-disable-next-line ponlai/scene-clock -- the build's timings, a readout
//   const start = performance.now();
// A file at its line limit (tools/repo/verify-file-size.mjs) takes the same comment at the end of
// the line, as `// eslint-disable-line ponlai/<rule> -- <reason>`, so the exception adds no line. A
// real violation that cannot be fixed yet is excepted the same way, its reason starting with
// `known violation:`. A disable comment that no longer suppresses anything is an error, so the
// exceptions stay true. For `ponlai/scene-clock`, a reading that only measures how long something
// took, budgets a slice of work, times out a wait or paces the game's interface in the player's
// time (its animations, the wheel's repeat limit: they go on while the scene is paused) is an
// exception; one that decides what the scene shows is a violation.
//
// To add a rule:
// 1. Write it here: a few AST selectors through `selectorRule`, or a rule of its own when it needs
//    more than a selector can say: the receiver's type (`tsl-method-order`), an ancestor
//    (`history-on-graph`) or whether a member is read or written (`vegetation-tag`). Its message
//    says what to write instead and names the file that explains why.
// 2. Turn it on in eslint.config.mjs in a block of its own whose `files` and `ignores` are the
//    folders it concerns, each exclusion with its reason in a comment.
// 3. Add its fixture, tools/repo/lint/fixtures/<rule>.ts: the wrong forms, each line marked
//    `// reported`, beside the right forms the rule must leave alone. A rule scoped to one folder
//    names the path its fixture is linted from in `FIXTURE_PATHS` in tools/repo/verify-lint.mjs,
//    which checks every fixture.
// 4. Run `npm run lint` and go through every hit: fix it, narrow the scope or write the exception.
//
// Each rule has a name of its own, rather than all of them sharing `no-restricted-syntax`: ESLint
// keeps only the last options of a rule for a file, so rules with different folders would replace
// each other, and a disable comment names the one rule it excepts.

import { existsSync } from 'node:fs';
import path from 'node:path';

const docs = ( description ) => ( { type: 'problem', docs: { description }, schema: [] } );

/** A rule that reports every node one of `selectors` matches, with `message`. */
function selectorRule( description, selectors, message ) {

	return {
		meta: { ...docs( description ), messages: { found: message } },
		create( context ) {

			const visitors = {};
			for ( const selector of selectors ) visitors[ selector ] = ( node ) => context.report( { node, messageId: 'found' } );
			return visitors;

		},
	};

}

// ---- tsl-method-order

// The forms as written and what three r187 computes for them.
const METHOD_FORMS = {
	mix: '`t.mix( a, b )` is mix( a, b, t )',
	step: '`x.step( edge )` is step( edge, x )',
	smoothstep: '`x.smoothstep( low, high )` is smoothstep( low, high, x )',
};

// Whether a TypeScript type is a TSL node: it has three's `Node.isNode`. `any` counts too, since
// TSL hands `Fn` parameters and some node results to TypeScript untyped; plain numbers, three's
// `MathUtils` and our own classes' `step` methods are typed and are not nodes.
function isNodeType( type ) {

	if ( type.flags & 1 /* ts.TypeFlags.Any */ ) return true;
	const parts = type.isUnion() ? type.types : [ type ];
	return parts.some( ( t ) => {

		const isNode = t.getProperty( 'isNode' );
		return isNode !== undefined && ( isNode.declarations ?? [] ).some( ( d ) => /[\\/]three[\\/]src[\\/]nodes[\\/]/.test( d.getSourceFile().fileName ) );

	} );

}

const tslMethodOrder = {
	meta: {
		...docs( 'TSL\'s mix, step and smoothstep only in their function form' ),
		messages: {
			found: 'TSL\'s method form takes its receiver out of order in three r187: {{ form }}. Write the function form imported from \'three/tsl\' with the arguments in their usual order ( mix( a, b, t ), step( edge, x ), smoothstep( low, high, x ) ). Why: packages/render/post/fsr3/Upsample.ts, the comment on ffxLerp.',
		},
	},
	create( context ) {

		const services = context.sourceCode.parserServices;
		if ( ! services?.program ) throw new Error( 'ponlai/tsl-method-order needs type information (parserOptions.projectService)' );
		const checker = services.program.getTypeChecker();
		return {
			'CallExpression > MemberExpression.callee[computed=false][property.name=/^(mix|step|smoothstep)$/]'( member ) {

				const receiver = services.esTreeNodeToTSNodeMap.get( member.object );
				if ( ! isNodeType( checker.getTypeAtLocation( receiver ) ) ) return;
				context.report( { node: member.property, messageId: 'found', data: { form: METHOD_FORMS[ member.property.name ] } } );

			},
		};

	},
};

// ---- tsl-only

const RAW_IMPORTS = 'wgslFn|glslFn|nativeFn|wgsl|glsl|js|code|CodeNode|FunctionNode';
const tslOnly = selectorRule(
	'no shader code as WGSL or GLSL strings',
	[
		`ImportDeclaration[source.value=/^three(\\u002F(tsl|webgpu))?$/] > ImportSpecifier[imported.name=/^(${ RAW_IMPORTS })$/]`,
		'MemberExpression[computed=false][property.name=/^(wgslFn|glslFn|nativeFn|CodeNode|FunctionNode)$/]',
		'MemberExpression[computed=false][object.name="TSL"][property.name=/^(wgsl|glsl|js|code)$/]',
		'MemberExpression[computed=false][object.property.name="TSL"][property.name=/^(wgsl|glsl|js|code)$/]',
	],
	'Shaders are written in TSL only: no WGSL or GLSL in strings (wgslFn, glslFn, nativeFn, wgsl, glsl, js, code, CodeNode, FunctionNode). Write the code as TSL nodes; a helper called from several places is `Fn( ... ).setLayout( ... )`, so it compiles to one shader function. `node tools/render/wgsl-build.mjs` shows the WGSL a TSL material or kernel compiles to. The rule: AGENTS.md, What the checks hold.',
);

// ---- history-on-graph

const historyOnGraph = {
	meta: {
		...docs( 'copyTextureToTexture only inside a frame graph pass, the graph or three\'s wrappers' ),
		messages: {
			found: 'copyTextureToTexture outside a frame graph pass: a texture\'s history is declared on the graph, as a ping-pong resource read through `previous()` or a frame-end `copyToPersistent` (single-sampled, same size class and format), and a copy that is frame work is the `run` of a pass added with `addPass` that declares what it reads and writes; otherwise the attachment ops discard what nothing declared. Read packages/render/post/graph/GraphCompiler.ts (`previous`, `copyToPersistent`) and the header of packages/render/post/Pipeline.ts.',
		},
	},
	create( context ) {

		return {
			'CallExpression > MemberExpression.callee[computed=false][property.name="copyTextureToTexture"]'( member ) {

				const inPass = context.sourceCode.getAncestors( member ).some( ( a ) => a.type === 'CallExpression' && a.callee.type === 'MemberExpression' && a.callee.property.name === 'addPass' );
				if ( ! inPass ) context.report( { node: member.property, messageId: 'found' } );

			},
		};

	},
};

// ---- pass-on-graph

// Where a render into a target is the frame graph's own business: the graph, and three's wrappers.
const GRAPH_FOLDERS = [ 'packages/render/post/graph/', 'packages/render/three/' ];
// The files that drew into a target outside a pass's declaration when the rule took in such draws:
// one-time bakes, and the `callback` passes whose owners draw themselves. Shrink only: a file
// leaves the list when it no longer has such a call (the rule then reports it), and none joins it.
const OFF_GRAPH_DRAWS = new Set( [
	'packages/render/lighting/GroundBounce.ts',
	'packages/render/lighting/MovingShadows.ts',
	'packages/render/lighting/OpticalInterface.ts',
	'packages/render/lighting/RefractedSun.ts',
	'packages/render/lighting/SolarShadow.ts',
	'packages/render/lighting/SwimmerShadows.ts',
	'packages/render/materials/ProceduralTextures.ts',
	'packages/render/ocean/OceanFFT.ts',
	'packages/render/ocean/ShoreWaves.ts',
	'packages/render/ocean/WaveMaps.ts',
	'packages/render/sky/Atmosphere.ts',
	'packages/render/sky/Clouds.ts',
	'packages/render/sky/SkyBake.ts',
	'packages/render/sky/Sky.ts',
	'packages/render/sky/Streaks.ts',
	'packages/render/vegetation/TreeSurfaces.ts',
	'packages/render/weather/RainCollision.ts',
] );
const PASS_ON_GRAPH = 'New frame work is a pass on the frame graph: add it with `addPass`, declare its target with a size class and every texture it binds as a read (a pass that draws for itself is a `callback` pass, as lighting/SwimmerShadows.ts `swimmerShadowsPass`). Read the header of packages/render/post/Pipeline.ts and docs/reference/three-behaviour.md, Frame work on the graph.';
let offGraphListChecked = false;

const passOnGraph = {
	meta: {
		...docs( 'frame work is a pass on the frame graph: no rtt() in a material, no draw into a target outside a pass' ),
		messages: {
			texture: `rtt() and convertToTexture() render a target from inside another pass's material, where the frame graph cannot see, order, size or warm it. ${ PASS_ON_GRAPH }`,
			draw: `A draw into a render target outside the frame graph (\`setRenderTarget\`, or \`render\` / \`renderAsync\` on the renderer) runs out of the graph's sight: it is not ordered, warmed or timed with the frame's passes. ${ PASS_ON_GRAPH } Only the files of the rule's list (tools/repo/lint/plugin.mjs \`OFF_GRAPH_DRAWS\`), which held such draws when it was written, may keep theirs; the list only shrinks.`,
			stale: 'This file is on the list of files that may draw into a target outside the frame graph (tools/repo/lint/plugin.mjs `OFF_GRAPH_DRAWS`), but draws none any more: take it off the list, so it cannot take such a draw again.',
			missing: 'The list of files that may draw into a target outside the frame graph (tools/repo/lint/plugin.mjs `OFF_GRAPH_DRAWS`) names {{ file }}, which does not exist: take it off the list.',
		},
	},
	create( context ) {

		const file = path.relative( context.cwd, context.filename ).split( path.sep ).join( '/' );
		const offGraph = ! GRAPH_FOLDERS.some( ( folder ) => file.startsWith( folder ) );
		const listed = OFF_GRAPH_DRAWS.has( file );
		let draws = 0;
		const draw = ( node ) => {

			if ( ! offGraph ) return;
			if ( listed ) draws ++;
			else context.report( { node, messageId: 'draw' } );

		};
		// the object a call is made on, by name: `renderer`, or anything ending in `.renderer`
		const isRenderer = ( object ) => ( object.type === 'Identifier' && object.name === 'renderer' ) ||
			( object.type === 'MemberExpression' && ! object.computed && object.property.type === 'Identifier' && object.property.name === 'renderer' );
		return {
			Program( node ) {

				if ( offGraphListChecked ) return;
				offGraphListChecked = true;
				for ( const f of OFF_GRAPH_DRAWS ) if ( ! existsSync( path.join( context.cwd, f ) ) ) context.report( { node, messageId: 'missing', data: { file: f } } );

			},
			'CallExpression[callee.type="Identifier"][callee.name=/^(rtt|convertToTexture)$/]'( node ) {

				context.report( { node, messageId: 'texture' } );

			},
			'CallExpression > MemberExpression.callee[computed=false][property.name=/^(rtt|convertToTexture)$/]'( node ) {

				context.report( { node, messageId: 'texture' } );

			},
			'CallExpression > MemberExpression.callee[computed=false][property.name="setRenderTarget"]'( node ) {

				draw( node );

			},
			'CallExpression > MemberExpression.callee[computed=false][property.name=/^(render|renderAsync)$/]'( node ) {

				if ( isRenderer( node.object ) ) draw( node );

			},
			'Program:exit'( node ) {

				if ( listed && draws === 0 ) context.report( { node, messageId: 'stale' } );

			},
		};

	},
};

// ---- chunk-normals

const chunkNormals = selectorRule(
	'no computeVertexNormals on a chunk\'s own triangles',
	[ 'CallExpression > MemberExpression.callee[computed=false][property.name="computeVertexNormals"]' ],
	'computeVertexNormals on a chunk\'s geometry averages only that chunk\'s triangles, so the normals on a chunk\'s border differ from its neighbour\'s and the seam shows. Data on a chunk border must be bit-identical in both chunks: take normals and curvature from a world-anchored lattice or field (central differences of the function, as SeabedTile.ts does) or from the apron round the chunk. Read the header of packages/island/world/Chunks.ts.',
);

// ---- no-dynamic-draw

const noDynamicDraw = selectorRule(
	'no DynamicDrawUsage',
	[ 'MemberExpression[computed=false][property.name="DynamicDrawUsage"]', 'ImportSpecifier[imported.name="DynamicDrawUsage"]' ],
	'With DynamicDrawUsage three r187 re-uploads the whole buffer on every draw. Leave the attribute at its static usage and, after writing it, bump its version with update ranges (`addUpdateRange`, `needsUpdate = true`), so only what changed is uploaded, once. Read packages/render/weather/LightningStrike.ts (the comment on its static usage) and packages/render/vegetation/Instances.ts.',
);

// ---- timestamp-owner

const timestampOwner = selectorRule(
	'GPU timestamps have one owner',
	[
		'Identifier[name="trackTimestamp"]',
		'CallExpression[callee.type="Identifier"][callee.name=/^(timestampPools|takeTimestamps|resolveTimestamps)$/]',
		'CallExpression > MemberExpression.callee[computed=false][property.name="resolveTimestampsAsync"]',
	],
	'three\'s timestamp queries (`trackTimestamp`) have one owner at a time: three resolves them into one buffer and drops what it resolves while that is mapped, so a second reader takes readings from the first. They are read only by packages/render/post/DynamicResolution.ts (`GpuFrameTimer`) and, while it times passes, the frame profiler (packages/render/debug/FrameProfiler.ts), which then feeds the first; three\'s internal members are used only through packages/render/three/Backend.ts. Take GPU times from DynamicResolution or the profiler instead. Read the header of DynamicResolution.ts.',
);

// ---- scene-clock

const sceneClock = selectorRule(
	'simulation, generation and per-frame updates read the scene clock, not the wall clock',
	[
		'CallExpression > MemberExpression.callee[computed=false][object.name="performance"][property.name="now"]',
		'CallExpression > MemberExpression.callee[computed=false][object.name="Date"][property.name="now"]',
		'NewExpression[callee.name="Date"][arguments.length=0]',
		'CallExpression[callee.type="Identifier"][callee.name="Date"]',
	],
	'The wall clock (performance.now, Date.now, new Date()) in code that changes the scene: the simulation, the world\'s generation, the weather and every per-frame update are functions of the scene clock, so a paused page, a stepped clip and a fresh load are deterministic. Read the scene clock\'s time or its step (the `time` and `dt` the frame stages hand on) instead. A reading that only measures how long something took, budgets a slice of work or times out a wait, and so changes when work lands but never what it produces, takes `// eslint-disable-next-line ponlai/scene-clock -- <what it measures>`. Read ARCHITECTURE.md, rule 17 (time) and rule 4.',
);

// ---- vegetation-tag

const vegetationTag = {
	meta: {
		...docs( 'vegetation is found by userData.vegetation, never by alphaToCoverage' ),
		messages: {
			found: 'Reading `alphaToCoverage` does not tell vegetation: the scene has one sample, so no vegetation material sets it, and another cut-out might. Find vegetation materials by their tag, `material.userData.vegetation === true` (set by `markVegetation`). Setting `alphaToCoverage` is fine. Read the header of packages/render/vegetation/Coverage.ts.',
		},
	},
	create( context ) {

		return {
			'MemberExpression[computed=false][property.name="alphaToCoverage"]'( member ) {

				const parent = member.parent;
				if ( parent.type === 'AssignmentExpression' && parent.left === member && parent.operator === '=' ) return;
				context.report( { node: member.property, messageId: 'found' } );

			},
			'ObjectPattern > Property[key.name="alphaToCoverage"]'( property ) {

				context.report( { node: property.key, messageId: 'found' } );

			},
		};

	},
};

export default {
	meta: { name: 'ponlai' },
	rules: {
		'tsl-method-order': tslMethodOrder,
		'tsl-only': tslOnly,
		'history-on-graph': historyOnGraph,
		'pass-on-graph': passOnGraph,
		'chunk-normals': chunkNormals,
		'no-dynamic-draw': noDynamicDraw,
		'timestamp-owner': timestampOwner,
		'scene-clock': sceneClock,
		'vegetation-tag': vegetationTag,
	},
};
