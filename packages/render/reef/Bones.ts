// Bones, as a body for a reef to grow over ( Rock.ts ): shafts that bend, blades, drums and knobs, and
// what is cut out of them.
//
// The pieces of one bone flow into one another; against the next bone it stands sharp. A piece knows
// how far a point lies from it, and where the point is in its own frame: a bone's grain, its cracks
// and its pores run along it, round every bend.
import { type Vec, along, cross, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';

/** A point in the frame of a piece, metres: along its grain, across it, through the thin of it, and how far round it on its skin. */
export type Own = [ number, number, number, number ];

/** One stretch of a piece. */
export interface Stretch {
	/** a ball that holds it, for a quick look */
	at: Vec;
	r: number;
	/** how far a point lies from it, metres, below 0 inside; near its skin as good as exact, further off never too far */
	away( x: number, y: number, z: number ): number;
	own( x: number, y: number, z: number ): Own;
}

/** A piece of a bone: its stretches, of which the nearest alone counts. */
export type Piece = Stretch[];

export interface Bone {
	pieces: Piece[];
	/** what is taken out of it */
	cuts?: Piece[];
	/** over how much its pieces flow into one another, and the rims of its cuts are rounded, metres */
	blend: number;
}

/** Where a piece lies: its origin, and the ways its axes look, square to one another ( mirrored too: a left bone is a right one ). */
export interface Pose { at: Vec; x: Vec; y: Vec; z: Vec }

/** The larger of two distances, the edge where they meet rounded over so many metres. */
export const most = ( a: number, b: number, soft: number ) => Math.max( a, b ) + soft * Math.log1p( Math.exp( - Math.abs( a - b ) / soft ) );

/** A smooth line through knots [ at, value ]: between two of them it leaves neither behind, so a waist stays a waist ( Fritsch and Carlson, 1980 ). */
export function curve( knots: readonly ( readonly [ number, number ] )[] ): ( x: number ) => number {

	const n = knots.length, step = ( i: number ) => ( knots[ i + 1 ][ 1 ] - knots[ i ][ 1 ] ) / ( knots[ i + 1 ][ 0 ] - knots[ i ][ 0 ] ), lean = knots.map( ( _, i ) => {

		if ( i === 0 || i === n - 1 ) return step( i === 0 ? 0 : n - 2 );
		const a = step( i - 1 ), b = step( i );
		return a * b <= 0 ? 0 : 2 * a * b / ( a + b );

	} );
	// (read from a table: it is asked for at every point of a grid)
	const from = knots[ 0 ][ 0 ], long = knots[ n - 1 ][ 0 ] - from, parts = 1024, table = new Float64Array( parts + 2 );
	for ( let k = 0, i = 0; k <= parts; k ++ ) {

		const x = from + long * k / parts;
		while ( i < n - 2 && x > knots[ i + 1 ][ 0 ] ) i ++;
		const wide = knots[ i + 1 ][ 0 ] - knots[ i ][ 0 ], t = ( x - knots[ i ][ 0 ] ) / wide, u = 1 - t;
		table[ k ] = knots[ i ][ 1 ] * u * u * ( 1 + 2 * t ) + knots[ i + 1 ][ 1 ] * t * t * ( 3 - 2 * t ) + wide * t * u * ( lean[ i ] * u - lean[ i + 1 ] * t );

	}
	table[ parts + 1 ] = table[ parts ];
	return ( x ) => {

		const q = Math.max( 0, Math.min( 1, ( x - from ) / long ) ) * parts, i = Math.floor( q );
		return table[ i ] + ( table[ i + 1 ] - table[ i ] ) * ( q - i );

	};

}

/** The same through values at even steps from 0 to 1. */
const even = ( values: readonly number[] ) => curve( values.map( ( v, i ) => [ i / ( values.length - 1 ), v ] as const ) );

/** A place along a shaft. */
export interface Station {
	at: Vec;
	/** half as broad, and half as thick, as it is there, metres; `back`: its half thickness on the side its face looks away from, if that is another */
	wide: number;
	thick: number;
	back?: number;
	/** the way its flat side looks */
	face: Vec;
}

/** A shaft that bends through its stations. `blunt`: how far its ends stand out against half their breadth, 1 round. */
export function bow( line: readonly Station[], blunt = 1 ): Piece {

	// (its frame turns from station to station, so that its grain runs on through every joint)
	const frames = line.map( ( s, i ) => {

		const p = line[ Math.max( 0, i - 1 ) ].at, n = line[ Math.min( line.length - 1, i + 1 ) ].at, way = unit( [ n[ 0 ] - p[ 0 ], n[ 1 ] - p[ 1 ], n[ 2 ] - p[ 2 ] ] ), face = squareTo( s.face, way );
		return { side: cross( way, face ), face };

	} );
	let far = 0;
	return line.slice( 1 ).map( ( b, i ) => {

		const a = line[ i ], { side: sa, face: fa } = frames[ i ], { side: sb, face: fb } = frames[ i + 1 ], start = far, ex = b.at[ 0 ] - a.at[ 0 ], ey = b.at[ 1 ] - a.at[ 1 ], ez = b.at[ 2 ] - a.at[ 2 ], long2 = ex * ex + ey * ey + ez * ez, long = Math.sqrt( long2 ), first = i === 0, last = i === line.length - 2, a_ = a.back ?? a.thick, b_ = b.back ?? b.thick;
		far += long;
		return {
			at: along( a.at, [ ex, ey, ez ], 0.5 ), r: long / 2 + Math.max( a.wide, a.thick, a_, b.wide, b.thick, b_ ),
			own: ( x, y, z ) => {

				const px = x - a.at[ 0 ], py = y - a.at[ 1 ], pz = z - a.at[ 2 ], raw = ( px * ex + py * ey + pz * ez ) / long2, t = Math.max( 0, Math.min( 1, raw ) ), u = 1 - t, dx = px - t * ex, dy = py - t * ey, dz = pz - t * ez;
				const across = dx * ( sa[ 0 ] * u + sb[ 0 ] * t ) + dy * ( sa[ 1 ] * u + sb[ 1 ] * t ) + dz * ( sa[ 2 ] * u + sb[ 2 ] * t ), through = dx * ( fa[ 0 ] * u + fb[ 0 ] * t ) + dy * ( fa[ 1 ] * u + fb[ 1 ] * t ) + dz * ( fa[ 2 ] * u + fb[ 2 ] * t );
				const wide = a.wide * u + b.wide * t, thick = a.thick * u + b.thick * t;
				return [ start + ( ( first && raw < 0 ) || ( last && raw > 1 ) ? raw : t ) * long, across, through, Math.atan2( through / thick, across / wide ) * ( wide + thick ) / 2 ];

			},
			away: ( x, y, z ) => {

				const px = x - a.at[ 0 ], py = y - a.at[ 1 ], pz = z - a.at[ 2 ], raw = ( px * ex + py * ey + pz * ez ) / long2, t = Math.max( 0, Math.min( 1, raw ) );
				const dx = px - t * ex, dy = py - t * ey, dz = pz - t * ez, over = ( raw - t ) * long, wide = a.wide + ( b.wide - a.wide ) * t, end = wide * ( ( first && over < 0 ) || ( last && over > 0 ) ? blunt : 1 );
				const f = dx * ( a.face[ 0 ] + ( b.face[ 0 ] - a.face[ 0 ] ) * t ) + dy * ( a.face[ 1 ] + ( b.face[ 1 ] - a.face[ 1 ] ) * t ) + dz * ( a.face[ 2 ] + ( b.face[ 2 ] - a.face[ 2 ] ) * t );
				const thick = f > 0 ? a.thick + ( b.thick - a.thick ) * t : a_ + ( b_ - a_ ) * t, rest = Math.max( 0, dx * dx + dy * dy + dz * dz - f * f - over * over );
				const u = rest / ( wide * wide ), v = f * f / ( thick * thick ), w = over * over / ( end * end ), k = Math.sqrt( u + v + w );
				return k < 0.2 ? - Math.min( wide, thick ) * ( 1 - k ) : k * ( k - 1 ) / Math.sqrt( u / ( wide * wide ) + v / ( thick * thick ) + w / ( end * end ) );

			},
		};

	} );

}

/** A flat piece. Each list: at even steps from its foot to its tip, metres. */
export interface Blade {
	long: number;
	/** half its breadth, how far its middle lies off the straight, and half its thickness */
	half: readonly number[];
	middle?: readonly number[];
	thick: readonly number[];
	/** how far the middle of its tip stands out beyond the corners */
	crown?: number;
	/** how far its tip is bent out of its plane, and how far its sides are, toward z */
	bend?: number;
	cup?: number;
}

/** A blade with its foot at the origin: it runs along y, x is its breadth, z the way its flat side looks. */
export function blade( { long, half, middle = [ 0, 0 ], thick, crown = 0, bend = 0, cup = 0 }: Blade ): Piece {

	const w = even( half ), m = even( middle ), h = even( thick ), corner = Math.min( 0.05, 0.45 * half[ half.length - 1 ] ), e = 0.02;
	return [ {
		at: [ 0, long / 2, 0 ], r: Math.hypot( long / 2 + crown, Math.max( ...half ) + Math.max( ...middle.map( Math.abs ) ) ) + Math.max( ...thick ) + Math.abs( bend ) + Math.abs( cup ),
		own: ( x, y, z ) => {

			// (round one edge from the one side to the other)
			const q = Math.max( 0, Math.min( 1, y / long ) ), u = x - m( q ), wide = w( q ), up = z - bend * q * q - cup * Math.min( 1, u * u / ( wide * wide ) ), over = Math.max( 0, h( q ) - Math.abs( up ) );
			return [ y, u, z, up > 0 ? u + over : 2 * ( wide + h( q ) ) - u - over ];

		},
		away: ( x, y, z ) => {

			const q = Math.max( 0, Math.min( 1, y / long ) ), u = x - m( q ), wide = w( q ), lean = ( ( u < 0 ? - 1 : 1 ) * ( m( q + e ) - m( q - e ) ) + w( q + e ) - w( q - e ) ) / ( 2 * e * long );
			const a = ( Math.abs( u ) - wide ) / Math.sqrt( 1 + lean * lean ) + corner, b = ( y > long / 2 ? y - long - crown * ( 1 - Math.min( 1, u * u / ( wide * wide ) ) ) : - y ) + corner;
			const flat = Math.min( 0, most( a, b, 0.3 * corner ) ) + Math.hypot( Math.max( 0, a ), Math.max( 0, b ) ) - corner;
			// (it thins out toward its sides)
			const thin = Math.min( 1, u * u / ( wide * wide ) ), here = h( q ) * ( 1 - 0.45 * thin * thin ), round = Math.min( 0.9 * here, 0.4 * wide ), c = flat + round, d = Math.abs( z - bend * q * q - cup * thin ) - here + round;
			return Math.min( 0, Math.max( c, d ) ) + Math.hypot( Math.max( 0, c ), Math.max( 0, d ) ) - round;

		},
	} ];

}

/** The body of a vertebra, its axis along x: half its length, half its breadth along z, half its height along y; a waist between two rims, and near each end the seam where the plate that closes it has grown on. */
export function drum( half: number, wide: number, high: number, waist = 0.14 ): Piece {

	const round = 0.13 * Math.min( wide, high, 1.6 * half ), seam = half - Math.min( 0.036, 0.2 * half );
	return [ {
		at: [ 0, 0, 0 ], r: Math.hypot( half, Math.max( wide, high ) ),
		own: ( x, y, z ) => [ x, z, y, Math.atan2( y, z ) * ( wide + high ) / 2 ],
		away: ( x, y, z ) => {

			const q = Math.min( 1, Math.abs( x ) / half ), f = 1 - waist * ( 1 - q * q * q ), u = z * z / ( wide * wide * f * f ), v = y * y / ( high * high * f * f ), k = Math.sqrt( u + v );
			const off = k < 0.2 ? - f * Math.min( wide, high ) * ( 1 - k ) : k * ( k - 1 ) / Math.sqrt( u / ( wide * wide * f * f ) + v / ( high * high * f * f ) );
			const a = off + 0.007 * Math.exp( - ( ( ( Math.abs( x ) - seam ) / 0.007 ) ** 2 ) ) + round, b = Math.abs( x ) - half * ( 1.03 - 0.06 * Math.min( 1, k ) ) + round;
			return Math.min( 0, Math.max( a, b ) ) + Math.hypot( Math.max( 0, a ), Math.max( 0, b ) ) - round;

		},
	} ];

}

/** A knob, or as a cut a hollow: its half axes, metres. */
export function lump( [ a, b, c ]: Readonly<Vec> ): Piece {

	const least = Math.min( a, b, c );
	return [ {
		at: [ 0, 0, 0 ], r: Math.max( a, b, c ),
		own: ( x, y, z ) => [ x, z, y, Math.atan2( y, z ) * ( b + c ) / 2 ],
		away: ( x, y, z ) => {

			const u = x * x / ( a * a ), v = y * y / ( b * b ), w = z * z / ( c * c ), k = Math.sqrt( u + v + w );
			return k < 0.2 ? - least * ( 1 - k ) : k * ( k - 1 ) / Math.sqrt( u / ( a * a ) + v / ( b * b ) + w / ( c * c ) );

		},
	} ];

}

/** A frame from the way one axis looks, and about how a second does. */
export function frame( at: Vec, x: Readonly<Vec>, y: Readonly<Vec> ): Pose {

	const a = unit( x ), b = squareTo( y, a );
	return { at, x: a, y: b, z: cross( a, b ) };

}

/** A point of a frame, seen from outside it. */
export const from = ( { at, x, y, z }: Pose, [ a, b, c ]: Readonly<Vec> ): Vec => along( along( along( at, x, a ), y, b ), z, c );

/** A piece laid down in a frame. */
export const posed = ( piece: Piece, pose: Pose ): Piece => piece.map( ( s ) => {

	const { at, x: a, y: b, z: c } = pose, inside = <T>( of: ( x: number, y: number, z: number ) => T ) => ( x: number, y: number, z: number ) => {

		const dx = x - at[ 0 ], dy = y - at[ 1 ], dz = z - at[ 2 ];
		return of( dx * a[ 0 ] + dy * a[ 1 ] + dz * a[ 2 ], dx * b[ 0 ] + dy * b[ 1 ] + dz * b[ 2 ], dx * c[ 0 ] + dy * c[ 1 ] + dz * c[ 2 ] );

	};
	return { at: from( pose, s.at ), r: s.r, away: inside( s.away ), own: inside( s.own ) };

} );

/** A whole bone laid down in a frame. */
export const laid = ( { pieces, cuts, blend }: Bone, pose: Pose ): Bone => ( { pieces: pieces.map( ( p ) => posed( p, pose ) ), cuts: cuts?.map( ( p ) => posed( p, pose ) ), blend } );

/** The floor bones lie on: the spot under their origin, how far they are turned from x toward z, and the floor's height. */
export interface Lying { at: readonly [ number, number ]; turn: number; height( x: number, z: number ): number }

/** Bones as a form for a reef: its box, how far a point lies from them, and the point in the frame of the piece it is nearest to ( Rock.ts, `Form` ). `touch`: over how much one bone flows into the next, metres. */
export function bonesForm( bones: readonly Bone[], touch: number, { at, turn, height }: Lying ): { low: Vec; high: Vec; distance( x: number, y: number, z: number ): number; own( x: number, y: number, z: number ): Own } {

	interface Near { some: { bone: number; blend: number; pieces: Piece[]; cuts: Piece[] }[]; rest: number }
	const wide = 0.25, corner = wide * Math.sqrt( 3 ) / 2, c = Math.cos( turn ), s = Math.sin( turn ), known = new Map<number, Near>(), low: Vec = [ 9e9, - 0.35, 9e9 ], high: Vec = [ - 9e9, 0, - 9e9 ];
	for ( const { at: p, r } of bones.flatMap( ( b ) => b.pieces.flat() ) ) {

		const x = at[ 0 ] + p[ 0 ] * c - p[ 2 ] * s, z = at[ 1 ] + p[ 0 ] * s + p[ 2 ] * c, over = r + 0.1;
		low[ 0 ] = Math.min( low[ 0 ], x - over );
		low[ 2 ] = Math.min( low[ 2 ], z - over );
		high[ 0 ] = Math.max( high[ 0 ], x + over );
		high[ 1 ] = Math.max( high[ 1 ], p[ 1 ] + over + 0.2 );
		high[ 2 ] = Math.max( high[ 2 ], z + over );

	}
	/** what comes near a cell of the water, and how near at least all the rest is not */
	const near = ( x: number, y: number, z: number ): Near => {

		const i = Math.floor( x / wide ), j = Math.floor( y / wide ), k = Math.floor( z / wide ), key = ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512;
		let cell = known.get( key );
		if ( cell ) return cell;
		const off = ( { at: p, r }: Stretch ) => Math.hypot( ( i + 0.5 ) * wide - p[ 0 ], ( j + 0.5 ) * wide - p[ 1 ], ( k + 0.5 ) * wide - p[ 2 ] ) - r;
		let least = 9e9, rest = 9e9;
		for ( const b of bones ) for ( const p of b.pieces ) for ( const q of p ) least = Math.min( least, off( q ) );
		const reach = Math.max( 0, least ) + corner + 0.22, pick = ( list: readonly Piece[], count: boolean ) => list.map( ( p ) => p.filter( ( q ) => {

			const d = off( q );
			if ( d >= reach && count ) rest = Math.min( rest, d - corner );
			return d < reach;

		} ) ).filter( ( p ) => p.length > 0 );
		const some = bones.map( ( b, bone ) => ( { bone, blend: b.blend, pieces: pick( b.pieces, true ), cuts: pick( b.cuts ?? [], false ) } ) ).filter( ( b ) => b.pieces.length > 0 );
		known.set( key, cell = { some, rest } );
		return cell;

	};
	const local = ( x: number, y: number, z: number ): Vec => {

		const dx = x - at[ 0 ], dz = z - at[ 1 ];
		return [ dx * c + dz * s, y - height( x, z ), dz * c - dx * s ];

	};
	const nearest = ( piece: Piece, x: number, y: number, z: number ) => {

		let d = 9e9;
		for ( let i = 0; i < piece.length; i ++ ) {

			// (one whose ball lies further off than what is found already is not asked)
			const { at: p, r } = piece[ i ], dx = x - p[ 0 ], dy = y - p[ 1 ], dz = z - p[ 2 ], far = d + r;
			if ( far > 0 && dx * dx + dy * dy + dz * dz < far * far ) d = Math.min( d, piece[ i ].away( x, y, z ) );

		}
		return d;

	};
	return {
		low, high,
		distance: ( ex, ey, ez ) => {

			const [ x, y, z ] = local( ex, ey, ez ), { some, rest } = near( x, y, z );
			let all = 0, least = rest;
			for ( const { blend, pieces, cuts } of some ) {

				let sum = 0, d = 9e9;
				for ( const p of pieces ) {

					const one = nearest( p, x, y, z );
					d = Math.min( d, one );
					if ( one < 9 * blend ) sum += Math.exp( - Math.max( - 20 * blend, one ) / blend );

				}
				if ( sum > 1.3e-4 ) d = - blend * Math.log( sum );
				for ( const p of cuts ) d = most( d, - nearest( p, x, y, z ), 0.6 * blend );
				least = Math.min( least, d );
				if ( d < 9 * touch ) all += Math.exp( - Math.max( - 20 * touch, d ) / touch );

			}
			return all > 1.3e-4 ? - touch * Math.log( all ) : least;

		},
		own: ( ex, ey, ez ) => {

			const [ x, y, z ] = local( ex, ey, ez );
			let d = 9e9, best: Own = [ x, z, y, z ];
			for ( const { bone, pieces } of near( x, y, z ).some ) for ( const p of pieces ) for ( const q of p ) {

				if ( Math.hypot( x - q.at[ 0 ], y - q.at[ 1 ], z - q.at[ 2 ] ) - q.r >= d ) continue;
				const one = q.away( x, y, z );
				if ( one >= d ) continue;
				d = one;
				// (every bone at a place of its own, so that no two have the same cracks)
				best = q.own( x, y, z );
				best[ 0 ] += 3.7 * bone;

			}
			return best;

		},
	};

}

/** A bow's stations drawn through fewer: at `n` even steps, smooth in all their numbers. */
export function drawn( knots: readonly Station[], n: number ): Station[] {

	const t = knots.map( ( _, i ) => i / ( knots.length - 1 ) ), line = ( of: ( s: Station ) => number ) => curve( knots.map( ( s, i ) => [ t[ i ], of( s ) ] as const ) );
	const at = [ 0, 1, 2 ].map( ( k ) => line( ( s ) => s.at[ k ] ) ), face = [ 0, 1, 2 ].map( ( k ) => line( ( s ) => s.face[ k ] ) ), wide = line( ( s ) => s.wide ), thick = line( ( s ) => s.thick ), back = line( ( s ) => s.back ?? s.thick );
	return Array.from( { length: n + 1 }, ( _, i ) => {

		const q = i / n;
		return { at: at.map( ( f ) => f( q ) ) as Vec, face: unit( face.map( ( f ) => f( q ) ) as Vec ), wide: wide( q ), thick: thick( q ), back: back( q ) };

	} );

}

/** A stretch of a bow from one share of its way to another, as what is left of it when it has broken. */
export function broken( line: readonly Station[], a: number, b: number ): Station[] {

	const n = line.length - 1, at = ( q: number ): Station => {

		const i = Math.min( n - 1, Math.floor( q * n ) ), t = q * n - i, s = line[ i ], e = line[ i + 1 ];
		return { at: along( s.at, [ e.at[ 0 ] - s.at[ 0 ], e.at[ 1 ] - s.at[ 1 ], e.at[ 2 ] - s.at[ 2 ] ], t ), face: s.face, wide: mix( s.wide, e.wide, t ), thick: mix( s.thick, e.thick, t ), back: mix( s.back ?? s.thick, e.back ?? e.thick, t ) };

	};
	return [ at( a ), ...line.filter( ( _, i ) => i / n > a + 0.2 / n && i / n < b - 0.2 / n ), at( b ) ];

}
