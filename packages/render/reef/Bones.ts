// A great whale's skeleton, as a body for a reef to grow over ( Rock.ts ).
//
// It lies on its belly, as it came down: the lower jaws have fallen open to either side of the
// skull, the ribs stand in the sand like the posts of a hall and still carry the back, and behind
// them the spine sinks until the sand has it. A few ribs have come down and lie beside it. In a whale
// with baleen a quarter of the length is skull, fifteen or so pairs of ribs hang from the back, and of
// some sixty vertebrae those over the loins have the longest blades.
import { type Rng, mulberry32, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';

export interface Whale {
	/** from the tip of its jaws to the end of its tail, metres */
	long: number;
	/** the share of its ribs that has come down, and how far its vertebrae have slipped out of line, 0 to 1 */
	fallen: number;
	slipped: number;
	/** over how much one bone flows into the next it touches, metres */
	blend: number;
}

/** A length of bone between two points, its radius at either; `flat`: how thick it is along `thin` against its width; `one`: the bone it is a length of. */
interface Shaft { a: Vec; b: Vec; ra: number; rb: number; thin: Vec; flat: number; one?: object }
/** The body of a vertebra: a drum with a waist, its middle, its axis, half its length and its radius. */
interface Drum { at: Vec; axis: Vec; half: number; radius: number }

type Bone = Shaft | Drum;

const UP: Vec = [ 0, 1, 0 ];

/** How far a point lies from a bone, metres, below 0 inside; exact on its skin, near enough round it. */
function away( bone: Bone, x: number, y: number, z: number ): number {

	if ( 'half' in bone ) {

		const { at, axis, half, radius } = bone, dx = x - at[ 0 ], dy = y - at[ 1 ], dz = z - at[ 2 ], s = dx * axis[ 0 ] + dy * axis[ 1 ] + dz * axis[ 2 ], q = Math.min( 1, Math.abs( s ) / half ), off = Math.sqrt( Math.max( 0, dx * dx + dy * dy + dz * dz - s * s ) );
		const round = 0.16 * radius, a = Math.abs( s ) - half + round, b = off - radius * ( 0.82 + 0.18 * q * q ) + round;
		return Math.min( 0, Math.max( a, b ) ) + Math.hypot( Math.max( 0, a ), Math.max( 0, b ) ) - round;

	}
	const { a, b, ra, rb, thin, flat } = bone, ex = b[ 0 ] - a[ 0 ], ey = b[ 1 ] - a[ 1 ], ez = b[ 2 ] - a[ 2 ], px = x - a[ 0 ], py = y - a[ 1 ], pz = z - a[ 2 ];
	const t = Math.max( 0, Math.min( 1, ( px * ex + py * ey + pz * ez ) / ( ex * ex + ey * ey + ez * ez ) ) ), dx = px - t * ex, dy = py - t * ey, dz = pz - t * ez, r = ra + ( rb - ra ) * t;
	const e = dx * thin[ 0 ] + dy * thin[ 1 ] + dz * thin[ 2 ], rest = Math.max( 0, dx * dx + dy * dy + dz * dz - e * e ), k = Math.sqrt( rest + ( e / flat ) ** 2 ) / r;
	return k < 0.2 ? - r * flat * ( 1 - k ) : k * ( k - 1 ) * r / Math.sqrt( rest / ( r * r ) + ( e / ( flat * flat * r ) ) ** 2 );

}

/** A bone that bends: through several points, each with its radius. */
const bent = ( points: readonly Vec[], radii: readonly number[], thin: Vec, flat: number ): Shaft[] => points.slice( 1 ).map( ( b, i ) => ( { a: points[ i ], b, ra: radii[ i ], rb: radii[ i + 1 ], thin, flat, one: points } ) );

/** The skull and the lower jaws, the skull's hinge at the origin and its tip along x, for a whale twenty metres long. */
function skull( rng: Rng ): Bone[] {

	const out: Bone[] = [];
	for ( const s of [ - 1, 1 ] ) {

		const jaw = 0.16 * rng();
		out.push(
			// (the plates of the upper jaw, the two bars that run along it, the wings over the eyes)
			...bent( [ [ 0.85, 0.78, 0.5 * s ], [ 2.1, 0.78, 0.4 * s ], [ 3.5, 0.62, 0.22 * s ], [ 4.85, 0.32, 0.05 * s ] ], [ 0.46, 0.33, 0.19, 0.075 ], unit( [ 0.12, 1, 0.22 * s ] ), 0.26 ),
			...bent( [ [ 0.7, 1.12, 0.17 * s ], [ 1.4, 1.1, 0.24 * s ], [ 2.4, 0.98, 0.16 * s ], [ 3.8, 0.7, 0.1 * s ], [ 5, 0.33, 0.05 * s ] ], [ 0.12, 0.11, 0.105, 0.085, 0.045 ], UP, 0.75 ),
			...bent( [ [ 0.6, 1, 0.3 * s ], [ 0.78, 0.96, 0.8 * s ], [ 0.95, 0.8, 1.24 * s ] ], [ 0.36, 0.28, 0.2 ], unit( [ 0, 1, 0.3 * s ] ), 0.3 ),
			// (what holds the lower jaw, and its arm forward under the eye)
			...bent( [ [ 0.05, 0.72, 0.5 * s ], [ 0.3, 0.6, 0.95 * s ], [ 0.42, 0.46, 1.2 * s ] ], [ 0.34, 0.27, 0.23 ], UP, 0.8 ),
			...bent( [ [ 0.42, 0.55, 1.2 * s ], [ 0.95, 0.62, 1.3 * s ] ], [ 0.17, 0.08 ], UP, 0.8 ),
			{ a: [ - 0.24, 0.72, 0.13 * s ], b: [ - 0.16, 0.72, 0.13 * s ], ra: 0.15, rb: 0.16, thin: UP, flat: 1 },
			// (the lower jaw: a bow as long as the skull, on its side in the sand)
			...bent( [ [ 0.3, 0.24, 1.38 ], [ 1.15, 0.27, 1.78 ], [ 2.3, 0.24, 1.86 ], [ 3.5, 0.2, 1.52 ], [ 4.6, 0.15, 0.92 ], [ 5.35, 0.11, 0.42 ] ].map( ( [ x, y, z ] ) => [ x, y, ( z + jaw * x ) * s ] as Vec ), [ 0.2, 0.19, 0.165, 0.15, 0.13, 0.085 ], [ 0, 0, 1 ], 0.72 ),
			{ a: [ 1.25, 0.36, ( 1.76 + jaw ) * s ], b: [ 1.42, 0.56, ( 1.72 + jaw ) * s ], ra: 0.12, rb: 0.045, thin: [ 0, 0, 1 ], flat: 0.5 },
		);

	}
	// (the keel under the upper jaw, the case of the brain, and the shield that slopes up from the neck)
	out.push( ...bent( [ [ 0.5, 0.56, 0 ], [ 2.2, 0.62, 0 ], [ 4.4, 0.38, 0 ] ], [ 0.17, 0.12, 0.05 ], [ 0, 0, 1 ], 0.7 ) );
	out.push( { a: [ 0.05, 0.84, 0 ], b: [ 0.5, 0.86, 0 ], ra: 0.42, rb: 0.44, thin: UP, flat: 0.8 }, { a: [ - 0.12, 0.92, 0 ], b: [ 0.66, 1.3, 0 ], ra: 0.5, rb: 0.24, thin: unit( [ - 0.45, 0.9, 0 ] ), flat: 0.24 } );
	return out;

}

/** All its bones, its neck at the origin of the floor and its head along x. */
function skeleton( t: Whale, rng: Rng ): Bone[] {

	const k = t.long / 20, out: Bone[] = skull( rng ), ribs = 15, last = 57;
	const at: Vec = [ - 0.42, 0.78, 0 ];
	let head = 0;
	for ( let i = 0; i < last; i ++ ) {

		// (7 in the neck, thin as plates; 15 that bear ribs; 14 over the loins; the tail)
		const neck = i < 7, chest = i - 7, loin = smoothstep( 14, 26, i ), tail = Math.max( 0, ( i - 34 ) / ( last - 35 ) ), radius = neck ? 0.2 : mix( mix( 0.165, 0.215, loin ), 0.045, tail ** 1.15 ), half = neck ? 0.036 : mix( mix( 0.1, 0.185, smoothstep( 0, 14, chest ) ), 0.045, tail );
		const gap = neck ? 0.02 : 0.045 * ( 1 - 0.6 * tail );
		at[ 0 ] -= half + gap;
		// (the back: up from the skull to the chest, which the ribs carry, then down to the sand)
		const far = - at[ 0 ], back = mix( 0.78, 2.02, smoothstep( 0.2, 3.6, far ) ) * mix( 1, 0.13, smoothstep( 4.6, 10, far ) ), slope = Math.atan2( back - at[ 1 ], half * 2 );
		at[ 1 ] = back;
		head += 0.02 * gauss( rng ) * ( far > 6 ? 1.6 : 0.4 );
		at[ 2 ] += Math.sin( head ) * half * 2;
		const slip = t.slipped * ( far > 6 ? 1 : 0.35 ), p: Vec = [ at[ 0 ], at[ 1 ] + 0.03 * slip * gauss( rng ), at[ 2 ] + 0.06 * slip * gauss( rng ) ];
		const axis = unit( [ 1, - 0.8 * Math.sin( slope ) + 0.05 * slip * gauss( rng ), - Math.sin( head ) + 0.08 * slip * gauss( rng ) ] ), roll = ( far > 7 ? 0.5 : 0.08 ) * slip * gauss( rng ), upright = squareTo( [ 0, Math.cos( roll ), Math.sin( roll ) ], axis ), side = cross( axis, upright );
		out.push( { at: p, axis, half, radius } );
		// (the arch over the cord and the blade that stands on it, leaned back)
		const high = neck ? 0.16 : mix( 0.42, 0.74, smoothstep( 0, 16, chest ) ) * ( 1 - smoothstep( 0.05, 0.62, tail ) ), foot = along( p, upright, radius * 0.9 ), tip = along( along( foot, upright, high ), axis, - 0.42 * high );
		if ( high > 0.05 ) out.push( { a: foot, b: tip, ra: neck ? 0.05 : half * 0.72, rb: neck ? 0.03 : half * 0.8, thin: side, flat: 0.3 } );
		// (a blade to either side, longest over the loins)
		const wide = neck ? 0.2 : mix( 0.24, 0.52, loin ) * ( 1 - smoothstep( 0, 0.5, tail ) );
		for ( const s of [ - 1, 1 ] ) {

			const from = along( along( p, side, 0.8 * radius * s ), upright, chest < 15 ? 0.55 * radius : 0 ), to = along( along( from, side, wide * s * vary( rng, 0.05 ) ), upright, chest < 12 ? 0.08 : - 0.06 );
			if ( wide > 0.06 ) out.push( { a: from, b: to, ra: neck ? 0.05 : half * 0.62, rb: neck ? 0.04 : half * 0.78, thin: upright, flat: 0.3 } );
			if ( neck || chest >= ribs ) continue;
			// (a rib: out from the blade's end, round and down, straighter as it goes; the first are short, those of the middle longest)
			const q = chest / ( ribs - 1 ), length = mix( 1.35, 3.05, Math.sin( Math.PI * Math.min( 1, 0.12 + 0.95 * q ) ** 0.75 ) ) * vary( rng, 0.03 ), thick = mix( 0.062, 0.047, q ), down = rng() < t.fallen, steps = 11, points: Vec[] = [ along( to, side, - 0.04 * s ) ], radii = [ thick * 0.8 ];
			// (lying, it is the same bow on its side, a little way off)
			const lies = down ? { at: [ p[ 0 ] + 0.5 * gauss( rng ), 0.045, p[ 2 ] + s * mix( 1.7, 2.5, rng() ) ] as Vec, x: unit( [ gauss( rng ), 0, 1.4 * gauss( rng ) ] ) } : null, lean = mix( - 0.12, 0.42, q ) + 0.05 * gauss( rng );
			if ( lies ) points[ 0 ] = lies.at;
			for ( let j = 1; j <= steps; j ++ ) {

				const u = j / steps, a = mix( 0.35, - 1.86, ( 1 - Math.exp( - 2.3 * u ) ) / ( 1 - Math.exp( - 2.3 ) ) ), step = length / steps, c = Math.cos( a ) * step, d = Math.sin( a ) * step, was = points[ j - 1 ];
				points.push( lies ? [ was[ 0 ] + lies.x[ 0 ] * c - lies.x[ 2 ] * d, 0.05 + 0.02 * Math.sin( 3 * u ), was[ 2 ] + lies.x[ 2 ] * c + lies.x[ 0 ] * d ] : [ was[ 0 ] + d * lean, was[ 1 ] + d, was[ 2 ] + s * c ] );
				radii.push( thick * mix( 1.1, 0.72, smoothstep( 0.5, 1, u ) ) );

			}
			out.push( ...bent( points, radii, axis, 0.72 ) );

		}
		at[ 0 ] -= half;

	}
	// (the shoulder blades and the flippers' bones, fallen flat beside the chest)
	for ( const s of [ - 1, 1 ] ) {

		const p: Vec = [ - 1.7 + 0.3 * gauss( rng ), 0.07, s * ( 2.25 + 0.2 * rng() ) ], turned = 0.5 * gauss( rng ) - 0.3, way = ( a: number ): Vec => [ - Math.cos( a + turned ), 0, s * Math.sin( a + turned ) ];
		for ( let j = 0; j < 6; j ++ ) out.push( { a: p, b: along( p, way( - 1 + 0.4 * j ), 0.72 - 0.05 * Math.abs( j - 2.5 ) ), ra: 0.09, rb: 0.17, thin: UP, flat: 0.3 } );
		const elbow = along( p, way( 2.7 ), 0.62 );
		out.push( { a: along( p, way( 2.7 ), 0.2 ), b: elbow, ra: 0.14, rb: 0.12, thin: UP, flat: 0.8 } );
		for ( const o of [ - 1, 1 ] ) {

			const wrist = along( along( elbow, way( 2.6 ), 0.9 ), way( 1.1 ), 0.13 * o );
			out.push( { a: along( along( elbow, way( 2.6 ), 0.12 ), way( 1.1 ), 0.1 * o ), b: wrist, ra: 0.08, rb: 0.075, thin: UP, flat: 0.6 } );
			// (two fingers from each)
			for ( const f of [ 0, 1 ] ) {

				let q = along( wrist, way( 2.6 ), 0.14 );
				for ( let j = 0; j < 5; j ++ ) {

					const a = 2.6 - o * ( 0.1 + 0.13 * f ) - 0.05 * j, l = 0.2 - 0.022 * j, e = along( along( q, way( a ), l * 0.62 ), way( a + 1.57 ), 0.02 * gauss( rng ) );
					out.push( { a: along( q, way( a ), 0.04 ), b: e, ra: 0.045 - 0.005 * j, rb: 0.042 - 0.005 * j, thin: UP, flat: 0.7 } );
					q = along( e, way( a ), 0.08 );

				}

			}

		}

	}
	return out.map( ( b ) => 'half' in b ? { ...b, at: [ b.at[ 0 ] * k, b.at[ 1 ] * k, b.at[ 2 ] * k ], half: b.half * k, radius: b.radius * k } : { ...b, a: [ b.a[ 0 ] * k, b.a[ 1 ] * k, b.a[ 2 ] * k ], b: [ b.b[ 0 ] * k, b.b[ 1 ] * k, b.b[ 2 ] * k ], ra: b.ra * k, rb: b.rb * k } );

}

/** The skeleton as a form: its neck stands over `at` on the floor, its head turned by `turn` from x toward z. `height`: the floor under it. */
export function whaleForm( t: Whale, at: readonly [ number, number ], turn: number, height: ( x: number, z: number ) => number, seed: number ): { low: Vec; high: Vec; distance( x: number, y: number, z: number ): number } {

	const bones = skeleton( t, mulberry32( seed ) ), wide = 0.4, c = Math.cos( turn ), s = Math.sin( turn ), known = new Map<number, Bone[]>(), low: Vec = [ 9e9, - 0.35, 9e9 ], high: Vec = [ - 9e9, 0, - 9e9 ];
	/** a ball round each, for a quick look */
	const balls = bones.map( ( b ) => 'half' in b ? { at: b.at, r: Math.hypot( b.half, b.radius ) } : { at: [ ( b.a[ 0 ] + b.b[ 0 ] ) / 2, ( b.a[ 1 ] + b.b[ 1 ] ) / 2, ( b.a[ 2 ] + b.b[ 2 ] ) / 2 ] as Vec, r: Math.hypot( b.a[ 0 ] - b.b[ 0 ], b.a[ 1 ] - b.b[ 1 ], b.a[ 2 ] - b.b[ 2 ] ) / 2 + Math.max( b.ra, b.rb ) } );
	for ( const { at: p, r } of balls ) {

		const x = at[ 0 ] + p[ 0 ] * c - p[ 2 ] * s, z = at[ 1 ] + p[ 0 ] * s + p[ 2 ] * c, over = r + 0.1;
		low[ 0 ] = Math.min( low[ 0 ], x - over );
		low[ 2 ] = Math.min( low[ 2 ], z - over );
		high[ 0 ] = Math.max( high[ 0 ], x + over );
		high[ 1 ] = Math.max( high[ 1 ], p[ 1 ] + over + 0.2 );
		high[ 2 ] = Math.max( high[ 2 ], z + over );

	}
	const near = ( x: number, y: number, z: number ): Bone[] => {

		const i = Math.floor( x / wide ), j = Math.floor( y / wide ), l = Math.floor( z / wide ), key = ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + l + 512;
		let some = known.get( key );
		if ( some === undefined ) {

			const off = balls.map( ( b ) => Math.hypot( ( i + 0.5 ) * wide - b.at[ 0 ], ( j + 0.5 ) * wide - b.at[ 1 ], ( l + 0.5 ) * wide - b.at[ 2 ] ) - b.r ), least = Math.min( ...off );
			// (as far as the nearest may be from the other side of the cell)
			known.set( key, some = bones.filter( ( _, q ) => off[ q ] < Math.max( 0, least ) + 1.75 * wide ) );

		}
		return some;

	};
	return {
		low, high,
		distance: ( x, y, z ) => {

			const dx = x - at[ 0 ], dz = z - at[ 1 ], px = dx * c + dz * s, pz = dz * c - dx * s, py = y - height( x, z );
			let sum = 0, least = 9;
			// (the lengths of one bone meet without a swelling: of them the nearest alone counts)
			for ( let i = 0, some = near( px, py, pz ); i < some.length; i ++ ) {

				const b = some[ i ], one = 'one' in b ? b.one : undefined;
				let d = away( b, px, py, pz );
				for ( let next = some[ i + 1 ]; one && next && 'one' in next && next.one === one; next = some[ i + 1 ] ) {

					d = Math.min( d, away( next, px, py, pz ) );
					i ++;

				}
				least = Math.min( least, d );
				if ( d < 9 * t.blend ) sum += Math.exp( - Math.max( - 20 * t.blend, d ) / t.blend );

			}
			return sum > 1.3e-4 ? - t.blend * Math.log( sum ) : least;

		},
	};

}
