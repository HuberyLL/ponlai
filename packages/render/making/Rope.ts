// A rope laid by hand: yarns twisted into strands, strands laid into a rope the other way round, and
// the fibres that would not stay in.
//
// Each strand is a tube of its own that winds round the rope's line, so the seams between them are
// real and hold real shade. The columns of its mesh follow the yarns, so that a yarn keeps its edges
// however thin the rope. Where a rope ends, its strands part and run out into a brush of fibres.
import { mulberry32, noise3, type Rng, smoothstep } from '../util/noise.ts';
import { type Axis, type Vec, along, axisAt, axisThrough, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, type SurfaceMesh, type Tone, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import type { Rgb } from '../ground/Skin.ts';

const ROUND = 2 * Math.PI;

export interface LaidRope {
	/** the names of its surfaces: the yarns, and the single fibres that stand off */
	yarn: string;
	fibre: string;
	/** its diameter, metres */
	thick: number;
	strands: number;
	/** the length in which a strand goes round it once, in diameters */
	pitch: number;
	/** yarns round one strand, how far they lie over against the strand, and their own fibres against them, radians */
	yarns: number;
	lay: number;
	spun: number;
	/** how unlike one place is to the next: thick and thin, tight and slack, 0 to 1 */
	uneven: number;
	/** fibres that stand off: on a metre, their length, metres, and how thick one is */
	fuzz: { per: number; length: Span; thick: number };
	/** the length over which an end has come apart, metres; 0 where it was tucked away, waxed or burnt together */
	frayed: number;
	/** 0 new, 1 rotten; how unlike two strands are in tone */
	age: number;
	motley: number;
	/** the mesh: metres between two rows along it, and columns to a yarn */
	fine: number;
	columns: number;
	/** laid as one tube whose skin winds as its strands do, so many columns to a strand ( even ), with no yarn or fibre of its own: a hundredth of the triangles, for whoever stands a stride away or further */
	whole?: number;
	/** ( only where it is laid `whole` ) dyed, of a thread that keeps its colour in the mesh and not on painted sheets, as silk does here: its colour and how rough it is. Both its surfaces are then of that thread */
	dyed?: { colour: Rgb; rough: number };
}

/** A tone of a dyed one: darker where a yarn's `age` is, which is how deep it lies there. */
const dye = ( { dyed, age }: LaidRope, tone: Tone ): Tone => { if ( ! dyed ) return tone; const k = Math.max( 0.35, 1 - 0.8 * Math.max( 0, tone[ 0 ] - age ) ) * tone[ 1 ]; return [ dyed.colour[ 0 ] * k, dyed.colour[ 1 ] * k, dyed.colour[ 2 ] * k, dyed.rough ]; };
/** Where on its painted sheet a place lies; a thread that has none keeps there how low it lies and how much of its finish is gone. */
const sheet = ( { dyed }: LaidRope, u: number, v: number ): readonly [ number, number ] => dyed ? [ 0.5, 0 ] : [ u, v ];

/** The line through points, its points `step` apart, its corners rounded within a step or two. */
export function evenly( points: readonly Vec[], step: number ): Vec[] {

	const far = [ 0 ];
	for ( let i = 1; i < points.length; i ++ ) far.push( far[ i - 1 ] + Math.hypot( points[ i ][ 0 ] - points[ i - 1 ][ 0 ], points[ i ][ 1 ] - points[ i - 1 ][ 1 ], points[ i ][ 2 ] - points[ i - 1 ][ 2 ] ) );
	const n = Math.max( 4, Math.round( far[ far.length - 1 ] / step ) ), out: Vec[] = [];
	for ( let k = 0, i = 0; k <= n; k ++ ) {

		const s = k / n * far[ far.length - 1 ];
		while ( i < points.length - 2 && far[ i + 1 ] < s ) i ++;
		// (a smooth way through the points on both sides)
		const at = ( j: number ) => points[ Math.max( 0, Math.min( points.length - 1, j ) ) ], [ a, b, c, d ] = [ at( i - 1 ), at( i ), at( i + 1 ), at( i + 2 ) ], t = Math.max( 0, Math.min( 1, ( s - far[ i ] ) / ( far[ i + 1 ] - far[ i ] || 1 ) ) );
		const w = ( j: number ) => 0.5 * ( 2 * b[ j ] + ( c[ j ] - a[ j ] ) * t + ( 2 * a[ j ] - 5 * b[ j ] + 4 * c[ j ] - d[ j ] ) * t * t + ( 3 * b[ j ] - a[ j ] - 3 * c[ j ] + d[ j ] ) * t * t * t );
		out.push( [ w( 0 ), w( 1 ), w( 2 ) ] );

	}
	return out;

}

/** Lays a rope along a line. */
export function layRope( mesh: GrownMesh, rope: LaidRope, points: readonly Vec[], seed: number ): void {

	if ( rope.whole ) { layWhole( mesh, rope, rope.whole, points, seed ); return; }
	const rng = mulberry32( seed ), own = rng() * 200, D = rope.thick, line = axisThrough( evenly( points, rope.fine ), [ 0.31, 0.9, 0.3 ] ), n = line.steps, stride = line.length / n;
	// (three strands of 0.26 of it lie a little into one another, as pressed ones do)
	const thick = rope.strands === 3 ? 0.262 : rope.strands === 2 ? 0.29 : 0.21, centre = 0.5 - thick, sides = rope.yarns * rope.columns, out = mesh.surface( rope.yarn ), m = sides + 1;
	const turnsAt = new Float64Array( n + 1 ), start = rng() * ROUND;
	for ( let i = 1; i <= n; i ++ ) {

		const s = i * stride, slack = 1 + 0.5 * rope.uneven * noise3( s / D * 0.12, own, 1.1 ), open = 1 - 0.75 * parted( rope, s, line.length );
		turnsAt[ i ] = turnsAt[ i - 1 ] + ROUND * stride / ( rope.pitch * D ) * slack * open;

	}
	for ( let k = 0; k < rope.strands; k ++ ) {

		const o = own + k * 17.3, tone: Tone = [ Math.max( 0, Math.min( 1, rope.age + 0.1 * rope.motley * gauss( rng ) ) ), vary( rng, 0.12 * rope.motley ), 0.3 * rope.motley * gauss( rng ), rng() ], phase = start + k / rope.strands * ROUND;
		const middle: Vec[] = [], swell: number[] = [];
		for ( let i = 0; i <= n; i ++ ) {

			const s = i * stride, open = parted( rope, s, line.length ), a = phase + turnsAt[ i ] + 0.1 * rope.uneven * noise3( s / D * 0.5, o, 2.2 ), d = centre * D * ( 1 + 0.16 * rope.uneven * noise3( s / D * 0.35, o, 3.3 ) + 2.2 * open ** 1.5 ), side = cross( line.t[ i ], line.n[ i ] );
			middle.push( along( along( line.p[ i ], line.n[ i ], d * Math.cos( a ) + open * D * 0.8 * noise3( s / D * 0.4, o, 5 ) ), side, d * Math.sin( a ) + open * D * 0.8 * noise3( s / D * 0.4, o, 8 ) ) );
			swell.push( thick * D * ( 1 + 0.13 * rope.uneven * noise3( s / D * 0.6, o, 4.4 ) + 0.07 * rope.uneven * noise3( s / D * 2.3, o, 5.5 ) ) * ( 1 - 0.45 * open ) * ( rope.frayed > 0 ? 1 : Math.sqrt( smoothstep( - 0.05, 0.6, Math.min( s, line.length - s ) / D ) ) ) );

		}
		// (no two yarns are as thick as one another: where each begins round the strand, and how high it stands)
		const edges = [ 0 ];
		for ( let y = 0; y < rope.yarns; y ++ ) edges.push( edges[ y ] + vary( rng, 0.42 * rope.uneven ) );
		const strand = axisThrough( middle, line.n[ 0 ] ), grid: Vec[] = [], shade: number[] = [], twist = - Math.tan( rope.lay ) / ( thick * D ), all = edges[ rope.yarns ], high = edges.map( ( e, y ) => ( edges[ y + 1 ] - e ) / all * Math.PI );
		for ( let i = 0, far = 0; i <= n; i ++ ) {

			if ( i > 0 ) far += Math.hypot( middle[ i ][ 0 ] - middle[ i - 1 ][ 0 ], middle[ i ][ 1 ] - middle[ i - 1 ][ 1 ], middle[ i ][ 2 ] - middle[ i - 1 ][ 2 ] );
			const t = strand.t[ i ], away: Vec = [ middle[ i ][ 0 ] - line.p[ i ][ 0 ], middle[ i ][ 1 ] - line.p[ i ][ 1 ], middle[ i ][ 2 ] - line.p[ i ][ 2 ] ], face = squareTo( away, t ), side = cross( t, face );
			for ( let j = 0; j <= sides; j ++ ) {

				const q = ( j % sides ) / rope.columns, yarn = Math.floor( q ), x = ( q - yarn ) * 2 - 1, a = mix( edges[ yarn ], edges[ yarn + 1 ], q - yarn ) / all * ROUND + twist * far;
				// (a yarn is round; one here and there runs slack and stands up over the rest for a stretch)
				const slack = noise3( far / D * 0.55, yarn * 3.7 + o, 6.6 ), lift = 0.05 * slack + 0.34 * Math.max( 0, slack - 0.42 ), r = swell[ i ] * ( 0.95 - high[ yarn ] * 0.6 + lift + 1.1 * high[ yarn ] * Math.sqrt( 1 - 0.97 * x * x ) );
				grid.push( along( along( middle[ i ], face, r * Math.cos( a ) ), side, r * Math.sin( a ) ) );
				shade.push( 0.3 * Math.abs( x ) ** 5 + 0.22 * noise3( far / D * 0.35, yarn * 5.1 + o, 9.9 ), 0.4 * noise3( far / D * 0.2, yarn * 2.3 + o, 12.1 ) );

			}

		}
		const normals = gridNormals( grid, n, sides, true ), first = out.count, tile = ROUND * thick * D, spin = Math.tan( rope.spun );
		for ( let i = 0; i < grid.length; i ++ ) {

			const s = Math.floor( i / m ) * stride;
			out.vertex( grid[ i ], normals[ i ], ( i % m ) / sides + spin * s / tile, s / tile + o, [ Math.max( 0, Math.min( 1, tone[ 0 ] + shade[ 2 * i ] ) ), tone[ 1 ], tone[ 2 ] + rope.motley * shade[ 2 * i + 1 ], tone[ 3 ] ], s, 0, tone[ 3 ] );

		}
		out.grid( first, n, sides );
		// (one that was sealed has run together at its ends)
		if ( rope.frayed > 0 ) for ( const e of [ 0, 1 ] as const ) brush( mesh, rope, strand, swell, e, tone, rng );

	}
	addFuzz( mesh.surface( rope.fibre ), rope, line, rng );

}

/** A rope as one tube: round its section a lobe for each strand, and the lobes go round it as the strands do. Where its rows lie too far apart to follow them it is plainly round. */
function layWhole( mesh: GrownMesh, rope: LaidRope, columns: number, points: readonly Vec[], seed: number ): void {

	const { yarn, thick, strands, pitch, uneven, age, motley, fine } = rope;
	const rng = mulberry32( seed ), own = rng() * 200, line = axisThrough( evenly( points, fine ), [ 0.31, 0.9, 0.3 ] ), n = line.steps, stride = line.length / n, once = pitch * thick;
	const parts = 1 - smoothstep( 0.16, 0.3, stride / once ), sides = parts > 0 ? strands * columns : Math.max( 5, strands * 2 ), out = mesh.surface( yarn ), m = sides + 1, first = out.count, r = strands === 2 ? 0.27 : 0.262, c = 0.5 - r, tile = ROUND * r * thick;
	const tones = Array.from( { length: strands }, (): Tone => [ Math.max( 0, Math.min( 1, age + 0.1 * motley * gauss( rng ) ) ), vary( rng, 0.12 * motley ), 0.3 * motley * gauss( rng ), rng() ] ), grid: Vec[] = [], dark: number[] = [];
	for ( let i = 0, turn = rng() * ROUND; i <= n; i ++ ) {

		const s = i * stride, side = cross( line.t[ i ], line.n[ i ] ), swell = thick * ( 1 + 0.09 * uneven * noise3( s / thick * 0.4, own, 4.4 ) ) * ( Math.min( i, n - i ) ? 1 : 0.55 );
		turn += parts > 0 ? ROUND * stride / once * ( 1 + 0.5 * uneven * noise3( s / thick * 0.12, own, 1.1 ) ) : 0;
		for ( let j = 0; j <= sides; j ++ ) {

			// (from the middle of the nearest strand, and how far out its skin lies there)
			const a = ( j % sides ) / sides * ROUND, off = Math.abs( a / ROUND * strands - Math.round( a / ROUND * strands ) ) / strands * ROUND, lobe = c * Math.cos( off ) + Math.sqrt( Math.max( 0, r * r - ( c * Math.sin( off ) ) ** 2 ) ), q = swell * mix( 0.47, lobe, parts ), b = a + turn;
			grid.push( along( along( line.p[ i ], line.n[ i ], q * Math.cos( b ) ), side, q * Math.sin( b ) ) );
			dark.push( 0.5 * parts * ( off / Math.PI * strands ) ** 3 );

		}

	}
	const normals = gridNormals( grid, n, sides, true );
	for ( let i = 0; i < grid.length; i ++ ) {

		const s = Math.floor( i / m ) * stride, j = i % m, tone = tones[ Math.round( ( j % sides ) / sides * strands ) % strands ], worn = 0.2 * noise3( s / thick * 0.35, own + j * 0.4, 9.9 );
		out.vertex( grid[ i ], normals[ i ], ...sheet( rope, j / sides * strands, s / tile + own ), dye( rope, [ Math.max( 0, Math.min( 1, tone[ 0 ] + dark[ i ] + worn ) ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ] ), s, 0, tone[ 3 ] );

	}
	out.grid( first, n, sides );
	for ( const e of [ 0, 1 ] as const ) {

		const i = e * n, t = line.t[ i ], back: Vec = e ? t : [ - t[ 0 ], - t[ 1 ], - t[ 2 ] ], q = out.count, tone = dye( rope, [ Math.min( 1, age + 0.2 ), 1, 0, 0.5 ] );
		out.vertex( line.p[ i ], back, ...sheet( rope, 0.5, own ), tone, 0, 0, 0.5 );
		for ( let j = 0; j <= sides; j ++ ) out.vertex( grid[ i * m + j ], back, ...sheet( rope, 0.5 + 0.2 * Math.cos( j ), own + 0.2 * Math.sin( j ) ), tone, 0, 0, 0.5 );
		for ( let j = 0; j < sides; j ++ ) if ( e ) out.index.push( q, q + 1 + j, q + 2 + j ); else out.index.push( q, q + 2 + j, q + 1 + j );

	}

}

/** How far the rope has come apart at a place along it, 0 to 1. */
const parted = ( rope: LaidRope, s: number, length: number ) => rope.frayed > 0 ? 1 - smoothstep( 0, rope.frayed, Math.min( s, length - s ) ) : 0;

/** A single fibre: a thread of three sides from `at` along `way`, bending toward `up` and out again. */
export function addFibre( out: SurfaceMesh, at: Readonly<Vec>, way: Readonly<Vec>, up: Readonly<Vec>, length: number, radius: number, lift: number, tone: Readonly<Tone>, rng: Rng, rows = 5 ): void {

	const first = out.count, side = cross( way, up ), curl = gauss( rng ) * 0.6, wave = gauss( rng ) * 0.35, p: Vec[] = [];
	let n: Vec = [ up[ 0 ], up[ 1 ], up[ 2 ] ];
	for ( let k = 0; k <= rows; k ++ ) {

		const u = k / rows;
		p.push( along( along( along( at, way, length * u * ( 1 - 0.25 * lift * u ) ), up, length * ( lift * u * u + wave * 0.25 * Math.sin( 5 * u ) * u ) ), side, length * curl * u * u ) );

	}
	for ( let k = 0; k <= rows; k ++ ) {

		const a = p[ Math.max( 0, k - 1 ) ], b = p[ Math.min( rows, k + 1 ) ], t = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), r = radius * ( 1 - 0.6 * k / rows );
		// (carried on from the one before, or it would turn over where the hair comes to stand upright)
		n = squareTo( n, t );
		const s = cross( t, n );
		for ( let j = 0; j <= 3; j ++ ) {

			const q = ( j % 3 ) / 3 * ROUND, d = along( [ n[ 0 ] * Math.cos( q ), n[ 1 ] * Math.cos( q ), n[ 2 ] * Math.cos( q ) ], s, Math.sin( q ) );
			out.vertex( along( p[ k ], d, r ), d, j / 3, k / rows, tone as Tone, 0, k / rows, tone[ 3 ] );

		}

	}
	out.grid( first, rows, 3 );

}

function brush( mesh: GrownMesh, rope: LaidRope, strand: Axis, swell: readonly number[], e: 0 | 1, tone: Readonly<Tone>, rng: Rng ): void {

	const i = e ? strand.steps : 0, t = strand.t[ i ], way: Vec = e ? t : [ - t[ 0 ], - t[ 1 ], - t[ 2 ] ], n = strand.n[ i ], side = cross( t, n ), out = mesh.surface( rope.fibre ), count = Math.round( 26 * rope.yarns );
	for ( let k = 0; k < count; k ++ ) {

		const r = swell[ i ] * Math.sqrt( rng() ) * 0.95, a = rng() * ROUND, d = along( [ n[ 0 ] * Math.cos( a ), n[ 1 ] * Math.cos( a ), n[ 2 ] * Math.cos( a ) ], side, Math.sin( a ) ), foot = along( along( strand.p[ i ], d, r ), way, - 0.4 * rope.thick * rng() );
		addFibre( out, foot, unit( along( way, d, 0.25 * r / swell[ i ] + 0.12 * gauss( rng ) ) ), d, rope.thick * mix( 0.5, 2.1, rng() ), 0.5 * rope.fuzz.thick * mix( 0.8, 1.8, rng() ), 0.18 * rng(), [ Math.max( 0, tone[ 0 ] + 0.1 * gauss( rng ) ), vary( rng, 0.2 ), tone[ 2 ], rng() ], rng );

	}

}

/** The fibres that stand off it: most lie along the yarn they came out of, some in tufts where a yarn broke, a few stand right out. */
function addFuzz( out: SurfaceMesh, rope: LaidRope, line: Axis, rng: Rng ): void {

	const { per, length, thick } = rope.fuzz, count = Math.round( line.length * per );
	let u = 0, a = 0, tuft = 0;
	for ( let k = 0; k < count; k ++ ) {

		if ( tuft -- <= 0 ) {

			tuft = rng() < 0.12 ? 3 + Math.floor( rng() * 9 ) : 0;
			u = rng();
			a = rng() * ROUND;

		} else {

			u = Math.max( 0, Math.min( 1, u + 0.0006 * gauss( rng ) / line.length ) );
			a += 0.12 * gauss( rng );

		}
		const { p, t, n } = axisAt( line, u ), side = cross( t, n ), up = along( [ n[ 0 ] * Math.cos( a ), n[ 1 ] * Math.cos( a ), n[ 2 ] * Math.cos( a ) ], side, Math.sin( a ) ), round = cross( t, up ), back = rng() < 0.5 ? - 1 : 1;
		const lean = 0.25 + 0.4 * gauss( rng ), way = unit( [ back * ( t[ 0 ] + round[ 0 ] * lean ), back * ( t[ 1 ] + round[ 1 ] * lean ), back * ( t[ 2 ] + round[ 2 ] * lean ) ] ), wild = rng() < 0.3;
		addFibre( out, along( p, up, rope.thick * ( 0.44 + 0.05 * rng() ) ), way, up, mix( length[ 0 ], length[ 1 ], rng() ** 2 ), 0.5 * thick * mix( 0.7, 1.7, rng() ** 1.5 ), wild ? 0.35 + 0.75 * rng() : 0.04 + 0.22 * rng(), [ Math.max( 0, Math.min( 1, rope.age - 0.08 + 0.18 * gauss( rng ) ) ), vary( rng, 0.25 ), 0.3 * gauss( rng ), rng() ], rng );

	}

}
