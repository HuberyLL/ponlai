// The face of a part that has no grain: brick, tile, stone, dried earth, lime, iron.
//
// A shape is a net over its face (Net.ts, or laid out as a sheet, Sheet.ts) and says where a point of
// that lay before the part was bent, and how much of the place is a break. All that a face has is worked
// out once a point: on what the maker finished lie the marks of the tool, the mould or the hand
// (Marks.ts), on a break the roughness of what broke; over both the cracks, the sand it was dusted with,
// the straw in it. How a face is worn and what colour it takes from that are the ground's
// own rules for a stone (ground/Relief.ts, ground/Skin.ts), so a wall and the rock it was broken from
// are of one kind.
//
// Over the face may lie coats: a glaze, gesso under lacquer, leaf of gold, a red wash over white lime.
// Each has a thickness and a skin of its own, cracks by itself and comes off in flakes, and none stays
// where the one under it has gone. The outermost may be painted.
//
// The colours are in the mesh: a vertex's `tone` is what the dry part reflects, linear, and how rough
// it is; its `uv` how low it lies against the face round it (0.5 even, 1 deep in a hollow, 0 on an edge)
// and how much of its finish is gone: of a plain part how much of a break it is, of a coated one how far
// its outermost coat has come off, or on a painted one how far from gold its colour is.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { chance } from '../ground/Mass.ts';
import { type ReliefNumbers, relief } from '../ground/Relief.ts';
import type { Spot } from '../ground/Rock.ts';
import { type Rgb, type SkinNumbers, skinOf } from '../ground/Skin.ts';
import { type Vec, cross, gauss, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh, SurfaceMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Mark, type Side, markAt } from './Marks.ts';
import { type Net, lookOf, sunkIn } from './Net.ts';

/** A coat over what a part is made of. */
export interface Layer {
	/** how thick it lies, metres */
	thick: number;
	skin: SkinNumbers;
	/** what is gone of it: the share of the face, the size of a flake, the length over which the bare places gather, metres; how ragged a flake's rim is, 0 to 1 ( 0.5 without it ); how much sooner it goes from what stands out than from what lies low, and at an edge */
	off: { share: number; flake: number; length: number; ragged?: number; rubbed?: number };
	/** its own cracks, right through it, as the body's */
	cracks?: { size: number; wide: number; share: number; even?: number };
	/** how much of what stands out and lies in under it it evens out, 0 to 1: plaster takes the axe's scars in a post, paint shows every grain */
	levels?: number;
	/** it ran while it was soft: the colour where it gathered in the hollows, and where it is thin on what stands out */
	ran?: { low: Rgb; high: Rgb };
	/** the part was dipped in it or had it poured over, and it covers only what lies beyond `to` along x, metres. There it ran down before it set: how far its border wanders, how many drops ran out of it round the part, how far the longest, and how thick it gathered along that border, metres */
	poured?: { to: number; wanders: number; drops: number; long: number; bead: number };
}

/** What a solid part is made of and how it was finished. */
export interface Face {
	/** the name of its surface */
	surface: string;
	/** what its faces look like apart from the marks, and what a break looks like */
	face: ReliefNumbers;
	torn: ReliefNumbers;
	marks: readonly Mark[];
	/** the cracks of drying, of the fire or of a blow: the size of the pieces between them, how wide and how deep the widest are, metres, how much of the part has any, 0 to 1, and over how far one keeps its width, metres ( 0.011 without it: clay opens and shuts at every grain ) */
	cracks?: { size: number; wide: number; deep: number; share: number; even?: number };
	/** coarse sand the clay was dusted with: how far apart its grains are, how large one is, metres, their colour, and how much of the part has any */
	grit?: { every: number; size: number; colour: Rgb; share: number };
	/** chopped straw in the earth: stalks on a square metre of its face, how long and how wide one is, metres, and their colours */
	straw?: { per: number; long: Span; wide: Span; colours: readonly Rgb[] };
	skin: SkinNumbers;
	/** what the fire did: the colour it burnt to where it was hottest, how much of the parts is that dark, and how often its neighbours in the kiln have kept a piece of a side from it, both 0 to 1 */
	burnt?: { colour: Rgb; share: number; shaded: number };
	/** the colour of a fresh break, and how much of it is left, 0 to 1 */
	fresh: { colour: Rgb; share: number };
	/** what stands out of its face has been rubbed down before it was coated: over how many metres, and how much of it, 0 to 1 */
	rubbed?: readonly { reach: number; share: number }[];
	/** its coats, the lowest first */
	layers?: readonly Layer[];
	/** metres between two points of its mesh */
	fine: number;
}

