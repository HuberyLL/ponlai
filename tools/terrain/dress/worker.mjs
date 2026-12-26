// One of the threads that dress.mjs hands its work to: it keeps what it has worked out, and what it has grown until all is grown and it is known what is seen.
import { parentPort, workerData } from 'node:worker_threads';
import { linearAt, smoothAt } from '../../../packages/terrain/kernel/chart.ts';
import { settingOf } from '../../../packages/terrain/kernel/evaluate.ts';
import { makers } from '../../../packages/terrain/makers.ts';
import * as recipes from '../../../packages/terrain/recipes/index.ts';
import { Floor } from '../../../packages/render/ground/Floor.ts';
import { growGrain } from '../../../packages/render/ground/Grain.ts';
import { Mass } from '../../../packages/render/ground/Mass.ts';
import { growRock } from '../../../packages/render/ground/Rock.ts';
import { skinOf } from '../../../packages/render/ground/Skin.ts';
import { stoneSeed } from '../../../packages/render/ground/Strewn.ts';
import { FACES, GROUND, LOOSE } from './kinds.mjs';
import { round, Room, settle } from './light.mjs';
import { hemmed, packed, PER, skirted, standing } from './mesh.mjs';
import { Pictures } from './pictures.mjs';
import { look, stride, Tree } from './seen.mjs';
import { bareBody, floorTile, hollowsOf, latticed, near, plainBody } from './shape.mjs';
import { stoneMesh } from './stone.mjs';
import { ALBEDO, BEHIND, GROUND_SQUARE, RAYS, ROCK, SEED, STONES, TEXELS, THIN } from './sizes.mjs';

const { plan, ground, first, views, k, area, pictures: memory } = workerData, eyes = views.map( ( v ) => v.eye ), recipe = recipes[ plan.recipe ];
const boxes = new Tree( eyes, { ...ROCK, levels: plan.sizes ?? ROCK.levels, k: k * ROCK.fine } ), thin = new Tree( eyes, { ...THIN, k: k * THIN.fine } ), squares = new Tree( eyes, { ...GROUND_SQUARE, k } ), pictures = new Pictures( views, memory );
const last = recipe.levels.filter( ( l ) => l.cell === 0 ).flatMap( ( l ) => l.eras.flatMap( ( e ) => e.acts ) ).map( ( { do: name, ...n } ) => ( { name, process: makers.processes[ name ]( n ) } ) );
const g = { ...ground, set: settingOf( recipe, makers, first, ground.chart ), close: last.filter( ( p ) => plan.worn?.includes( p.name ) ).map( ( p ) => p.process ) }, numbers = LOOSE[ plan.loose ];
let maps = null, room = null, lattice = null, before = null, great = null;

/** the bare rock near a box, how far a place is from it, for cells of `h` metres */
const bare = ( of, { rock } ) => ( h ) => ( x0, z0, x1, z1 ) => bareBody( plainBody( near( of, x0, z0, x1, z1 ) ), Object.values( maps ), h, rock.mass.trim > 0 );
/** the land as if nothing were hollow, and the hollows as if in rock without end: what is rock in both is the land */
const outside = plan.hollow ? { ...g, hollows: [] } : g, inside = plan.hollow ? hollowsOf( g ) : null;

/** what processes have put into the air, for a plan that says what it is made of */
const fills = plan.fills ? last.map( ( p ) => p.process ).filter( ( p ) => p.fills ) : [];
/** it is asked for as if no less than this could be made out, metres, which leaves its tips half as thick, and is read from places so close that none falls between them */
const MADE_OUT = 0.33, CLOSE = 0.16;
const filled = ( x, y, z ) => { let d = Infinity; for ( const p of fills ) d = Math.min( d, p.fills( g, x, y, z, MADE_OUT ) ); return d; };

/** how close to each other the places are that a rock of blocks is asked at, metres; how many sizes of block are great ones, which leave a gap that what lies on them does not hide; and how deep such a gap is looked for, metres */
const ASKED = 0.75, GREAT = 2, FALLEN = 45;

