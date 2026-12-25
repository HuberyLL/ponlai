// A body turned round a line: a fungus's cap with its gills, a cup, a pitcher, a ball, a bud, a
// berry or a seaweed's bladder.
//
// Half a section through it is carried round its line. The section starts at the foot, runs out
// over the outside, and may turn over a rim and come back inside, so a cap and a cup have two faces
// and a thickness. What is not the same all round is laid over that: furrows, lobes, a waved rim and
// lumps. Other parts may stand on its skin: a bulb's tentacles, a cup's stamens, a ball's flowers.
import { type Rng, noise3 } from '../../util/noise.ts';
import { type Bend, type Vec, GOLDEN, along, axisAt, cross, gauss, growAxis, mix, squareTo, unit, vary } from './Axis.ts';
import type { Bearing } from './Blade.ts';
import { type GrownMesh, type Tone, gridNormals } from './GrownMesh.ts';
import { type Part, addMember } from './Shoot.ts';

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
	/** its outline seen from the end, toward the rim: how many lobes, and how deep the cuts between them go, as a share of the radius */
	lobes?: { count: number; depth: number };
	/** the rim's rise and fall: how many round it, and their height as a share of the radius */
	wave?: { count: number; height: number };
	/** swellings all over it: how many across its radius, and how far they stand out, as a share of it */
	lumps?: { across: number; height: number };
	/** how much older it is at the section's end than at its foot, and at its widest than on its line */
	ages?: { end?: number; rim?: number };
	/** how often the surface's sheet runs round it and along its section */
	tiles?: readonly [ number, number ];
	bears?: Borne[];
	vary?: number;
}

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
	const axis = growAxis( foot, toward, face, length, 16, { ...b, arc: ( b.arc ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.4, weight: ( b.weight ?? 0 ) * vary( rng, v ) }, rng );
	const tone: Tone = [ bearing.age, bearing.lightness * vary( rng, 0.35 * v ), bearing.warmth + gauss( rng ) * v * 0.5, rng() ], own = tone[ 3 ] * 90;
	const { section, sides, wave, lobes, lumps } = body, spans = section.length - 1, rows = spans * body.rows, columns = sides, phase = [ rng() * 6.283, rng() * 6.283, rng() * 6.283 ];
	const [ round, long ] = body.tiles ?? [ 1, 1 ], points: Vec[] = [], out: number[] = [];
	/** the skin at a place of the section: its share of the widest radius, and its point at an angle */
	const skin = ( s: number ): { wide: number; point: ( a: number ) => Vec } => {

		const [ on, wide ] = sectionAt( section, s ), before = sectionAt( section, Math.max( 0, s - 0.02 ) ), after = sectionAt( section, Math.min( spans, s + 0.02 ) );
		// (outward in the section's own plane, for what is laid over it)
		const da = ( after[ 0 ] - before[ 0 ] ) * length, dr = ( after[ 1 ] - before[ 1 ] ) * radius, l = Math.hypot( da, dr ) || 1, up = - dr / l, off = da / l;
		const at = axisAt( axis, on ), side = cross( at.t, at.n ), past = on < 0 ? on * length : on > 1 ? ( on - 1 ) * length : 0;
		return { wide, point: ( a ) => {

			const ca = Math.cos( a ), sa = Math.sin( a );
			let r = wide * radius, h = past, over = 0;
			if ( lobes ) r *= 1 - lobes.depth * wide * wide * ( 0.5 - 0.5 * Math.cos( lobes.count * a + phase[ 0 ] ) );
			if ( wave ) h += wave.height * radius * wide * wide * ( Math.sin( wave.count * a + phase[ 1 ] ) + 0.5 * Math.sin( ( wave.count * 2 + 1 ) * a + phase[ 2 ] ) );
			if ( lumps ) over += lumps.height * radius * noise3( ( wide * ca + own ) * lumps.across, on * length / radius * lumps.across, ( wide * sa ) * lumps.across );
			for ( const f of body.furrows ?? [] ) {

				if ( s < f.from || s > f.to ) continue;
				// (a furrow opens and closes at its ends)
				const e = Math.min( 1, ( s - f.from ) * 4, ( f.to - s ) * 4 ), q = Math.abs( Math.cos( f.count * a / 2 ) ), thin = f.thin ?? 0;
				over -= f.depth * radius * e * mix( q ** 4, 1 - Math.max( 0, 1 - ( 1 - q ) * ( 2 + 6 * thin ) ), thin );

			}
			r = Math.max( 0, r + over * off );
			return along( along( along( at.p, at.n, r * ca ), side, r * sa ), at.t, h + over * up );

		} };

	};
	for ( let i = 0; i <= rows; i ++ ) {

		const { wide, point } = skin( i / body.rows );
		out.push( wide );
		for ( let j = 0; j <= columns; j ++ ) points.push( point( ( j % columns ) / columns * 2 * Math.PI ) );

	}
	const normals = gridNormals( points, rows, columns, true ), m = columns + 1, rim = body.inside && body.rim ? Math.round( body.rim * body.rows ) : rows;
	const lay = ( surface: string, first: number, last: number ) => {

		const to = mesh.surface( surface ), start = to.count;
		for ( let i = first; i <= last; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

			const k = i * m + j, u = i / rows;
			to.vertex( points[ k ], normals[ k ], j / columns * round, u * long, [ Math.max( 0, Math.min( 1, tone[ 0 ] + ( body.ages?.end ?? 0 ) * u + ( body.ages?.rim ?? 0 ) * out[ i ] ** 3 ) ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ], bearing.reach, 0.3 * out[ i ], bearing.phase );

		}
		to.grid( start, last - first, columns );

	};
	lay( body.surface, 0, rim );
	if ( rim < rows ) lay( body.inside!, rim, rows );

	for ( const borne of body.bears ?? [] ) {

		// (the skin's area up to each of these steps along the section)
		const steps = 48, at = ( k: number ) => mix( borne.from, borne.to, k / steps ), area = [ 0 ], spin = rng() * 6.283, spread = borne.vary ?? 0.2;
		for ( let k = 1; k <= steps; k ++ ) {

			const [ a0, r0 ] = sectionAt( section, at( k - 1 ) ), [ a1, r1 ] = sectionAt( section, at( k ) );
			area.push( area[ k - 1 ] + ( r0 + r1 ) * Math.hypot( ( a1 - a0 ) * length, ( r1 - r0 ) * radius ) );

		}
		for ( let i = 0; i < borne.count; i ++ ) {

			const q = ( i + 0.5 + ( rng() - 0.5 ) * Math.min( 1, 2 * spread ) ) / borne.count, want = q * area[ steps ], k = Math.max( 1, area.findIndex( ( x ) => x >= want ) ), s = at( k - 1 + ( want - area[ k - 1 ] ) / ( area[ k ] - area[ k - 1 ] || 1 ) );
			const free = spin + i * GOLDEN + gauss( rng ) * spread * 0.6, a = borne.side ? borne.side.toward + ( ( free / ( 2 * Math.PI ) ) % 1 - 0.5 ) * 2 * Math.PI * ( 1 - borne.side.hold ) : free, here = skin( s ), p = here.point( a ), on = unit( along( skin( Math.min( spans, s + 0.05 ) ).point( a ), skin( Math.max( 0, s - 0.05 ) ).point( a ), - 1 ) );
			const round_ = squareTo( along( here.point( a + 0.05 ), here.point( a - 0.05 ), - 1 ), on ), away = cross( round_, on ), lean = mix( borne.angle[ 0 ], borne.angle[ 1 ], q ) + gauss( rng ) * spread * 0.5, m = mix( borne.size?.[ 0 ] ?? 1, borne.size?.[ 1 ] ?? 1, q ) * vary( rng, spread * 0.6 ) * bearing.size;
			const dir = unit( along( [ away[ 0 ] * Math.cos( lean ), away[ 1 ] * Math.cos( lean ), away[ 2 ] * Math.cos( lean ) ], on, Math.sin( lean ) ) );
			addMember( mesh, borne.member, along( p, away, - 0.02 * radius ), dir, squareTo( on, dir ), { age: Math.max( 0, Math.min( 1, borne.age ? mix( borne.age[ 0 ], borne.age[ 1 ], q ) + gauss( rng ) * spread * 0.12 : bearing.age ) ), lightness: bearing.lightness * vary( rng, 0.3 * spread ), warmth: bearing.warmth, reach: bearing.reach, phase: rng(), size: m, broad: m }, rng );

		}

	}

}