export interface Shape {
	net: Net;
	/** half its size as it lay before it was bent: its marks lie on the six sides of that */
	half: Vec;
	/** Fills `to` with where a point of its face lay then ( 0 to 2 ), the way the face looked there ( 3 to 5 ), and how much of a break ( 6 ) and how worn ( 7 ) it is, both 0 to 1. `p`: which point of the net it is. */
	at: ( x: number, y: number, z: number, look: Readonly<Vec>, to: Float64Array, p: number ) => void;
	/** a part that is round about x: the radius its way round is measured on. The marks of its sides then lie along x and round it */
	round?: number;
	/** Fills `to` with the painting on its outermost coat at a point of its face: the colour there ( 0 to 2 ), how much of it is gold ( 3 ) and how much of the place it covers ( 4 ). */
	paint?: ( x: number, y: number, z: number, look: Readonly<Vec>, to: Float64Array ) => void;
	/** how much sooner than elsewhere its coats have gone from a place, by itself 0: at the foot of a wall, where hands touch it */
	bare?: ( x: number, y: number, z: number ) => number;
	/** it lies here as it was laid out, and will stand on a wall, z down that: how far above the wall's foot its middle comes, metres. Rain then runs down it, and what keeps to a height ( `from`, `to` ) counts from that foot */
	stands?: number;
}

/** the faces, by the axis they look along: which marks each bears, and which way its `u` and `v` run */
const LOOKS: ReadonlyArray<{ axis: 0 | 1 | 2; side: ( up: number ) => Side; u: 0 | 1 | 2; v: 0 | 1 | 2 }> = [
	{ axis: 0, side: () => 'ends', u: 2, v: 1 }, { axis: 1, side: ( up ) => up > 0 ? 'top' : 'under', u: 0, v: 2 }, { axis: 2, side: () => 'sides', u: 0, v: 1 },
];

const key = ( i: number, j: number, k: number, seed: number ): number => Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ Math.imul( k, 83492791 ) ^ seed;

/** How much of a crack a place lies in, 0 to 1: they run between scattered points, along the borders of what is nearest to each, and stand open only here and there. */
function cracked( n: NonNullable<Face[ 'cracks' ]>, x: number, y: number, z: number, own: number, seed: number, fine: number ): number {

	const here = smoothstep( - 0.05, 0.3, noise3( x / n.size / 1.7 + own, y / n.size / 1.7, z / n.size / 1.7 ) + 1.2 * n.share - 0.6 );
	if ( here <= 0 ) return 0;
	// (bent at every size, or it would be drawn with a ruler)
	const w = 0.2 * n.size, bend = ( o: number ) => w * ( noise3( x / w / 1.7 + o, y / w / 1.7, z / w / 1.7 + own ) + 0.42 * noise3( x / w * 1.7, y / w * 1.7 + o, z / w * 1.7 + own ) + 0.2 * noise3( x / w * 4.6 + own, y / w * 4.6, z / w * 4.6 + o ) );
	const X = ( x + bend( 0 ) ) / n.size + own, Y = ( y + bend( 7.3 ) ) / n.size, Z = ( z + bend( 13.9 ) ) / n.size, I = Math.floor( X ), J = Math.floor( Y ), K = Math.floor( Z );
	let a = Infinity, b = Infinity, mine = 0, other = 0;
	for ( let k = K - 1; k <= K + 1; k ++ ) for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const h = key( i, j, k, seed ), d = Math.hypot( i + chance( h, 1 ) - X, j + chance( h, 2 ) - Y, k + chance( h, 3 ) - Z );
		if ( d < a ) {

			b = a;
			other = mine;
			a = d;
			mine = h;

		} else if ( d < b ) {

			b = d;
			other = h;

		}

	}
	// (not every border has parted, and one that has is wide in one place and shut in the next)
	const pair = chance( mine ^ other, 4 );
	if ( pair > 0.62 ) return 0;
	const { even = 0.011 } = n, wide = here * n.wide * ( 0.15 + 0.95 * ( pair / 0.62 ) ** 3 ) * Math.max( 0, 0.75 + 1.1 * noise3( x / even, y / even, z / even + own ) ), off = 0.5 * ( b - a ) * n.size;
	return Math.max( 0, 1 - off / ( 0.5 * wide + 0.6 * fine ) ) * Math.min( 1, wide / ( 0.8 * fine ) );

}

