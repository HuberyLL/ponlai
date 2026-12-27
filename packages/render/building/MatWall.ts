// A wall of matting: a mat tied to thin upright poles, its head and its foot folded over and clamped
// under a lath, its two sides taken round the last poles.
//
// The mat is woven for its place, so it knows where it is held. Between the poles it stands out a
// little one way or the other, as something bent and dried on its frame does; under a lath it lies
// close. Where it is folded back on itself it is twice as thick and lets no light in.
//
// The wall is told where it begins and ends and how high it stands. Its poles are on the inner side,
// its laths on the outer, which is toward the left of the way from its beginning to its end.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, gauss, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { Structure } from '../making/Build.ts';
import { type Lashing, type Standing, between, crossingOf, evenLog, tieCrossing } from '../making/Lashing.ts';
import { type Grown, type Log, growLog } from '../making/Log.ts';
import { type Mat, weaveMat } from '../making/Mat.ts';

export interface MatWall {
	pole: Log;
	/** how far apart the poles stand, metres */
	poles: number;
	/** the laths that clamp the mat, and how far apart up the wall */
	lath: Log;
	laths: number;
	tie: Lashing;
	mat: Mat;
	/** how much of the mat is folded over at its edges, metres */
	fold: number;
	/** how far it stands out between two poles, metres */
	slack: number;
	variants: number;
}

export function matWall( s: Structure, wall: MatWall, from: Readonly<Vec>, to: Readonly<Vec>, high: number ): void {

	const { rng } = s, x = unit( [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ] ), wide = Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ), up = squareTo( [ 0, 1, 0 ], x ), n = cross( x, up ), flipped = ( d: Vec ): Vec => [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ];
	const at = ( u: number, h: number, d: number ): Vec => along( along( along( from, x, u ), up, h ), n, d ), R = wall.pole.radius[ 0 ], r = wall.lath.radius[ 0 ], bays = Math.max( 1, Math.round( wide / wall.poles ) ), bay = wide / bays, half = 0.5 * high;
	/** puts up one of the thin logs: its crooked way lies in the wall */
	const lay = ( part: string, log: Log, long: number, foot: Vec, way: Vec, step: number ): Standing => {

		const kind = s.kind( part, [ long ], 6, ( mesh, seed ) => growLog( mesh, { ...log, length: long }, seed ) );
		s.place( kind, foot, way, n, { step } );
		return { at: foot, way, up: n, length: long, grown: s.about<Grown>( kind ) };

	};
	const poles = Array.from( { length: bays + 1 }, ( _, i ) => lay( 'wall-pole', wall.pole, high + 0.12, at( i * bay + 0.006 * gauss( rng ), - 0.05, 0 ), unit( along( up, x, 0.004 * gauss( rng ) ) ), 0 ) );
	// where its laths run: near the folded edges, and evenly between them
	const rows = Math.max( 1, Math.round( high / wall.laths ) ), lies = Array.from( { length: rows + 1 }, ( _, k ) => k === 0 ? 0.55 * wall.fold : k === rows ? high - 0.55 * wall.fold : k * high / rows + 0.02 * gauss( rng ) );
	const thick = wall.mat.thick, plane = R + 0.003 + thick, over = 0.0028 + thick, round = R + 0.004, kind = s.kind( 'wall-mat', [ wide, high, ...lies ], wall.variants, ( mesh, seed ) => {

		const own = seed % 997, side = 0.5 * wide + 0.004;
		weaveMat( mesh, { ...wall.mat, width: wide + 2 * ( Math.PI * round + wall.fold ), height: high + 2 * wall.fold }, seed, ( u, z, y ) => {

			// (over the head and the foot toward the outside, close as a fold is)
			const past = Math.abs( z ) - half, edge = Math.sign( z );
			let h = z, d = y;
			if ( past > 0 ) {

				const turned = Math.min( Math.PI, past / over ), on = Math.max( 0, past - Math.PI * over ), lifts = 0.06 * on * ( 0.6 + noise3( u * 9, on * 30, own ) );
				h = edge * ( half + ( over - y ) * Math.sin( turned ) - on );
				d = over - ( over - y ) * Math.cos( turned ) + lifts;

			}
			// (round the last pole toward the inside)
			const beyond = Math.abs( u ) - side;
			if ( beyond <= 0 ) return [ u, d, h ];
			const wound = Math.min( Math.PI, beyond / round ), rest = Math.max( 0, beyond - Math.PI * round );
			return [ Math.sign( u ) * ( side + ( round + d ) * Math.sin( wound ) - rest ), - round + ( round + d ) * Math.cos( wound ), h ];

		}, ( u, z ) => {

			// (held where a lath crosses a pole, close under every lath, free between them)
			const across = Math.sin( Math.PI * ( ( u + 0.5 * wide ) / bay ) ) ** 2, near = Math.min( ...lies.map( ( h ) => Math.abs( z + half - h ) ) ), free = smoothstep( 0.012, 0.2, near ) * smoothstep( half, half - 0.05, Math.abs( z ) ) * smoothstep( 0.5 * wide + 0.01, 0.5 * wide - 0.05, Math.abs( u ) );
			return free * ( across * wall.slack * ( 0.25 + 1.7 * noise3( u * 1.9, z * 2.1, own ) ) + 0.4 * wall.slack * noise3( u * 5, z * 5, own + 5 ) );

		} );

	} );
	s.place( kind, at( 0.5 * wide, half, plane ), x, n, { step: 1 } );
	for ( let k = 0; k <= rows; k ++ ) {

		// (over the folded edge it lies one mat's thickness further out)
		const doubled = k === 0 || k === rows ? 2 * over : 0, out = plane + doubled + r + 0.002, flip = rng() < 0.5, lath = lay( 'wall-lath', wall.lath, wide + 0.1, at( flip ? wide + 0.05 : - 0.05, lies[ k ], out ), flip ? flipped( x ) : x, 2 );
		for ( const pole of poles ) {

			// (the mat between them keeps the two a little apart)
			const [ p, q ] = crossingOf( pole, lath ), gap = out - r - R, tie = s.kind( 'wall-tie', [ R, r, gap ], 8, ( mesh, seed ) => tieCrossing( mesh, wall.tie, [ evenLog( [ - 0.3, - R - gap / 2, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 0.6, R ), evenLog( [ 0, r + gap / 2, - 0.3 ], [ 0, 0, 1 ], [ 0, 1, 0 ], 0.6, r ) ], R + gap / 2, r + gap / 2, [ 0, 0, 1 ], seed ) );
			s.place( tie, between( p, q, ( R + gap / 2 ) / out ), rng() < 0.5 ? up : flipped( up ), n, { step: 2, size: vary( rng, 0.02 ) } );

		}

	}

}
