// Wood cut out of a stem: a squared beam, a plank, a shingle split with a froe.
//
// A piece is a shape laid into a tree (Stem.ts): six faces, each as its tool left it, less the cracks it
// got in drying; where the tree was not thick enough for it, its corner is the tree's own round. The mesh
// is a net drawn over that shape (Net.ts), its steps longer along the grain. What one sees on it, every
// year's line, a flame, a knot with the fibres parting round it, the rings on its end, is the tree's age
// at each place of the face, so the lines run on over an edge and from the face onto the end.
//
// A piece may have any other form (Form.ts): a round column, a bracket's arm cut to an outline, a panel
// carved in relief. The tree in it is the same, and so are the marks of the tools.
//
// It lies along x, its top toward y, its middle at 0; one with a form of its own as that lies. A vertex holds what its surface (Material.ts,
// `Timbered`) is laid on by: `uv` the tree's age there, in tiles of its painted years, and the place along
// the grain, or on an end the way round the pith; `tone` the place across the face, how much of
// heartwood and how much of a knot it is, and how dark a crack or the rim of a dead knot it lies in.
import { mulberry32, noise3, smax, smoothstep, type Rng } from '../util/noise.ts';
import { chance } from '../ground/Mass.ts';
import { type Vec, gauss, mix, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh, SurfaceMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Carving, type Form, type Lying, lieOf } from './Form.ts';
import { type Body, type Net, lookOf, netOf, trusted } from './Net.ts';
import { type Stem, stemOf } from './Stem.ts';

/** Struck off with an axe or an adze: shallow hollows side by side, each a stroke, with a crest where two of them meet. */
export interface Hewn {
	kind: 'hewn';
	/** how far apart the strokes lie along the grain and across it, and how deep one is hollowed, metres */
	long: number;
	wide: number;
	deep: number;
	/** how much of it came away along the fibres and not under the edge, 0 to 1 */
	torn: number;
}

/** Sawn by hand: the lines of the strokes, a little aslant, some deeper than others. */
export interface Sawn {
	kind: 'sawn';
	/** how far apart they lie and how deep they are, metres; how far they lean, a share of their length */
	every: number;
	deep: number;
	lean: number;
}

/** Split along the grain: the face goes where the fibres went, in long low ridges. */
export interface Split {
	kind: 'split';
	/** how long and how wide a ridge is, and how high, metres */
	long: number;
	wide: number;
	high: number;
}

export type Cut = Hewn | Sawn | Split;

export interface Timber {
	/** the names of its surfaces: along the grain and across it */
	wood: string;
	end: string;
	/** along the grain, up and across, metres, and how much one of them differs from the next in each, shares; how much thinner and how much narrower it is at the far end, shares */
	size: Vec;
	differ: Vec;
	tapers?: readonly [ number, number ];
	/** its form, where it is no squared piece, and what is carved on it; its size is then that of the form */
	form?: Form;
	carved?: readonly Carving[];
	stem: Stem;
	/** where the tree's middle lay from the piece's own, up and across, metres: anywhere between the two */
	heart: { up: Span; across: Span };
	/** how its top and its under side, its narrow sides and its ends were cut */
	broad: Cut;
	narrow: Cut;
	ends: Cut;
	/** how far its faces lean out of square, radians; how far it has bowed over its length, and cupped across its width, metres; how far it has wound from end to end, radians */
	askew: number;
	bowed: number;
	cupped: number;
	wound: number;
	/** how far an edge is rounded where it is freshest and where it is most worn, metres, and the length over which that changes */
	edge: Span;
	wears: number;
	/** the cracks it got in drying, from the face toward the pith: how many on a metre, how long and how wide one is, metres, and how far in it goes, a share of the way to the pith */
	checks: { per: number; long: Span; wide: Span; deep: Span };
	/** what a tile of its painted years covers, years, and along the grain, metres; what one of its fibres covers across, metres; how often the painted end goes round the pith */
	years: number;
	along: number;
	across: number;
	round: number;
	/** metres between two points of its mesh, along the grain and across it */
	fine: Span;
}