/** A grain of sand stuck to the face at a place: how high it stands, 0 to 1. */
function sanded( n: NonNullable<Face[ 'grit' ]>, x: number, y: number, z: number, own: number, seed: number ): number {

	const here = noise3( x / 0.035 + own, y / 0.035 + 3, z / 0.035 ) + 0.5 * noise3( x / 0.011, y / 0.011 + own, z / 0.011 ) + 1.3 * n.share - 0.75;
	if ( here <= 0 ) return 0;
	const X = x / n.every, Y = y / n.every, Z = z / n.every, I = Math.floor( X ), J = Math.floor( Y ), K = Math.floor( Z ), thick = Math.min( 0.95, 3 * here );
	let up = 0;
	for ( let k = K - 1; k <= K + 1; k ++ ) for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const h = key( i, j, k, seed );
		if ( chance( h, 4 ) > thick ) continue;
		const r = n.size / 2 / n.every * ( 0.55 + 0.9 * chance( h, 5 ) ** 2 ), d = Math.hypot( i + chance( h, 1 ) - X, j + chance( h, 2 ) - Y, k + chance( h, 3 ) - Z ) / r;
		if ( d < 1 ) up = Math.max( up, Math.sqrt( 1 - d * d ) );

	}
	return up;

}

/** How far the fire has burnt a place: more at one end than at the other, and less where another part leant against it, with the straight edges of that one. */
function kilned( n: Face, half: Vec, seed: number ): ( at: Float64Array ) => number {

	const { burnt } = n;
	if ( ! burnt ) return () => 0;
	const rng = mulberry32( seed + 4001 ), way = unit( [ gauss( rng ), gauss( rng ), gauss( rng ) ] ), all = 1.5 * ( burnt.share - 0.5 ) + 0.5 * gauss( rng ), own = rng() * 100, reach = Math.hypot( ...half );
	const kept = LOOKS.flatMap( ( look ) => [ 1, - 1 ].flatMap( ( up ) => Array.from( { length: rng() < burnt.shaded ? 1 + Math.floor( rng() * 2 ) : 0 }, () => ( { axis: look.axis, up, u: look.u, v: look.v, at: ( 2 * rng() - 1 ) * half[ look.u ], wide: ( 0.25 + 0.5 * rng() ) * half[ look.u ], lean: 0.6 * gauss( rng ), by: rng() < 0.5 ? - 0.75 : 0.6 } ) ) ) );
	return ( at ) => {

		const [ x, y, z ] = at;
		let h = all + 0.45 * ( way[ 0 ] * x + way[ 1 ] * y + way[ 2 ] * z ) / reach + 0.5 * noise3( x / 0.07 + own, y / 0.07, z / 0.07 ) + 0.2 * noise3( x / 0.018, y / 0.018 + own, z / 0.018 );
		for ( const k of kept ) if ( at[ 3 + k.axis ] * k.up > 0.6 ) h += k.by * smoothstep( 0.0025, - 0.0025, Math.abs( at[ k.u ] - k.at - k.lean * at[ k.v ] ) - k.wide + 0.002 * noise3( x / 0.012, y / 0.012 + own, z / 0.012 ) );
		return smoothstep( - 0.25, 0.85, h );

	};

}

/** How far a coat has gone at a place, metres to where it still lies: above 0 where the part is bare. It goes by whole flakes, each round its own middle. */
function flaked( n: Layer, seed: number ): ( x: number, y: number, z: number, sooner: number ) => number {

	const { share, flake, length, ragged = 0.5 } = n.off, own = chance( seed, 3 ) * 200, w = 0.3 * flake, known = new Map<number, number>();
	/** how surely a flake is gone, by its cell */
	const gone = ( i: number, j: number, k: number, h: number ) => {

		const id = ( ( i + 4096 ) * 8192 + j + 4096 ) * 8192 + k + 4096, had = known.get( id );
		if ( had !== undefined ) return had;
		const g = 0.9 * noise3( i * flake / length + own, j * flake / length, k * flake / length - own ) + 0.35 * noise3( i * flake / length * 3.1, j * flake / length * 3.1 + own, k * flake / length * 3.1 ) + 0.3 * ( chance( h, 9 ) - 0.5 ) + 1.1 * ( share - 0.5 );
		known.set( id, g );
		return g;

	};
	return ( x, y, z, sooner ) => {

		if ( share <= 0 ) return - flake;
		const rag = ( o: number ) => ragged * w * ( noise3( x / w / 1.7 + o, y / w / 1.7, z / w / 1.7 + own ) + 0.5 * noise3( x / w * 1.9, y / w * 1.9 + o, z / w * 1.9 + own ) );
		const X = ( x + rag( 0 ) ) / flake, Y = ( y + rag( 5.7 ) ) / flake, Z = ( z + rag( 11.3 ) ) / flake, I = Math.floor( X ), J = Math.floor( Y ), K = Math.floor( Z );
		let kept = 1.5, lost = 1.5;
		for ( let k = K - 1; k <= K + 1; k ++ ) for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

			const h = key( i, j, k, seed ), d = Math.hypot( i + chance( h, 1 ) - X, j + chance( h, 2 ) - Y, k + chance( h, 3 ) - Z );
			if ( gone( i, j, k, h ) + sooner > 0 ) lost = Math.min( lost, d );
			else kept = Math.min( kept, d );

		}
		return ( kept - lost ) / 2 * flake;

	};

}

