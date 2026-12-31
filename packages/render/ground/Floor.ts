// The loose ground laid over a land: sand, soil and gravel, each where its rule puts it.
//
// The ground is built in heights. The land's own comes first (Land.ts), then what has shaped it: the broad rises
// of whatever lies there, feet along a path, what has fallen and gathered at the foot of rock and stones. Nothing
// lies on the ground as on a table: soil and sand are heaped against it. Over that each surface has a height of its
// own, its relief, and sinks as it thins out; where two meet, whichever stands higher shows. So sand fills the hollows of the soil before it
// covers it, and a border winds round every clod and stone without having been drawn. A surface of pieces, a pavement or
// fallen leaves ( Pieces.ts ), lies on another one, which shows by the same rule wherever no piece covers it.
//
// Nothing here knows a place by its coordinates: one set of numbers lies on any land.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Roll, type Stone, roll } from './Body.ts';
import type { GrainNumbers } from './Grain.ts';
import { type Land, type Range, type Site, Sites, type Where, share, site } from './Land.ts';
import { type Body, chance } from './Mass.ts';
import { falls, front, type Met, type Pieces, met, piece } from './Pieces.ts';
import { type ReliefNumbers, relief } from './Relief.ts';
import { type RockMesh, SKIN_VALUES, type Skin, type Spot } from './Rock.ts';
import { DRY, type SkinNumbers, WAVES, skinOf } from './Skin.ts';
import { type Laid, type StoneSet, Strewn, type Under } from './Strewn.ts';

/** One loose surface. */
export interface SurfaceNumbers {
	name: string;
	/** where it lies by itself; null where only the scene can say so */
	lies: Where | null;
	/** how far it sinks below the others as it runs out, metres: the more against its relief, the shorter the stretch over which
	 * it and the next lie in and out of each other */
	thick: number;
	/** how high it is heaped at a stone's foot, against the stone's height, and how far out, against its length (below 0:
	 * washed out round it) */
	apron: readonly [ number, number ];
	/** how deep feet tread it, and the height of the bank they leave at both sides, metres */
	tread: readonly [ number, number ];
	/** its broad rises and falls: towards a border they pass into those of its neighbour */
	swell: Roll;
	/** what is smaller, and stands against its neighbour's */
	relief: ReliefNumbers;
	/** the pieces it is made of, the name of the surface they lie on, and how far below their faces that one lies, metres. Where
	 * it borders on another surface a piece is there whole or not at all */
	pieces?: Pieces;
	on?: string;
	under?: number;
	skin: SkinNumbers;
	grain: GrainNumbers;
	/** the light it gives itself, against its colour: molten rock */
	glows?: number;
}

export interface FloorNumbers {
	/** what may lie on a land: each takes its share of what those before it have left, and the last takes the rest */
	surfaces: readonly SurfaceNumbers[];
	stones: readonly StoneSet[];
	/** how far a border wanders from where its rule has it: over which length, and how far, metres */
	winding: Roll;
	/** how much of the colour of what lies next to it is in a surface near their border */
	mixed: number;
	/** what is strewn of each over the other where two meet: the size of its patches, metres, from the largest down */
	strewn: NonNullable<ReliefNumbers[ 'grain' ]>;
	/** the slope, metres a metre, up to which the ground lies, and that at which rock shows; how deep the rock is under ground
	 * that lies, metres */
	holds: Range;
	deep: number;
	/** how high it is heaped at the foot of a wall or of a rock that stands on it, metres, and how far out */
	foot: readonly [ number, number ];
	/** the way the wind blows, radians from x: behind a rock it drops what it carries, and before it, it digs a trough */
	wind: number;
	/** the tongues waves have run up in: how broad they are, metres, and how wet the ground still is just above the line the
	 * last ones reached and just below that of earlier, higher ones; above those it is dry */
	tongues: { broad: number; damp: readonly [ number, number ] };
	/** the lines of what the waves carried and left, the last ones' and the earlier ones': how far up each lies, against the
	 * height the waves run up to, and how wide it is, metres of height */
	drift: readonly [ Line, Line ];
}

export interface Line {
	up: number;
	wide: number;
}

/** A rock that stands on the land: its kind, if the scene says, and how far a point is from it. */
export interface Standing {
	kind?: string;
	body: Body;
}

