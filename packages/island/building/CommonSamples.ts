// The parts every age uses, laid out to be looked at: each as it lies beside a building site.
import { type Block, type Build, type Structure, type Timber, type Vec, Heap, growBlock, growCane, growCoat, growHook, growNail, growPane, growStrap, growTimber, hangCloth, sheafOf } from '../../render/building.ts';
import type { COMMON } from './Common.ts';

/** Something small enough to judge by itself, put up from one table of numbers: a part, or a piece of a structure. */
export type Sample<Numbers> = ( build: Build, numbers: Numbers, seed: number ) => void;

const NEW = { age: 0, damp: 0 };
/** some years out in the open */
const LAIN = { age: 0.3, damp: 0.04 };

const jog = ( s: Structure, far: number ) => far * ( s.rng() - 0.5 ) * 2;
/** One of `variants` blocks of a kind. */
const one = ( s: Structure, name: string, block: Block, variants: number ) => s.kind( name, [], variants, ( mesh, own ) => growBlock( mesh, block, own ) );

/** One of `variants` pieces of timber, `long` metres instead of its own length. */
const cut = ( s: Structure, name: string, timber: Timber, variants: number, long = timber.size[ 0 ] ) => s.kind( name, [ long ], variants, ( mesh, own ) => growTimber( mesh, { ...timber, size: [ long, timber.size[ 1 ], timber.size[ 2 ] ] }, own ) );

/** A dry stack beside the wall that is to be: courses lengthwise and crosswise by turns, none laid with care. */
function stack( build: Build, name: string, brick: Block, seed: number, across = 3, courses = 6 ): void {

	const s = build.structure( NEW, seed ), [ long, high, wide ] = brick.size;
	let y = 0;
	for ( let c = 0; c < courses; c ++ ) {

		const crosswise = c % 2 === 1, step = ( crosswise ? wide : long ) + 0.008, count = crosswise ? Math.round( across * long / wide ) : across;
		for ( let i = 0; i < count; i ++ ) for ( let row = 0; row < ( crosswise ? 1 : 2 ); row ++ ) {

			// (a brick lies with any of its sides out and either end first)
			const x = ( i - ( count - 1 ) / 2 ) * step + jog( s, 0.004 ), z = ( crosswise ? 0 : ( row - 0.5 ) * ( wide + 0.006 ) ) + jog( s, 0.007 ), turned = jog( s, 0.03 ) + ( crosswise ? Math.PI / 2 : 0 ) + ( s.rng() < 0.5 ? Math.PI : 0 );
			s.place( one( s, name, brick, 14 ), [ x, y + high / 2, z ], [ Math.cos( turned ), jog( s, 0.006 ), Math.sin( turned ) ], [ jog( s, 0.01 ), s.rng() < 0.7 ? 1 : - 1, jog( s, 0.01 ) ] );

		}
		y += high + 0.0018;

	}

}

/** A heap: `count` parts let down one after another within `wide` metres, any way up. */
function heap( build: Build, name: string, block: Block, seed: number, { count, wide, deep = wide, variants = count, bearing = LAIN, flat = 0.25, least = 0.3 }: { count: number; wide: number; deep?: number; variants?: number; bearing?: { age: number; damp: number }; flat?: number; least?: number } ): void {

	const s = build.structure( bearing, seed ), pile = new Heap( wide + 1.4, seed );
	for ( let k = 0; k < count; k ++ ) {

		const kind = one( s, name, block, variants ), [ x, z ] = pile.place( wide, deep ), a = s.rng() * 6.2832;
		pile.lay( s, kind, build.stock.kinds[ kind ].mesh, x, z, [ Math.cos( a ), jog( s, flat ), Math.sin( a ) ], [ jog( s, flat ), s.rng() < 0.6 ? 1 : - 1, jog( s, flat ) ], { least, older: jog( s, 0.12 ) } );

	}

}

/** Rows of tiles set up on end, each leaning on the one behind it, a second course on the first. */
function rows( build: Build, name: string, tile: Block, seed: number, across: number, count: number, courses: number ): void {

	const s = build.structure( LAIN, seed ), [ long, thick, wide ] = tile.size, chord = tile.bent ? 2 * tile.bent.radius * Math.sin( wide / 2 / tile.bent.radius ) : wide;
	for ( let c = 0; c < courses; c ++ ) for ( let i = 0; i < across; i ++ ) for ( let k = 0; k < count; k ++ ) {

		const lean = 0.2 + jog( s, 0.03 ), x = ( i - ( across - 1 ) / 2 ) * ( chord + 0.012 ) + jog( s, 0.004 ), z = - k * ( thick + 0.0035 ) + 0.02 * c + jog( s, 0.001 ), up: Vec = [ jog( s, 0.02 ), Math.cos( lean ), - Math.sin( lean ) ];
		s.place( one( s, name, tile, 24 ), [ x, ( c + 0.5 ) * long * Math.cos( lean ), z ], up, [ jog( s, 0.03 ), Math.sin( lean ), Math.cos( lean ) ], { older: jog( s, 0.15 ) } );

	}

}