/** How far above the border of what was poured over a part a place lies, metres, below 0 where none came. */
function border( { to, wanders, drops, long }: NonNullable<Layer[ 'poured' ]>, x: number, y: number, z: number, seed: number ): number {

	const own = chance( seed, 8 ) * 200, r = Math.hypot( y, z ) || 1e-9, c = y / r, s = z / r, turn = ( Math.atan2( s, c ) / ( 2 * Math.PI ) + 0.5 ) * drops, i = Math.floor( turn ), apart = 2 * Math.PI * r / Math.max( 1, drops );
	let down = 0;
	if ( drops ) for ( let k = i - 1; k <= i + 1; k ++ ) {

		// (most of them stop at once; one that went on is a narrow tongue, round at its end, and draws the border down with it)
		const h = key( ( k + drops ) % drops, 3, 1, seed ), wide = 0.0026 + 0.003 * chance( h, 1 ), off = Math.abs( turn - k - 0.2 - 0.6 * chance( h, 2 ) ) * apart / wide, far = long * chance( h, 3 ) ** 1.8;
		down = Math.max( down, 0.3 * far * Math.exp( - 0.16 * off * off ), off < 1 ? far * ( 1 - off ** 4 ) ** 0.35 : 0 );

	}
	return x - to + down - wanders * ( noise3( 1.6 * c + own, 1.6 * s, 0.3 ) + 0.4 * noise3( 5 * c, 5 * s + own, 0.7 ) );

}

/** Round a stalk of straw that was trodden flat, across and up, as shares of its half width. */
const STALK = [ [ - 1, 0 ], [ 0, 0.4 ], [ 1, 0 ], [ 0, - 0.4 ] ] as const;

