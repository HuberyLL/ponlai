// tools/render/profile-frame.mjs's content breakdown (--content): what removing each kind of the
// scene's content saves, per pass, with its counts.
//
// The page's content list (packages/render/ContentList.ts) names every kind of content a player
// sees: the water, each plant kind, the land, its stones, the sea floor and its life, the birds, the
// crabs, the islanders and the game's buildings. Each kind is hidden in the toggle's blocks (its
// objects' `visible`, restored to what it was), scene by scene, in one page load
// (docs/reference/profile-frame.md, Content).
// - Hiding is not the kind's cost. What stays behind it is drawn instead: hiding the meadow's grass
//   shows the ground under it, which costs more in the scene's pass. And what runs whether or not a
//   kind is visible keeps running (the grass's compute kernel, the plants' culling). So the table
//   gives what removing a kind saves per pass, and lists apart the passes that took longer with it
//   hidden.
// - Counts beside the time, which no noise moves: the meshes, instances and triangles the kind's
//   objects hold, and the draw calls and triangles per frame that hiding it removed (three's
//   renderer.info over every pass of the frame).
// - Named objects at a scene's top with visible meshes that no kind covers are listed, so content
//   added without a name in the list shows up.

import { fmt, sliceReport } from './report.mjs';

// the expression that hides a kind when `on` (B), shows it as it was when not (A): by the kind's own
// `hide` where it has one (ContentList.ts), else by its objects' `visible`
const hideJs = ( name ) => `const kind = s.content.kinds.find( ( k ) => k.name === ${ JSON.stringify( name ) } );
if ( kind.hide ) { kind.hide( on ); return; }
const was = ( window.__profileVisible ??= new WeakMap() );
for ( const o of kind.objects() ) { if ( ! was.has( o ) ) was.set( o, o.visible ); o.visible = on ? false : was.get( o ); }`;

// The page's kinds with their counts, and the named objects at its scenes' tops that no kind holds.
export function readContent( page ) {

	return page.evaluate( () => {

		const s = window.__PONLAI__;
		if ( ! s.content ) return null;
		const held = new Set();
		const kinds = s.content.kinds.map( ( kind ) => {

			let meshes = 0, instances = 0, triangles = 0;
			for ( const root of kind.objects() ) root.traverse( ( o ) => {

				held.add( o );
				if ( ! o.isMesh ) return;
				const g = o.geometry;
				const n = o.isInstancedMesh ? o.count : g.instanceCount ?? 1;
				const vertices = g.index ? g.index.count : g.attributes.position?.count ?? 0;
				meshes ++;
				instances += Number.isFinite( n ) ? n : 1;
				triangles += Math.round( vertices / 3 ) * ( Number.isFinite( n ) ? n : 1 );

			} );
			return { name: kind.name, cost: kind.cost, meshes, instances, triangles };

		} );
		// an object a kind holds is covered, and so is one whose children are each covered or draw
		// nothing: no visible mesh, named or not (a weather's effects, hidden in the kept weathers,
		// draw nothing to measure)
		const meshes = ( o ) => { let found = false; o.traverseVisible( ( c ) => { found ||= c.isMesh === true; } ); return found; };
		const covered = ( o ) => held.has( o ) || ( o.children.length > 0 && o.children.every( ( c ) => covered( c ) || ! meshes( c ) ) );
		const uncovered = [];
		for ( const [ where, scene ] of [ [ 'scene', s.scene ], [ 'water scene', s.water?.mesh?.parent ] ] ) {

			for ( const o of scene?.children ?? [] ) if ( o.name && ! covered( o ) ) uncovered.push( `${ where }: ${ o.name }` );

		}
		return { kinds, uncovered };

	} );

}

// The toggles of a --content run: one per kind of the loaded page's list (`only`: the names asked
// for, else every kind). `info` receives the kinds' counts and the uncovered objects.
export function contentToggles( only, info, log ) {

	return async ( page ) => {

		const content = await readContent( page );
		if ( ! content ) throw new Error( '--content: the page has no content list (window.__PONLAI__.content): a build from before it' );
		const unknown = only.filter( ( name ) => ! content.kinds.some( ( k ) => k.name === name ) );
		if ( unknown.length ) throw new Error( `--content: no kind ${ unknown.join( ', ' ) } on this page; it has ${ content.kinds.map( ( k ) => k.name ).join( ', ' ) }` );
		Object.assign( info, content );
		log( `content: ${ content.kinds.length } kinds (${ content.kinds.map( ( k ) => k.name ).join( ', ' ) })${ only.length ? `, measuring ${ only.join( ', ' ) }` : '' }` );
		if ( content.uncovered.length ) log( `WARNING: named objects in no kind of the content list: ${ content.uncovered.join( ', ' ) }` );
		return content.kinds.filter( ( k ) => ! only.length || only.includes( k.name ) ).map( ( k ) => ( { name: k.name, js: hideJs( k.name ) } ) );

	};

}

