// How a shape is broken into stones that fit together: once for each shape, on the processor. The lines of the shape are
// taken as they lie at one second, places are strewn over them, large ones first and ever smaller ones between, and what lies
// nearest each is its stone: the cells of a power diagram (Aurenhammer, Power Diagrams: Properties, Algorithms and
// Applications, 1987), each cut out of a rough lump by the planes between it and its neighbours. Two neighbours are cut by
// one plane, so that they close without a gap, and whatever is drawn on them by the place in the whole goes on from one to
// the next (earthhewn.wgsl). Or it is one blade of flint, that flakes were struck off all over (`knapped`).
import type { Vec } from '../../light/Directions.ts';
import { lots, type Shape } from '../Shape.ts';

/** How it is broken. */
export interface Broken {
	/** half how wide the widest and the narrowest stones are, metres, and how many times longer than wide they are along the lines */
	wide: number;
	least: number;
	drawn: number;
	/** how many of the large ones there are: 0 a few among many small ones, 1 as many as find room; and how many times as wide as the shape is thick there they may be */
	coarse: number;
	over: number;
	/** how much smaller and looser they are toward the foot of the lines, 0 to 1: a body whose head is largest, and that crumbles behind it; less than 0: away from the middle of the shape, as a wing crumbles at its tip */
	tapers: number;
	/** how far each is lifted at its end toward the foot of the lines, over how wide it is, as scales are; less than 0: at the other end, as feathers are */
	scaled: number;
	/** how far that end lies over the next one, as tiles do, over how long a stone is */
	laps: number;
	/** how much of what lies under the outer stones is filled with others, 0 to 1 */
	filled: number;
	/** how far they reach under the lines, and stand out over them, metres; and how far their breaks lean from upright, 0 to 1 */
	deep: number;
	proud: number;
	slants: number;
	/** in how many places light comes out of it: there a joint between two of its large stones stands open as wide as a finger, and an ember lies at the bottom of it. The farther from where the shape is held, the fewer and the fainter */
	vents: number;
	/** how thick a layer of pressed earth lies on the shape that they are set in, metres; 0: none, and what is under it is seen between them */
	packed: number;
	/** what part of each line, from its foot, and what part of the shape's height, from below, has stones on it: 1 all */
	covers: number;
	up: number;
	/** how far the beds of one part lie another way than those of the next: 0 it is one rock, 1 it was gathered from many */
	mixed: number;
	/** what part of them is of another colour than the rest, 0 to 1 */
	motley: number;
	/** how many parts it has that come loose by themselves */
	nests: number;
}

/** What a side of a stone is: its old outside; where it broke from a neighbour; where it ends by itself; the scar of a flake that was struck off it, hollow as a shell is: a rod with round ends that is taken out of it. In the place of a plane that has its middle and how wide it is, and in that of a neighbour the way from its middle to its inner end. And behind the sides of a piece of the earth that stones are set in: a stone that lies on it, of which only the number is told. */
export const SKIN = 0, BREAK = 1, END = 2, FLAKE = 3, LIES = 4;
/** Numbers to a stone, to a side and to a corner of a triangle (earthset.wgsl). */
export const STONE = 28, SIDE = 8, CORNER = 4;
/** How far a break may stand out before its plane, over how wide the stone is, and at the most, metres: the hulls that are drawn are so much larger (earthhewn.wgsl `STEPS_`). */
const RELIEF = 0.1, RELIEVED = 0.012;
/** The way across the beds of a rock that lies as it was laid down. */
const ACROSS: Vec = [ 0.1961, 0.9535, 0.2288 ];
/** The most sides of one. */
const SIDES = 22;
/** So many times as far as both are wide together, a stone may still be another's neighbour. */
const NEAR = 2.4;
/** Of so many stones a piece of the earth under them knows that they lie on it. */
const ON = 12;

export interface Cut {
	count: number;
	/** `STONE` numbers each */
	stones: Float32Array;
	/** `SIDE` numbers each */
	sides: Float32Array;
	/** the triangles of all hulls: where a corner is, from the middle of its stone, and which stone that is */
	corners: Float32Array;
}

interface Plane { n: Vec; d: number; kind: number; other: number; sign: number; far: number; vent?: number }

const dot = ( a: ArrayLike<number>, b: ArrayLike<number> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: readonly number[], b: readonly number[] ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: readonly number[] ): Vec => { const far = Math.hypot( ...a ) || 1; return [ a[ 0 ] / far, a[ 1 ] / far, a[ 2 ] / far ]; };

/**
 * The body that is being cut, in one place that is used for all of them: a shape has hundreds of stones, each cut some
 * twenty times, and lists made anew at every cut took most of the time. It has a place for each of the six faces of
 * the box it is cut from, and then one for each plane; `sized`: how many corners a face has, none where it is gone;
 * `reach`: how far its farthest corner is, squared.
 */
const BOX = 6, FACES = BOX + 96, WIDTH = 3 * 64, faces = new Float64Array( FACES * WIDTH ), sized = new Int32Array( FACES ), reach = new Float64Array( FACES );
const over_ = new Float64Array( WIDTH / 3 ), kept = new Float64Array( 2 * WIDTH ), rim = new Float64Array( 3 * 4 * FACES ), turns_ = new Float64Array( 4 * FACES ), order = new Int32Array( 4 * FACES );

/** Puts the corners of a face down, so many numbers of them; fewer than three corners are no face. */
function lays( face: number, from: Float64Array, many: number ): void {

	const o = face * WIDTH;
	let far = 0;
	sized[ face ] = many < 9 ? 0 : many / 3;
	for ( let c = 0; c < many; c += 3 ) {

		const x = faces[ o + c ] = from[ c ], y = faces[ o + c + 1 ] = from[ c + 1 ], z = faces[ o + c + 2 ] = from[ c + 2 ];
		far = Math.max( far, x * x + y * y + z * z );

	}
	reach[ face ] = far;

}

/** The box that all of it is cut from. */
function boxed( half: number ): void {

	sized.fill( 0 );
	for ( let axis = 0; axis < 3; axis ++ ) for ( let side = 0; side < 2; side ++ ) {

		for ( let k = 0; k < 4; k ++ ) { kept[ k * 3 + axis ] = side === 0 ? - half : half; kept[ k * 3 + ( axis + 1 ) % 3 ] = k === 1 || k === 2 ? half : - half; kept[ k * 3 + ( axis + 2 ) % 3 ] = k > 1 ? half : - half; }
		lays( axis * 2 + side, kept, 12 );

	}

}