/** Stalks of straw in the face. A stalk is stiff and straight: where the face is uneven it goes under and comes out again, and here and there an end stands off. The hand that smoothed the top pressed them in there; on the sides they lie bare, in tufts. */
function strawed( out: SurfaceMesh, n: NonNullable<Face[ 'straw' ]>, points: Float64Array, looks: Float64Array, half: Vec, area: number, own: number, seed: number, hidden?: Uint8Array ): void {

	const rng = mulberry32( seed + 91 ), count = points.length / 3;
	for ( let s = Math.round( n.per * area ); s > 0; s -- ) {

		const c = 3 * Math.floor( rng() * count );
		if ( hidden?.[ c / 3 ] ) continue;
		const at: Vec = [ points[ c ], points[ c + 1 ], points[ c + 2 ] ], up: Vec = [ looks[ c ], looks[ c + 1 ], looks[ c + 2 ] ], here = noise3( at[ 0 ] / 0.05 + own, at[ 1 ] / 0.05, at[ 2 ] / 0.05 ) + 0.5 * noise3( at[ 0 ] / 0.02, at[ 1 ] / 0.02 + own, at[ 2 ] / 0.02 );
		if ( here < 0.55 * rng() - 0.3 + 0.55 * smoothstep( 0.4, 0.9, Math.abs( up[ 1 ] ) ) ) continue;
		// (trodden and pressed flat: more of them lie level than stand)
		const way = unit( squareTo( [ gauss( rng ), 0.45 * gauss( rng ), gauss( rng ) ], up ) ), side = unit( cross( way, up ) ), grown = mix( n.long[ 0 ], n.long[ 1 ], rng() ** 1.7 );
		// (the mould or the spade cut it off at the brick's edge, or a little beyond: so far it goes either way)
		const beyond = 0.002 + 0.016 * rng() ** 4, reach = ( e: number ) => Math.min( grown / 2, ...way.map( ( w, c ) => w === 0 ? 1 : ( half[ c ] + beyond - Math.sign( w ) * e * at[ c ] ) / Math.abs( w ) ) ), after = reach( 1 ), before = reach( - 1 ), long = before + after, mid = ( after - before ) / 2;
		if ( long < n.long[ 0 ] / 2 ) continue;
		const wide = mix( n.wide[ 0 ], n.wide[ 1 ], rng() ** 1.4 ) / 2, colour = n.colours[ Math.floor( rng() * n.colours.length ) ], light = 0.65 + 0.6 * rng(), steps = Math.max( 3, Math.round( long / 0.006 ) );
		const deep = 0.0022 * ( rng() - 0.62 ), lean = rng() < 0.045 ? 0.06 + 0.26 * rng() : 0.03 * gauss( rng ), bow = 0.03 * long * gauss( rng ), roll = 0.5 * gauss( rng ), first = out.count, m = STALK.length;
		for ( let i = 0; i <= steps; i ++ ) {

			const t = i / steps - 0.5, w = wide * ( 0.75 + 0.25 * Math.min( 1, 8 * ( 0.5 - Math.abs( t ) ) ) ), h = deep + lean * t * long, a = bow * ( 4 * t * t - 0.33 );
			for ( const [ x, y ] of STALK ) {

				const across = a + x * w * Math.cos( roll ), high = h + x * w * Math.sin( roll ) + y * w, k = light * ( x === 0 ? 1.08 : 0.85 ) * ( 0.92 + 0.16 * rng() );
				out.vertex( at.map( ( v, e ) => v + way[ e ] * ( mid + t * long ) + side[ e ] * across + up[ e ] * high ) as Vec, unit( up.map( ( v, e ) => 2 * y * v + 0.6 * x * side[ e ] ) as Vec ), 0.45, 0, [ colour[ 0 ] * k, colour[ 1 ] * k, colour[ 2 ] * k, 0.55 ], 0, 0, 0 );

			}

		}
		for ( let i = 0; i < steps; i ++ ) for ( let j = 0; j < m; j ++ ) {

			const a = first + i * m + j, b = first + i * m + ( j + 1 ) % m;
			out.index.push( a, b, b + m, a, b + m, a + m );

		}
		const last = first + steps * m;
		out.index.push( first, first + 2, first + 1, first, first + 3, first + 2, last, last + 1, last + 2, last, last + 2, last + 3 );

	}

}

interface Bared { points: Float64Array; normals: Float64Array; faces: Uint32Array; moved: Float64Array; torn: Float32Array; own: number; /** how far each point stands out of the form it was finished to, or lies in: what a coat may even out */ proud?: Float32Array }

