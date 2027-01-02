// What one who goes about in the world asks of it: how high the ground is where a foot goes, how high what stands there reaches,
// and whether there is room at a place, dry and level enough and with no trunk or stone in the way.
import type { OpenWorld } from '../World.ts';
import { CROWNS, seenFromAbove } from './above.ts';
import { riversNear, type Near } from './rivers.ts';

/** a stone no higher than this is stepped on, metres: a higher one is gone round */
const STEP = 0.35;
/** the steepest ground one goes on, metres up for each along, and how far over the sea it begins to be dry */
const STEEP = 0.7, DRY = 0.4;
/** how far a river is asked for beyond its water, metres */
const BANK = 6;
/** how far from its trunk a tree is as high as it is, and from where on one that flies is over it, metres */
const CROWN = 4, ROUND = 14;

/** the net that the ground is kept by, metres, and how many of it a square has on a side; after how many questions a square looks whether its ground is still the same, and how many squares are kept */
const NET = 0.25, ACROSS = 32, SQUARE = NET * ACROSS, ANEW = 512, MOST = 4096;
/** the net that the crowns are kept by, metres, how many of it a square has on a side, and how many squares are kept: a flock asks for them hundreds of times a step, until other trees have come to stand there */
const WOVEN = 2, WIDE = 32, KEPT = 1024;
interface Square { i: number; j: number; asked: number; high: Float32Array; /** how high its middle was when it was read */ middle: number }
/** How high the crowns reach in a square, and how often trees had come to stand in and round it when that was asked ( Things.ts ). */
interface Crowns { high: Float32Array; planted: number; turns: number }

export class Footing {

	private readonly squares = new Map<number, Square>();
	private last: Square | null = null;
	private readonly crowns = new Map<number, Crowns>();
	private readonly rivers: ReturnType<typeof riversNear>;
	private readonly near: Near = { far: Infinity, half: 0, level: 0 };

	constructor( private readonly world: OpenWorld ) {

		const half = world.cooked.size / 2;
		this.rivers = riversNear( world.from.rivers, - half, - half, half, half, BANK );

	}

	private above( x: number, z: number ): ReturnType<typeof seenFromAbove> { return seenFromAbove( this.world.from, this.world.cooked.size, x, z ); }

	/** The ground as finely as it is there, or as the maps have it where none is there yet; and the top of a stone that is low enough to step on. */
	private read( x: number, z: number ): number {

		const { tiles, things } = this.world, y = tiles.highAt( x, z ) ?? this.above( x, z ).high;
		return Math.max( y, things.stoneAt( x, z, y + STEP ) ?? y );

	}

	/** How high the ground is. A tail or a train of plumes asks for it at each of its joints, hundreds of times a step: it is read once for each place of a net and kept. */
	readonly ground = ( x: number, z: number ): number => {

		const i = Math.floor( x / SQUARE ), j = Math.floor( z / SQUARE ), square = this.squareAt( i, j ), a = ( x - i * SQUARE ) / NET, b = ( z - j * SQUARE ) / NET, k = Math.min( Math.floor( a ), ACROSS - 1 ), l = Math.min( Math.floor( b ), ACROSS - 1 ), u = a - k, v = b - l;
		const at = ( m: number, n: number ): number => {

			const o = n * ( ACROSS + 1 ) + m, y = square.high[ o ];
			return Number.isNaN( y ) ? square.high[ o ] = this.read( i * SQUARE + m * NET, j * SQUARE + n * NET ) : y;

		};
		return ( at( k, l ) * ( 1 - u ) + at( k + 1, l ) * u ) * ( 1 - v ) + ( at( k, l + 1 ) * ( 1 - u ) + at( k + 1, l + 1 ) * u ) * v;

	};

	private squareAt( i: number, j: number ): Square {

		const { squares, last } = this;
		if ( last?.i !== i || last.j !== j ) {

			const key = i * 65536 + j;
			let square = squares.get( key );
			if ( ! square ) {

				if ( squares.size > MOST ) squares.clear();
				squares.set( key, square = { i, j, asked: 0, high: new Float32Array( ( ACROSS + 1 ) ** 2 ).fill( NaN ), middle: this.read( ( i + 0.5 ) * SQUARE, ( j + 0.5 ) * SQUARE ) } );

			}
			this.last = square;

		}
		const square = this.last!;
		// ( finer ground has come in its place since )
		if ( ++ square.asked % ANEW === 0 ) {

			const middle = this.read( ( i + 0.5 ) * SQUARE, ( j + 0.5 ) * SQUARE );
			if ( middle !== square.middle ) { square.middle = middle; square.high.fill( NaN ); }

		}
		return square;

	}