/** Leaves of the body what is on the near side of a plane. What is new of it, where the plane went through, is the face `own`; all after that are not there yet. */
function clip( [ x, y, z ]: Vec, d: number, own: number ): void {

	let met = 0;
	for ( let f = 0; f < own; f ++ ) {

		// (a face that ends before the plane begins is not looked at)
		const n = sized[ f ], o = f * WIDTH;
		if ( n === 0 || d > 0 && d * d > 1.000001 * reach[ f ] ) continue;
		let out = 0;
		for ( let k = 0, i = o; k < n; k ++, i += 3 ) { const s = faces[ i ] * x + faces[ i + 1 ] * y + faces[ i + 2 ] * z - d; over_[ k ] = s; if ( s > 0 ) out ++; }
		if ( out === 0 ) continue;
		if ( out === n ) { sized[ f ] = 0; continue; }
		let many = 0;
		for ( let k = 0; k < n; k ++ ) {

			const m = k + 1 === n ? 0 : k + 1, a = over_[ k ], b = over_[ m ], i = o + k * 3, j = o + m * 3;
			if ( a <= 0 ) { kept[ many ] = faces[ i ]; kept[ many + 1 ] = faces[ i + 1 ]; kept[ many + 2 ] = faces[ i + 2 ]; many += 3; }
			if ( ( a <= 0 ) !== ( b <= 0 ) ) {

				const t = a / ( a - b );
				for ( let c = 0; c < 3; c ++ ) kept[ many + c ] = rim[ met + c ] = faces[ i + c ] + ( faces[ j + c ] - faces[ i + c ] ) * t;
				many += 3;
				met += 3;

			}

		}
		lays( f, kept, many );

	}
	if ( met < 9 ) return;
	// the new side: all places where the plane met an edge, in order round their middle, each of them once
	const n = met / 3;
	let mx = 0, my = 0, mz = 0;
	for ( let i = 0; i < met; i += 3 ) { mx += rim[ i ]; my += rim[ i + 1 ]; mz += rim[ i + 2 ]; }
	mx /= n; my /= n; mz /= n;
	const [ ux, uy, uz ] = unit( Math.abs( y ) > 0.9 ? [ 0, - z, y ] : [ z, 0, - x ] ), vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
	for ( let k = 0; k < n; k ++ ) {

		const qx = rim[ k * 3 ] - mx, qy = rim[ k * 3 + 1 ] - my, qz = rim[ k * 3 + 2 ] - mz, turn = Math.atan2( qx * vx + qy * vy + qz * vz, qx * ux + qy * uy + qz * uz );
		turns_[ k ] = turn;
		let i = k;
		while ( i > 0 && turns_[ order[ i - 1 ] ] > turn ) { order[ i ] = order[ i - 1 ]; i --; }
		order[ i ] = k;

	}
	let many = 0;
	for ( let k = 0; k < n; k ++ ) {

		const i = order[ k ] * 3, j = order[ k + 1 === n ? 0 : k + 1 ] * 3;
		if ( Math.abs( rim[ i ] - rim[ j ] ) + Math.abs( rim[ i + 1 ] - rim[ j + 1 ] ) + Math.abs( rim[ i + 2 ] - rim[ j + 2 ] ) > 1e-7 ) { kept[ many ] = rim[ i ]; kept[ many + 1 ] = rim[ i + 1 ]; kept[ many + 2 ] = rim[ i + 2 ]; many += 3; }

	}
	lays( own, kept, many );

}

/** The triangles of a face, each seen from outside the other way round than a clock goes, into `out` from `o` on; and where they end. */
function triangles( face: number, n: Vec, out: Float64Array, o: number ): number {

	const a = face * WIDTH, ax = faces[ a ], ay = faces[ a + 1 ], az = faces[ a + 2 ];
	for ( let k = 1; k + 1 < sized[ face ]; k ++, o += 9 ) {

		const i = a + k * 3, bx = faces[ i ] - ax, by = faces[ i + 1 ] - ay, bz = faces[ i + 2 ] - az, cx = faces[ i + 3 ] - ax, cy = faces[ i + 4 ] - ay, cz = faces[ i + 5 ] - az;
		const outward = ( by * cz - bz * cy ) * n[ 0 ] + ( bz * cx - bx * cz ) * n[ 1 ] + ( bx * cy - by * cx ) * n[ 2 ] >= 0, b = o + ( outward ? 3 : 6 ), c = o + ( outward ? 6 : 3 );
		for ( let q = 0; q < 3; q ++ ) { out[ o + q ] = faces[ a + q ]; out[ b + q ] = faces[ i + q ]; out[ c + q ] = faces[ i + 3 + q ]; }

	}
	return o;

}

/** Ways every way round, by chance. */
const anyWay = ( lot: () => number ): Vec => { const y = 2 * lot() - 1, a = 2 * Math.PI * lot(), out = Math.sqrt( 1 - y * y ); return [ out * Math.cos( a ), y, out * Math.sin( a ) ]; };

/** One stone cut out by its planes, drawn a little larger than it is; null where nothing is left of it. Of the planes only those that have a side of it are kept. */
function hewn( planes: readonly Plane[], wide: number ): { planes: Plane[]; corners: Float64Array } | null {

	const more = Math.min( RELIEF * wide, RELIEVED ), own: number[] = [];
	boxed( 60 * wide );
	for ( let k = 0; k < planes.length; k ++ ) clip( planes[ k ].n, planes[ k ].d + more, BOX + k );
	for ( let f = 0; f < BOX + planes.length; f ++ ) if ( sized[ f ] > 0 ) own.push( f - BOX );
	if ( own.length < 4 || own[ 0 ] < 0 ) return null;
	if ( own.length > SIDES ) {

		// (too many: the smallest of its sides are left out, and there it reaches a little into its neighbour)
		const large = ( side: number ): number => {

			const o = ( BOX + side ) * WIDTH, ax = faces[ o ], ay = faces[ o + 1 ], az = faces[ o + 2 ];
			let x = 0, y = 0, z = 0;
			for ( let k = 1, i = o + 3; k + 1 < sized[ BOX + side ]; k ++, i += 3 ) {

				const bx = faces[ i ] - ax, by = faces[ i + 1 ] - ay, bz = faces[ i + 2 ] - az, cx = faces[ i + 3 ] - ax, cy = faces[ i + 4 ] - ay, cz = faces[ i + 5 ] - az;
				x += by * cz - bz * cy;
				y += bz * cx - bx * cz;
				z += bx * cy - by * cx;

			}
			return x * x + y * y + z * z;

		};
		return hewn( own.map( ( k ) => ( { k, area: large( k ) } ) ).sort( ( a, b ) => b.area - a.area ).slice( 0, SIDES ).map( ( { k } ) => planes[ k ] ), wide );

	}
	const corners = new Float64Array( 9 * own.reduce( ( sum, k ) => sum + sized[ BOX + k ] - 2, 0 ) );
	own.reduce( ( o, k ) => triangles( BOX + k, planes[ k ].n, corners, o ), 0 );
	return { planes: own.map( ( k ) => planes[ k ] ), corners };

}

const told = ( { n, d, kind, sign }: Plane ): number[] => [ ...n, d, kind, - 1, sign, 0 ];