/** Lays a part's coats on it: moves its points out by what is left of each, and returns what gives a point the colour and the roughness of what lies uppermost there, and says how much of the finish is gone. */
function coated( n: Face, shape: Shape, { points, normals, faces, moved, torn, own, proud }: Bared, seed: number ): ( p: number, spot: Spot, it: Float64Array ) => number {

	const layers = n.layers!, count = points.length / 3, reach = Math.max( 0.004, 3.5 * n.fine ), low = sunkIn( moved, lookOf( moved, faces ), reach ), lies = layers.map( () => new Float32Array( count ) ), split = layers.map( ( l ) => l.cracks ? new Float32Array( count ) : null ), gone = layers.map( ( l, k ) => flaked( l, seed + 611 + 97 * k ) );
	// (over a longer reach whatever is round stands out as an edge does, and a tile seen from far off would be bare all along its back)
	const sharp = Math.min( 1, 0.006 / reach );
	// (as soft as the net asks, but never wider than a flake: on a coarse net a whole coat would come out half gone. A flake smaller than the net's cell fills only a part of it, and shows as much less)
	const edges = layers.map( ( l ) => Math.min( 0.45 * n.fine, 0.3 * l.off.flake ) ), shows = layers.map( ( l ) => Math.min( 1, 1.5 * l.off.flake / n.fine ) ), painted = shape.paint ? new Float32Array( count * 5 ) : null, colours = new Float64Array( 5 );
	const gathers = layers.map( ( l ) => l.poured ? new Float32Array( count ) : null );
	let gilt = false;
	for ( let p = 0; p < count; p ++ ) {

		// (nothing is left of them on a break)
		let left = 1 - torn[ p ], up = 0, uneven = proud ? proud[ p ] : 0;
		const sooner = shape.bare?.( points[ p * 3 ], points[ p * 3 + 1 ], points[ p * 3 + 2 ] ) ?? 0, x = moved[ p * 3 ], y = moved[ p * 3 + 1 ], z = moved[ p * 3 + 2 ];
		layers.forEach( ( l, k ) => {

			if ( left <= 0 ) return;
			left *= mix( 1, smoothstep( edges[ k ], - edges[ k ], gone[ k ]( x, y, z, sooner - ( l.off.rubbed ?? 0 ) * sharp * low[ p ] * 2 ) ), shows[ k ] );
			if ( l.poured ) {

				const over = border( l.poured, x, y, z, seed + 419 * ( k + 1 ) );
				left *= smoothstep( - 0.5 * n.fine, 0.5 * n.fine, over );
				gathers[ k ]![ p ] = over > 0 ? Math.exp( - ( ( ( over - 0.0012 ) / 0.0022 ) ** 2 ) ) : 0;
				up += l.poured.bead * left * gathers[ k ]![ p ];

			}
			lies[ k ][ p ] = left;
			let c = 0;
			if ( l.cracks ) c = split[ k ]![ p ] = left * cracked( { ...l.cracks, deep: 0 }, x, y, z, own + 17 * k, seed + 733 + 31 * k, n.fine );
			up += l.thick * left * ( 1 - c );
			if ( ! l.levels ) return;
			// (it lies thicker in a hollow, and thinner on what stands out, but never bares that)
			const fills = Math.max( - 0.8 * l.thick, - uneven * l.levels ) * left;
			up += fills;
			uneven += fills;

		} );
		if ( painted ) {

			shape.paint!( points[ p * 3 ], points[ p * 3 + 1 ], points[ p * 3 + 2 ], [ normals[ p * 3 ], normals[ p * 3 + 1 ], normals[ p * 3 + 2 ] ], colours );
			painted.set( colours, 5 * p );
			gilt ||= colours[ 3 ] * colours[ 4 ] > 0;

		}
		for ( let k = 0; k < 3; k ++ ) moved[ p * 3 + k ] += up * normals[ p * 3 + k ];

	}
	const skins = layers.map( ( l, k ) => skinOf( l.skin, seed + 211 * ( k + 1 ), shape.stands === undefined ? undefined : 0 ) ), own6 = new Float64Array( 6 ), last = layers.length - 1;
	return ( p, spot, it ) => {

		const crack = spot.crack;
		layers.forEach( ( l, k ) => {

			const left = lies[ k ][ p ];
			if ( left <= 0 ) return;
			spot.crack = Math.min( 1, 1.3 * ( split[ k ]?.[ p ] ?? 0 ) );
			skins[ k ]( spot, own6 );
			if ( l.ran ) for ( let c = 0; c < 3; c ++ ) own6[ c ] *= mix( 1, spot.hollow[ 0 ] > 0 ? l.ran.low[ c ] : l.ran.high[ c ], Math.min( 1, 1.6 * Math.abs( spot.hollow[ 0 ] ) ) );
			// (it is deepest in colour where it stood thickest)
			if ( l.ran && gathers[ k ] ) for ( let c = 0; c < 3; c ++ ) own6[ c ] *= mix( 1, l.ran.low[ c ], 0.8 * gathers[ k ]![ p ] );
			// (a painter's colour takes the place of the coat's own, but not of what has settled on it)
			if ( painted && k === last ) {

				const plain = l.skin.beds[ 0 ], cover = painted[ 5 * p + 4 ];
				for ( let c = 0; c < 3; c ++ ) own6[ c ] = mix( own6[ c ], painted[ 5 * p + c ] * own6[ c ] / plain[ c ], cover );
				own6[ 3 ] = mix( own6[ 3 ], GOLD, painted[ 5 * p + 3 ] * cover );

			}
			for ( let c = 0; c < 4; c ++ ) it[ c ] = mix( it[ c ], own6[ c ], left );

		} );
		spot.crack = crack;
		// (where there is gold the finish is the gold's; a painting without any, a glaze, is finished all over)
		return 1 - lies[ last ][ p ] * ( gilt ? painted![ 5 * p + 3 ] * painted![ 5 * p + 4 ] : 1 );

	};

}

/** how rough leaf of gold is where it was laid well */
const GOLD = 0.34;

