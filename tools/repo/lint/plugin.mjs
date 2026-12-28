// The project's own ESLint rules, loaded by eslint.config.mjs as the `ponlai` plugin.
//
// Each rule's message tells whoever wrote the line what is wrong, what to write instead and which
// file explains why. `npm run lint` runs ESLint over packages/, game/ and demos/ with these rules and
// nothing else: no recommended sets and no style rules (the code style is three.js's and is not
// linted). It reads the code with type information (typescript-eslint's project service over
// tsconfig.json).
//
// The rules, what each reports and where:
// - `ponlai/tsl-method-order`: TSL's `.mix`, `.step` and `.smoothstep` method forms, which take
//   their receiver out of order (a call whose receiver is typed as a TSL node or is untyped). All
//   code.
// - `ponlai/scene-clock`: the wall clock: `performance.now()`, `Date.now()`, `new Date()`, `Date()`.
//   All code.
//
// An exception is a comment on the line above the one it excepts, naming the rule and a reason a
// reader can check:
//   // eslint-disable-next-line ponlai/scene-clock -- the build's timings, a readout
//   const start = performance.now();
// A real violation that cannot be fixed yet is excepted the same way, its reason starting with
// `known violation:`. A disable comment that no longer suppresses anything is an error, so the
// exceptions stay true. For `ponlai/scene-clock`, a reading that only measures how long something
// took, budgets a slice of work, times out a wait or paces an interface in the player's
// time (its animations, the wheel's repeat limit: they go on while the scene is paused) is an
// exception; one that decides what the scene shows is a violation.
//
// To add a rule:
// 1. Write it here: a few AST selectors through `selectorRule`, or a rule of its own when it needs
//    more than a selector can say, such as the receiver's type (`tsl-method-order`). Its message
//    says what to write instead and names the file that explains why.
// 2. Turn it on in eslint.config.mjs, in a block of its own if it concerns only some folders, each
//    exclusion with its reason in a comment.
// 3. Add its fixture, tools/repo/lint/fixtures/<rule>.ts: the wrong forms, each line marked
//    `// reported`, beside the right forms the rule must leave alone
//    (tools/repo/verify-lint.mjs checks every fixture).
// 4. Run `npm run lint` and go through every hit: fix it, narrow the scope or write the exception.
//
// Each rule has a name of its own, rather than all of them sharing `no-restricted-syntax`: ESLint
// keeps only the last options of a rule for a file, so rules with different folders would replace
// each other, and a disable comment names the one rule it excepts.

const docs = ( description ) => ( { type: 'problem', docs: { description }, schema: [] } );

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
			found: 'TSL\'s method form takes its receiver out of order in three r187: {{ form }}. Write the function form imported from \'three/tsl\' with the arguments in their usual order ( mix( a, b, t ), step( edge, x ), smoothstep( low, high, x ) ). Why: packages/render/upscale/Upsample.ts, the comment on ffxLerp.',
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

// ---- scene-clock

const sceneClock = selectorRule(
	'simulation, generation and per-frame updates read the scene clock, not the wall clock',
	[
		'CallExpression > MemberExpression.callee[computed=false][object.name="performance"][property.name="now"]',
		'CallExpression > MemberExpression.callee[computed=false][object.name="Date"][property.name="now"]',
		'NewExpression[callee.name="Date"][arguments.length=0]',
		'CallExpression[callee.type="Identifier"][callee.name="Date"]',
	],
	'The wall clock (performance.now, Date.now, new Date()) in code that changes the scene: the simulation, the world\'s generation, the weather and every per-frame update are functions of the scene clock, so a paused page, a stepped clip and a fresh load are deterministic. Read the scene clock\'s time or its step (the `time` and `dt` a frame is given) instead. A reading that only measures how long something took, budgets a slice of work or times out a wait, and so changes when work lands but never what it produces, takes `// eslint-disable-next-line ponlai/scene-clock -- <what it measures>`. Read ARCHITECTURE.md, rule 17 (time) and rule 4.',
);

export default {
	meta: { name: 'ponlai' },
	rules: {
		'tsl-method-order': tslMethodOrder,
		'scene-clock': sceneClock,
	},
};