interface Check { c: number; s: number; at: number; half: number; wide: number; from: number; to: number; own: number }

const key = ( i: number, j: number, seed: number ): number => Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ seed;

/** How far a face lies above its plane for one cut, metres: `u` along the longer way of the face, `v` across it. */
function cutAt( n: Cut, u: number, v: number, seed: number ): number {

	const o = seed % 1009;
	if ( n.kind === 'sawn' ) {

		const w = ( u + n.lean * v ) / n.every + 0.35 * noise3( u / 0.05, v / 0.09, o ), deep = 0.35 + 1.3 * Math.max( 0, 0.4 + noise3( w * 0.41, v / 0.3, o + 3 ) );
		return - n.deep * deep * ( 0.5 + 0.5 * Math.cos( 6.2832 * w ) ) + 0.9 * n.deep * noise3( u / 0.09, v / 0.05, o + 7 );

	}
	if ( n.kind === 'split' ) {

		const wind = 0.004 * noise3( u / 0.16, v / 0.05, o ), a = u / n.long, b = ( v + wind ) / n.wide;
		return n.high * ( 0.9 * noise3( a * 0.4, b * 0.3, o + 5 ) + 0.6 * noise3( a, b, o + 9 ) + 0.34 * noise3( a * 1.9, b * 2.4, o + 13 ) + 0.2 * noise3( a * 3.7, b * 5.3, o + 17 ) - 0.4 );

	}
	const I = Math.floor( u / n.long ), J = Math.floor( v / n.wide );
	let h = Infinity;
	// (the deepest stroke at a place is the one that shows)
	for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const s = key( i, j, seed ), x = ( u / n.long - i - chance( key( 7, j, seed ), 1 ) * 0.6 - 0.2 - 0.5 * chance( s, 1 ) ) * 2, y = ( v / n.wide - j - 0.25 - 0.5 * chance( s, 2 ) ) * 2;
		if ( chance( s, 5 ) > 0.2 ) h = Math.min( h, 0.5 * x * x + 0.42 * y * y + 0.42 * x * ( 0.4 + chance( s, 3 ) ) - 1.7 + 1.6 * Math.sqrt( chance( s, 4 ) ) );

	}
	const torn = smoothstep( 0.35, - 0.1, noise3( u / 0.09, v / 0.03, o + 21 ) + 0.75 - n.torn ), fibres = noise3( u / 0.055, v / 0.0032, o + 23 ) + 0.5 * noise3( u / 0.03, v / 0.0014, o + 27 );
	return n.deep * ( Math.min( 0.4, h ) + 0.5 * noise3( u / 0.6, v / 0.25, o + 29 ) + ( 0.05 + 0.5 * torn ) * fibres - 0.35 * torn );

}

/** The most a cut takes off a face, metres. */
const most = ( n: Cut ): number => n.kind === 'sawn' ? 3 * n.deep : n.kind === 'split' ? 1.9 * n.high : 2.4 * n.deep;

/** The marks of the tools on a piece with a form of its own: its points moved out or in by them, each by those of the side it looks to. */
function worked( { points, normals }: Net, n: Timber, lies: Lying, mid: Vec, seeds: readonly number[] ): void {

	for ( let p = 0; p < points.length; p += 3 ) {

		const x = points[ p ] - mid[ 0 ], y = points[ p + 1 ] - mid[ 1 ], z = points[ p + 2 ] - mid[ 2 ], a = normals[ p ] ** 6, b = normals[ p + 1 ] ** 6, c = normals[ p + 2 ] ** 6, sum = a + b + c || 1, end = a / sum;
		let d = end > 0.02 ? end * cutAt( n.ends, y, z, seeds[ normals[ p ] > 0 ? 4 : 5 ] ) : 0;
		if ( lies.round && end < 0.98 ) d += ( 1 - end ) * cutAt( n.broad, x, Math.atan2( z, y ) * lies.round, seeds[ 0 ] );
		else {

			if ( b / sum > 0.02 ) d += b / sum * cutAt( n.broad, x, z, seeds[ normals[ p + 1 ] > 0 ? 0 : 1 ] );
			if ( c / sum > 0.02 ) d += c / sum * cutAt( n.narrow, x, y, seeds[ normals[ p + 2 ] > 0 ? 2 : 3 ] );

		}
		for ( let k = 0; k < 3; k ++ ) points[ p + k ] += d * normals[ p + k ];

	}

}

