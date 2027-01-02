// Which pieces of the water's nets a picture needs ( surface.wgsl ): each ring round the eye is laid in SIDE x SIDE patches, and one goes to the
// graphics card only where something of it may be seen. What is left out would have been thrown away there, corner by corner and pixel by pixel:
// what lies out of sight, what the next finer ring fills, and what the land lies high over and fills. So the picture is the same. The rivers' are found for
// several pictures at once ( Balls.ts ).
import type { GpuBuffer, Kit } from '../../render/detail/index.ts';
import { MAP, sideOf, type Tile } from '../land/format.ts';
import { planesOf, shows, type Matrix, type Vec } from '../maths.ts';
import { Balls, Roomy } from './Balls.ts';
import { NUMBERS, type Rivers } from './Rivers.ts';

/** patches along a ring's side ( surface.wgsl `PATCHES` ), how far half of the first ring's side is, metres, and how many rings there are ( surface.wgsl `RINGS`: to past where it ends, `endOf` there, under an eye twenty kilometres up ), and over a river that really moves */
export const PATCHES = 16;
const NEAREST = 19.2, RINGS = 15, FLOWS = 3;
/** waves take no corner farther than this from where it rests, metres; and over a river that really moves, which falls, none higher or lower */
const MOVED = 12, FALLS = 80;
/** where the land lies so high over the sea everywhere no water of it is seen: surface.wgsl's HIGHEST, and as much as the ground near by may lie lower than the world's map of it has it, metres */
const DRY = 2 + 1;
/** so far past its water a river's band reaches, metres ( surface.wgsl `river` ) */
const BANKS = 1.5;
/** a river that looks less wide than so many pixels is not drawn */
const THREAD = 0.5;
/** pieces that follow each other are looked at so many at a time, a power of two ( surface.wgsl `RUN` ) */
const RUN = 64, LAKE = 16, HALVES = Math.log2( RUN ) + 1;
/** A band that looks no wider than so many pixels is drawn in one strip: its corners lie on one line from bank to bank, and only where it is turned or falls within its own length do more strips follow it better. */
const NARROW = 24;
/** From far off one band is drawn from where the first of some begins to where the last ends: where none of them strays from it by more pixels than SEEN, nor by more than such a share of half the
 * river's width, for there its water must be found. Up and down it counts more: under its bed nothing would be seen of it. */
const SEEN = 0.35, STRAYS = 0.25, UP = 4;

/** so many of the list are kept for the rings, those of the rivers lie behind them */
const SQUARES = ( RINGS + FLOWS ) * PATCHES ** 2;

/** What is drawn of a net: which of the list. */
export interface Drawn { first: number; count: number }
const NONE: Drawn = { first: 0, count: 0 };
/** the rivers' bands: in strips; in one; and in one where they are bare as well */
type Band = 'river' | 'brook' | 'rill';
type Between = ( x0: number, z0: number, x1: number, z1: number ) => boolean;
/** Where water is bare ( surface.wgsl `BARE` ), everywhere between two corners, x and z: the sea, where it does not move by itself and no skin of its own lies on it; rivers, where none lies on them, and so far from the eye, metres, none of them moves by itself. */
export interface Bare { sea: Between; land: Between; past: number }

export class Nets {

	/** what surface.wgsl reads: of a net the ring times 256 and the patch, of the rivers the first piece times RUN and how many follow it */
	readonly patches: GpuBuffer;
	/** whether any of the land hangs over the sea */
	readonly hangs: boolean;
	private readonly list: Uint32Array<ArrayBuffer>;
	private readonly kit: Kit;
	/** the lowest of the land, under what hangs over it as well, in every square of the world's map, of 2 x 2 of them, and so on */
	private readonly lows: Float32Array[] = [];
	private readonly size: number;
	private readonly level: number;
	/** the balls that the runs of the rivers' pieces lie in, and what is known of each run: its first piece and how many there are; its middle and how far it reaches; and how far its pieces stray from one band for
	 * every 1, 2, 4 of them and so on, metres, without end where that may not be drawn */
	private readonly balls: Balls;
	private readonly runs: readonly { first: number; many: number }[];
	private readonly round: Float32Array;
	private readonly strays: Float32Array;
	/** how wide the widest piece of each run is, m */
	private readonly widest: Float32Array;
	private readonly seen: Uint32Array<ArrayBuffer>;
	/** what is laid aside while the others are listed: patches, and bands */
	private readonly aside = new Uint32Array( SQUARES );
	private readonly rills: Uint32Array;
	private readonly room = new Roomy();
	private found: Record<Band, Drawn> = { river: NONE, brook: NONE, rill: NONE };