/** The ground as a mesh, and for each point how much of each surface shows there, how hollow it is ( 0 to 1 ), how much of
 * what falls from trees gathers there, and how much of what the waves carry. */
export interface FloorMesh extends RockMesh {
	shares: Float32Array;
	lies: Float32Array;
}
export const LIE_VALUES = 3;

/** How many times as far as its numbers say anything is heaped at the foot of a rock. */
const REACH = 4.5;
/** Over how many times as far, to either side, the wind's way there is felt. */
const FELT = 1.6;
/** How far loose ground stays below the face of bare rock, metres. */
const UNDER_ROCK = 1.2;

export class Floor implements Under {

	readonly numbers: FloorNumbers;
	readonly names: readonly string[];
	readonly sites: Sites;
	private readonly land: Land;
	private readonly seed: number;
	private readonly s: number;
	/** how far up the highest waves run, metres; 0 where there is no water */
	private readonly surf: number;
	private readonly rocks: readonly Standing[];
	private readonly strewn: Strewn;
	private readonly skins: readonly Skin[];
	private readonly here = site();
	private readonly there = site();
	private readonly part: Float64Array;
	/** for each surface of pieces the one it lies on, else -1; and the piece last met */
	private readonly beds: readonly number[];
	private readonly meets: Met = met();
	/** how far along x and z a metre along the rows leads there, and a metre across them; the way's own two measures */
	private readonly frame = new Float64Array( 4 );
	private readonly ways = new Float64Array( 2 );
	private readonly over = site();
	/** what shows through a surface of pieces, and through the one below that */
	private readonly spare: readonly Float64Array[];
	/** how far the last piece met is cut into the slope it lies on, metres */
	private dug = 0;

	/** `kinds` are the stones' bodies, one for each set; `rocks` those that stand on the land. */
	constructor( numbers: FloorNumbers, land: Land, seed: number, kinds: readonly Stone[], rocks: readonly Standing[] = [] ) {

		this.numbers = numbers;
		this.names = numbers.surfaces.map( ( s ) => s.name );
		this.sites = new Sites( land, numbers.holds );
		this.land = land;
		this.seed = seed;
		this.s = chance( seed, 5 ) * 100;
		this.surf = land.water === undefined ? 0 : numbers.drift[ 1 ].up * ( land.waves ?? WAVES );
		this.rocks = rocks;
		this.part = new Float64Array( numbers.surfaces.length );
		this.beds = numbers.surfaces.map( ( n ) => n.pieces ? this.names.indexOf( n.on ?? '' ) : - 1 );
		numbers.surfaces.forEach( ( n, k ) => { if ( n.pieces && this.beds[ k ] < 0 ) throw new Error( `ground: '${ n.name }' lies on '${ n.on }', which is not there` ); } );
		this.spare = numbers.surfaces.map( () => new Float64Array( numbers.surfaces.length ) );
		this.strewn = new Strewn( numbers.stones, kinds, seed, this );
		this.skins = numbers.surfaces.map( ( n ) => skinOf( n.skin, seed, land.water ?? DRY ) );

	}

	/** The stones that lie in a box, x0, x1, z0, z1. */
	stones( box: readonly [ number, number, number, number ] ): Laid[] {

		return this.strewn.laid( box );

	}

	asked( name: string, x: number, z: number ): number {

		return this.land.asked?.[ name ]?.( x, z ) ?? 0;

	}

	/** How far a point is from the rocks that stand on the land, or from those of one kind. */
	private far( x: number, y: number, z: number, kind?: string ): number {

		let d = Infinity;
		for ( const r of this.rocks ) if ( kind === undefined || r.kind === kind ) d = Math.min( d, r.body( x, y, z ) );
		return d;

	}

	foot( rock: string, at: Site ): number {

		return Math.max( rock === this.land.rock ? this.sites.at( at.x, at.z, this.here ).foot : 0, 0.6 * Math.exp( - Math.max( 0, this.far( at.x, at.y, at.z, rock ) ) / this.numbers.foot[ 1 ] ) );

	}