/** Loose lumps, each about 1 wide each way from its middle: broken all round, or with an old side. All have as many corners, the last of them nowhere. */
export function lumps( count: number, corners: number ): { sides: Float32Array; first: number[]; many: number[]; corners: Float32Array } {

	const lot = lots( 11 ), sides: number[] = [], first: number[] = [], many: number[] = [], all = new Float32Array( count * corners * CORNER );
	for ( let i = 0; i < count; i ++ ) {

		const flat = 0.45 + 0.55 * lot(), long = 0.75 + 0.35 * lot();
		const planes = Array.from( { length: 11 }, ( _, k ): Plane => { const n = anyWay( lot ), reach = 1 / Math.hypot( n[ 0 ] / long, n[ 1 ] / flat, n[ 2 ] / 0.8 ); return { n, d: reach * ( 0.72 + 0.28 * lot() ), kind: k < 2 ? SKIN : END, other: - 1, sign: k % 2 ? 1 : - 1, far: 0 }; } );
		const one = hewn( planes, 1 );
		if ( ! one || one.corners.length / 3 > corners || Math.max( ...one.corners.map( Math.abs ) ) > 2 ) { i --; continue; }
		first.push( sides.length / SIDE );
		many.push( one.planes.length );
		one.planes.forEach( ( p ) => sides.push( ...told( p ) ) );
		for ( let c = 0; c < corners; c ++ ) all.set( c < one.corners.length / 3 ? [ ...one.corners.slice( c * 3, c * 3 + 3 ), i ] : [ 0, 0, 0, - 1 ], ( i * corners + c ) * CORNER );

	}
	return { sides: Float32Array.from( sides ), first, many, corners: all };

}

interface Seat { at: Vec; off: Vec; along: Vec; way: Vec; line: number; far: number; wide: number; under: number; ends: number; lower: boolean; vent: number }

/**
 * Where stones sit, in plain numbers side by side, for what holds every one of them against every other: where, how wide,
 * which way off the shape, which way along it, how far under, `ROW` to each. All is as much shorter along the lines as the
 * stones are longer there (`short`); no way is shorter than `nearer` of it. These loops are functions of their own because
 * a small one soon runs fast.
 */
interface Laid { rows: Float64Array; short: number; nearer: number }
const ROW = 11, way = new Float64Array( 3 );

/** The way from one to another, into `way`; and how far that is. */
function between( { rows, short }: Laid, a: number, b: number ): number {

	const o = a * ROW, q = b * ROW, dx = rows[ q ] - rows[ o ], dy = rows[ q + 1 ] - rows[ o + 1 ], dz = rows[ q + 2 ] - rows[ o + 2 ];
	const s = ( dx * rows[ o + 7 ] + dy * rows[ o + 8 ] + dz * rows[ o + 9 ] ) * short / 2, t = ( dx * rows[ q + 7 ] + dy * rows[ q + 8 ] + dz * rows[ q + 9 ] ) * short / 2;
	way[ 0 ] = dx - rows[ o + 7 ] * s - rows[ q + 7 ] * t;
	way[ 1 ] = dy - rows[ o + 8 ] * s - rows[ q + 8 ] * t;
	way[ 2 ] = dz - rows[ o + 9 ] * s - rows[ q + 9 ] * t;
	return Math.sqrt( Math.max( dx * way[ 0 ] + dy * way[ 1 ] + dz * way[ 2 ], 0 ) );

}

/** Which of those after one, up to `end`, are near enough to be its neighbours, into `found`; and how many that are. */
function around( { rows, nearer }: Laid, one: number, end: number, found: Int32Array ): number {

	const o = one * ROW, x = rows[ o ], y = rows[ o + 1 ], z = rows[ o + 2 ], wide = rows[ o + 3 ];
	let many = 0;
	for ( let j = one + 1, q = j * ROW; j < end; j ++, q += ROW ) {

		const near = NEAR * ( wide + rows[ q + 3 ] ), dx = rows[ q ] - x, dy = rows[ q + 1 ] - y, dz = rows[ q + 2 ] - z;
		if ( ( dx * dx + dy * dy + dz * dz ) * nearer <= near * near ) found[ many ++ ] = j;

	}
	return many;

}

/** The two of the first `end` that a place lies nearest to, on its side of the shape, and how near, squared, less how wide each is. */
function nearest( { rows, short, nearer }: Laid, one: number, end: number ): { a: number; b: number; far: number; next: number } {

	const o = one * ROW, x = rows[ o ], y = rows[ o + 1 ], z = rows[ o + 2 ], ux = rows[ o + 4 ], uy = rows[ o + 5 ], uz = rows[ o + 6 ], ax = rows[ o + 7 ], ay = rows[ o + 8 ], az = rows[ o + 9 ];
	let a = - 1, b = - 1, far = Infinity, next = Infinity;
	for ( let k = 0, q = 0; k < end; k ++, q += ROW ) {

		const dx = rows[ q ] - x, dy = rows[ q + 1 ] - y, dz = rows[ q + 2 ] - z, all = dx * dx + dy * dy + dz * dz, own = rows[ q + 3 ] * rows[ q + 3 ];
		if ( all * nearer - own > next || rows[ q + 10 ] > 0 || rows[ q + 4 ] * ux + rows[ q + 5 ] * uy + rows[ q + 6 ] * uz < 0.3 ) continue;
		const d = all - ( ( dx * ax + dy * ay + dz * az ) ** 2 + ( dx * rows[ q + 7 ] + dy * rows[ q + 8 ] + dz * rows[ q + 9 ] ) ** 2 ) * short / 2 - own;
		if ( d < far ) { b = a; next = far; a = k; far = d; } else if ( d < next ) { b = k; next = d; }

	}
	return { a, b, far, next };

}

/** Writes one side down, from `o` on. */
function sided( out: Float32Array, o: number, { n, d, kind, sign, vent = 0 }: Plane, other: number ): void {

	out[ o ] = n[ 0 ]; out[ o + 1 ] = n[ 1 ]; out[ o + 2 ] = n[ 2 ]; out[ o + 3 ] = d;
	out[ o + 4 ] = kind; out[ o + 5 ] = other; out[ o + 6 ] = sign; out[ o + 7 ] = vent;

}

/** Writes the corners of a stone down, from `o` on; and where they end. */
function cornered( out: Float32Array, o: number, of: Float64Array, stone: number ): number {

	for ( let c = 0; c < of.length; c += 3, o += CORNER ) { out[ o ] = of[ c ]; out[ o + 1 ] = of[ c + 1 ]; out[ o + 2 ] = of[ c + 2 ]; out[ o + 3 ] = stone; }
	return o;

}