const formed = new WeakMap<Form, { carved: Timber[ 'carved' ]; edge: number; fine: number; lies: Lying }>();
/** What a form answers, worked out once for all the pieces that have it. */
function formOf( form: Form, n: Timber ): Lying {

	const edge = n.edge[ 0 ], fine = n.fine[ 1 ], had = formed.get( form );
	if ( had && had.carved === n.carved && had.edge === edge && had.fine === fine ) return had.lies;
	const lies = lieOf( form, n.carved, edge, fine );
	formed.set( form, { carved: n.carved, edge, fine, lies } );
	return lies;

}

export function growTimber( mesh: GrownMesh, n: Timber, seed: number ): void {

	const lies = n.form && formOf( n.form, n ), mid = lies ? lies.low.map( ( v, a ) => ( v + lies.high[ a ] ) / 2 ) as Vec : [ 0, 0, 0 ] as const;
	const rng = mulberry32( seed ), own = rng() * 200, half = ( lies ? lies.high.map( ( v, a ) => ( v - lies.low[ a ] ) / 2 ) : n.size.map( ( s, a ) => s / 2 * ( 1 + n.differ[ a ] * Math.max( - 2, Math.min( 2, gauss( rng ) ) ) ) ) ) as Vec, [ hx, hy, hz ] = half, long = 2 * hx, heart = [ mix( ...n.heart.up, rng() ), mix( ...n.heart.across, rng() ) ] as const, stem = stemOf( n.stem, heart, long, rng );
	const lean = Array.from( { length: 6 }, () => [ n.askew * gauss( rng ), n.askew * gauss( rng ) ] ), seeds = Array.from( { length: 6 }, () => Math.floor( rng() * 1e9 ) ), bow = n.bowed * gauss( rng ), side = 0.5 * n.bowed * gauss( rng ), cup = n.cupped * ( 0.4 + 0.8 * rng() ) * ( heart[ 0 ] > 0 ? 1 : - 1 ), wind = n.wound * gauss( rng ) / 2, [ thins, narrows ] = n.tapers ?? [ 0, 0 ];
	const pithAt = ( x: number ) => stem.pith( x + hx );
	const checks = checksOf( n, half, pithAt, rng ), cut = Math.max( most( n.broad ), most( n.narrow ), most( n.ends ) ), near = 1.6 * trusted( [ n.fine[ 0 ], n.fine[ 1 ], n.fine[ 1 ] ] ) + cut;
	// (does the piece reach the tree's own round anywhere?)
	const waney = ! lies && [ - hx, 0, hx ].some( ( x ) => [ - 1, 1 ].some( ( a ) => [ - 1, 1 ].some( ( b ) => { const [ y, z ] = pithAt( x ); return Math.hypot( a * hy - y, b * hz - z ) > 0.94 * stem.reach( x + hx, a * hy, b * hz ); } ) ) );

	const q = [ 0, 0, 0 ], flat = ( x: number, y: number, z: number ) => {

		const t = x / hx, c = Math.cos( wind * t ), s = Math.sin( wind * t ), Y = y * c - z * s, Z = y * s + z * c, w = Z / hz;
		q[ 0 ] = x;
		q[ 1 ] = Y - bow * ( t * t - 0.4 ) - cup * ( w * w - 0.35 );
		q[ 2 ] = Z - side * ( t * t - 0.4 );

	};
	/** How far outside the uncracked piece a place lies. */
	const whole = ( x: number, y: number, z: number ): number => {

		if ( lies ) return lies.far( x + mid[ 0 ], y + mid[ 1 ], z + mid[ 2 ] );
		const f = ( x / hx + 1 ) / 2, Hy = hy * ( 1 - thins * f ), Hz = hz * ( 1 - narrows * f );
		const far = [ y - Hy + lean[ 0 ][ 0 ] * x + lean[ 0 ][ 1 ] * z, - y - Hy + lean[ 1 ][ 0 ] * x + lean[ 1 ][ 1 ] * z, z - Hz + lean[ 2 ][ 0 ] * x + lean[ 2 ][ 1 ] * y, - z - Hz + lean[ 3 ][ 0 ] * x + lean[ 3 ][ 1 ] * y, x - hx + 3 * ( lean[ 4 ][ 0 ] * y + lean[ 4 ][ 1 ] * z ), - x - hx + 3 * ( lean[ 5 ][ 0 ] * y + lean[ 5 ][ 1 ] * z ) ], plain = Math.max( ...far );
		if ( plain < - near ) return plain + cut;
		if ( plain > near ) return plain;
		// (only by an edge is it asked how worn that is)
		let next = - Infinity, seen = false;
		for ( const f of far ) if ( f !== plain || seen ) next = Math.max( next, f ); else seen = true;
		const k = next < plain - 1.7 * n.edge[ 1 ] - 2 * cut ? n.edge[ 1 ] : 1.7 * mix( n.edge[ 0 ], n.edge[ 1 ], smoothstep( - 0.3, 0.55, noise3( x / n.wears + own, y / 0.06, z / 0.06 ) + 0.35 * noise3( x / n.wears * 4.1, y / 0.03 + own, z / 0.03 ) ) );
		let d = - Infinity;
		for ( let i = 0; i < 6; i ++ ) {

			// (a face so much further in than another shows nowhere near)
			if ( far[ i ] < plain - k - 2 * cut ) continue;
			const of = i < 2 ? n.broad : i < 4 ? n.narrow : n.ends, w = far[ i ] - ( i < 2 ? cutAt( of, x, z, seeds[ i ] ) : i < 4 ? cutAt( of, x, y, seeds[ i ] ) : cutAt( of, y, z, seeds[ i ] ) );
			d = d === - Infinity ? w : smax( d, w, k );

		}
		if ( waney ) {

			const [ py, pz ] = pithAt( x );
			d = smax( d, Math.hypot( y - py, z - pz ) - stem.reach( x + hx, y, z ) + 0.0012 * noise3( x / 0.09, y / 0.006, z / 0.006 ), 0.004 );

		}
		return d;

	};
	/** How far inside a crack a place lies. */
	const cracked = ( x: number, y: number, z: number ): number => {

		let d = - Infinity;
		const [ py, pz ] = pithAt( x );
		for ( const c of checks ) {

			const t = ( x - c.at ) / c.half;
			if ( t <= - 1.4 || t >= 1.4 ) continue;
			const out = ( y - py ) * c.c + ( z - pz ) * c.s;
			if ( out < c.from * 0.8 ) continue;
			// (it runs with the fibres, in small steps from one to the next, and is widest at the face)
			const off = Math.abs( ( z - pz ) * c.c - ( y - py ) * c.s + 0.006 * noise3( x / 0.21, c.own, 1.3 ) + 0.0016 * noise3( x / 0.035, c.own, 5.1 ) ), open = Math.max( 0, 1 - t * t ) ** 0.7 * Math.max( 0.15, 0.8 + 0.9 * noise3( x / 0.12, c.own, 9.7 ) );
			d = Math.max( d, 0.5 * c.wide * open * Math.min( 1, Math.max( 0, ( out - c.from ) / ( c.to - c.from ) ) ) - off - ( Math.abs( t ) > 1 ? ( Math.abs( t ) - 1 ) * 0.01 : 0 ) );

		}
		return d;

	};
	const body: Body = ( x, y, z ) => {

		flat( x - mid[ 0 ], y - mid[ 1 ], z - mid[ 2 ] );
		const d = whole( q[ 0 ], q[ 1 ], q[ 2 ] );
		return d > 0.004 ? d : Math.max( d, cracked( q[ 0 ], q[ 1 ], q[ 2 ] ) );

	};
	const room = 0.004 + 0.3 * cut + 2 * ( Math.abs( bow ) + Math.abs( side ) + Math.abs( cup ) ) + Math.abs( wind ) * Math.max( hy, hz ) + 3 * n.askew * Math.max( hx, hz ), net = netOf( body, half.map( ( h, a ) => mid[ a ] - h - room ) as Vec, half.map( ( h, a ) => mid[ a ] + h + room ) as Vec, [ n.fine[ 0 ], n.fine[ 1 ], n.fine[ 1 ] ] );
	if ( lies ) worked( net, n, lies, mid as Vec, seeds );
	addFaces( mesh.surface( n.wood ), mesh.surface( n.end ), net, n, half, lies?.round, ( p, to ) => {

		flat( net.points[ p * 3 ] - mid[ 0 ], net.points[ p * 3 + 1 ] - mid[ 1 ], net.points[ p * 3 + 2 ] - mid[ 2 ] );
		const [ x, y, z ] = q, inside = - whole( x, y, z ), deep = cracked( x, y, z );
		stem.at( x + hx, y, z, to );
		const [ py, pz ] = pithAt( x );
		// (down in a crack no light reaches, and the dirt stays)
		to[ 5 ] = Math.max( to[ 5 ], smoothstep( 0.0005, 0.007, inside ) * ( deep > - 0.0012 ? 1 : 0 ), 3 * to[ 1 ] * ( 1 - to[ 1 ] ) * to[ 3 ] );
		to[ 6 ] = Math.atan2( z - pz, y - py );
		to[ 7 ] = x;
		to[ 8 ] = y;
		to[ 9 ] = z;

	} );

}