/** The kinds of rock there are, each with its boxes, how many points it has to a side of a cell, and the faces it has: what is rock in all of them is grown. A face has its shape, and how far apart that
 * is asked for cells of `h` metres. It is asked a million times for a box, and so read from a lattice: for rock in one piece from the places that a box asks first anyway ( Rock.ts ), for blocks, whose
 * fate hangs on places far from the box, from places closer together. */
const kinds = {
	rock: { tree: boxes, fine: ROCK.fine, faces: [ { ...FACES[ plan.face ], body: bare( outside, FACES[ plan.face ] ), apart: ( h ) => Math.max( ASKED, h ) }, ...( inside ? [ { ...FACES[ plan.hollow ], body: bare( inside, FACES[ plan.hollow ] ), apart: ( h ) => 4 * h } ] : [] ) ] },
	...( fills.length ? { fills: { tree: thin, fine: THIN.fine, faces: [ { ...FACES[ plan.fills ], body: () => () => filled, apart: ( h ) => Math.min( 4 * h, CLOSE ) } ] } } : {} ),
}, known = new Map();
/** the faces of a kind of rock for the boxes of a level, whose cells are `h` metres wide: those of one level at a time, for what has been asked of them takes up much memory, and the levels come one after the other */
const facesOf = ( kind, l, h ) => {

	const key = `${ kind } ${ l }`;
	if ( ! known.has( key ) ) known.clear();
	if ( ! known.has( key ) ) known.set( key, kinds[ kind ].faces.map( ( { rock, skin, body: of, apart } ) => {

		// (without the blocks that are smaller than a cell)
		const cuts = rock.mass.cuts.filter( ( c ) => Math.min( c.size[ 0 ] || Infinity, c.size[ 1 ] || Infinity ) > 1.2 * h ), numbers = { ...rock, mass: { ...rock.mass, cuts, trim: cuts.length ? rock.mass.trim : 0 } }, body = latticed( of( h ), apart( h ) );
		return { numbers, body, skin: skinOf( skin, SEED ), mass: new Mass( numbers.mass, body, SEED ) };

	} ) );
	return known.get( key );

};

/** The loose ground of a storey, with no stone shorter than `least` metres, for points `apart` metres from each other. */
const floors = new Map();
const floorOf = ( storey, least, apart ) => {

	const key = `${ storey } ${ least } ${ apart }`;
	if ( floors.has( key ) ) return floors.get( key );
	const m = maps[ storey ], { wet } = m, level = wet ? ( x, z ) => smoothAt( m, m.level, x, z ) : () => 0, fell = ( x, z ) => smoothAt( m, m.fell, x, z );
	const land = { height: ( x, z ) => smoothAt( m, m.height, x, z ) - level( x, z ), ...( plan.fallen ? { asked: Object.fromEntries( plan.fallen.map( ( n ) => [ n, fell ] ) ) } : {} ), ...( wet ? { water: 0, waves: 0.05, washed: ( x, z ) => smoothAt( m, m.bed, x, z ) } : {} ) };
	const n = { ...numbers, stones: numbers.stones.map( ( s ) => ( { ...s, size: [ s.size[ 0 ], Math.max( s.size[ 1 ], least ) ] } ) ) };
	// (what grew on a floor stands in what a river has laid round it since: that lies level and heaps up at walls alone)
	const wall = { kind: FACES[ plan.face ].family, body: ( x, y, z ) => smoothAt( m, m.wall, x, z ) };
	const made = { level, floor: new Floor( n, land, SEED, n.stones.map( ( s ) => GROUND[ s.kind ].body ), [ wall ], apart ) };
	floors.set( key, made );
	return made;

};
/** how deep a strip the edge of a box of rock is folded into it, in its cells: deeper than what a finer box lacks that a coarser one has, the blocks up to 1.2 cells */
const HEM = 2.5;
/** the shortest stone, in cells of the ground it lies on; and what a large one heaps up at its foot reaches further than what a small one does: those from `BIG` metres on are looked for that much further round a square */
const SHORT = 1.5, BIG = 1.2, FAR = 8, ROUND = 1.5;