/** Breaks a shape. `large`: how much larger than told it stands; `second`: as it lies so long after it begins. */
export function broken( shape: Shape, { wide, least, drawn, coarse, over, tapers, scaled, laps, filled, deep, proud, slants, packed, vents, covers, up: high_, mixed, motley, nests: many }: Broken, large: number, second: number ): Cut {

	const { at, off, long, moments = 1, each = 1 } = shape, lines = at.length / 3 / long / moments, lot = lots( 10 ), moment = Math.min( Math.max( Math.round( second / each ), 0 ), moments - 1 ) * lines * long;
	// How thick the shape is under a point of it: how far the nearest other one lies that faces the other way. ( asked of a few points of many, and kept )
	const every = Math.max( 1, Math.round( lines * long * covers / 1600 ) ), some: number[] = [], thick = new Map<number, number>();
	for ( let n = 0, k = 0; n < lines; n ++ ) for ( let q = 0; q <= ( long - 1 ) * covers; q ++, k ++ ) if ( k % every === 0 ) some.push( ( moment + n * long + q ) * 3 );
	const thickAt = ( o: number ): number => {

		const known = thick.get( o );
		if ( known !== undefined ) return known;
		const x = at[ o ], y = at[ o + 1 ], z = at[ o + 2 ], nx = off[ o ], ny = off[ o + 1 ], nz = off[ o + 2 ];
		let nearest = Infinity;
		for ( let k = 0; k < some.length; k ++ ) { const p = some[ k ]; if ( off[ p ] * nx + off[ p + 1 ] * ny + off[ p + 2 ] * nz < - 0.3 ) nearest = Math.min( nearest, ( at[ p ] - x ) ** 2 + ( at[ p + 1 ] - y ) ** 2 + ( at[ p + 2 ] - z ) ** 2 ); }
		const found = large * Math.sqrt( nearest );
		thick.set( o, found );
		return found;

	};
	const heights = some.map( ( p ) => at[ p + 1 ] ), ground = Math.min( ...heights ), top = ground + ( Math.max( ...heights ) - ground ) * high_;
	// How near a place is to where the shape crumbles, 0 to 1; and how wide a stone may be there.
	const middle = [ 0, 1, 2 ].map( ( c ) => some.reduce( ( sum, p ) => sum + at[ p + c ], 0 ) / some.length ), reached = ( p: number ) => Math.sqrt( ( at[ p ] - middle[ 0 ] ) ** 2 + ( at[ p + 1 ] - middle[ 1 ] ) ** 2 + ( at[ p + 2 ] - middle[ 2 ] ) ** 2 ), farthest = Math.max( ...some.map( reached ) );
	const endsAt = ( p: number, along: number ) => tapers === 0 ? 0 : Math.abs( tapers ) * ( tapers > 0 ? 1 - along : reached( p ) / farthest );
	// Which way the shape runs at a place where its lines leave it: along a limb, the way in which it does not bend. That is the way across which the ways out of it round about lie (the least of the axes of their spread), pointing up, or away from the middle where it lies flat.
	const runs = new Map<number, Vec>(), runsAt = ( o: number ): Vec => {

		if ( ! runs.has( o ) ) {

			const m = [ 0.04, 0, 0, 0, 0, 0, 0, 0, 0.04 ];
			let sum = 0;
			for ( const p of some ) {

				const w = Math.max( 1 - ( ( at[ p ] - at[ o ] ) ** 2 + ( at[ p + 1 ] - at[ o + 1 ] ) ** 2 + ( at[ p + 2 ] - at[ o + 2 ] ) ** 2 ) * ( large / ( 1.6 * wide ) ) ** 2, 0 );
				if ( w > 0 ) sum += w;
				for ( let k = 0; k < 9 && w > 0; k ++ ) m[ k ] += w * off[ p + Math.floor( k / 3 ) ] * off[ p + k % 3 ];

			}
			let v: Vec = [ 0.3, 0.9, 0.3 ];
			for ( let k = 0; k < 40; k ++ ) v = unit( [ 0, 1, 2 ].map( ( r ) => 1.1 * v[ r ] - ( m[ r * 3 ] * v[ 0 ] + m[ r * 3 + 1 ] * v[ 1 ] + m[ r * 3 + 2 ] * v[ 2 ] ) / Math.max( sum, 1 ) ) );
			const out = Math.abs( v[ 1 ] ) > 0.7 ? v[ 1 ] : v[ 0 ] * ( at[ o ] - middle[ 0 ] ) + v[ 2 ] * ( at[ o + 2 ] - middle[ 2 ] );
			runs.set( o, out < 0 ? v.map( ( c ) => - c ) as unknown as Vec : v );

		}
		return runs.get( o )!;

	};
	// Where a seat would be, which way is off the shape there and which way along it, in plain numbers: most are tried in vain. `start`: the point of the line before it.
	let start = 0, x = 0, y = 0, z = 0, offX = 0, offY = 0, offZ = 0, goX = 0, goY = 0, goZ = 0, wayX = 0, wayY = 0, wayZ = 0;
	const tries = ( line: number, along: number ) => {

		const k = Math.min( along * ( long - 1 ), long - 1.001 ), i = Math.floor( k ), t = k - i, a = ( moment + line * long + i ) * 3, b = a + 3;
		start = a;
		x = ( at[ a ] + ( at[ b ] - at[ a ] ) * t ) * large; y = ( at[ a + 1 ] + ( at[ b + 1 ] - at[ a + 1 ] ) * t ) * large; z = ( at[ a + 2 ] + ( at[ b + 2 ] - at[ a + 2 ] ) * t ) * large;
		wayX = at[ b ] - at[ a ]; wayY = at[ b + 1 ] - at[ a + 1 ]; wayZ = at[ b + 2 ] - at[ a + 2 ];
		const step = Math.sqrt( wayX * wayX + wayY * wayY + wayZ * wayZ ) || 1;
		wayX /= step; wayY /= step; wayZ /= step;
		offX = off[ a ] + ( off[ b ] - off[ a ] ) * t; offY = off[ a + 1 ] + ( off[ b + 1 ] - off[ a + 1 ] ) * t; offZ = off[ a + 2 ] + ( off[ b + 2 ] - off[ a + 2 ] ) * t;
		// (what is filled has others straight under its lines: the way out of it is square to them)
		if ( filled > 0 ) { const slips = offX * wayX + offY * wayY + offZ * wayZ; offX -= wayX * slips; offY -= wayY * slips; offZ -= wayZ * slips; }
		const out = Math.sqrt( offX * offX + offY * offY + offZ * offZ ) || 1;
		offX /= out; offY /= out; offZ /= out;
		goX = wayX; goY = wayY; goZ = wayZ;
		if ( covers < 1 ) [ goX, goY, goZ ] = runsAt( a );
		if ( filled > 0 ) return;
		const lean = offX * goX + offY * goY + offZ * goZ;
		goX -= offX * lean; goY -= offY * lean; goZ -= offZ * lean;
		const goes = Math.sqrt( goX * goX + goY * goY + goZ * goZ ) || 1;
		goX /= goes; goY /= goes; goZ /= goes;

	};
	/** The seat that was tried last. */
	const seated = ( line: number, far: number, own: number, ends: number ): Seat => ( { at: [ x, y, z ], off: [ offX, offY, offZ ], along: [ goX, goY, goZ ], way: [ wayX, wayY, wayZ ], line, far, wide: own, under: 0, ends, lower: false, vent: 0 } );
	// (all is as much shorter along the lines as the stones are longer there; `nearer`: no way is shorter than this part of it)
	const short = 1 - 1 / ( drawn * drawn ), nearer = 1 / Math.max( drawn * drawn, 1 );
	// The seats, size after size: each size stops when so many tries in a row find no room, the large ones soon, so that a few of them lie among many that are small.
	const seats: Seat[] = [], SIZES = 9, UNDER = 0.36, inside = Math.round( 40 * filled ), grid = new Map<number, number[]>(), cell = 2 * wide * Math.max( drawn, 1 ), keyOf = ( i: number, j: number, k: number ) => ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512;
	/** Whether there is room for a stone where one was tried last. */
	const roomFor = ( own: number ): boolean => {

		const px = x, py = y, pz = z, ax = goX, ay = goY, az = goZ, cx = Math.floor( px / cell ), cy = Math.floor( py / cell ), cz = Math.floor( pz / cell );
		for ( let i = cx - 1; i <= cx + 1; i ++ ) for ( let j = cy - 1; j <= cy + 1; j ++ ) for ( let k = cz - 1; k <= cz + 1; k ++ ) {

			const there = grid.get( keyOf( i, j, k ) );
			if ( there ) for ( let n = 0; n < there.length; n ++ ) {

				const { at: to, along, wide: other } = seats[ there[ n ] ], least = ( 0.92 * ( own + other ) ) ** 2, dx = to[ 0 ] - px, dy = to[ 1 ] - py, dz = to[ 2 ] - pz, all = dx * dx + dy * dy + dz * dz;
				if ( all * nearer < least && all - ( ( dx * ax + dy * ay + dz * az ) ** 2 + ( dx * along[ 0 ] + dy * along[ 1 ] + dz * along[ 2 ] ) ** 2 ) * short / 2 < least ) return false;

			}

		}
		return true;

	};
	for ( let s = 0; s <= SIZES; s ++ ) {

		const size = wide * ( least / wide ) ** ( s / ( SIZES - 1 ) ), patience = s === SIZES ? inside : Math.round( 5 + 60 * Math.max( ( s / ( SIZES - 1 ) ) ** 2.5, coarse ) );
		for ( let missed = 0; missed < patience && seats.length < 2600; ) {

			const line = Math.floor( lot() * lines ), far = lot() * covers;
			let own = size * ( 0.88 + 0.24 * lot() ), under = 0, room: boolean;
			tries( line, far );
			const ends = endsAt( start, far );
			if ( s === SIZES ) {

				// (under the outer ones, toward the middle: as wide as there is room)
				const thick_ = thickAt( ( moment + line * long + Math.round( far * ( long - 1 ) ) ) * 3 );
				under = thick_ < Infinity ? UNDER * thick_ : 0;
				own = Math.min( 0.6 * wide, 0.5 * under ) * ( 0.8 + 0.5 * lot() );
				x -= offX * under; y -= offY * under; z -= offZ * under;
				room = own > least && roomFor( own );

			} else room = Math.max( 1.13 * wide * ( 1 - ends ) ** 1.6, 1.2 * least ) >= own && ( high_ >= 1 || at[ start + 1 ] <= top ) && roomFor( own ) && over * thickAt( start ) >= 2 * own;
			if ( ! room ) { missed ++; continue; }
			missed = 0;
			const one = seated( line, far, own, ends ), key = keyOf( Math.floor( x / cell ), Math.floor( y / cell ), Math.floor( z / cell ) ), there = grid.get( key );
			one.under = under;
			if ( there ) there.push( seats.length ); else grid.set( key, [ seats.length ] );
			seats.push( one );

		}

	}
	// (the earth they are set in: pieces of one size, that close among themselves and lie under all of them)
	const stoned = seats.length;
	for ( let missed = 0; packed > 0 && missed < 300 && seats.length < 3600; ) {

		const line = Math.floor( lot() * lines ), far = lot() * covers;
		tries( line, far );
		const one = seated( line, far, 0.45 * wide, endsAt( start, far ) );
		one.lower = true;
		let fits = high_ >= 1 || y <= top * large;
		for ( let k = stoned; k < seats.length && fits; k ++ ) { const { at: to, off: up } = seats[ k ]; fits = ( x - to[ 0 ] ) ** 2 + ( y - to[ 1 ] ) ** 2 + ( z - to[ 2 ] ) ** 2 > one.wide * one.wide || offX * up[ 0 ] + offY * up[ 1 ] + offZ * up[ 2 ] < 0; }
		if ( fits ) { seats.push( one ); missed = 0; } else missed ++;

	}
	const embers = seats.length;
	const laid: Laid = { rows: new Float64Array( ( embers + 1 ) * ROW ), short, nearer }, { rows } = laid;
	seats.forEach( ( { at: p, wide: own, off: up, along, under }, i ) => rows.set( [ ...p, own, ...up, ...along, under ], i * ROW ) );
	// (the embers: each under the line between two large ones that lie side by side, about as near to one as to the other)
	const sparks = lots( 16 ), GAP = 0.005 * large, opened = new Map<number, { with_: number; ember: number }>(), outer = Math.max( ...some.map( ( p ) => Math.hypot( at[ p ], at[ p + 1 ], at[ p + 2 ] ) ) ) * large;
	for ( let n = 0, tried = 0; n < vents && tried < 4000; tried ++ ) {

		const line = Math.floor( sparks() * lines ), along = covers * sparks() ** 1.6;
		tries( line, along );
		const near = Math.sqrt( x * x + y * y + z * z ) / outer;
		if ( sparks() < near ) continue;
		// (it is put down behind the others for as long as it is asked about)
		rows.set( [ x, y, z, 0, offX, offY, offZ, goX, goY, goZ, 0 ], embers * ROW );
		const { a, b, far, next } = nearest( laid, embers, stoned ), ends = endsAt( start, along );
		if ( b < 0 || next - far > 0.3 * seats[ a ].wide ** 2 || Math.min( seats[ a ].wide, seats[ b ].wide ) < 0.5 * wide * ( 1 - ends ) || opened.has( a ) || opened.has( b ) ) continue;
		const one = seated( line, along, 0.22 * wide, ends );
		between( laid, a, b );
		if ( Math.abs( dot( way, one.along ) ) > 0.6 * Math.hypot( ...way ) ) continue;
		one.lower = true;
		one.vent = ( 1 - 0.75 * near ) * ( 0.6 + 0.4 * sparks() );
		opened.set( a, { with_: b, ember: seats.length } );
		opened.set( b, { with_: a, ember: seats.length } );
		seats.push( one );
		n ++;

	}
	// The planes between neighbours: each is told to both, from either side.
	const planes: Plane[][] = seats.map( ( { off: up, along, wide: own, under, lower, vent } ) => {

		const all: Plane[] = [], reach = ( n: Vec ) => own * Math.sqrt( 1 + ( drawn * drawn - 1 ) * dot( n, along ) ** 2 ), add = ( n: Vec, d: number, kind: number ) => all.push( { n, d, kind, other: - 1, sign: lot() < 0.5 ? 1 : - 1, far: - 1 } );
		if ( lower ) {

			if ( vent > 0 ) return all;
			add( up, packed, END );
			add( up.map( ( v ) => - v ) as unknown as Vec, deep, END );
			for ( let k = 0; k < 12; k ++ ) { const a = 0.5236 * k, across = cross( along, up ), n = along.map( ( v, c ) => v * Math.cos( a ) + across[ c ] * Math.sin( a ) ) as unknown as Vec; add( n, 1.5 * own, END ); }
			return all;

		}
		// (its old outside: one broad face that leans a little, so that no two stones lie in one plane, and two that slope away from it, no steeper than it is thick. Some stand out far, most hardly)
		const turn = 2 * Math.PI * lot(), side = cross( along, up ), stands = proud * ( 0.35 + 2.4 * lot() ** 4 ) + 0.06 * own * ( 1 + lot() ), reaches = Math.min( deep, 3 * own ), slopes = Math.min( ( reaches + stands ) / own, 1 );
		for ( let k = 0; k < 3; k ++ ) {

			const a = turn + k * 2.09 + 0.7 * lot(), lean = slopes * ( k === 0 ? 0.25 * lot() : 0.35 + 0.6 * lot() ), p = lean * Math.cos( a ) + scaled, q = lean * Math.sin( a ), n = unit( [ up[ 0 ] + p * along[ 0 ] + q * side[ 0 ], up[ 1 ] + p * along[ 1 ] + q * side[ 1 ], up[ 2 ] + p * along[ 2 ] + q * side[ 2 ] ] );
			add( n, under > 0 ? 1.3 * reach( n ) : ( stands + ( k === 0 ? 0 : lean * own * ( 0.3 + 0.6 * lot() ) ) ) * dot( n, up ), under > 0 ? END : SKIN );

		}
		add( unit( up.map( ( v, c ) => - v + ( 0.2 * ( lot() - 0.5 ) - scaled ) * along[ c ] + 0.2 * ( lot() - 0.5 ) * side[ c ] ) ), reaches * ( 0.8 + 0.4 * lot() ), END );
		// (and where it has no neighbour it ends as a lump does)
		for ( let k = 0; k < 10; k ++ ) {

			// (told out in numbers: each has chances of its own for each of the three)
			const lean = 0.35 + 2 * slants, one = turn + ( k + 0.7 * lot() ) * 0.6283, nx = Math.cos( one ) * along[ 0 ] + Math.sin( one ) * side[ 0 ] + lean * ( lot() - 0.5 ) * up[ 0 ], two = turn + ( k + 0.7 * lot() ) * 0.6283, ny = Math.cos( two ) * along[ 1 ] + Math.sin( two ) * side[ 1 ] + lean * ( lot() - 0.5 ) * up[ 1 ], three = turn + ( k + 0.7 * lot() ) * 0.6283, nz = Math.cos( three ) * along[ 2 ] + Math.sin( three ) * side[ 2 ] + lean * ( lot() - 0.5 ) * up[ 2 ], n = unit( [ nx, ny, nz ] );
			add( n, reach( n ) * ( 1.6 + 0.4 * lot() ), END );

		}
		return all;

	} );
	const found = new Int32Array( embers );
	for ( let i = 0; i < embers; i ++ ) for ( let k = 0, many = around( laid, i, i < stoned ? stoned : embers, found ); k < many; k ++ ) {

		const j = found[ k ], far = between( laid, i, j );
		if ( far > NEAR * ( rows[ i * ROW + 3 ] + rows[ j * ROW + 3 ] ) || far < 1e-6 ) continue;
		const a = seats[ i ], b = seats[ j ], steep = Math.sqrt( way[ 0 ] * way[ 0 ] + way[ 1 ] * way[ 1 ] + way[ 2 ] * way[ 2 ] ), share = ( far * far + a.wide * a.wide - b.wide * b.wide ) / ( 2 * far * far ), leant = slants > 0 ? 2 * slants * ( lot() - 0.5 ) : 0;
		const nx = way[ 0 ] / steep + 0.26 * ( lot() - 0.5 ) + leant * a.off[ 0 ], ny = way[ 1 ] / steep + 0.26 * ( lot() - 0.5 ) + leant * a.off[ 1 ], nz = way[ 2 ] / steep + 0.26 * ( lot() - 0.5 ) + leant * a.off[ 2 ], one = Math.sqrt( nx * nx + ny * ny + nz * nz ), n: Vec = [ nx / one, ny / one, nz / one ], all = dot( n, b.at ) - dot( n, a.at ), at_ = all * Math.min( Math.max( share, 0.12 ), 0.88 );
		// (the end that is lifted goes on over the other's foot; but where the two stand open)
		const open = vents > 0 ? opened.get( i ) : undefined, ember = open?.with_ === j ? open.ember : - 1, vent = ember < 0 ? 0 : seats[ ember ].vent, lifts = laps * drawn * Math.sign( scaled );
		planes[ i ].push( { n, d: at_ + ( ember < 0 ? a.wide * Math.max( - lifts * dot( n, a.along ), 0 ) : - GAP ), kind: BREAK, other: j, sign: 1, far, vent } );
		planes[ j ].push( { n: [ - n[ 0 ], - n[ 1 ], - n[ 2 ] ], d: all - at_ + ( ember < 0 ? b.wide * Math.max( lifts * dot( n, b.along ), 0 ) : - GAP ), kind: BREAK, other: i, sign: - 1, far, vent } );
		if ( ember >= 0 ) {

			// (it lies along the line between the two, no wider than that, and as deep as they reach however they lean)
			const { at: here, off: up } = seats[ ember ], aside = unit( n.map( ( v, c ) => v - up[ c ] * dot( n, up ) ) ), goes = cross( aside, up ), from = at_ - dot( n, here.map( ( v, c ) => v - a.at[ c ] ) ), half = 0.35 * drawn * Math.min( a.wide, b.wide ), sunk = 0.3 * deep + 0.7 * Math.abs( scaled ) * drawn * Math.max( a.wide, b.wide );
			for ( const [ way_, d ] of [ [ up, - sunk ], [ up.map( ( v ) => - v ), sunk + deep ], [ aside, from + 1.5 * GAP ], [ aside.map( ( v ) => - v ), 1.5 * GAP - from ], [ goes, half ], [ goes.map( ( v ) => - v ), half ] ] as [ Vec, number ][] ) planes[ ember ].push( { n: way_, d, kind: END, other: - 1, sign: 1, far: 0 } );

		}

	}
	const bodies = planes.map( ( all, i ) => hewn( [ ...all.slice( 0, 14 ), ...all.slice( 14 ).sort( ( a, b ) => a.far - b.far ).slice( 0, 40 ) ], seats[ i ].wide ) );
	const there = seats.map( ( _, i ) => i ).filter( ( i ) => bodies[ i ] ), place = new Map( there.map( ( i, k ) => [ i, k ] ) );

	// Which come loose together: those round one of a few. How far each is from that one, and on which side of it along the lines.
	const nests: number[] = [], far_ = ( a: number, b: number ) => { const p = seats[ a ].at, q = seats[ b ].at; return Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ); }, alone = there.map( () => Infinity );
	// (each new one lies where it is farthest to all the others)
	for ( let n = 0; n < Math.min( many, there.length ); n ++ ) {

		const next = n === 0 ? 0 : alone.reduce( ( best, v, k ) => v > alone[ best ] ? k : best, 0 );
		nests.push( there[ next ] );
		for ( let k = 0; k < there.length; k ++ ) alone[ k ] = Math.min( alone[ k ], far_( there[ k ], there[ next ] ) );

	}
	const wideOf = Math.max( ...alone, 1e-6 );
	// (and the beds of each such part lie their own way)
	const beds = nests.map( ( _, n ) => { const its = lots( 13 + n ); return unit( anyWay( its ).map( ( v, c ) => ACROSS[ c ] + 1.6 * mixed * v ) ); } );
	// In which order they come, and go: along the way of a body that moves, from the middle outward where all lies flat, else from the foot up; the large ones before the small.
	const flat = Math.max( ...heights ) - ground < 1e-3, height = there.map( ( i ) => flat ? Math.hypot( ...seats[ i ].at ) : seats[ i ].at[ 1 ] ), low = Math.min( ...height ), high = Math.max( ...height, low + 1e-6 );
	const ranked = ( of: ( k: number ) => number ): number[] => { const by = there.map( ( _, k ) => ( { k, v: of( k ) } ) ).sort( ( a, b ) => a.v - b.v ), out: number[] = []; by.forEach( ( { k }, r ) => { out[ k ] = ( r + 0.5 ) / by.length; } ); return out; };
	// (an ember takes chances of its own, so that the stones are the same without it)
	const chance = ( k: number ) => seats[ there[ k ] ].vent > 0 ? sparks() : lot(), comes = ranked( ( k ) => { const s = seats[ there[ k ] ]; return ( moments > 1 ? 1 - s.far : ( height[ k ] - low ) / ( high - low ) ) + 0.35 * ( 1 - s.wide / wide ) + 0.3 * chance( k ) - ( s.lower ? 0.6 : 0 ); } ), goes = ranked( ( k ) => ( height[ k ] - low ) / ( high - low ) + 0.9 * chance( k ) );

	// (of which colour it is: 0 that of most of them, or one of three others; and how light, as what is behind the point)
	const tones = there.map( ( _, k ) => { const its = chance( k ), which = its < motley ? 1 + Math.floor( 3 * its / motley ) : 0; return which + 0.98 * chance( k ); } );
	// (which stones lie on each piece of the earth under them, those first that are nearest to its middle: what is seen of it between them it can only tell by them)
	const lies = there.map( ( i ): number[] => {

		const { at: p, wide: own, lower, vent } = seats[ i ];
		if ( ! lower || vent > 0 ) return [];
		return there.filter( ( j ) => j < stoned ).map( ( j ) => { const [ x, y, z ] = seats[ j ].at; return { j, far: Math.max( ...bodies[ j ]!.planes.map( ( { n, d } ) => n[ 0 ] * ( p[ 0 ] - x ) + n[ 1 ] * ( p[ 1 ] - y ) + n[ 2 ] * ( p[ 2 ] - z ) - d ) ) }; } ).filter( ( { far } ) => far < 2.2 * own ).sort( ( a, b ) => a.far - b.far ).slice( 0, ON ).map( ( { j } ) => place.get( j )! );

	} );
	const count = there.length, stones = new Float32Array( count * STONE ), sides = new Float32Array( SIDE * there.reduce( ( sum, i, k ) => sum + bodies[ i ]!.planes.length + lies[ k ].length, 0 ) ), corners = new Float32Array( CORNER / 3 * there.reduce( ( sum, i ) => sum + bodies[ i ]!.corners.length, 0 ) );
	// (how far it is from each point of a line that moves to its end)
	const left = new Float64Array( moments > 1 ? lines * long : 0 );
	for ( let k = left.length - 1; k >= 0; k -- ) if ( k % long < long - 1 ) { const a = ( moment + k ) * 3; left[ k ] = left[ k + 1 ] + Math.hypot( at[ a + 3 ] - at[ a ], at[ a + 4 ] - at[ a + 1 ], at[ a + 5 ] - at[ a + 2 ] ); }
	let side_ = 0, corner = 0;
	there.forEach( ( i, k ) => {

		const { at: p, off: up, way: along, line, far, wide: own } = seats[ i ], { planes: all, corners: own_ } = bodies[ i ]!;
		let nest = 0, nearest = Infinity;
		for ( let n = 0; n < nests.length; n ++ ) { const d = far_( nests[ n ], i ); if ( d < nearest ) { nest = n; nearest = d; } }
		// (a line that moves is walked along from its end, so that no stone is drawn out where the shape is: how far that is, in its own room)
		let walked = far;
		if ( moments > 1 ) { const q = Math.min( Math.floor( far * ( long - 1 ) ), long - 2 ), a = line * long + q; walked = left[ a + 1 ] + ( left[ a ] - left[ a + 1 ] ) * ( 1 - far * ( long - 1 ) + q ); }
		stones.set( [ ...p, own, ...along, walked, ...up, comes[ k ], line, side_, all.length, nest, seats[ i ].under > 0 || seats[ i ].lower ? 0 : 1 - ( nearest / wideOf ) ** 4, dot( seats[ nests[ nest ] ].at.map( ( v, c ) => p[ c ] - v ), along ) / wideOf, goes[ k ], 0, ...beds[ nest ], seats[ i ].under, seats[ i ].ends, seats[ i ].under > 0 || seats[ i ].lower ? - 1 - tones[ k ] : tones[ k ], seats[ i ].vent, lies[ k ].length ], k * STONE );
		for ( const one of all ) sided( sides, SIDE * side_ ++, one, one.kind === BREAK ? place.get( one.other ) ?? - 1 : - 1 );
		for ( const other of lies[ k ] ) sides.set( [ 0, 0, 0, 0, LIES, other, 0, 0 ], SIDE * side_ ++ );
		corner = cornered( corners, corner, own_, k );

	} );
	return { count, stones, sides, corners };

}