	/** The crowns of the trees, where there are any, or the ground, or the sea. */
	readonly tops = ( x: number, z: number ): number => {

		const a = x / WOVEN, b = z / WOVEN, k = Math.floor( a ), l = Math.floor( b ), u = a - k, v = b - l;
		return ( this.crownAt( k, l ) * ( 1 - u ) + this.crownAt( k + 1, l ) * u ) * ( 1 - v ) + ( this.crownAt( k, l + 1 ) * ( 1 - u ) + this.crownAt( k + 1, l + 1 ) * u ) * v;

	};

	private crownAt( k: number, l: number ): number {

		const { crowns, world: { things } } = this, i = Math.floor( k / WIDE ), j = Math.floor( l / WIDE ), key = i * 65536 + j, o = ( l - j * WIDE ) * WIDE + k - i * WIDE;
		let square = crowns.get( key );
		if ( ! square ) {

			if ( crowns.size > KEPT ) crowns.clear();
			crowns.set( key, square = { high: new Float32Array( WIDE * WIDE ).fill( NaN ), planted: - 1, turns: - 1 } );

		}
		// ( where a world is sown as one goes, trees come to stand here long after one that flies has first asked )
		if ( square.planted !== things.planted ) {

			const turns = things.turnsAt( ( i + 0.5 ) * WIDE * WOVEN, ( j + 0.5 ) * WIDE * WOVEN );
			if ( turns !== square.turns ) square.high.fill( NaN );
			square.turns = turns;
			square.planted = things.planted;

		}
		const { high } = square;
		if ( Number.isNaN( high[ o ] ) ) high[ o ] = this.topAt( k * WOVEN, l * WOVEN );
		return high[ o ];

	}

	private topAt( x: number, z: number ): number {

		const { cooked, things } = this.world, { high, wooded } = this.above( x, z );
		let top = Math.max( high + CROWNS * Math.min( 1, 2.5 * wooded ), cooked.sea ?? - Infinity );
		// ( a tree by itself is a hill as high as it is, so that one is over it in time )
		for ( const tree of things.trunks.near( x, z, ROUND ) ) {

			const far = Math.hypot( tree.at[ 0 ] - x, tree.at[ 2 ] - z );
			if ( far < ROUND ) top = Math.max( top, high + ( tree.at[ 1 ] - high + things.tallOf( tree ) ) * Math.min( 1, ( ROUND - far ) / ( ROUND - CROWN ) ) );

		}
		return top;

	}

	/** What a place is like for one that looks for somewhere to live: how high over the sea it lies, how much of a wood is there, 0 to 1, and how steep it is, metres up for each along. */
	readonly like = ( x: number, z: number ): { over: number; wooded: number; steep: number } => {

		const { high, wooded, steep } = this.above( x, z );
		return { over: high - ( this.world.cooked.sea ?? - Infinity ), wooded, steep };

	};

	/** How high the sea stands, for what swims in it. */
	readonly water = (): number => this.world.cooked.sea ?? - Infinity;

	/** `room`: how far it reaches to every side, metres. */
	readonly fits = ( x: number, z: number, room: number ): boolean => {

		const { world: { tiles, things, cooked: { sea, size } }, near } = this, { high, steep } = this.above( x, z );
		if ( Math.max( Math.abs( x ), Math.abs( z ) ) > size / 2 - 20 || steep > STEEP || high < ( sea ?? - Infinity ) + DRY ) return false;
		this.rivers( x, z, near );
		if ( near.far < near.half + room ) return false;
		for ( const { at, wide } of things.trunks.near( x, z ) ) if ( Math.hypot( at[ 0 ] - x, at[ 2 ] - z ) < room + 0.05 * wide ) return false;
		// ( stones in the middle and on four sides )
		for ( const [ a, b ] of SIDES ) {

			const px = x + a * room, pz = z + b * room, stone = things.stoneAt( px, pz );
			if ( stone !== null && stone > ( tiles.highAt( px, pz ) ?? high ) + STEP ) return false;

		}
		return true;

	};

}
const SIDES = [ [ 0, 0 ], [ 0.7, 0 ], [ - 0.7, 0 ], [ 0, 0.7 ], [ 0, - 0.7 ] ] as const;