/** Where it has cracked: from its faces toward the pith, the wider where the way there is long. */
function checksOf( n: Timber, half: Vec, pithAt: ( x: number ) => readonly [ number, number ], rng: Rng ): Check[] {

	const [ hx, hy, hz ] = half, { per, long, wide, deep } = n.checks;
	return Array.from( { length: Math.round( 2 * hx * per * vary( rng, 0.3 ) ) }, () => {

		// (it begins somewhere on the round, on a broad face sooner than on a narrow one)
		const at = ( 2 * rng() - 1 ) * hx, [ py, pz ] = pithAt( at ), round = rng() * ( hy + hz ), up = rng() < 0.5 ? 1 : - 1, [ y, z ] = round < hz ? [ up * hy, ( 2 * rng() - 1 ) * hz * 0.9 ] : [ ( 2 * rng() - 1 ) * hy * 0.9, up * hz ], dy = y - py, dz = z - pz, r = Math.hypot( dy, dz ), size = rng() ** 1.6;
		const l = mix( long[ 0 ], long[ 1 ], size ) / 2, inward = Math.min( mix( deep[ 0 ], deep[ 1 ], rng() ) * r, 2 * Math.min( hy, hz ) );
		return { c: dy / r, s: dz / r, at, half: l, wide: mix( wide[ 0 ], wide[ 1 ], size * ( 0.6 + 0.4 * rng() ) ), from: r - inward, to: r, own: rng() * 100 };

	} );

}