	/** How much of each surface lies at a place; returns what the rules saw there, which is what lies a little beside it. */
	shares( x: number, z: number, out: Float64Array ): Site {

		const { surfaces, winding } = this.numbers, { s } = this, at = this.sites.at( x + roll( winding, x, z, s + 41 ), z + roll( winding, x, z, s + 67 ), this.there );
		at.drift = this.drift( at.x, at.z, at.over );
		at.foot = Math.max( at.foot, 0.6 * Math.exp( - Math.max( 0, this.far( at.x, at.y, at.z ) ) / this.numbers.foot[ 1 ] ) );
		let left = 1;
		if ( this.land.asked ) for ( let k = 0; k < surfaces.length; k ++ ) left -= out[ k ] = Math.min( left, this.asked( surfaces[ k ].name, at.x, at.z ) );
		else out.fill( 0 );
		for ( let k = 0; k < surfaces.length; k ++ ) {

			const { lies } = surfaces[ k ], w = k === surfaces.length - 1 ? left : lies ? left * share( lies, at ) : 0;
			out[ k ] += w;
			left -= w;

		}
		return at;

	}

	clear( x: number, y: number, z: number ): number {

		return Math.min( this.far( x, y, z ), this.sites.bare( this.sites.at( x, z, this.here ) ) > 0.25 ? - 1 : Infinity );

	}

	/** The ground's height before anything lies on it. It leaves the shares there in `part`, and what the rules saw in `there`. */
	base( x: number, z: number ): number {

		const { surfaces, foot } = this.numbers, { part, s } = this;
		this.shares( x, z, part );
		const at = this.sites.at( x, z, this.here );
		let y = at.y, deep = 0, bank = 0;
		for ( let k = 0; k < surfaces.length; k ++ ) if ( part[ k ] > 0 ) {

			const { swell, tread } = surfaces[ k ];
			y += part[ k ] * roll( swell, x, z, s + k * 7.3 );
			deep += part[ k ] * tread[ 0 ];
			bank += part[ k ] * tread[ 1 ];

		}
		// (sand that waves run over is planed by them: whatever corner the land has at the water's edge, none is left in it)
		if ( this.surf > 0 ) y += at.low * ( 1 - at.washed ) * ( 1 - smoothstep( 1, 3, Math.abs( at.over ) / this.surf ) ) * ( 1 - smoothstep( 0.25, 0.6, Math.abs( at.low ) ) );
		if ( at.walked > 0 ) {

			const side = Math.min( 1, at.walked / 0.4 );
			y += bank * 4 * side * ( 1 - side ) * Math.max( 0, 0.5 + 1.3 * noise3( x / 0.6, s, z / 0.6 ) ) - deep * at.walked;

		}
		if ( at.foot > 0 ) y += foot[ 0 ] * at.foot * ( 0.7 + 0.8 * noise3( x / foot[ 1 ] / 1.6 + s, 1.7, z / foot[ 1 ] / 1.6 ) );
		if ( this.rocks.length > 0 ) y += this.bank( x, y, z );
		// (it goes on level behind the face of a wall, and fills what the rock has lost at its foot)
		const bare = this.sites.bare( at );
		return bare > 0 ? Math.max( y - UNDER_ROCK * bare * Math.hypot( 1, at.steep ), y + at.level - at.y ) : y;

	}

	/** What is heaped at the foot of the rocks that stand on the land, metres: high and drawn out behind them, low before them
	 * with a trough round it, and nowhere even, so that no rock meets the ground in a line. Waves take away most of what the
	 * wind has heaped. */
	private bank( x: number, y: number, z: number ): number {

		const { foot: [ high, out ], wind } = this.numbers, { s } = this, d = Math.max( 0, this.far( x, y, z ) );
		if ( d > REACH * out ) return 0;
		// (felt over a stretch and not at the point: half way between two rocks the nearer one is suddenly the other, and the ground would jump there)
		const u = Math.cos( wind ) * FELT * out, v = Math.sin( wind ) * FELT * out, lee = smoothstep( - 0.4, 1, ( this.far( x + u, y, z + v ) - this.far( x - u, y, z - v ) ) / ( 2 * FELT * out ) );
		const left = this.surf > 0 ? smoothstep( 0, 1, ( y - this.land.water! ) / this.surf ) : 1;
		const way = d / out, tail = Math.exp( - way / ( 0.6 + 1.2 * lee ) ), uneven = 1 + 1.2 * noise3( x / out / 2.4 + s, 1.7, z / out / 2.4 );
		return high * smoothstep( REACH, 0.6 * REACH, way ) * ( ( 0.45 + 1.1 * lee ) * ( 0.2 + 0.8 * left ) * tail * uneven - 0.4 * ( 1 - lee ) * Math.exp( - ( ( ( way - 0.75 ) / 0.45 ) ** 2 ) ) );

	}

