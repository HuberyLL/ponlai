// A sea fan: a tree of twigs in one sheet, set across the water that feeds it.
//
// Its twigs grow toward whatever water in its sheet none of them reaches yet, so they part where
// there is room, keep their distance and fill an outline of any shape ( Runions' space colonization ).
// A branch is as thick as all that hangs on it asks for, and where a twig's end meets another branch
// the two may grow together. The polyps stand along the twigs.
import { type Rng, mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, gauss, mix, vary } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony } from './Colony.ts';
import { type Along, addStrand, setAlong } from './Twigs.ts';

export interface Fan {
	form: 'fan';
	surface: string;
	/** how many sheets rise from one foot; how high each is, metres; how far it spreads to either side, radians; how uneven its outline is and how deep its bays are, 0 to 1 */
	sheets: Span;
	height: Span;
	spread: number;
	ragged: number;
	/** how far apart its twigs keep, metres; how many times that its branches do, the greatest first and the twigs themselves last; how strongly they hold their way, how strongly they are drawn away from the foot, and how far they wander */
	room: number;
	levels: number[];
	steady: number;
	outward: number;
	wander: number;
	/** its bare trunk, as a share of its height; the radius of a twig, metres, and how fast branches thicken: 2 as pipes would, 3 slowly */
	trunk: number;
	twig: number;
	thickens: number;
	/** the share of twigs whose end grows into another branch */
	joined: number;
	/** how far it bows toward the water, as a share of its height, and the relief of its sheet */
	bowed: number;
	wavy: number;
	rough: { over: number; share: number };
	set: Along[];
}

interface Node { x: number; y: number; from: number; children: number[]; r: number; tips: number }