/** Lays the net's pieces on the two surfaces: those that look along the grain on that of the ends. `round`: the radius of a piece that is round about its length. `about` fills a list for a point: what the stem says of it ( 0 to 4 ), how dark it lies ( 5 ), its angle round the pith ( 6 ) and its place in the uncracked, unbent piece ( 7 to 9 ). */
function addFaces( wood: SurfaceMesh, end: SurfaceMesh, { points, normals, faces }: Net, n: Timber, [ , hy, hz ]: Vec, round: number | undefined, about: ( p: number, to: Float64Array ) => void ): void {

	const count = points.length / 3, look = lookOf( points, faces ), W = 10, all = new Float64Array( count * W ), rim = round ? 2 * Math.PI * round : 4 * ( hy + hz );
	/** the place on the way round the piece, metres, 0 at an edge */
	const roundOf = ( y: number, z: number ): number => {

		if ( round ) return ( Math.atan2( z, y ) + Math.PI ) * round;
		const a = y / hy, b = z / hz;
		if ( Math.abs( a ) >= Math.abs( b ) ) return a > 0 ? hz + z / a : 3 * hz + 2 * hy + z / a;
		return b > 0 ? 2 * hz + hy - y / b : 4 * hz + 3 * hy - y / b;

	};
	const across = new Float32Array( count );
	for ( let p = 0; p < count; p ++ ) {

		about( p, all.subarray( p * W, p * W + W ) );
		across[ p ] = roundOf( all[ p * W + 8 ], all[ p * W + 9 ] ) + all[ p * W + 4 ];

	}
	// (a point has a second place on the sheet where the way round closes: there it is laid twice)
	const known = [ new Map<number, number>(), new Map<number, number>() ];
	const vertex = ( which: 0 | 1, p: number, on: boolean ): number => {

		const id = p * 2 + ( on ? 1 : 0 ), had = known[ which ].get( id );
		if ( had !== undefined ) return had;
		const out = which ? end : wood, a = p * W, k = out.count, at: Vec = [ points[ p * 3 ], points[ p * 3 + 1 ], points[ p * 3 + 2 ] ], up: Vec = [ look[ p * 3 ], look[ p * 3 + 1 ], look[ p * 3 + 2 ] ], v = which ? ( all[ a + 6 ] / 6.2831853 + ( on ? 1 : 0 ) ) * n.round : all[ a + 7 ] / n.along;
		out.vertex( at, up, all[ a ] / n.years, v, [ ( across[ p ] + ( on && ! which ? rim : 0 ) ) / n.across, all[ a + 2 ], all[ a + 1 ], all[ a + 5 ] ], 0, 0, 0 );
		known[ which ].set( id, k );
		return k;

	};
	for ( let f = 0; f < faces.length; f += 4 ) {

		const piece = faces.subarray( f, f + 4 ), which = Math.abs( normals[ piece[ 0 ] * 3 ] + normals[ piece[ 1 ] * 3 ] + normals[ piece[ 2 ] * 3 ] + normals[ piece[ 3 ] * 3 ] ) > 2.6 ? 1 : 0, place = ( p: number ) => which ? all[ p * W + 6 ] : across[ p ], span = which ? 6.2831853 : rim;
		let low = Infinity, high = - Infinity;
		for ( const p of piece ) {

			low = Math.min( low, place( p ) );
			high = Math.max( high, place( p ) );

		}
		const closes = high - low > span / 2, mid = ( low + high ) / 2, [ a, b, c, d ] = Array.from( piece, ( p ) => vertex( which, p, closes && place( p ) < mid ) ), far = ( i: number, j: number ) => ( points[ piece[ i ] * 3 ] - points[ piece[ j ] * 3 ] ) ** 2 + ( points[ piece[ i ] * 3 + 1 ] - points[ piece[ j ] * 3 + 1 ] ) ** 2 + ( points[ piece[ i ] * 3 + 2 ] - points[ piece[ j ] * 3 + 2 ] ) ** 2, out = which ? end : wood;
		if ( far( 0, 2 ) <= far( 1, 3 ) ) out.index.push( a, b, c, a, c, d );
		else out.index.push( a, b, d, b, c, d );

	}

}