	/** The piece of the surface `k` at a place, in `meets`: whole or not at all, by how much of the surface there is at its middle. How much
	 * higher its own middle is than the land there comes on top, if it lies level. */
	private met( k: number, x: number, z: number ): Met {

		const { land, seed, frame, ways, meets } = this, { name, pieces, lies, under = 0 } = this.numbers.surfaces[ k ], n = pieces!;
		const turn = n.as === 'fallen' ? 0 : n.turn ?? 0, c = Math.cos( turn ), t = Math.sin( turn );
		let u = x, v = z, xu = 1, zu = 0, xv = 0, zv = 1;
		if ( land.way && n.as !== 'fallen' ) {

			// (how the way's own two measures change with x and z, turned about: how x and z change with those)
			const E = 0.02;
			land.way( x + E, z, ways );
			const ux = ways[ 0 ], vx = ways[ 1 ];
			land.way( x, z + E, ways );
			const uz = ways[ 0 ], vz = ways[ 1 ];
			land.way( x, z, ways );
			[ u, v ] = ways;
			const a = ( ux - u ) / E, b = ( uz - u ) / E, p = ( vx - v ) / E, q = ( vz - v ) / E, d = a * q - b * p || 1;
			xu = q / d;
			zu = - p / d;
			xv = - b / d;
			zv = a / d;

		}
		frame[ 0 ] = xu * c - xv * t;
		frame[ 1 ] = zu * c - zv * t;
		frame[ 2 ] = xu * t + xv * c;
		frame[ 3 ] = zu * t + zv * c;
		const wants = land.asked?.[ name ];
		piece( n, seed + 601 + k * 17, u * c - v * t, u * t + v * c, ( du, dv, key ) => {

			const X = x + du * frame[ 0 ] + dv * frame[ 2 ], Z = z + du * frame[ 1 ] + dv * frame[ 3 ];
			// (the last of the surfaces takes what the others leave)
			const much = k === this.names.length - 1 ? 1 : ( wants?.( X, Z ) ?? 0 ) + ( lies ? share( lies, this.sites.at( X, Z, this.over ) ) : 0 );
			return much >= 1 || much > ( n.as === 'fallen' ? chance( key, 71 ) : 0.35 + 0.3 * chance( key, 71 ) );

		}, meets );
		meets.level = 0;
		if ( n.as !== 'fallen' ) {

			if ( n.level ) meets.high += meets.level = n.level * ( land.height( x + meets.u * frame[ 0 ] + meets.v * frame[ 2 ], z + meets.u * frame[ 1 ] + meets.v * frame[ 3 ] ) - land.height( x, z ) );
			// (the front is where the way itself goes down from the stone's middle, not the ground beside it)
			if ( n.front && meets.high > - Infinity ) {

				const X = x + meets.u * frame[ 0 ], Z = z + meets.u * frame[ 1 ];
				meets.high += front( n, meets.side, 2 * ( land.height( X + meets.v * frame[ 2 ], Z + meets.v * frame[ 3 ] ) - land.height( X, Z ) ), meets.x, meets.z );

			}
			// (a step's front falls to the face of the one below it)
			meets.high += falls( n, meets.edge, under + 2 * Math.max( 0, meets.level ) );

		}
		return meets;

	}