// Each kind's A/B report (sliceReport) from its pair of runs.
export function contentReports( runs ) {

	return Object.fromEntries( Object.entries( runs ).map( ( [ name, [ A, B ] ] ) => [ name, { report: sliceReport( A, B ), calls: perFrame( A, B, 'calls' ), triangles: perFrame( A, B, 'triangles' ) } ] ) );

}

// what hiding removed from a typical frame, by scene (A - B: shown minus hidden, medians)
function perFrame( A, B, key ) {

	return Object.fromEntries( Object.keys( A.scenes ).filter( ( s ) => B.scenes[ s ] ).map( ( s ) => [ s, ( A.scenes[ s ].counts?.[ key ] ?? NaN ) - ( B.scenes[ s ].counts?.[ key ] ?? NaN ) ] ) );

}

const signed = ( x ) => `${ x > 0 ? '+' : '' }${ fmt( x ) }`;
const count = ( x ) => Number.isFinite( x ) ? x >= 1e6 ? `${ fmt( x / 1e6 ) } M` : x >= 1e4 ? `${ fmt( x / 1e3 ) } k` : String( x ) : '–';

export function contentMarkdown( meta, content ) {

	const c = meta.compare;
	const lines = [ `# Frame profile content: ${ meta.label }`, '',
		`${ meta.url }, ${ meta.viewport.width }x${ meta.viewport.height } CSS, DPR ${ meta.viewport.scale }, quality ${ meta.quality }; render at load ${ meta.render ?? '?' }. ` +
		`Each kind of the page's content list hidden in one page every ${ c.block } frames, ${ c.blocks } blocks per kind and scene (A B B A B A A B; A shown, B hidden); GPU figures drop 2 frames after a change. ` +
		`Saves: the GPU busy time per frame that hiding the kind removed (A - B ± its 95 % interval over the blocks; * beyond it). ` +
		'Hiding is not the kind\'s cost: what was behind it is drawn instead, and what runs whether or not it is visible keeps running. ' +
		`Passes that cost more with it hidden (shown surfaces) are listed apart. Draws and triangles per frame: what hiding removed over every pass (renderer.info). ${ meta.wallSeconds ? `Wall time ${ Math.round( meta.wallSeconds ) } s.` : '' }`, '' ];
	const info = Object.fromEntries( ( content.kinds ?? [] ).map( ( k ) => [ k.name, k ] ) );
	const scenes = [ ...new Set( Object.values( content.reports ).flatMap( ( r ) => Object.keys( r.report ) ) ) ];
	for ( const scene of scenes ) {

		lines.push( `## ${ scene }`, '', '| kind | cost setting | saves (GPU ms) | passes that save most | passes that cost more | draws / frame | triangles / frame | meshes, instances, triangles held |', '|---|---|---|---|---|---|---|---|' );
		const rows = Object.entries( content.reports ).filter( ( [ , r ] ) => r.report[ scene ] ).map( ( [ name, r ] ) => ( { name, r: r.report[ scene ], calls: r.calls[ scene ], triangles: r.triangles[ scene ] } ) );
		rows.sort( ( x, y ) => ( x.r.gpu.delta ?? 0 ) - ( y.r.gpu.delta ?? 0 ) );
		for ( const { name, r, calls, triangles } of rows ) {

			const passes = Object.entries( r.groups );
			const saves = passes.filter( ( [ , m ] ) => m.delta < 0 ).slice( 0, 3 ).map( ( [ g, m ] ) => `${ g } ${ signed( - m.delta ) }${ m.significant ? '*' : '' }` ).join( ', ' ) || '–';
			const more = passes.filter( ( [ , m ] ) => m.delta > 0 && m.significant ).map( ( [ g, m ] ) => `${ g } ${ signed( m.delta ) }*` ).join( ', ' ) || '–';
			const k = info[ name ];
			const g = r.gpu;
			lines.push( `| ${ name }${ r.contended ? ' (contended)' : '' } | ${ k?.cost ?? '–' } | ${ g.delta === null ? '–' : `${ signed( - g.delta ) } ± ${ fmt( g.ci ) }${ g.significant ? ' *' : '' }` } | ${ saves } | ${ more } | ${ count( calls ) } | ${ count( triangles ) } | ${ k ? `${ k.meshes }, ${ count( k.instances ) }, ${ count( k.triangles ) }` : '–' } |` );

		}
		lines.push( '' );

	}
	if ( content.uncovered?.length ) lines.push( `Named objects in no kind of the content list (add them where they are added to the scene: packages/render/ContentList.ts): ${ content.uncovered.join( ', ' ) }.`, '' );
	return lines.join( '\n' );

}
