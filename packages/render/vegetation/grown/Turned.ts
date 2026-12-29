// A body turned round a line: a fungus's cap with its gills, a cup, a pitcher, a ball, a bud, a
// berry or a seaweed's bladder.
//
// Half a section through it is carried round its line. The section starts at the foot, runs out
// over the outside, and may turn over a rim and come back inside, so a cap and a cup have two faces
// and a thickness. What is not the same all round is laid over that: furrows, lobes, a waved rim and
// lumps, and what age brings, folds, stains and a torn rim (Skin.ts). Layers may lie wrapped round
// it, a bud's scales and a shoot's sheaths, and other parts may stand on its skin: a bulb's
// tentacles, a cup's stamens, a ball's flowers.
import { type Rng, noise3, smoothstep } from '../../util/noise.ts';
import { type Bend, type Vec, GOLDEN, along, axisAt, cross, gauss, growAxis, mix, squareTo, unit, vary } from './Axis.ts';
import { type Bearing, type Blade, type Outline, addBlade, outline } from './Blade.ts';
import { type GrownMesh, type Tone, gridNormals } from './GrownMesh.ts';
import { type Part, addMember } from './Shoot.ts';
import { type Folds, type Spots, type Torn, folded, spotted, tear } from './Skin.ts';

/** Furrows that run out from the line: a cap's gills, a gourd's ribs. */
export interface Furrows {
	/** round it */
	count: number;
	/** a share of the radius at the widest */
	depth: number;
	/** between which of the section's points */
	from: number;
	to: number;
	/** 0 round swells with creases between them, 1 thin blades with wide gaps */
	thin?: number;
}

/** What stands on a body's skin, as many on one patch of it as on the next. */
export interface Borne {
	member: Part;
	count: number;
	/** between which of the section's points */
	from: number;
	to: number;
	/** how far it leans from the skin's upright toward the section's end, radians, at the first point and at the last */
	angle: readonly [ number, number ];
	/** the side of the body they keep to, as an angle from its face, and how strictly, 0 to 1 */
	side?: { toward: number; hold: number };
	size?: readonly [ number, number ];
	age?: readonly [ number, number ];
	vary?: number;
}

/** Leaves that lie wrapped round a body, close on its skin and each over the one before it: a bud's scales, a shoot's sheaths, a husk. Each comes out at the body's foot and ends in a tip on it. */
export interface Sheaths {
	surface: string;
	count: number;
	/** the section's points at which the tips of the innermost and the outermost lie */
	tip: readonly [ number, number ];
	/** how far one reaches round the body at its widest, to one side, radians: past half way round, its margins lie over each other */
	wide: number;
	outline: Outline;
	/** from one to the next round it, radians (a half turn) */
	turn?: number;
	/** how far its tip runs to one side, radians: the margin climbs askew */
	skew?: number;
	/** how thick one is, and how far its tip stands off, metres */
	thick: number;
	off?: number;
	rows: number;
	columns: number;
	/** how much older than the skin under it the innermost and the outermost are, and than its middle its tip and its margin; `keen` as a blade's */
	age?: readonly [ number, number ];
	ages?: { tip?: number; edge?: number; keen?: number };
	tiles?: number;
	/** the small leaf that one ends in, a bamboo's, and how far that leans out, radians */
	leaf?: { member: Blade; lean: number };
	vary?: number;
}

export interface Turned {
	kind: 'turned';
	surface: string;
	/** the surface from the section's point `rim` on, where that is its inside */
	inside?: string;
	rim?: number;
	/** its line, and its radius at the widest, metres */
	length: number;
	radius: number;
	/** half the section: how far along the line and how far out from it, as shares of the two; a point given twice is a corner */
	section: readonly ( readonly [ number, number ] )[];
	/** rows from one of the section's points to the next, and how many it has round it */
	rows: number;
	sides: number;
	bend?: Bend;
	furrows?: Furrows[];
	/** it is thin and lies flat, as a leaf that grows round its stalk: furrows and lumps bend it as a whole, along its line, and it is as thick as ever */
	flat?: boolean;
	/** it grows to one side of its line, toward its face, as a bracket does from its stem: every ring of its growth is a kidney, cut in by `notch` where the line stands (0 a round, 0.5 the deepest), and comes as near to the line there as `hold` says, 0 to 1 */
	aside?: { notch: number; hold: number };
	/** its outline seen from the end, toward the rim: how many lobes, and how deep the cuts between them go, as a share of the radius */
	lobes?: { count: number; depth: number };
	/** the rim's rise and fall: how many round it, and their height as a share of the radius */
	wave?: { count: number; height: number };
	/** swellings all over it: how many across its radius, and how far they stand out, as a share of it */
	lumps?: { across: number; height: number };
	folds?: Folds[];
	spots?: Spots;
	/** the rim, the section's point `rim`, is torn. Its rows then stand evenly along the section, as many in all */
	torn?: Torn;
	/** how much older it is at the section's end than at its foot, and at its widest than on its line */
	ages?: { end?: number; rim?: number };
	/** how often the surface's sheet runs round it and along its section */
	tiles?: readonly [ number, number ];
	sheaths?: Sheaths;
	bears?: Borne[];
	vary?: number;
}