/** where this thread's rays have met rock, and what processes have put into the air: x, y and z of each, how far outside it lies, and which ray it is of; the eyes of the rays, in turn of the tasks; and how far blocks may reach out over loose ground, metres */
const met = { rock: [], fills: [] }, eyesOf = [], TURN = 2 ** 20, OVER = 3;
/** Whether a place near the face of the land is one where loose ground lies on it. */
const onGround = ( x, y, z ) => {

	const near = 1 + stride( Math.max( ...eyes.map( ( [ a, b, c ] ) => Math.hypot( x - a, y - b, z - c ) ) ) );
	return Object.values( maps ).find( ( m ) => {

		const i = Math.floor( x / m.cell ) - m.i0, j = Math.floor( z / m.cell ) - m.j0;
		return i >= 0 && j >= 0 && i < m.w && j < m.h && m.own[ j * m.w + i ] && linearAt( m, m.edge, x, z ) < - OVER && Math.abs( y - smoothAt( m, m.shape, x, z ) ) < near;

	} );

};
/** Whether a ray from an eye goes down through the ground of a map at a place, and not up through a ledge that it lies on. */
const downInto = ( m, [ a, b, c ], x, y, z ) => { const at = ( u, v ) => smoothAt( m, m.shape, x + u, z + v ); return y - b < ( x - a ) * ( at( 0.5, 0 ) - at( - 0.5, 0 ) ) + ( z - c ) * ( at( 0, 0.5 ) - at( 0, - 0.5 ) ); };
/** what this thread has grown and not given back yet, by what it is of */
const grown = new Map();
const keep = ( of, m ) => { if ( ! m ) return 0; if ( ! grown.has( of ) ) grown.set( of, [] ); grown.get( of ).push( m ); return m.index.length / 3; };