	/** How high the surface `k` stands at a place against the ground there, metres, with what shows through it: how much of each
	 * surface there is, in `of`. */
	private stands( k: number, x: number, y: number, z: number, step: number, walked: number, of: Float64Array, down = 0 ): number {

		const { relief: own, pieces, under = 0 } = this.numbers.surfaces[ k ], bed = this.beds[ k ], seed = this.seed + k * 17;
		if ( bed < 0 ) { of[ k ] = 1; return relief( own, seed, x, y, z, y, step, walked ); }
		const m = this.met( k, x, z ), through = this.spare[ down ].fill( 0 ), { u, v } = m, dug = Math.abs( m.level );
		let high = m.high === - Infinity ? m.high : m.high + relief( own, seed, m.x, y, m.z, y, step, walked );
		// (what lies level on a slope is cut into it behind and stands out of it in front, and the ground beside it is cut level with it
		// and with the next one down; what has fallen lies on whatever stands up there, and half spans what is low)
		const falls = pieces!.as === 'fallen' && high > - Infinity, middle = falls ? this.stands( bed, x + u, y, z + v, step, walked, through, down + 1 ) : 0;
		const low = this.stands( bed, x, y, z, step, walked, through.fill( 0 ), down + 1 ) - under - dug;
		if ( falls ) high += Math.max( low, ( low + middle ) / 2 ) + ROUND;
		const on = high - low > ROUND ? 1 : high - low < - ROUND ? 0 : 0.5 + 0.5 * ( high - low ) / ROUND;
		for ( let q = 0; q < of.length; q ++ ) of[ q ] = ( 1 - on ) * through[ q ];
		this.dug = dug;
		of[ k ] = on;
		return on === 1 ? high : on === 0 ? low : low + ( high - low ) * on;

	}