	/** `height`: how high the world lies, `tiles`: the pieces of its ground, `size`: how wide it is, `level`: its sea's; `dropped`: the pieces that are falls ( Falls.ts ). */
	constructor( kit: Kit, height: Float32Array, tiles: readonly Tile[], size: number, level: number, rivers: Rivers, dropped: ReadonlySet<number> ) {

		this.kit = kit;
		this.size = size;
		this.level = level;
		this.list = new Uint32Array( SQUARES + rivers.count );
		this.rills = new Uint32Array( rivers.count );
		this.patches = kit.buffer( 'water patches', this.list.byteLength );
		// ( seen from above a rock that hangs over the sea is land like any other: but where a piece of the ground reaches down into the sea, there may be sea under all of it. The finest piece tells it of the least )
		const finest = tiles.reduce( ( a, t ) => Math.min( a, t.level ), Infinity );
		let hangs = false;
		const reach = height.slice(), on = ( v: number ): number => Math.min( Math.max( Math.floor( v / size * MAP ), 0 ), MAP - 1 );
		for ( const t of [ ...tiles ].sort( ( a, b ) => b.level - a.level ) ) {

			const side = sideOf( t.level ), from = on( t.i * side ), to = on( ( t.i + 1 ) * side - 0.01 );
			let open = false;
			for ( let j = on( t.j * side ); j <= on( ( t.j + 1 ) * side - 0.01 ); j ++ ) for ( let i = from; i <= to; i ++ ) {

				reach[ j * MAP + i ] = t.low < level ? Math.min( height[ j * MAP + i ], t.low ) : height[ j * MAP + i ];
				open ||= height[ j * MAP + i ] < level + DRY;

			}
			// ( the coarser pieces reach down a little under what they stand for: the finest tell )
			hangs ||= t.level === finest && t.low < level - DRY && ! open;

		}
		this.hangs = hangs;
		let last = reach;
		for ( let side = MAP / 2; side >= 1; side /= 2 ) {

			const low = new Float32Array( side * side ), n = side * 2;
			for ( let j = 0, k = 0; j < n; j += 2 ) for ( let i = j * n; i < ( j + 1 ) * n; i += 2 ) low[ k ++ ] = Math.min( last[ i ], last[ i + 1 ], last[ i + n ], last[ i + n + 1 ] );
			this.lows.push( last = low );

		}
		const { told, after } = rivers, runs: { first: number; many: number }[] = this.runs = [], still = ( k: number ): boolean => told[ k * NUMBERS + 19 ] > 0;
		for ( let k = 0; k < rivers.count; k ++ ) {

			if ( dropped.has( k ) ) continue;
			// ( the rounds of a lake come row by row: they are found together, too, but each is drawn )
			const last = runs[ runs.length - 1 ], lake = still( k );
			if ( last && last.many < ( lake ? LAKE : RUN ) && last.first + last.many === k && lake === still( k - 1 ) && ( lake || after[ k - 1 ] === k ) ) last.many ++; else runs.push( { first: k, many: 1 } );

		}
		const balls = new Float32Array( runs.length * 5 ), strays = this.strays = new Float32Array( runs.length * HALVES ).fill( Infinity ), round = this.round = new Float32Array( runs.length * 4 ), widest = this.widest = new Float32Array( runs.length );
		runs.forEach( ( { first, many }, r ) => {

			// ( where its pieces begin and, behind these, where they end: x, y, z and half the width )
			const lake = still( first ), ends = lake ? 2 * many - 1 : many, at = ( n: number, c: number ): number => n < many ? told[ ( first + n ) * NUMBERS + c ] : told[ ( first + ( lake ? n - many : many - 1 ) ) * NUMBERS + 8 + c ], lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
			let wide = 0, least = Infinity, far = 0;
			for ( let n = 0; n <= ends; n ++ ) {

				for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], at( n, a ) ); hi[ a ] = Math.max( hi[ a ], at( n, a ) ); }
				wide = Math.max( wide, at( n, 3 ) );
				least = Math.min( least, at( n, 3 ) );

			}
			const [ x, y, z ] = lo.map( ( v, a ) => ( v + hi[ a ] ) / 2 );
			for ( let n = 0; n <= ends; n ++ ) far = Math.max( far, Math.hypot( at( n, 0 ) - x, at( n, 1 ) - y, at( n, 2 ) - z ) );
			far += 1.5 * wide + 2 * BANKS;
			balls.set( [ x, y, z, far, 2 * wide ], r * 5 );
			round.set( [ x, y, z, far ], r * 4 );
			widest[ r ] = 2 * wide;
			strays[ r * HALVES ] = 0;
			for ( let h = 1; h < HALVES && ! lake && 2 ** ( h - 1 ) < many; h ++ ) {

				let most = strays[ r * HALVES + h - 1 ];
				for ( let from = 0; from < many; from += 2 ** h ) {

					const to = Math.min( from + 2 ** h, many ), dx = at( to, 0 ) - at( from, 0 ), dz = at( to, 2 ) - at( from, 2 ), long = Math.max( dx * dx + dz * dz, 1e-9 );
					for ( let n = from + 1; n < to; n ++ ) {

						const px = at( n, 0 ) - at( from, 0 ), pz = at( n, 2 ) - at( from, 2 ), t = Math.min( Math.max( ( px * dx + pz * dz ) / long, 0 ), 1 ), on = ( c: number ): number => at( n, c ) - at( from, c ) - ( at( to, c ) - at( from, c ) ) * t;
						most = Math.max( most, Math.hypot( px - dx * t, pz - dz * t ), UP * Math.abs( on( 1 ) ), Math.abs( on( 3 ) ) );

					}

				}
				if ( most > STRAYS * least ) break;
				strays[ r * HALVES + h ] = most;

			}

		} );
		this.seen = new Uint32Array( runs.length );
		this.balls = new Balls( balls );

	}

	/** Whether the land lies high over the sea everywhere between two corners. */
	private dry( x0: number, z0: number, x1: number, z1: number ): boolean {

		// ( a square of the map more on each side: between two of them the land is what lies between their heights )
		const on = ( v: number ): number => Math.min( Math.max( ( v / this.size + 0.5 ) * MAP, 0 ), MAP - 1 ), a = on( x0 ) - 1.5, b = on( z0 ) - 1.5, c = on( x1 ) + 1.5, d = on( z1 ) + 1.5;
		const k = Math.min( Math.max( Math.ceil( Math.log2( Math.max( c - a, d - b ) ) ), 1 ), this.lows.length ), low = this.lows[ k - 1 ], n = MAP >> k, of = ( v: number ): number => Math.min( Math.max( Math.floor( v / 2 ** k ), 0 ), n - 1 );
		for ( let j = of( b ); j <= of( d ); j ++ ) for ( let i = of( a ); i <= of( c ); i ++ ) if ( low[ j * n + i ] <= this.level + DRY ) return false;
		return true;

	}

	/** Those of a net that may be seen: first those on which something lies, then the bare ones. `mesh`: quads along a ring's side; `flows`: over a river that really moves, not over the sea. */
	private net( planes: Float32Array, eye: Vec, mesh: number, level: number, flows: boolean, first: number, bare: Bare ): readonly [ Drawn, Drawn ] {

		const { list, aside } = this, over = eye[ 1 ] - level, rings = flows ? FLOWS : RINGS, up = flows ? FALLS : MOVED;
		let to = first, bares = 0;
		if ( over < 0.05 ) return [ NONE, NONE ];
		for ( let ring = 0; ring < rings; ring ++ ) {

			const side = NEAREST * 2 ** ring, s = 2 * side / mesh, wide = 2 * side / PATCHES;
			if ( over > 0.951 * side && ring + 1 < RINGS ) continue;
			// ( towards a ring's edge corners go back by a quad, and where the middle between two lies the card may take the other )
			const x = Math.floor( eye[ 0 ] / ( 2 * s ) + 0.5 ) * 2 * s - side, z = Math.floor( eye[ 2 ] / ( 2 * s ) + 0.5 ) * 2 * s - side, off = 3 * s, inner = ring > 0 && over <= 0.4749 * side ? 0.5 * side - s : 0;
			for ( let j = 0; j < PATCHES; j ++ ) for ( let i = 0; i < PATCHES; i ++ ) {

				const x0 = x + i * wide - off, z0 = z + j * wide - off, x1 = x + ( i + 1 ) * wide + off, z1 = z + ( j + 1 ) * wide + off;
				if ( Math.max( eye[ 0 ] - x0, x1 - eye[ 0 ], eye[ 2 ] - z0, z1 - eye[ 2 ] ) < inner ) continue;
				if ( ! shows( planes, x0 - MOVED, level - up, z0 - MOVED, x1 + MOVED, level + up, z1 + MOVED ) || ! flows && this.dry( x0, z0, x1, z1 ) ) continue;
				const patch = ring << 8 | j * PATCHES + i;
				if ( ! flows && bare.sea( x0, z0, x1, z1 ) ) aside[ bares ++ ] = patch; else list[ to ++ ] = patch;

			}

		}
		list.set( aside.subarray( 0, bares ), to );
		return [ { first, count: to - first }, { first: to, count: bares } ];

	}

	/** Finds what one picture may show, seen through `clip`. `meshes`: quads along a ring's side, of the sea and of the river that really moves; `flows`: how high that stands; null: there is none. `high`: the picture's height, pixels; `bare`: where the sea is. */
	find( clip: Matrix, eye: Vec, meshes: Readonly<Record<'sea' | 'flow', number>>, sea: boolean, flows: number | null, high: number, bare: Bare ): Record<'sea' | 'bare' | 'flow' | Band, Drawn> {

		const { queue } = this.kit.device, { list, room } = this, planes = planesOf( clip ), fine = high / 2 * Math.hypot( clip[ 1 ], clip[ 5 ], clip[ 9 ] );
		const [ open, bares ] = sea ? this.net( planes, eye, meshes.sea, this.level, false, 0, bare ) : [ NONE, NONE ], before = open.count + bares.count, [ flow ] = flows === null ? [ NONE ] : this.net( planes, eye, meshes.flow, flows, true, before, bare ), squares = before + flow.count;
		if ( squares ) queue.writeBuffer( this.patches, 0, list, 0, squares );
		if ( ! room.holds( planes, eye, fine ) ) {

			const { river, brook, rill } = this.found = this.bands( planes, eye, fine, bare ), count = river.count + brook.count + rill.count;
			if ( count ) queue.writeBuffer( this.patches, SQUARES * 4, list, SQUARES, count );

		}
		return { sea: open, bare: bares, flow, ...this.found };

	}

	/** The bands of the rivers that an eye may see that goes and turns as far as there is room for. */
	private bands( planes: Float32Array, eye: Vec, fine: number, bare: Bare ): Record<Band, Drawn> {

		const { list, rills, balls, room, seen, runs, round, strays, widest } = this, many = balls.find( planes, eye, THREAD / fine, room, seen, 0 ), least = SEEN / fine, narrow = NARROW / fine;
		let to = SQUARES, back = list.length, rill = 0;
		for ( let n = 0; n < many; n ++ ) {

			const r = seen[ n ], run = runs[ r ], x = round[ r * 4 ] - eye[ 0 ], y = round[ r * 4 + 1 ] - eye[ 1 ], z = round[ r * 4 + 2 ] - eye[ 2 ], far = Math.max( Math.sqrt( x * x + y * y + z * z ) - round[ r * 4 + 3 ] - room.goes, 0 ), may = least * far, brook = widest[ r ] < narrow * far;
			const reach = round[ r * 4 + 3 ], a = round[ r * 4 ], b = round[ r * 4 + 2 ], plain = brook && far > bare.past && bare.land( a - reach, b - reach, a + reach, b + reach );
			let h = 0;
			while ( h + 1 < HALVES && strays[ r * HALVES + h + 1 ] <= may ) h ++;
			const each = 1 << h;
			for ( let from = 0; from < run.many; from += each ) {

				const band = ( run.first + from ) * RUN + Math.min( each, run.many - from ) - 1;
				if ( plain ) rills[ rill ++ ] = band; else if ( brook ) list[ -- back ] = band; else list[ to ++ ] = band;

			}

		}
		// ( what was laid down from the list's end goes behind the others )
		const brooks = list.length - back;
		list.copyWithin( to, back );
		list.set( rills.subarray( 0, rill ), to + brooks );
		return { river: { first: SQUARES, count: to - SQUARES }, brook: { first: to, count: brooks }, rill: { first: to + brooks, count: rill } };

	}

}