/** The twigs of one sheet, flat: x across, y up. */
function spreadTwigs( t: Fan, high: number, rng: Rng ): Node[] {

	const n = rng() * 90, nodes: Node[] = [ { x: 0, y: - 0.02 * high, from: - 1, children: [], r: 0, tips: 0 } ], step = 0.42 * t.room, wide = Math.min( high, high * Math.sin( Math.min( 1.57, t.spread ) ) * 1.3 );
	/** whether water at a place is the fan's: an outline that opens from the foot, with bays that cut into it */
	const inside = ( x: number, y: number ) => {

		const a = Math.atan2( x, y ), r = Math.hypot( x, y ) / high, s = Math.abs( a ) / t.spread;
		if ( s > 1 || r < t.trunk ) return false;
		const edge = ( 1 - 0.42 * s ** 2.2 ) * ( 1 + t.ragged * ( 0.75 * noise3( a * 2.1 + n, 1, 0 ) + 0.4 * noise3( a * 6 + n, 4, 0 ) + 0.26 * noise3( a * 19, n, 0 ) ) );
		return r < edge && noise3( a * 5.5 + n, r * 1.4, 9 ) < 0.62 - 0.55 * t.ragged * r;

	};
	// (the trunk first, straight up to where the sheet begins)
	for ( let y = 0, x = 0; y < t.trunk * high * 1.1; y += step ) {

		x += 0.12 * step * gauss( rng );
		nodes[ nodes.length - 1 ].children.push( nodes.length );
		nodes.push( { x, y, from: nodes.length - 1, children: [], r: 0, tips: 0 } );

	}
	// the great branches part first, far from one another; then what grows from their sides fills the room between, and the
	// twigs what that leaves: grown all at once they would run out side by side, like a comb
	for ( const level of t.levels ) {

		const room = t.room * level, cell = room * 2.4, key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096, at = ( v: number ) => Math.floor( v / cell );
		// the water that wants filling, as evenly spread points
		const water: { x: number; y: number; near: number; d: number }[] = [], grid = new Map<number, number[]>();
		for ( let k = 0, tries = Math.ceil( 9 * wide * high / ( room * room ) ); k < tries; k ++ ) {

			const x = ( 2 * rng() - 1 ) * wide, y = rng() * high * 1.5;
			if ( ! inside( x, y ) ) continue;
			let free = true;
			for ( let i = - 1; i <= 1 && free; i ++ ) for ( let j = - 1; j <= 1 && free; j ++ ) for ( const o of grid.get( key( at( x ) + i, at( y ) + j ) ) ?? [] ) if ( ( water[ o ].x - x ) ** 2 + ( water[ o ].y - y ) ** 2 < ( 0.78 * room ) ** 2 ) {

				free = false;
				break;

			}
			if ( ! free ) continue;
			const q = key( at( x ), at( y ) ), list = grid.get( q );
			if ( list ) list.push( water.length );
			else grid.set( q, [ water.length ] );
			water.push( { x, y, near: - 1, d: 1e9 } );

		}
		const gone = new Uint8Array( water.length );
		/** a new knot takes the water next to it and becomes the nearest for what lies round it */
		const reached = ( k: number ) => {

			const { x, y } = nodes[ k ], i0 = at( x ), j0 = at( y );
			for ( let i = - 3; i <= 3; i ++ ) for ( let j = - 3; j <= 3; j ++ ) for ( const o of grid.get( key( i0 + i, j0 + j ) ) ?? [] ) {

				if ( gone[ o ] ) continue;
				const w = water[ o ], d = Math.hypot( w.x - x, w.y - y );
				if ( d < 0.72 * room ) gone[ o ] = 1;
				else if ( d < w.d ) {

					w.d = d;
					w.near = k;

				}

			}

		};
		for ( let k = 0; k < nodes.length; k ++ ) reached( k );
		for ( let turn = 0; turn < 1200; turn ++ ) {

			/** what each knot is drawn by: the sum of the ways to the water nearest to it, and the nearest of it */
			const pull = new Map<number, [ number, number, number ]>();
			let least = - 1, first = 1e9;
			water.forEach( ( w, o ) => {

				if ( gone[ o ] || w.near < 0 ) return;
				if ( w.d > 5.5 * room ) {

					if ( w.d < first ) {

						first = w.d;
						least = o;

					}
					return;

				}
				const k = nodes[ w.near ], p = pull.get( w.near ) ?? [ 0, 0, o ];
				pull.set( w.near, [ p[ 0 ] + ( w.x - k.x ) / w.d, p[ 1 ] + ( w.y - k.y ) / w.d, w.d < water[ p[ 2 ] ].d ? o : p[ 2 ] ] );

			} );
			// (nothing near: the nearest there is draws one)
			if ( pull.size === 0 && least >= 0 ) pull.set( water[ least ].near, [ water[ least ].x - nodes[ water[ least ].near ].x, water[ least ].y - nodes[ water[ least ].near ].y, least ] );
			if ( pull.size === 0 ) break;
			let grew = false;
			for ( const [ k, [ sx, sy, nearest ] ] of pull ) {

				// (one that has gone on already sends a side twig out at what is nearest: drawn by the water to both its sides it would only go on again)
				const node = nodes[ k ], from = nodes[ Math.max( 0, node.from ) ], side = node.children.length > 0, px = side ? water[ nearest ].x - node.x : sx, py = side ? water[ nearest ].y - node.y : sy;
				const l = Math.hypot( px, py ) || 1, b = Math.hypot( node.x - from.x, node.y - from.y ) || 1, r = Math.hypot( node.x, node.y ) || 1, hx = ( node.x - from.x ) / b, hy = ( node.y - from.y ) / b;
				// (it wanders as it goes, slowly to one side and to the other)
				const wander = t.wander * noise3( node.x / room * 0.45 + n, node.y / room * 0.45, level );
				const taken = ( x: number, y: number ) => node.children.some( ( c ) => Math.hypot( nodes[ c ].x - node.x - x, nodes[ c ].y - node.y - y ) < 0.55 * step );
				let dx = 0, dy = 0, blocked = node.children.length > 2;
				// (a side twig leans on in the branch's way where that leaves it a way of its own, and else goes straight)
				for ( const hold of side ? [ t.steady, 0 ] : [ t.steady ] ) {

					dx = px / l + hold * hx + t.outward * node.x / r - wander * hy + 0.12 * gauss( rng );
					dy = py / l + hold * hy + t.outward * node.y / r + wander * hx + 0.12 * gauss( rng );
					const d = Math.hypot( dx, dy ) || 1;
					dx *= step / d;
					dy *= step / d;
					if ( ! taken( dx, dy ) ) break;
					if ( hold === 0 || ! side ) blocked = true;

				}
				// (a knot that has already sent a twig this way sends no second: that water stays without)
				if ( blocked ) {

					gone[ nearest ] = 1;
					grew = true;
					continue;

				}
				node.children.push( nodes.length );
				nodes.push( { x: node.x + dx, y: node.y + dy, from: k, children: [], r: 0, tips: 0 } );
				reached( nodes.length - 1 );
				grew = true;

			}
			if ( ! grew ) break;

		}

	}
	for ( let k = nodes.length - 1; k >= 0; k -- ) {

		const node = nodes[ k ];
		node.tips = node.children.length === 0 ? 1 : node.children.reduce( ( sum, c ) => sum + nodes[ c ].tips, 0 );
		node.r = t.twig * node.tips ** ( 1 / t.thickens );

	}
	return nodes;

}