	/** How far up the waves have run at a place, 0 to 1, against how far they can: rounds that lie over one another, each a
	 * wave's tongue. */
	private run( x: number, z: number, broad: number, seed: number ): number {

		const u = x / broad, v = z / broad, i = Math.floor( u ), j = Math.floor( v );
		let run = 0;
		for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

			const k = Math.imul( a, 73856093 ) ^ Math.imul( b, 19349663 ) ^ seed, d = Math.hypot( a + chance( k, 1 ) - u, b + chance( k, 2 ) - v ) / ( 0.75 + 0.45 * chance( k, 3 ) );
			run = Math.max( run, ( 0.55 + 0.45 * chance( k, 4 ) ) * ( 1 - d * d ) );

		}
		return ( 0.3 + 0.7 * run ) * ( 1 + 0.08 * noise3( x / 0.12, this.s, z / 0.12 ) );

	}

	/** The height over the water at which one of the lines lies at a place, metres. */
	private line( k: number, x: number, z: number ): number {

		const { waves = WAVES } = this.land, { drift, tongues } = this.numbers;
		return drift[ k ].up * waves * this.run( x, z, tongues.broad * ( 1 + 0.5 * k ), this.seed + 71 * k );

	}

	/** How much of what the waves carry they have left at a place: it lies in lines where a tongue ended, thick here and broken there. */
	private drift( x: number, z: number, over: number ): number {

		const { waves = WAVES } = this.land, { drift } = this.numbers;
		let most = 0;
		if ( over > 0 ) for ( let k = 0; k < drift.length; k ++ ) {

			const { up, wide } = drift[ k ];
			if ( Math.abs( over - up * waves * 0.7 ) > up * waves ) continue;
			const d = ( over - this.line( k, x, z ) ) / wide;
			most = Math.max( most, Math.exp( - d * d ) * smoothstep( - 0.35, 0.35, noise3( x / 1.4 + k * 7.7, this.s, z / 1.4 ) ) );

		}
		return most;

	}

	/** How wet the ground is at a height: soaked in the water and where a wave has just drawn back, damp above that and less so
	 * the higher it lies, and dry above the line of the earlier waves. */
	wet( x: number, y: number, z: number ): number {

		const { water, waves = WAVES } = this.land;
		if ( water === undefined ) return 0;
		const { damp } = this.numbers.tongues, over = y - water;
		if ( over <= 0 ) return 1;
		if ( over > 1.2 * this.numbers.drift[ 1 ].up * waves ) return 0;
		const last = this.line( 0, x, z );
		if ( over < last ) return 1 - 0.25 * over / last;
		const first = Math.max( last + 0.02, this.line( 1, x, z ) ), left = damp[ 0 ] + ( damp[ 1 ] - damp[ 0 ] ) * Math.min( 1, ( over - last ) / ( first - last ) );
		return left + ( 0.75 - left ) * ( 1 - smoothstep( last, last + 0.004, over ) ) - left * smoothstep( first - 0.01, first + 0.012, over );

	}

	/** The ground over a box, x0, x1, z0, z1, with a point every `step`, round the stones laid in it. */
	mesh( box: readonly [ number, number, number, number ], step: number, laid: readonly Laid[] ): FloorMesh {

		const { surfaces, mixed, strewn } = this.numbers, scatter = { grain: strewn }, K = surfaces.length, pad = Math.ceil( 0.5 / step ), nx = Math.round( ( box[ 1 ] - box[ 0 ] ) / step ) + 1 + 2 * pad, nz = Math.round( ( box[ 3 ] - box[ 2 ] ) / step ) + 1 + 2 * pad, { s } = this;
		const X = ( i: number ): number => box[ 0 ] + ( i - pad ) * step, Z = ( j: number ): number => box[ 2 ] + ( j - pad ) * step;
		const height = new Float32Array( nx * nz ), heap = new Float32Array( nx * nz ), cover = new Float32Array( nx * nz ).fill( - 1e3 ), shown = new Float32Array( nx * nz * K ), shares = new Float32Array( nx * nz * K ), part = new Float64Array( K );
		// what is heaped at the stones' feet, more on one side than on the other
		for ( const o of laid ) {

			this.shares( o.x, o.z, part );
			const { apron } = surfaces[ part.indexOf( Math.max( ...part ) ) ];
			const L = 2 * o.half[ 0 ], far = Math.abs( apron[ 1 ] ) * L, R = Math.max( o.half[ 0 ], o.half[ 2 ] ) + HEAPED * far, c = Math.cos( o.turn ), t = Math.sin( o.turn );
			for ( let j = Math.max( 0, Math.ceil( ( o.z - R - Z( 0 ) ) / step ) ); j < nz && Z( j ) < o.z + R; j ++ ) for ( let i = Math.max( 0, Math.ceil( ( o.x - R - X( 0 ) ) / step ) ); i < nx && X( i ) < o.x + R; i ++ ) {

				const dx = X( i ) - o.x, dz = Z( j ) - o.z, a = ( dx * c - dz * t ) / o.half[ 0 ], b = ( dx * t + dz * c ) / o.half[ 2 ], q = Math.hypot( a, b ), d = Math.max( 0, q - 0.85 ) * Math.hypot( dx, dz ) / ( q || 1 ), k = i + j * nx;
				if ( q < 1 ) cover[ k ] = Math.max( cover[ k ], o.y + o.half[ 1 ] * Math.sqrt( 1 - q * q ) );
				heap[ k ] += ( apron[ 0 ] * o.half[ 1 ] * Math.max( 0, Math.exp( - ( ( d / far ) ** 1.4 ) ) - NONE ) * ( 0.75 + 0.9 * noise3( X( i ) / L * 0.8 + s, o.turn, Z( j ) / L * 0.8 ) ) ) ** 3;

			}

		}
		const tops = new Float64Array( K ), lies = new Float64Array( K ), through = surfaces.map( () => new Float64Array( K ) ), walked = new Float32Array( nx * nz ), low = new Float32Array( nx * nz ), wood = new Float32Array( nx * nz ), drift = new Float32Array( nx * nz );
		for ( let j = 0, k = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++, k ++ ) {

			const x = X( i ), z = Z( j ), y = this.base( x, z ) + Math.cbrt( heap[ k ] ), at = this.there;
			part.set( this.part );
			walked[ k ] = at.walked;
			low[ k ] = this.here.low;
			wood[ k ] = at.wood;
			drift[ k ] = at.drift;
			let most = 0, top = - Infinity, high = - Infinity, cut = 0;
			for ( let q = 0; q < K; q ++ ) most = Math.max( most, part[ q ] );
			for ( let q = 0; q < K; q ++ ) {

				tops[ q ] = lies[ q ] = - Infinity;
				if ( part[ q ] < 0.01 ) continue;
				// (it thins out towards a border, too thin there for ripples and hollows of its own, and ends strewn over the other:
				// that says which of the two shows, and heaps up nothing)
				const thin = smoothstep( 0.95, 0.4, part[ q ] );
				if ( this.beds[ q ] >= 0 ) {

					// (a piece does not thin out: only what lies between them does)
					const own = this.stands( q, x, y, z, step, at.walked, through[ q ] );
					lies[ q ] = tops[ q ] = own - ( 1 - through[ q ][ q ] ) * surfaces[ q ].thick * ( ( most - part[ q ] ) / most ) ** 2;
					cut = Math.max( cut, this.dug * ( through[ q ][ q ] > 0.5 ? 1 : smoothstep( 0, 0.35, part[ q ] ) ) );
					continue;

				}
				lies[ q ] = relief( surfaces[ q ].relief, this.seed + q * 17, x, y, z, y, step, at.walked ) * ( 1 - 0.8 * thin ) - surfaces[ q ].thick * ( ( most - part[ q ] ) / most ) ** 2;
				tops[ q ] = lies[ q ] + ( thin > 0 ? thin * relief( scatter, this.seed + 211 + q * 17, x, y, z, y, step, 0 ) : 0 );

			}
			for ( let q = 0; q < K; q ++ ) {

				// (where a step is cut into the slope, so is all that lies round it)
				if ( this.beds[ q ] < 0 ) { lies[ q ] -= cut; tops[ q ] -= cut; }
				top = Math.max( top, tops[ q ] );
				high = Math.max( high, lies[ q ] );

			}
			// (a grain or two of each where they meet)
			let sum = 0, h = 0, all = 0;
			for ( let q = 0; q < K; q ++ ) if ( tops[ q ] > top - SOFT ) sum += shown[ k * K + q ] = 1 - ( top - tops[ q ] ) / SOFT;
			for ( let q = 0; q < K; q ++ ) {

				const b = shown[ k * K + q ] /= sum;
				if ( lies[ q ] > high - THIN ) {

					const w = 1 - ( high - lies[ q ] ) / THIN;
					all += w;
					h += w * lies[ q ];

				}
				shares[ k * K + q ] = b * ( 1 - mixed ) + part[ q ] * mixed;

			}
			for ( let q = 0; q < K; q ++ ) if ( this.beds[ q ] >= 0 && part[ q ] >= 0.01 ) for ( const to of [ shown, shares ] ) {

				const all = to[ k * K + q ];
				to[ k * K + q ] = 0;
				if ( all > 0 ) for ( let b = 0; b < K; b ++ ) to[ k * K + b ] += all * through[ q ][ b ];

			}
			height[ k ] = y + h / all;

		}

		// how hollow it is at three sizes, the stones counted in
		const all = height.map( ( y, k ) => Math.max( y, cover[ k ] ) ), hollows = [ 0.015, 0.05, 0.16 ].map( ( r ) => {

			const b = soft( all, nx, nz, Math.max( 1, r / step ) );
			return b.map( ( v, k ) => Math.max( - 1, Math.min( 1, ( v - height[ k ] ) / ( 0.5 * r ) ) ) );

		} );
		const mx = nx - 2 * pad, mz = nz - 2 * pad, position = new Float32Array( mx * mz * 3 ), normal = new Float32Array( mx * mz * 3 ), values = new Float32Array( mx * mz * SKIN_VALUES ), out = new Float64Array( SKIN_VALUES ), show = new Float32Array( mx * mz * K ), litter = new Float32Array( mx * mz * LIE_VALUES );
		const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: 0, piece: 0, worn: 0, crack: 0, wet: 0, cell: step };
		for ( let j = 0, v = 0; j < mz; j ++ ) for ( let i = 0; i < mx; i ++, v ++ ) {

			const k = i + pad + ( j + pad ) * nx, gx = ( height[ k - 1 ] - height[ k + 1 ] ) / 2 / step, gz = ( height[ k - nx ] - height[ k + nx ] ) / 2 / step, l = Math.hypot( gx, 1, gz );
			position.set( [ spot.x = X( i + pad ), spot.y = height[ k ], spot.z = Z( j + pad ) ], v * 3 );
			normal.set( [ spot.nx = gx / l, spot.ny = 1 / l, spot.nz = gz / l ], v * 3 );
			// (down a steep bank its points lie further apart than on level ground)
			spot.cell = step * l;
			for ( let a = 0; a < 3; a ++ ) spot.hollow[ a ] = hollows[ a ][ k ];
			spot.across = 0.2 * noise3( spot.x / 1.3 + s, 7.7, spot.z / 1.3 );
			spot.worn = walked[ k ];
			spot.wet = this.wet( spot.x, spot.y, spot.z );
			for ( let q = 0; q < K; q ++ ) {

				show[ v * K + q ] = shown[ k * K + q ];
				const w = shares[ k * K + q ];
				if ( w < 0.004 ) continue;
				if ( this.beds[ q ] >= 0 ) {

					// (each piece has a colour of its own and a face cut from somewhere else)
					const m = this.met( q, spot.x, spot.z ), rim = Math.max( 0, m.edge );
					spot.own = [ m.x, m.z ];
					spot.block = spot.piece = m.key;
					spot.across = 977 * chance( m.key, 81 ) * surfaces[ q ].skin.band;
					spot.crack = m.rib;
					// (what feet and rain sweep off a face stays at its rim, and that dries last)
					const [ , h2, h3 ] = spot.hollow;
					spot.hollow[ 1 ] += 0.5 * Math.exp( - rim / RIM );
					spot.hollow[ 2 ] += 0.3 * Math.exp( - rim / RIM / 2.5 );
					this.skins[ q ]( spot, out );
					spot.hollow[ 1 ] = h2;
					spot.hollow[ 2 ] = h3;
					spot.own = undefined;
					spot.block = spot.piece = spot.crack = 0;
					spot.across = 0.2 * noise3( spot.x / 1.3 + s, 7.7, spot.z / 1.3 );

				} else this.skins[ q ]( spot, out );
				for ( let a = 0; a < SKIN_VALUES; a ++ ) values[ v * SKIN_VALUES + a ] += out[ a ] * w;

			}
			// what falls from the trees is blown and kicked into the hollows, the sides of paths and the feet of stones
			const side = Math.min( 1, walked[ k ] / 0.3 ), hollow = Math.max( 0, Math.min( 1, 0.5 * spot.hollow[ 2 ] + 0.35 * spot.hollow[ 1 ] + 4 * low[ k ] ) );
			litter[ v * LIE_VALUES ] = hollow;
			litter[ v * LIE_VALUES + 2 ] = drift[ k ];
			litter[ v * LIE_VALUES + 1 ] = Math.min( 1, wood[ k ] * ( 0.45 + 0.9 * hollow + 1.6 * side * ( 1 - side ) ) * ( 1 - 0.95 * walked[ k ] ) );

		}
		const index = new Uint32Array( ( mx - 1 ) * ( mz - 1 ) * 6 );
		for ( let j = 0, f = 0; j < mz - 1; j ++ ) for ( let i = 0; i < mx - 1; i ++, f += 6 ) {

			const a = i + j * mx;
			index.set( [ a, a + mx, a + mx + 1, a, a + mx + 1, a + 1 ], f );

		}
		return { position, normal, skin: values, index, shares: show, lies: litter };

	}

}