export function growSolid( mesh: GrownMesh, n: Face, shape: Shape, seed: number ): void {

	const { half } = shape, own = chance( seed, 77 ) * 200, { points, normals, faces } = shape.net, count = points.length / 3, at = new Float64Array( 8 ), hot = kilned( n, half, seed );
	const torn = new Float32Array( count ), split = new Float32Array( count ), sand = new Float32Array( count ), heat = new Float32Array( count ), moved = new Float64Array( points.length ), uneven = n.layers?.some( ( l ) => l.levels ) ? new Float32Array( count ) : undefined, facing: Vec = [ 0, 0, 0 ];
	const sides = n.marks.map( ( m ) => m.on.includes( 'sides' ) ), marked = LOOKS.map( ( look ) => [ - 1, 1 ].map( ( up ) => n.marks.map( ( m ) => m.on.includes( look.side( up ) ) ) ) );
	for ( let p = 0; p < count; p ++ ) {

		for ( let k = 0; k < 3; k ++ ) facing[ k ] = normals[ p * 3 + k ];
		shape.at( points[ p * 3 ], points[ p * 3 + 1 ], points[ p * 3 + 2 ], facing, at, p );
		const a = at[ 0 ], b = at[ 1 ], c = at[ 2 ], nx = at[ 3 ], ny = at[ 4 ], nz = at[ 5 ], cut = at[ 6 ], worn = at[ 7 ];
		let d = 0;
		if ( cut < 1 ) {

			d += ( 1 - cut ) * relief( n.face, seed, a, b, c, b, n.fine, 0.5 * worn );
			// (the sides of a round part are one face, unrolled)
			if ( shape.round && n.marks.length ) {

				const share = 1 - nx ** 6, way = Math.atan2( c, b ) * shape.round;
				if ( share > 0.02 ) for ( let k = 0; k < n.marks.length; k ++ ) if ( sides[ k ] ) d += ( 1 - cut ) * share * markAt( n.marks[ k ], a, way, half[ 0 ], Math.PI * shape.round, seed + 1009 * k );

			}
			const wx = nx ** 6, wy = shape.round ? 0 : ny ** 6, wz = shape.round ? 0 : nz ** 6, sum = wx + wy + wz || 1;
			for ( let q = 0; q < 3; q ++ ) {

				const look = LOOKS[ q ], share = ( q === 0 ? wx : q === 1 ? wy : wz ) / sum;
				if ( share < 0.02 ) continue;
				const up = at[ 3 + q ] > 0 ? 1 : 0, here = marked[ q ][ up ], which = q * 2 + up;
				for ( let k = 0; k < n.marks.length; k ++ ) if ( here[ k ] ) d += ( 1 - cut ) * share * markAt( n.marks[ k ], at[ look.u ], at[ look.v ], half[ look.u ], half[ look.v ], seed + 101 * which + 1009 * k );

			}

		}
		if ( cut > 0 ) d += cut * relief( n.torn, seed + 17, a, b, c, b, n.fine, 0 );
		if ( uneven ) uneven[ p ] = d;
		if ( n.cracks ) d -= n.cracks.deep * ( split[ p ] = cracked( n.cracks, a, b, c, own, seed + 31, n.fine ) );
		if ( n.grit && cut < 0.5 ) d += 0.55 * n.grit.size * ( sand[ p ] = sanded( n.grit, a, b, c, own, seed + 57 ) );
		heat[ p ] = hot( at ) * ( 1 - 0.8 * cut );
		torn[ p ] = cut;
		for ( let k = 0; k < 3; k ++ ) moved[ p * 3 + k ] = points[ p * 3 + k ] + d * normals[ p * 3 + k ];

	}
	for ( const { reach, share } of n.rubbed ?? [] ) {

		const way = lookOf( moved, faces ), low = sunkIn( moved, way, reach );
		for ( let p = 0; p < count; p ++ ) if ( low[ p ] < 0 ) {

			const by = Math.max( - 0.7, low[ p ] ) * reach * share * ( 0.6 + 0.8 * smoothstep( - 0.4, 0.5, noise3( moved[ p * 3 ] / 0.07 + own, moved[ p * 3 + 1 ] / 0.07, moved[ p * 3 + 2 ] / 0.07 ) ) );
			for ( let k = 0; k < 3; k ++ ) moved[ p * 3 + k ] += by * way[ p * 3 + k ];

		}

	}
	const coats = n.layers ? coated( n, shape, { points, normals, faces, moved, torn, own, proud: uneven }, seed ) : null, look = lookOf( moved, faces ), near = sunkIn( moved, look, Math.max( 0.004, 3.5 * n.fine ) ), wide = sunkIn( moved, look, Math.max( 0.016, 10 * n.fine ) ), skin = skinOf( n.skin, seed, shape.stands === undefined ? undefined : 0 ), it = new Float64Array( 6 ), { fresh } = n, plain = n.skin.beds.reduce( ( t, c ) => t + ( c[ 0 ] + c[ 1 ] + c[ 2 ] ) / 3, 0 ) / n.skin.beds.length;
	// (straw in the earth is not seen through what was laid over it)
	const hidden = coats && n.straw ? new Uint8Array( count ) : undefined;
	const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: Math.floor( chance( seed, 5 ) * 1e9 ), piece: Math.floor( chance( seed, 6 ) * 1e9 ), worn: 0, crack: 0, wet: 0, cell: n.fine }, out = mesh.surface( n.surface ), first = out.count;
	for ( let p = 0; p < count; p ++ ) {

		const P: Vec = [ moved[ p * 3 ], moved[ p * 3 + 1 ], moved[ p * 3 + 2 ] ], N: Vec = [ look[ p * 3 ], look[ p * 3 + 1 ], look[ p * 3 + 2 ] ];
		[ spot.x, spot.y, spot.z ] = P;
		[ spot.nx, spot.ny, spot.nz ] = [ normals[ p * 3 ], normals[ p * 3 + 1 ], normals[ p * 3 + 2 ] ];
		spot.across = P[ 1 ];
		if ( shape.stands !== undefined ) {

			[ spot.y, spot.z ] = [ shape.stands - P[ 2 ], P[ 1 ] ];
			[ spot.ny, spot.nz ] = [ - normals[ p * 3 + 2 ], normals[ p * 3 + 1 ] ];

		}
		spot.hollow[ 0 ] = 1.6 * near[ p ];
		spot.hollow[ 1 ] = 1.4 * wide[ p ];
		spot.worn = smoothstep( 0.05, 0.4, - spot.hollow[ 1 ] );
		spot.crack = Math.min( 1, 1.3 * split[ p ] );
		skin( spot, it );
		const shade = 0.75 + 0.5 * ( it[ 0 ] + it[ 1 ] + it[ 2 ] ) / ( 3 * plain );
		if ( n.burnt ) for ( let k = 0; k < 3; k ++ ) it[ k ] = mix( it[ k ], n.burnt.colour[ k ] * shade, heat[ p ] );
		if ( n.grit ) for ( let k = 0; k < 3; k ++ ) it[ k ] = mix( it[ k ], n.grit.colour[ k ], smoothstep( 0.1, 0.5, sand[ p ] ) );
		const f = fresh.share * torn[ p ] * ( 1 - 0.8 * Math.max( 0, spot.hollow[ 0 ] ) ) * ( 0.75 + 0.5 * noise3( P[ 0 ] / 0.012, P[ 1 ] / 0.012, P[ 2 ] / 0.012 + own ) );
		for ( let k = 0; k < 3; k ++ ) it[ k ] = mix( it[ k ], fresh.colour[ k ], f );
		const bare = coats ? coats( p, spot, it ) : torn[ p ];
		if ( hidden && torn[ p ] < 0.5 && bare < 0.5 ) hidden[ p ] = 1;
		out.vertex( P, N, Math.max( 0, Math.min( 1, 0.5 + 0.5 * ( 0.7 * spot.hollow[ 0 ] + 0.6 * spot.hollow[ 1 ] ) ) ), bare, [ it[ 0 ], it[ 1 ], it[ 2 ], it[ 3 ] ], 0, 0, 0 );

	}
	// (each piece is parted along the shorter of its two ways across, so that an edge runs along the triangles)
	let area = 0;
	for ( let f = 0; f < faces.length; f += 4 ) {

		const [ a, b, c, d ] = faces.subarray( f, f + 4 ), long = ( i: number, j: number ) => ( moved[ i * 3 ] - moved[ j * 3 ] ) ** 2 + ( moved[ i * 3 + 1 ] - moved[ j * 3 + 1 ] ) ** 2 + ( moved[ i * 3 + 2 ] - moved[ j * 3 + 2 ] ) ** 2, o = first, u = long( a, c ), v = long( b, d );
		if ( u <= v ) out.index.push( o + a, o + b, o + c, o + a, o + c, o + d );
		else out.index.push( o + a, o + b, o + d, o + b, o + c, o + d );
		area += 0.5 * Math.sqrt( u * v );

	}
	if ( n.straw ) strawed( out, n.straw, moved, look, half, area, own, seed, hidden );

}