export function growFan( t: Fan, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), count = Math.round( mix( t.sheets[ 0 ], t.sheets[ 1 ], rng() ) );
	for ( let s = 0; s < count; s ++ ) {

		const high = mix( t.height[ 0 ], t.height[ 1 ], rng() ) * ( s > 0 ? 0.75 : 1 ), nodes = spreadTwigs( t, high, rng ), n = rng() * 70, turn = s === 0 ? 0.12 * gauss( rng ) : 0.5 * gauss( rng ), lean = 0.1 * gauss( rng ), light = vary( rng, 0.06 );
		/** from the flat sheet into the sea */
		const bent = ( x: number, y: number ): Vec => {

			const z = high * ( t.bowed * ( ( x / high ) ** 2 + 0.6 * ( y / high ) ** 2 ) + t.wavy * ( noise3( x / high * 2.4 + n, y / high * 2.4, 0 ) + 0.35 * noise3( x / high * 7, y / high * 7 + n, 0 ) ) * Math.min( 1, y / high * 3 ) ) + lean * y;
			return [ z * Math.sin( turn ) + x * Math.cos( turn ), y, z * Math.cos( turn ) - x * Math.sin( turn ) ];

		};
		// each line runs from where it leaves a thicker one out to a twig's end, by the thickest way
		const lines: number[][] = [], starts: number[] = [ 0 ];
		while ( starts.length ) {

			let k = starts.pop() ?? 0;
			const line = nodes[ k ].from >= 0 ? [ nodes[ k ].from, k ] : [ k ];
			while ( nodes[ k ].children.length ) {

				const [ first, ...rest ] = [ ...nodes[ k ].children ].sort( ( a, b ) => nodes[ b ].tips - nodes[ a ].tips );
				starts.push( ...rest );
				line.push( k = first );

			}
			lines.push( line );

		}
		const cell = 1.6 * t.room, grid = new Map<number, number[]>(), key = ( x: number, y: number ) => ( Math.floor( x / cell ) + 4096 ) * 8192 + Math.floor( y / cell ) + 4096;
		nodes.forEach( ( q, k ) => grid.set( key( q.x, q.y ), [ ...grid.get( key( q.x, q.y ) ) ?? [], k ] ) );
		const far = new Float32Array( nodes.length );
		nodes.forEach( ( q, k ) => {

			if ( q.from >= 0 ) far[ k ] = far[ q.from ] + Math.hypot( q.x - nodes[ q.from ].x, q.y - nodes[ q.from ].y );

		} );
		for ( const line of lines ) {

			const flat = line.map( ( k ) => [ nodes[ k ].x, nodes[ k ].y ] ), radii = line.map( ( k ) => nodes[ k ].r );
			// (a line that leaves a thick branch starts within it, but no thicker than itself)
			if ( nodes[ line[ 0 ] ].from >= 0 || line[ 0 ] > 0 ) radii[ 0 ] = radii[ 1 ] ?? radii[ 0 ];
			const end = nodes[ line[ line.length - 1 ] ];
			if ( line.length > 3 && rng() < t.joined ) {

				let best = - 1, least = 2 * t.room;
				for ( let i = - 1; i <= 1; i ++ ) for ( let j = - 1; j <= 1; j ++ ) for ( const k of grid.get( key( end.x + i * cell, end.y + j * cell ) ) ?? [] ) {

					const q = nodes[ k ], d = Math.hypot( q.x - end.x, q.y - end.y );
					if ( d < least && ! line.includes( k ) && ( q.x - end.x ) * ( end.x - nodes[ end.from ].x ) + ( q.y - end.y ) * ( end.y - nodes[ end.from ].y ) > - 0.2 * d * 0.42 * t.room ) {

						least = d;
						best = k;

					}

				}
				if ( best >= 0 ) {

					flat.push( [ ( end.x + nodes[ best ].x ) / 2, ( end.y + nodes[ best ].y ) / 2 ], [ nodes[ best ].x, nodes[ best ].y ] );
					radii.push( t.twig, t.twig );

				}

			}
			// (the steps' corners eased, both ends held)
			for ( let r = 0; r < 3; r ++ ) for ( let i = 1; i < flat.length - 1; i ++ ) for ( const c of [ 0, 1 ] ) flat[ i ][ c ] = 0.5 * flat[ i ][ c ] + 0.25 * ( flat[ i - 1 ][ c ] + flat[ i + 1 ][ c ] );
			if ( flat.length < 2 ) continue;
			const points = flat.map( ( [ x, y ] ) => bent( x, y ) ), reach: number[] = [ far[ line[ 0 ] ] ];
			for ( let i = 1; i < points.length; i ++ ) reach.push( reach[ i - 1 ] + Math.hypot( points[ i ][ 0 ] - points[ i - 1 ][ 0 ], points[ i ][ 1 ] - points[ i - 1 ][ 1 ], points[ i ][ 2 ] - points[ i - 1 ][ 2 ] ) );
			const strand = { points, radii, ages: radii.map( ( r ) => mix( 0.8, 0.28, Math.exp( - ( r / t.twig - 1 ) / 3 ) ) ), reach, light }, axis = addStrand( colony, t.surface, strand, high, t.rough, own, n );
			for ( const q of t.set ) setAlong( colony, q, strand, axis, own, rng );

		}

	}
	return colony;

}