/** The height over which one surface shows less and less beside another, and that over which the ground passes from one to the
 * other, metres. */
const SOFT = 0.004, THIN = 0.02;
/** The height over which a piece and what it lies on pass into each other, metres. */
const ROUND = 0.0015;
/** How far in from a laid piece's edge dirt and green come, metres. */
const RIM = 0.035;
/** How many times as far as its numbers say something is heaped at a stone's foot, and what would still be left there. */
const HEAPED = 2.4, NONE = Math.exp( - ( HEAPED ** 1.4 ) );

/** A box of heights blurred by about `r` cells: three running means along each axis. */
function soft( a: Float32Array, nx: number, nz: number, r: number ): Float32Array {

	const w = Math.max( 1, Math.round( r ) );
	let from = a.slice(), to = new Float32Array( a.length );
	for ( let pass = 0; pass < 3; pass ++ ) for ( const [ n, step, lines, next ] of [ [ nx, 1, nz, nx ], [ nz, nx, nx, 1 ] ] ) {

		for ( let l = 0; l < lines; l ++ ) {

			const o = l * next, get = ( i: number ): number => from[ o + Math.max( 0, Math.min( n - 1, i ) ) * step ];
			let sum = 0;
			for ( let i = - w; i <= w; i ++ ) sum += get( i );
			for ( let i = 0; i < n; i ++ ) {

				to[ o + i * step ] = sum / ( 2 * w + 1 );
				sum += get( i + w + 1 ) - get( i - w );

			}

		}
		[ from, to ] = [ to, from ];

	}
	return from;

}