/** A shape that is one blade, struck out of one piece of flint on both its faces: a body as wide as the shape is all along it, `deep` to either side at its widest and thin at its edges, and out of that the scars of the flakes, about `struck` wide, metres. They were struck off from both edges and run as far as the middle, where they meet in a ridge; along the edges is a second row of small ones. By its foot some of the old outside is left. */
export function knapped( shape: Shape, { deep, struck }: { deep: number; struck: number }, large: number ): Cut {

	const { at, off, long } = shape, lines = at.length / 3 / long / ( shape.moments ?? 1 ), lot = lots( 12 ), point = ( line: number, k: number ): Vec => [ 0, 1, 2 ].map( ( c ) => at[ ( line * long + k ) * 3 + c ] * large ) as unknown as Vec;
	const less = ( a: Vec, b: Vec ) => a.map( ( v, c ) => v - b[ c ] ) as unknown as Vec, mean = ( k: number ): Vec => { const sum = [ 0, 0, 0 ]; for ( let line = 0; line < lines; line ++ ) point( line, k ).forEach( ( v, c ) => { sum[ c ] += v / lines; } ); return sum as unknown as Vec; };
	// which way it runs, which way its edges lie, and how wide it is all along
	const half = ( long - 1 ) >> 1, foot = mean( 0 ), length = Math.hypot( ...less( mean( long - 1 ), foot ) ), along = unit( less( mean( long - 1 ), foot ) );
	const across = Array.from( { length: lines }, ( _, line ) => less( point( line, half ), mean( half ) ) ).reduce( ( a, b ) => Math.hypot( ...a ) >= Math.hypot( ...b ) ? a : b ), side = unit( across.map( ( v, c ) => v - along[ c ] * dot( across, along ) ) ), up = cross( side, along );
	const wides = Array.from( { length: long }, ( _, k ) => Math.max( ...Array.from( { length: lines }, ( _, line ) => Math.abs( dot( less( point( line, k ), mean( k ) ), side ) ) ) ) ), widest = Math.max( ...wides );
	const wideAt = ( far: number ) => { const k = Math.min( Math.max( far / length, 0 ), 0.9999 ) * ( long - 1 ), i = Math.floor( k ); return wides[ i ] + ( wides[ i + 1 ] - wides[ i ] ) * ( k - i ); };
	// (told from where the middle of its first line is: that carries it)
	const own = point( 0, half ), from = less( foot, own ), place = ( far: number, out: number, high: number ): Vec => [ 0, 1, 2 ].map( ( c ) => from[ c ] + far * along[ c ] + out * side[ c ] + high * up[ c ] ) as unknown as Vec;
	const PARTS = 5, thick = deep / widest, planes: Plane[] = [ { n: along.map( ( v ) => - v ) as unknown as Vec, d: - dot( from, along ), kind: SKIN, other: - 1, sign: 1, far: 0 } ];
	for ( let k = 0; k < PARTS; k ++ ) for ( const face of [ 1, - 1 ] ) for ( const edge of [ 1, - 1 ] ) {

		const a = length * k / PARTS, wide = wideAt( a ), n = unit( [ 0, 1, 2 ].map( ( c ) => edge * side[ c ] + face * up[ c ] / thick - along[ c ] * ( wideAt( a + length / PARTS ) - wide ) * PARTS / length ) );
		planes.push( { n, d: dot( n, place( a, edge * wide, 0 ) ), kind: k === 0 ? SKIN : END, other: - 1, sign: 1, far: 0 } );

	}
	const body = hewn( planes, deep )!, sides = body.planes.flatMap( ( p ) => told( p ) );
	// a scar: from an edge inward over one face, deepest near the edge, where it was struck. The less it rises, the more it takes off the middle
	const scar = ( far: number, edge: number, face: number, wide: number, reach: number, low: number, turns: number, rises: number ) => {

		const here = wideAt( far ), out = unit( [ 0, 1, 2 ].map( ( c ) => face * up[ c ] + edge * thick * side[ c ] ) ), in_ = unit( [ 0, 1, 2 ].map( ( c ) => face * rises * thick * up[ c ] - edge * side[ c ] + turns * along[ c ] ) );
		const round = ( wide * wide / 4 + low * low ) / ( 2 * low ), begins = place( far, edge * here, 0 ).map( ( v, c ) => v + out[ c ] * ( round - low ) ), ends = begins.map( ( v, c ) => v + in_[ c ] * reach + out[ c ] * low * 0.6 );
		sides.push( ...begins.map( ( v, c ) => ( v + ends[ c ] ) / 2 ), round, FLAKE, ...ends.map( ( v, c ) => ( v - begins[ c ] ) / 2 ) );

	};
	for ( const face of [ 1, - 1 ] ) for ( const edge of [ 1, - 1 ] ) {

		for ( let far = struck * lot(); far < length; ) {

			const here = wideAt( far ) / widest, wide = struck * ( 0.7 + 0.9 * lot() ** 2 ) * ( 0.35 + 0.65 * here );
			if ( far > 0.16 * length || lot() < 0.45 ) scar( far, edge, face, wide, wideAt( far ) * ( 0.7 + 0.8 * lot() ), deep * ( 0.14 + 0.24 * lot() ) * ( 0.4 + 0.6 * here ), 0.7 * ( lot() - 0.4 ), 0.62 + 0.33 * lot() );
			far += wide * ( 0.55 + 0.25 * lot() );

		}
		for ( let far = 0.3 * struck * lot(); far < length; ) {

			const wide = struck * ( 0.25 + 0.45 * lot() ** 2 );
			if ( lot() < 0.75 ) scar( far, edge, face, wide, wide * ( 0.2 + 1.2 * lot() ), wide * ( 0.07 + 0.1 * lot() ), 0.6 * ( lot() - 0.5 ), 1 );
			far += wide * ( 0.6 + 0.7 * lot() );

		}

	}
	const way = unit( less( point( 0, half + 1 ), own ) ), corners: number[] = [];
	for ( let c = 0; c < body.corners.length; c += 3 ) corners.push( body.corners[ c ], body.corners[ c + 1 ], body.corners[ c + 2 ], 0 );
	return { count: 1, stones: Float32Array.from( [ ...own, deep, ...way, half / ( long - 1 ), ...unit( [ 0, 1, 2 ].map( ( c ) => off[ half * 3 + c ] ) ), 0.5, 0, 0, sides.length / SIDE, 0, 1, 0, 0.5, 0, ...ACROSS, 0, 0, 0.7, 0, 0 ] ), sides: Float32Array.from( sides ), corners: Float32Array.from( corners ) };

}