const work = {

	maps( v ) { maps = v; great = null; },
	room( v ) { room = new Room( v ); },
	lattice( v ) { ( { lattice, before } = v ); },
	slab( q ) {

		const { x0, y0, z0, cell, nx, ny, data } = room, z = z0 + q * cell, body = plainBody( near( g, x0, z, x0 + nx * cell, z ) );
		for ( let j = 0, n = q * nx * ny; j < ny; j ++ ) for ( let i = 0; i < nx; i ++, n ++ ) data[ n ] = body( x0 + i * cell, y0 + j * cell, z );

	},
	settle( q ) { settle( room, lattice, q, q + 1 ); },
	round( q ) { round( room, lattice, before, q, q + 1, ( n ) => n[ 1 ] > 0.6 ? ALBEDO.loose : ALBEDO.rock ); },
	map( { storey, tile } ) { return floorTile( near( g, tile.i0 * tile.cell, tile.j0 * tile.cell, ( tile.i0 + tile.w ) * tile.cell, ( tile.j0 + tile.h ) * tile.cell, 10 ), storey, tile, numbers.thick ); },

	/** how far below its height the great blocks of the walls end that stand at each place of a tile, metres */
	blocks( { tile: { cell, i0, j0, w }, height } ) {

		const { mass: cut } = FACES[ plan.face ].rock, down = new Float32Array( height.length );
		great ??= new Mass( cut, latticed( ( x0, z0, x1, z1 ) => plainBody( near( outside, x0, z0, x1, z1 ) ), ASKED ), SEED );
		for ( let k = 0; k < down.length; k ++ ) if ( height[ k ] === height[ k ] ) {

			const x = ( i0 + k % w + 0.5 ) * cell, z = ( j0 + Math.floor( k / w ) + 0.5 ) * cell, stands = ( d ) => great.solid( x, height[ k ] - d - 0.05, z, GREAT );
			let d = 0, by = 0.5;
			while ( d < FALLEN && ! stands( d ) ) d += by;
			if ( d > 0 ) while ( by > 0.05 ) if ( stands( d - ( by /= 2 ) ) ) d -= by;
			down[ k ] = d;

		}
		return { down };

	},

	/** the places of the floors' maps that a view's rays meet */
	see( { view, from, to } ) {

		const plain = plainBody( near( g, area.x0, area.z0, area.x1, area.z1 ) ), body = fills.length ? ( x, y, z ) => { const d = plain( x, y, z ); return d < 0 ? d : Math.min( d, filled( x, y, z ) ); } : plain, places = new Map();
		const turn = eyesOf.push( view.eye ) - 1;
		look( body, view, { ...RAYS, from, to, area, deep: BEHIND }, ( x, y, z, d, ray ) => {

			const kind = fills.length && d >= 0 && plain( x, y, z ) > 0.6 ? 'fills' : 'rock';
			met[ kind ].push( x, y, z, d, turn * TURN + ray );
			if ( kind === 'fills' || Math.abs( d ) > 0.6 ) return;
			const at = [ Math.floor( x / plan.map ), Math.floor( y / plan.map ), Math.floor( z / plan.map ) ];
			places.set( at.join( ' ' ), at );

		} );
		return { places: Int32Array.from( [ ...places.values() ].flat() ) };

	},
	/** the boxes of all that this thread's rays have met, but for what lies behind loose ground that they have met first */
	boxes() {

		const seen = {};
		for ( const kind of Object.keys( kinds ) ) {

			const { tree } = kinds[ kind ], some = seen[ kind ] = new Set(), at = met[ kind ];
			for ( let q = 0, last = - 1, was = 1, hidden = false; q < at.length; q += 5 ) {

				const x = at[ q ], y = at[ q + 1 ], z = at[ q + 2 ], d = at[ q + 3 ], ray = at[ q + 4 ];
				if ( ray !== last ) was = 1;
				if ( kind !== 'fills' && ( d >= 0 || was >= 0 ) ) { const m = onGround( x, y, z ); hidden = m !== undefined && ( d >= 0 || downInto( m, eyesOf[ Math.floor( ray / TURN ) ], x, y, z ) ); }
				if ( ! hidden ) some.add( tree.cube( x, y, z ).join( ' ' ) );
				last = ray;
				was = d;

			}
			met[ kind ] = [];

		}
		return { seen: Object.fromEntries( Object.entries( seen ).map( ( [ kind, some ] ) => [ kind, [ ...some ] ] ) ) };

	},

	rock( { kind, box: [ l, i, j, q ] } ) {

		// (a cell more on every side: where a coarser box lies beside, the two overlap)
		const { tree, fine } = kinds[ kind ], h = tree.cell( l ), W = ROCK.per, [ { numbers: own, body, skin, mass }, other ] = facesOf( kind, l, h );
		const m = growRock( own, body, skin, SEED, h, [ i * W - 1, j * W - 1, q * W - 1, W + 2, W + 2, W + 2 ], fine, mass, other );
		if ( ! m ) return { faces: 0 };
		const out = { ...packed( m ), middle: [ i, j, q ].map( ( v ) => ( v + 0.5 ) * W * h ) }, low = [ i, j, q ].map( ( v ) => ( v * W - 1 ) * h );
		if ( kind !== 'fills' ) hemmed( out, PER, low, low.map( ( v ) => v + ( W + 2 ) * h ), h, HEM * h );
		out.index = pictures.facing( out );
		if ( ! out.index.length ) return { faces: 0 };
		pictures.draw( out );
		return { faces: keep( kind, out ) };

	},

	floor( { storey, square: [ l, i, q ] } ) {

		const cell = squares.cell( l ), side = GROUND_SQUARE.per * cell, box = [ i * side, ( i + 1 ) * side, q * side, ( q + 1 ) * side ], least = Math.max( 0.02, SHORT * cell ), { floor, level } = floorOf( storey, least, cell ), wider = ( by ) => [ box[ 0 ] - by, box[ 1 ] + by, box[ 2 ] - by, box[ 3 ] + by ];
		// (the shortest are longer the further off they lie, and not from one square to the next, whose cells are up to twice as wide as a place asks for: that would draw a line across the ground)
		const known = new Set(), laid = [ ...( least < BIG ? floorOf( storey, BIG, 0 ).floor.stones( wider( FAR ) ) : [] ), ...floor.stones( wider( least < BIG ? ROUND : FAR ) ) ].filter( ( s ) => { const key = `${ s.set } ${ s.x } ${ s.z }`; return ! known.has( key ) && known.add( key ) && s.half[ 0 ] > SHORT * k * squares.away( s.x, s.y + level( s.x, s.z ), s.z, 0 ); } );
		const m = floor.mesh( box, cell, laid ), n = m.position.length / 3;
		for ( let v = 0; v < n; v ++ ) m.position[ v * 3 + 1 ] += level( m.position[ v * 3 ], m.position[ v * 3 + 2 ] );
		const out = packed( m, ( v, more ) => { more[ v * 4 + 2 ] = Math.round( 255 * m.lies[ v * 3 ] ); } );
		out.shares = Uint8Array.from( m.shares, ( s ) => Math.round( s * 255 ) );
		out.index = standing( out, maps[ storey ] );
		skirted( out, GROUND_SQUARE.per + 1, { ...PER, shares: numbers.surfaces.length }, 2.5 * cell );
		out.middle = [ box[ 0 ] + side / 2, 0, box[ 2 ] + side / 2 ];
		pictures.draw( out );
		const mine = laid.filter( ( s ) => s.x >= box[ 0 ] && s.x < box[ 1 ] && s.z >= box[ 2 ] && s.z < box[ 3 ] ).map( ( s ) => {

			const up = level( s.x, s.z ), cells = 2 * s.half[ 0 ] / cell, lod = STONES.findIndex( ( v, e ) => e === STONES.length - 1 || cells > ( v + STONES[ e + 1 ] ) / 2 );
			return { key: `${ s.set }-${ s.length }-${ s.which }-${ lod }`, r: Math.max( ...s.half ), at: [ s.x, s.y + up, s.z, s.turn, ...s.lean, s.scale, s.wet, Math.min( 1e4, s.line + up ), 0 ] };

		} );
		if ( mine.length ) { if ( ! grown.has( `${ storey } stones` ) ) grown.set( `${ storey } stones`, [] ); grown.get( `${ storey } stones` ).push( ...mine ); }
		return { faces: keep( storey, out ) };

	},

	/** all that this thread has grown of something, as far as a camera sees it */
	give( of ) {

		const mine = grown.get( of ) ?? [];
		grown.delete( of );
		if ( of.endsWith( ' stones' ) ) return { stones: mine.filter( ( s ) => pictures.ball( s.at[ 0 ], s.at[ 1 ], s.at[ 2 ], s.r ) ) };
		const per = kinds[ of ] ? PER : { ...PER, shares: numbers.surfaces.length };
		return { pieces: mine.map( ( m ) => { const left = pictures.left( m, per ); return left && { ...left, middle: m.middle }; } ).filter( Boolean ) };

	},

	stone( [ set, length, which, lod ] ) {

		const s = numbers.stones[ set ], kind = GROUND[ s.kind ];
		return packed( stoneMesh( kind, s.grown[ length ], stoneSeed( set, length, which ), STONES[ lod ] ) );

	},

	grain( numbers ) {

		const { side, texels, height, tone } = growGrain( JSON.parse( numbers ), SEED ), N = TEXELS, data = new Float32Array( N * N * 4 ), step = texels / N, at = ( i, j ) => height[ ( ( j + texels ) % texels ) * texels + ( i + texels ) % texels ];
		for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

			const a = Math.floor( i * step ), b = Math.floor( j * step ), e = side / texels;
			data.set( [ at( a, b ), tone[ b * texels + a ], ( at( a + 1, b ) - at( a - 1, b ) ) / 2 / e, ( at( a, b + 1 ) - at( a, b - 1 ) ) / 2 / e ], ( j * N + i ) * 4 );

		}
		return { side, data };

	},

};

/** the memory of the arrays in an answer, which goes with it */
const arrays = ( v, found = new Set() ) => {

	if ( ArrayBuffer.isView( v ) ) { if ( v.buffer instanceof ArrayBuffer ) found.add( v.buffer ); } else if ( v && typeof v === 'object' ) for ( const e of Object.values( v ) ) arrays( e, found );
	return found;

};
parentPort.on( 'message', ( [ what, v ] ) => { const t = performance.now(), back = work[ what ]( v ) ?? {}; back.took = performance.now() - t; parentPort.postMessage( back, [ ...arrays( back ) ] ); } );