export const COMMON_SAMPLES: Readonly<Record<string, Sample<typeof COMMON>>> = {
	bricks: ( build, { brick }, seed ) => stack( build, 'brick', brick, seed ),
	greybricks: ( build, { greyBrick }, seed ) => stack( build, 'grey brick', greyBrick, seed ),
	hollowtiles: ( build, { hollowTile }, seed ) => heap( build, 'hollow tile', hollowTile, seed, { count: 12, wide: 0.75, deep: 0.6 } ),
	greytiles: ( build, { greyTile }, seed ) => rows( build, 'grey tile', greyTile, seed, 4, 22, 2 ),
	flattiles: ( build, { flatTile }, seed ) => heap( build, 'flat tile', flatTile, seed, { count: 14, wide: 0.6, deep: 0.45, flat: 0.1 } ),
	rubble: ( build, { rubble }, seed ) => heap( build, 'rubble', rubble, seed, { count: 26, wide: 1.1, deep: 0.8, variants: 14, flat: 0.8, least: 0 } ),
	dressed: ( build, { dressed }, seed ) => {

		const s = build.structure( LAIN, seed ), pile = new Heap( 2, seed );
		for ( const [ k, x, z, a ] of [ [ 0, - 0.27, 0, 0.05 ], [ 1, 0.26, 0.03, - 0.07 ], [ 2, 0.02, - 0.02, 0.32 ] ] ) {

			const kind = s.kind( 'dressed', [ k ], 1, ( mesh, own ) => growBlock( mesh, dressed, own ) );
			pile.lay( s, kind, build.stock.kinds[ kind ].mesh, x, z, [ Math.cos( a ), 0, Math.sin( a ) ], [ 0, 1, 0 ], { least: 0.95 } );

		}

	},
	slabs: ( build, { slab }, seed ) => heap( build, 'slab', slab, seed, { count: 7, wide: 0.5, deep: 0.3, flat: 0.02, least: 0.8 } ),
	beams: ( build, { beam }, seed ) => {

		const s = build.structure( { age: 0.08, damp: 0 }, seed ), high = beam.size[ 1 ];
		for ( const x of [ - 0.52, 0.55 ] ) s.place( cut( s, 'beam', beam, 9, 0.62 ), [ x, high / 2, 0 ], [ jog( s, 0.06 ), 0, 1 ], [ 0, 1, 0 ], { older: 0.3 } );
		for ( const [ x, y, z, a ] of [ [ 0, 1.5, - 0.14, 0.02 ], [ 0.05, 1.5, 0.12, - 0.03 ] ] ) s.place( cut( s, 'beam', beam, 9 ), [ x, y * high + 0.004, z ], [ Math.cos( a ), 0, Math.sin( a ) ], [ 0, 1, 0 ] );
		s.place( cut( s, 'beam', beam, 9 ), [ 0.03, 2.5 * high + 0.008, - 0.05 ], [ 1, 0, 0.09 ], [ jog( s, 0.02 ), 1, 0 ] );

	},
	// the boards of an old wall, seen from the front
	planks: ( build, { plank }, seed ) => {

		const s = build.structure( { age: 0.75, damp: 0.05 }, seed );
		for ( let i = 0, x = - 0.6; i < 7; i ++, x += plank.size[ 2 ] + 0.006 ) s.place( cut( s, 'plank', plank, 1000 ), [ x, plank.size[ 0 ] / 2, jog( s, 0.003 ) ], [ jog( s, 0.003 ), s.rng() < 0.5 ? 1 : - 1, 0 ], [ jog( s, 0.01 ), 0, 1 ], { older: jog( s, 0.15 ) } );

	},
	// a corner of a roof that has lain in the weather for some years
	shingles: ( build, { shingle, plank }, seed ) => {

		const s = build.structure( { age: 0.95, damp: 0.05 }, seed ), [ long, thick, wide ] = shingle.size, pitch = 0.62, up: Vec = [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], out: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], shown = 0.155;
		// (what they are nailed to)
		for ( let k = 0; k < 6; k ++ ) s.place( cut( s, 'batten', { ...plank, size: [ 1.4, 0.03, 0.055 ] }, 3 ), [ 0, up[ 1 ] * ( 0.2 + k * 0.2 ) - out[ 1 ] * 0.018, up[ 2 ] * ( 0.2 + k * 0.2 ) - out[ 2 ] * 0.018 ], [ 1, 0, 0 ], out );
		for ( let row = 0; row < 7; row ++ ) for ( let i = 0, x = - 0.62 + jog( s, 0.05 ); x < 0.66; i ++, x += wide + 0.004 ) {

			// (its thick end below, over the two rows under it)
			const at = row * shown + long / 2 + jog( s, 0.006 ), lies = thick * 1.45 + 0.002 + jog( s, 0.0015 ), rise = - 0.04;
			s.place( cut( s, 'shingle', shingle, 30 ), [ x, up[ 1 ] * at + out[ 1 ] * lies, up[ 2 ] * at + out[ 2 ] * lies ], [ jog( s, 0.012 ), up[ 1 ] + out[ 1 ] * rise, up[ 2 ] + out[ 2 ] * rise ], [ jog( s, 0.03 ), out[ 1 ], out[ 2 ] ], { older: jog( s, 0.2 ) } );

		}

	},
	// a brick wall whose lime has begun to come off
	limewall: ( build, { brick, mortar, lime }, seed ) => {

		const wide = 1.3, high = 0.92, joint = 0.011, s = build.structure( { age: 0.45, damp: 0.08 }, seed ), [ long, tall, deep ] = brick.size;
		s.place( s.kind( 'mortar', [ wide, high ], 1, ( mesh, own ) => growBlock( mesh, { ...mortar, size: [ wide, high, mortar.size[ 2 ] ] }, own ) ), [ 0, high / 2, - 0.006 - mortar.size[ 2 ] / 2 ], [ 1, 0, 0 ], [ 0, 1, 0 ] );
		for ( let row = 0, y = joint / 2; y + tall < high; row ++, y += tall + joint ) for ( let x = - wide / 2 + ( row % 2 ? - long / 2 : 0 ); x < wide / 2; x += long + joint ) {

			const mid = x + long / 2;
			if ( mid > - wide / 2 && mid < wide / 2 ) s.place( one( s, 'brick', brick, 14 ), [ mid + jog( s, 0.003 ), y + tall / 2, - deep / 2 + jog( s, 0.0015 ) ], [ s.rng() < 0.5 ? 1 : - 1, jog( s, 0.008 ), jog( s, 0.006 ) ], [ 0, s.rng() < 0.6 ? 1 : - 1, jog( s, 0.01 ) ] );

		}
		// (at the foot, where the wet comes up, it goes first)
		s.place( s.kind( 'lime', [ wide, high ], 1000, ( mesh, own ) => growCoat( mesh, lime, wide, high, own, ( x, z ) => 0.9 * Math.max( 0, 0.6 * x + 0.9 * z - 0.12 ) - 0.12 ) ), [ 0, high / 2, 0 ], [ 1, 0, 0 ], [ 0, 0, 1 ] );

	},
	// a corner of a barn door: boards, the strap that carries them, its nails and its hook
	hinge: ( build, { plank, strap, nail }, seed ) => {

		const s = build.structure( { age: 0.7, damp: 0.04 }, seed ), [ , thick, wide ] = plank.size, long = 0.8, y = 0.46, face = thick / 2 + 0.001, right = 0.36;
		for ( let i = 0, x = right - 0.03 - wide / 2; i < 4; i ++, x -= wide + 0.005 ) s.place( cut( s, 'plank', plank, 1000, long ), [ x, long / 2, 0 ], [ jog( s, 0.003 ), s.rng() < 0.5 ? 1 : - 1, 0 ], [ jog( s, 0.008 ), 0, 1 ], { older: jog( s, 0.15 ) } );
		s.place( cut( s, 'post', { ...plank, size: [ long, 0.06, 0.16 ] }, 1000, long ), [ right + 0.09, long / 2, - 0.02 ], [ 0, 1, 0 ], [ 0, 0, 1 ] );
		s.place( s.kind( 'strap', [], 1000, ( mesh, own ) => growStrap( mesh, strap, own ) ), [ right, y, face ], [ - 1, 0.004, 0 ], [ 0, 0, 1 ] );
		s.place( s.kind( 'hook', [], 1000, ( mesh, own ) => growHook( mesh, strap, own ) ), [ right, y, face ], [ - 1, 0, 0 ], [ 0, 0, 1 ] );
		const drive = ( x: number, h: number, out: number ) => s.place( s.kind( 'nail', [], 9, ( mesh, own ) => growNail( mesh, nail, own ) ), [ x, h, out ], [ jog( s, 0.08 ), jog( s, 0.08 ), - 1 ], [ jog( s, 1 ), 1, 0 ], { older: jog( s, 0.2 ) } );
		for ( const at of strap.holes.at ) drive( right - at, y, face + strap.thick + 0.0012 );
		for ( let i = 0, x = right - 0.03 - wide / 2; i < 4; i ++, x -= wide + 0.005 ) for ( const [ dx, h ] of [ [ - 0.045, y + 0.12 ], [ 0.05, y + 0.125 ], [ 0.0, y - 0.17 ] ] ) drive( x + dx + jog( s, 0.012 ), h + jog( s, 0.01 ), face + 0.001 + 0.003 * s.rng() );

	},
	nails: ( build, { plank, nail }, seed ) => {

		const s = build.structure( { age: 0.25, damp: 0 }, seed ), high = plank.size[ 1 ], pile = new Heap( 0.6, seed, 0.0015, () => high );
		s.place( cut( s, 'plank', plank, 1000, 0.5 ), [ 0, high / 2, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], { older: 0.3 } );
		for ( let k = 0; k < 26; k ++ ) {

			const kind = s.kind( 'nail', [], 9, ( mesh, own ) => growNail( mesh, nail, own ) ), [ x, z ] = pile.place( 0.22, 0.14 ), a = s.rng() * 6.2832;
			pile.lay( s, kind, build.stock.kinds[ kind ].mesh, x, z, [ Math.cos( a ), jog( s, 0.2 ), Math.sin( a ) ], [ 0, 1, 0 ], { least: 0, older: jog( s, 0.4 ) } );

		}

	},
	// poles brought down from the wood, thrown side by side
	canes: ( build, { cane }, seed ) => {

		const s = build.structure( { age: 0.12, damp: 0.04 }, seed );
		sheafOf( 46, 2.6, 0.36, cane.radius, 0.07, s.rng ).forEach( ( { points, radius }, k ) => s.place( s.kind( 'cane', [ k ], 1, ( mesh, own ) => growCane( mesh, cane, points, radius, own ) ), [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ) );

	},
	// washed and thrown over a rail to dry
	linen: ( build, { linen, beam }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0 }, seed ), high = 1.02, half = 0.034, [ wide, long ] = linen.size, off = half + 0.004, a = s.rng() * 9;
		s.place( cut( s, 'rail', { ...beam, size: [ 1.4, 2 * half, 2 * half ], checks: { ...beam.checks, per: 1 } }, 1000, 1.4 ), [ 0, high, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], { older: 0.4 } );
		// bunched up on the rail as a hand leaves it: pleats of any breadth, close at one end and shallow at the other
		const steps = 400, back = 0.43, along = [ 0 ], pleat = ( u: number ) => {

			const q = u + 0.035 * Math.sin( 5.3 * u + a ) + 0.012 * Math.sin( 13 * u + 2 * a ), steep = 0.93 - 0.6 * u + 0.16 * Math.sin( 9 * u + a );
			return wide * steep / 40 * ( 1 - Math.cos( 40 * q ) );

		};
		for ( let i = 0; i < steps; i ++ ) along.push( along[ i ] + Math.sqrt( Math.max( 0.1 * ( wide / steps ) ** 2, ( wide / steps ) ** 2 - ( pleat( ( i + 1 ) / steps ) - pleat( i / steps ) ) ** 2 ) ) );
		s.place( s.kind( 'linen', [], 1000, ( mesh, own ) => hangCloth( mesh, linen, {
			// (laid across the rail so, more of it in front and a little askew, then let go: it stays where it lies on the rail)
			from: ( u, v ) => [ along[ Math.round( u * steps ) ] - along[ steps ] / 2, high + off + pleat( u ), ( v - back - 0.07 * ( u - 0.5 ) ) * long ],
			held: ( u, v ) => Math.abs( v - back - 0.07 * ( u - 0.5 ) ) * long < 0.016,
			solid: ( p, at ) => {

				const y = p[ at + 1 ] - high, z = p[ at + 2 ];
				if ( Math.max( Math.abs( y ), Math.abs( z ) ) >= off ) return false;
				if ( Math.abs( y ) >= Math.abs( z ) ) p[ at + 1 ] = high + ( y < 0 ? - off : off );
				else p[ at + 2 ] = z < 0 ? - off : off;
				return true;

			},
		}, own ) ), [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] );

	},
	// an old window, three panes by two, in a wall of upright boards
	window: ( build, { plank, pane, putty }, seed ) => {

		const s = build.structure( { age: 0.7, damp: 0.04 }, seed ), wide = 0.225, high = 0.245, bar = 0.02, stile = 0.046, deep = 0.034, foot = 0.25, W = 2 * wide + bar, H = 3 * high + 2 * bar, bead = putty.size[ 1 ];
		/** A piece of the frame: how long, how broad and how thick, the middle of its face, and whether it stands. */
		const stick = ( name: string, long: number, broad: number, thick: number, x: number, y: number, z: number, stands: boolean ) => s.place( cut( s, name, { ...plank, size: [ long, thick, broad ], checks: { ...plank.checks, per: 1 } }, 1000, long ), [ x, y, z - thick / 2 ], stands ? [ 0, 1, 0 ] : [ 1, 0, 0 ], [ 0, 0, 1 ], { older: jog( s, 0.12 ) } );
		const y0 = foot + stile * 1.5;
		for ( const e of [ - 1, 1 ] ) {

			stick( 'stile', H + 2.5 * stile, stile, deep, e * ( W + stile ) / 2, y0 + H / 2 - 0.25 * stile, 0, true );
			stick( 'casing', H + 2.5 * stile + 0.03, 0.1, 0.022, e * ( W / 2 + stile + 0.054 ), y0 + H / 2 - 0.25 * stile, 0.012, true );

		}
		stick( 'head', W, stile, deep, 0, y0 + H + stile / 2, - 0.0005, false );
		stick( 'foot', W, stile * 1.5, deep, 0, y0 - 0.75 * stile, - 0.0005, false );
		stick( 'lintel', W + 2 * stile + 0.24, 0.12, 0.026, 0, y0 + H + stile + 0.064, 0.017, false );
		stick( 'sill', W + 2 * stile + 0.26, 0.05, 0.09, 0, foot - 0.028, 0.055, false );
		stick( 'bar', H, bar, deep - 0.006, 0, y0 + H / 2, - 0.003, true );
		for ( const k of [ 1, 2 ] ) for ( const e of [ - 1, 1 ] ) stick( 'cross bar', wide, bar, deep - 0.007, e * ( wide + bar ) / 2, y0 + k * ( high + bar ) - bar / 2, - 0.0035, false );
		// the wall: boards of any width nailed up side by side, from behind the casing outward, and short ones over and under the window
		const side = W / 2 + stile + 0.03, top = y0 + H + stile + 0.03, tall = 1.7;
		const boards = ( from: number, to: number, spans: ReadonlyArray<readonly [ number, number ]> ) => {

			const way = Math.sign( to - from );
			for ( let x = from; way * ( to - x ) > 0; ) {

				const broad = Math.min( 0.11 + 0.08 * s.rng(), Math.max( 0.05, way * ( to - x ) ) ), z = - 0.012 + jog( s, 0.002 );
				for ( const [ lower, upper ] of spans ) stick( 'board', upper - lower, broad, 0.022, x + way * broad / 2, ( lower + upper ) / 2, z, true );
				x += way * ( broad + 0.003 );

			}

		};
		for ( const e of [ - 1, 1 ] ) boards( e * side, e * 0.95, [ [ 0, tall ] ] );
		boards( - side, side, [ [ 0, foot ], [ top, tall ] ] );
		for ( let i = 0; i < 2; i ++ ) for ( let j = 0; j < 3; j ++ ) {

			// (each pane was set by itself, and none stands quite as the next does)
			const x = ( i - 0.5 ) * ( wide + bar ), y = y0 + high / 2 + j * ( high + bar ), z = - 0.0125, a = jog( s, 0.014 ), b = jog( s, 0.012 );
			s.place( s.kind( 'pane', [ wide, high ], 1000, ( mesh, own ) => growPane( mesh, pane, wide + 0.006, high + 0.006, own ) ), [ x, y, z ], [ 1, 0, a ], [ - a, b, 1 ], { older: jog( s, 0.25 ) } );
			for ( const e of [ - 1, 1 ] ) for ( const [ long, dx, dy, way ] of [ [ high, e * wide / 2, 0, [ 0, 1, 0 ] ], [ wide, 0, e * high / 2, [ 1, 0, 0 ] ] ] as Array<[ number, number, number, Vec ]> ) s.place( s.kind( 'putty', [ long ], 6, ( mesh, own ) => growBlock( mesh, { ...putty, size: [ long, bead, bead ] }, own ) ), [ x + dx, y + dy, z + pane.thick + 0.0008 ], way, [ dx ? - e : 0, dx ? 0 : - e, 1 ] );

		}

	},
	mudbricks: ( build, { mudBrick }, seed ) => stack( build, 'mud brick', mudBrick, seed, 2, 5 ),
};