/** how far in from a torn edge the wall thins, as a share of the radius at the widest */
const EDGE = 0.045;

/** The section's point at `s`, from 0 to its count less one: a smooth line through all of them. */
export function sectionAt( section: Turned[ 'section' ], s: number ): [ number, number ] {

	const last = section.length - 1, i = Math.min( Math.floor( s ), last - 1 ), f = s - i;
	const [ a, b, c, d ] = [ Math.max( i - 1, 0 ), i, i + 1, Math.min( i + 2, last ) ].map( ( k ) => section[ k ] );
	const through = ( k: 0 | 1 ) => b[ k ] + 0.5 * f * ( c[ k ] - a[ k ] + f * ( 2 * a[ k ] - 5 * b[ k ] + 4 * c[ k ] - d[ k ] + f * ( 3 * ( b[ k ] - c[ k ] ) + d[ k ] - a[ k ] ) ) );
	return [ through( 0 ), Math.max( 0, through( 1 ) ) ];

}

export function addTurned( mesh: GrownMesh, body: Turned, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, bearing: Bearing, rng: Rng ): void {

	const v = body.vary ?? 0.15, size = bearing.size * vary( rng, v * 0.5 ), radius = body.radius * bearing.broad * vary( rng, v * 0.5 ), length = body.length * size, b = body.bend ?? {};
	if ( length < 1e-5 || radius < 1e-5 ) return;
	const axis = growAxis( foot, toward, face, length, 16, { ...b, arc: ( b.arc ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.4, weight: ( b.weight ?? 0 ) * vary( rng, v ) }, rng, mesh.floor( length, 0.9 * radius, bearing.phase ) );
	const tone: Tone = [ bearing.age, bearing.lightness * vary( rng, 0.35 * v ), bearing.warmth + gauss( rng ) * v * 0.5, rng() ], own = tone[ 3 ] * 90;
	const { section, sides, wave, lobes, lumps } = body, spans = section.length - 1, rows = spans * body.rows, columns = sides, phase = [ rng() * 6.283, rng() * 6.283, rng() * 6.283 ];
	const [ round, long ] = body.tiles ?? [ 1, 1 ], points: Vec[] = [], out: number[] = [], seed = Math.floor( tone[ 3 ] * 1e6 );
	const folds = ( body.folds ?? [] ).map( ( f, k ) => ( { ...f, stands: folded( f, radius, seed + 101 * k ) } ) );
	/** how much older the last point asked for is, for lying down between its folds */
	let low = 0;
	/** the skin at a place of the section: its share of the widest radius, and its point at an angle (`flat`: how much of its folds is gone there, 0 to 1) */
	const skin = ( s: number ): { wide: number; point: ( a: number, flat?: number ) => Vec } => {

		const [ on, wide ] = sectionAt( section, s ), before = sectionAt( section, Math.max( 0, s - 0.02 ) ), after = sectionAt( section, Math.min( spans, s + 0.02 ) );
		// (outward in the section's own plane, for what is laid over it)
		const da = ( after[ 0 ] - before[ 0 ] ) * length, dr = ( after[ 1 ] - before[ 1 ] ) * radius, l = Math.hypot( da, dr ) || 1, up = - dr / l, off = da / l;
		const at = axisAt( axis, on ), side = cross( at.t, at.n ), past = on < 0 ? on * length : on > 1 ? ( on - 1 ) * length : 0;
		return { wide, point: ( a, flat = 0 ) => {

			const ca = Math.cos( a ), sa = Math.sin( a );
			let r = wide * radius, h = past, over = 0;
			if ( lobes ) r *= 1 - lobes.depth * wide * wide * ( 0.5 - 0.5 * Math.cos( lobes.count * a + phase[ 0 ] ) );
			if ( wave ) h += wave.height * radius * wide * wide * ( Math.sin( wave.count * a + phase[ 1 ] ) + 0.5 * Math.sin( ( wave.count * 2 + 1 ) * a + phase[ 2 ] ) );
			// (the inner side of a wall goes the way its outer side does: the wall bends, and is as thick as ever)
			let pleat = 0;
			if ( lumps && body.flat ) pleat += lumps.height * radius * noise3( ( wide * ca + own ) * lumps.across, 0, ( wide * sa ) * lumps.across );
			else if ( lumps ) over += ( off < 0 ? Math.max( - 1, 1 + 4 * off ) : 1 ) * lumps.height * radius * noise3( ( wide * ca + own ) * lumps.across, on * length / radius * lumps.across, ( wide * sa ) * lumps.across );
			for ( const f of body.furrows ?? [] ) {

				if ( s < f.from || s > f.to ) continue;
				// (a furrow opens and closes at its ends)
				const e = Math.min( 1, ( s - f.from ) * 4, ( f.to - s ) * 4 ), q = Math.abs( Math.cos( f.count * a / 2 ) ), thin = f.thin ?? 0;
				const deep = f.depth * radius * e * mix( q ** 4, 1 - Math.max( 0, 1 - ( 1 - q ) * ( 2 + 6 * thin ) ), thin );
				if ( body.flat ) pleat -= deep;
				else over -= deep;

			}
			low = 0;
			for ( const f of folds ) {

				if ( s <= f.from || s >= f.to ) continue;
				const e = ( 1 - flat ) * smoothstep( f.from, f.from + 1.2, s ) * smoothstep( f.to, f.to - 1.8, s ), up = f.stands( a, wide * radius, on * length );
				over += f.height * radius * e * up;
				low += ( f.between ?? 0 ) * e * Math.max( 0, 1 - up );

			}
			r = Math.max( 0, r + over * off );
			h += pleat;
			if ( body.aside ) {

				// (z + k z² of a circle is a kidney; each is moved until its notch lies at the line)
				const { notch, hold } = body.aside, k = notch * r * r / radius;
				return along( along( along( at.p, at.n, r * ca + k * Math.cos( 2 * a ) + hold * ( r - k ) ), side, r * sa + k * Math.sin( 2 * a ) ), at.t, h + over * up );

			}
			return along( along( along( at.p, at.n, r * ca ), side, r * sa ), at.t, h + over * up );

		} };

	};
	const m = columns + 1, angle = ( j: number ) => ( j % columns ) / columns * 2 * Math.PI, turns = body.rim ?? spans;
	const old = folds.length > 0 || body.spots || body.torn ? new Float32Array( ( rows + 1 ) * m ) : undefined;
	/** the outside and the inside of a torn one: the section's place at a distance from the rim, metres, and how far each reaches */
	const faces = body.torn ? [ - 1, 1 ].map( ( way ) => {

		const last = way < 0 ? turns : spans - turns, far = [ 0 ], n = Math.ceil( last * 60 );
		for ( let k = 1, q = sectionAt( section, turns ); k <= n; k ++ ) {

			const p = sectionAt( section, turns + way * k / n * last );
			far.push( far[ k - 1 ] + Math.hypot( ( p[ 0 ] - q[ 0 ] ) * length, ( p[ 1 ] - q[ 1 ] ) * radius ) );
			q = p;

		}
		return { whole: far[ n ], place: ( e: number ) => {

			let a = 0, b = n;
			while ( b - a > 1 ) {

				const half = ( a + b ) >> 1;
				if ( far[ half ] <= e ) a = half;
				else b = half;

			}
			return turns + way * ( a + Math.min( 1, ( e - far[ a ] ) / ( far[ b ] - far[ a ] || 1 ) ) ) / n * last;

		} };

	} ) : [];
	// (a torn one's rows stand evenly along the section, and one of them on the rim)
	const [ outer, inner ] = faces, rim = outer ? Math.round( rows * outer.whole / ( outer.whole + inner.whole ) ) : body.inside && body.rim ? Math.round( body.rim * body.rows ) : rows;
	const torn = body.torn && tear( body.torn, radius, seed + 7 ), reach = torn ? Math.max( 0.3 * radius, 2.5 * torn.deepest ) : 0, cuts = torn ? Array.from( { length: columns }, ( _, j ) => torn.cut( angle( j ) ) ) : [], tip = axisAt( axis, 1 ).t;
	for ( let i = 0; i <= rows; i ++ ) {

		const face = i <= rim ? outer : inner, e = face ? face.whole * ( i <= rim ? 1 - i / rim : ( i - rim ) / ( rows - rim ) ) : Infinity, { wide, point } = skin( face ? face.place( e ) : i / body.rows );
		out.push( wide );
		for ( let j = 0; j <= columns; j ++ ) {

			const a = angle( j );
			if ( ! torn || e >= reach ) points.push( point( a ) );
			else {

				// (both faces draw back from a tear, less and less to `reach` in from it; toward the edge the folds die away and the wall thins, and the edge runs in its middle)
				const c = cuts[ j % columns ], from = c + e * ( reach - c ) / reach, near = Math.min( 1, e / ( EDGE * radius ) ), flat = 1 - smoothstep( 0, 1, near ), p = skin( face.place( from ) ).point( a, flat ), behind = low;
				if ( near < 1 ) skin( ( i <= rim ? inner : outer ).place( from ) ).point( a, flat ).forEach( ( v, k ) => { p[ k ] = mix( p[ k ], v, 0.5 - 0.5 * Math.sqrt( near ) ); } );
				low = behind;
				points.push( along( p, tip, torn.lip( a, from ) ) );

			}
			if ( old ) old[ i * m + j ] = low + ( torn && e < reach ? ( body.torn!.age ?? 0 ) * Math.exp( - e / ( 0.018 * radius ) ) : 0 );

		}

	}
	if ( body.spots ) {

		const both = [ 0, 1 ].map( ( k ) => spotted( body.spots!, radius, seed + 41 * k + 13 ) );
		for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= columns; j ++ ) old![ i * m + j ] += smoothstep( 0.14, 0.3, out[ i ] ) * both[ i <= rim ? 0 : 1 ]( out[ i ] * radius * Math.cos( angle( j ) ), out[ i ] * radius * Math.sin( angle( j ) ) );

	}
	const normals = gridNormals( points, rows, columns, true );
	const lay = ( surface: string, first: number, last: number ) => {

		const to = mesh.surface( surface ), start = to.count;
		for ( let i = first; i <= last; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

			const k = i * m + j, u = i / rows;
			to.vertex( points[ k ], normals[ k ], j / columns * round, u * long, [ Math.max( 0, Math.min( 1, tone[ 0 ] + ( body.ages?.end ?? 0 ) * u + ( body.ages?.rim ?? 0 ) * out[ i ] ** 3 + ( old ? old[ k ] : 0 ) ) ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ], bearing.reach, 0.3 * out[ i ], bearing.phase );

		}
		to.grid( start, last - first, columns );

	};
	lay( body.surface, 0, rim );
	if ( rim < rows ) lay( body.inside!, rim, rows );

	/** the way up and the way out of the skin at a place of the section and an angle */
	const stands = ( s: number, a: number, here: { point: ( a: number ) => Vec } ): { on: Vec; away: Vec } => {

		const on = unit( along( skin( Math.min( spans, s + 0.05 ) ).point( a ), skin( Math.max( 0, s - 0.05 ) ).point( a ), - 1 ) );
		return { on, away: cross( squareTo( along( here.point( a + 0.05 ), here.point( a - 0.05 ), - 1 ), on ), on ) };

	};
	if ( body.sheaths ) {

		const { sheaths } = body, v = sheaths.vary ?? 0.2, spin = rng() * 6.283, tiles = sheaths.tiles ?? 1, to = mesh.surface( sheaths.surface );
		for ( let k = 0; k < sheaths.count; k ++ ) {

			// (the inmost first: each is wrapped round those before it and ends lower)
			const q = sheaths.count > 1 ? k / ( sheaths.count - 1 ) : 0, tip = Math.min( spans, mix( sheaths.tip[ 0 ], sheaths.tip[ 1 ], q ) * vary( rng, v * 0.3 ) ), wide = sheaths.wide * vary( rng, v * 0.4 );
			const toward = spin + k * ( sheaths.turn ?? Math.PI ) + gauss( rng ) * v, skew = ( sheaths.skew ?? 0 ) * ( rng() < 0.5 ? - 1 : 1 ) * vary( rng, v ), tile = Math.floor( rng() * tiles ), one = rng(), age = tone[ 0 ] + mix( sheaths.age?.[ 0 ] ?? 0, sheaths.age?.[ 1 ] ?? 0, q ), aged = ( body.ages?.end ?? 0 ) * tip / spans, { tip: agedTip = 0, edge: agedEdge = 0, keen = 6 } = sheaths.ages ?? {};
			const laid: Vec[] = [], start = to.count, m = sheaths.columns + 1, row: { t: number; h: number }[] = [];
			for ( let i = 0; i <= sheaths.rows; i ++ ) {

				const t = i / sheaths.rows, s = t * tip, h = outline( sheaths.outline, t ), here = skin( s );
				row.push( { t, h } );
				for ( let j = 0; j <= sheaths.columns; j ++ ) {

					// (its margin and its tip come down on the one under it)
					const c = j / sheaths.columns * 2 - 1, a = toward + skew * t * t + wide * h * c, close = 1 - 0.8 * Math.max( Math.abs( c ) ** 10, t ** 14 );
					laid.push( along( here.point( a ), stands( s, a, here ).away, sheaths.thick * size * ( k + close ) + ( sheaths.off ?? 0 ) * size * t ** 4 ) );

				}

			}
			const normals_ = gridNormals( laid, sheaths.rows, sheaths.columns );
			for ( let i = 0; i <= sheaths.rows; i ++ ) for ( let j = 0; j <= sheaths.columns; j ++ ) {

				const { t, h } = row[ i ], c = j / sheaths.columns * 2 - 1, at = i * m + j;
				to.vertex( laid[ at ], normals_[ at ], ( tile + 0.5 + 0.49 * c * h ) / tiles, t, [ Math.max( 0, Math.min( 1, age + aged * t + agedTip * t * t + agedEdge * Math.max( Math.abs( c ), t ) ** keen ) ), tone[ 1 ], tone[ 2 ], one ], bearing.reach, 0, bearing.phase );

			}
			to.grid( start, sheaths.rows, sheaths.columns );
			if ( sheaths.leaf ) {

				const end = sheaths.rows * m + sheaths.columns / 2, up = unit( along( laid[ end ], laid[ end - m ], - 1 ) ), lean = sheaths.leaf.lean * vary( rng, v ), off = squareTo( normals_[ end ], up );
				const dir = unit( along( [ up[ 0 ] * Math.cos( lean ), up[ 1 ] * Math.cos( lean ), up[ 2 ] * Math.cos( lean ) ], off, Math.sin( lean ) ) ), one = vary( rng, v ) * size;
				addBlade( mesh, sheaths.leaf.member, along( laid[ end ], up, - 0.06 * sheaths.leaf.member.length * one ), dir, squareTo( [ - off[ 0 ], - off[ 1 ], - off[ 2 ] ], dir ), { age: Math.min( 1, age + aged ), lightness: tone[ 1 ], warmth: tone[ 2 ], reach: bearing.reach, phase: bearing.phase, size: one, broad: one }, rng );

			}

		}

	}

	for ( const borne of body.bears ?? [] ) {

		// (the skin's area up to each of these steps along the section)
		const steps = 48, at = ( k: number ) => mix( borne.from, borne.to, k / steps ), area = [ 0 ], spin = rng() * 6.283, spread = borne.vary ?? 0.2;
		for ( let k = 1; k <= steps; k ++ ) {

			const [ a0, r0 ] = sectionAt( section, at( k - 1 ) ), [ a1, r1 ] = sectionAt( section, at( k ) );
			area.push( area[ k - 1 ] + ( r0 + r1 ) * Math.hypot( ( a1 - a0 ) * length, ( r1 - r0 ) * radius ) );

		}
		for ( let i = 0; i < borne.count; i ++ ) {

			const q = ( i + 0.5 + ( rng() - 0.5 ) * Math.min( 1, 2 * spread ) ) / borne.count, want = q * area[ steps ], k = Math.max( 1, area.findIndex( ( x ) => x >= want ) ), s = at( k - 1 + ( want - area[ k - 1 ] ) / ( area[ k ] - area[ k - 1 ] || 1 ) );
			const free = spin + i * GOLDEN + gauss( rng ) * spread * 0.6, a = borne.side ? borne.side.toward + ( ( free / ( 2 * Math.PI ) ) % 1 - 0.5 ) * 2 * Math.PI * ( 1 - borne.side.hold ) : free, here = skin( s ), p = here.point( a ), { on, away } = stands( s, a, here );
			const lean = mix( borne.angle[ 0 ], borne.angle[ 1 ], q ) + gauss( rng ) * spread * 0.5, m = mix( borne.size?.[ 0 ] ?? 1, borne.size?.[ 1 ] ?? 1, q ) * vary( rng, spread * 0.6 ) * bearing.size;
			const dir = unit( along( [ away[ 0 ] * Math.cos( lean ), away[ 1 ] * Math.cos( lean ), away[ 2 ] * Math.cos( lean ) ], on, Math.sin( lean ) ) );
			addMember( mesh, borne.member, along( p, away, - 0.02 * radius ), dir, squareTo( on, dir ), { age: Math.max( 0, Math.min( 1, borne.age ? mix( borne.age[ 0 ], borne.age[ 1 ], q ) + gauss( rng ) * spread * 0.12 : bearing.age ) ), lightness: bearing.lightness * vary( rng, 0.3 * spread ), warmth: bearing.warmth, reach: bearing.reach, phase: rng(), size: m, broad: m }, rng );

		}

	}

}
