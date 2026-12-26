// The picture in ten numbers, and the camera that takes it.
//
// A camera has seven numbers: three for its place, three for its turn, one for its field of view. So
// has the picture of one thing: where in the frame the thing stands (two), how large (one), which way
// the view looks at it (two), how the horizon leans (one) and how strong the perspective is (one). The
// two sides are as many, so a picture names its camera exactly and nothing has to be searched for:
// `poseOf` is a formula. The other three numbers are the thing's own place, the `anchor`.
//
// - How large a thing is, is said by `span`: how many metres of the world fit the frame's height at
//   the anchor. It does not change with the lens, so a lens that widens while the span is held is the
//   dolly zoom, and a distance to the anchor is a result, never something one sets. Zero is a camera
//   at the anchor itself: someone's own eyes.
// - Shortening the way from the anchor to the camera ( `closer` ) leaves the anchor where it is in
//   the frame. That is how the view gives way to a wall (Sight.ts).
// - With a second thing to be placed in the frame, the two directions follow from it ( `faceBoth` ).
import { clamp, set, vec, wrap, type Quat, type Vec3 } from './Vec.ts';

export interface Framing {
	/** the world's point the picture is built on (m) */
	anchor: Vec3;
	/** the way the view looks (radians): its heading, counter-clockwise seen from above from -z, and
	 * how far it looks down */
	yaw: number;
	pitch: number;
	/** the camera's lean about its own line of sight (radians) */
	roll: number;
	/** how much of the world the frame's height holds at the anchor (m) */
	span: number;
	/** where the anchor stands in the frame: from -1 on the left or at the foot to 1 */
	x: number;
	y: number;
	/** the vertical field of view (radians) */
	fov: number;
	/** what is sharp: one over its distance along the view (1 / m), 0 for the far distance */
	focus: number;
	/** how wide the lens is open (the diameter, m): the wider, the less is sharp; 0 and all of it is */
	opening: number;
}

export interface Pose { position: Vec3; quaternion: Quat }

export const framing = (): Framing => ( { anchor: vec(), yaw: 0, pitch: 0, roll: 0, span: 1, x: 0, y: 0, fov: 1, focus: 0, opening: 0 } );

export function copyFraming( out: Framing, a: Readonly<Framing> ): Framing {

	const { anchor } = out;
	Object.assign( out, a );
	out.anchor = set( anchor, a.anchor.x, a.anchor.y, a.anchor.z );
	return out;

}

/** The camera's own axes in the world. */
export interface Axes { right: Vec3; up: Vec3; ahead: Vec3 }

export const axes = (): Axes => ( { right: vec(), up: vec(), ahead: vec() } );

export function axesOf( { yaw, pitch, roll }: { yaw: number; pitch: number; roll: number }, out: Axes ): Axes {

	const sy = Math.sin( yaw ), cy = Math.cos( yaw ), sp = Math.sin( pitch ), cp = Math.cos( pitch ), sr = Math.sin( roll ), cr = Math.cos( roll );
	set( out.ahead, - sy * cp, - sp, - cy * cp );
	// (level right ( cy, 0, -sy ) and the up over it, turned by the lean)
	const ux = - sy * sp, uy = cp, uz = - cy * sp;
	set( out.right, cy * cr + ux * sr, uy * sr, - sy * cr + uz * sr );
	set( out.up, ux * cr - cy * sr, uy * cr, uz * cr + sy * sr );
	return out;

}

function quaternionOf( { yaw, pitch, roll }: Readonly<Framing>, out: Quat ): Quat {

	const sy = Math.sin( yaw / 2 ), cy = Math.cos( yaw / 2 ), sx = Math.sin( - pitch / 2 ), cx = Math.cos( - pitch / 2 ), sz = Math.sin( roll / 2 ), cz = Math.cos( roll / 2 );
	// (about y, then x, then z)
	out.x = cy * sx * cz + sy * cx * sz;
	out.y = sy * cx * cz - cy * sx * sz;
	out.z = cy * cx * sz - sy * sx * cz;
	out.w = cy * cx * cz + sy * sx * sz;
	return out;

}

const _axes = axes();

/** The framing of a camera that is given by itself: built on the point a metre before it. */
export function flown( out: Framing, { position, yaw, pitch, roll, fov }: { position: Readonly<Vec3>; yaw: number; pitch: number; roll: number; fov: number } ): Framing {

	const { ahead } = axesOf( { yaw, pitch, roll }, _axes );
	set( out.anchor, position.x + ahead.x, position.y + ahead.y, position.z + ahead.z );
	return Object.assign( out, { yaw, pitch, roll, fov, span: 2 * Math.tan( fov / 2 ), x: 0, y: 0, focus: 0, opening: 0 } );

}

/** How far in front of the camera the anchor is, along the view (m). */
export const depthOf = ( f: Readonly<Framing> ): number => f.span / ( 2 * Math.tan( f.fov / 2 ) );

/** The camera that takes the picture. `aspect` is the frame's width over its height. */
export function poseOf( f: Readonly<Framing>, aspect: number, out: Pose ): Pose {

	const { right, up, ahead } = axesOf( f, _axes ), { anchor } = f;
	const r = f.x * aspect * f.span / 2, u = f.y * f.span / 2, d = depthOf( f );
	set( out.position,
		anchor.x - right.x * r - up.x * u - ahead.x * d,
		anchor.y - right.y * r - up.y * u - ahead.y * d,
		anchor.z - right.z * r - up.z * u - ahead.z * d );
	quaternionOf( f, out.quaternion );
	return out;

}

/** Where a point of the world stands in the frame ( `x`, `y` as in a framing ), and its depth along the
 * view (m), negative behind the camera. */
export function frameOf( point: Readonly<Vec3>, f: Readonly<Framing>, position: Readonly<Vec3>, aspect: number ): { x: number; y: number; depth: number } {

	const { right, up, ahead } = axesOf( f, _axes ), dx = point.x - position.x, dy = point.y - position.y, dz = point.z - position.z;
	const depth = dx * ahead.x + dy * ahead.y + dz * ahead.z, half = Math.tan( f.fov / 2 ) * depth;
	return { x: ( dx * right.x + dy * right.y + dz * right.z ) / ( half * aspect ), y: ( dx * up.x + dy * up.y + dz * up.z ) / half, depth };

}

/** The way from the camera through a place of the frame (a unit vector). */
export function rayOf( x: number, y: number, f: Readonly<Framing>, aspect: number, out: Vec3 ): Vec3 {

	const { right, up, ahead } = axesOf( f, _axes ), t = Math.tan( f.fov / 2 ), r = x * t * aspect, u = y * t, l = Math.sqrt( 1 + r * r + u * u );
	return set( out, ( ahead.x + right.x * r + up.x * u ) / l, ( ahead.y + right.y * r + up.y * u ) / l, ( ahead.z + right.z * r + up.z * u ) / l );

}

/** Turns a framing's camera, which stays at `position`, so that the anchor stands where in the frame the
 * framing says; its size follows from how far off it is. */
export function turnTo( f: Framing, position: Readonly<Vec3>, aspect: number ): void {

	const dx = f.anchor.x - position.x, dy = f.anchor.y - position.y, dz = f.anchor.z - position.z, far = Math.hypot( dx, dy, dz );
	if ( far < 1e-3 ) return;
	// the anchor's way as the camera sees it, the lean taken out: to the right, up and ahead
	const t = Math.tan( f.fov / 2 ), px = f.x * aspect * t, py = f.y * t, sr = Math.sin( f.roll ), cr = Math.cos( f.roll ), l = Math.hypot( px, py, 1 );
	const r = ( px * cr - py * sr ) / l, u = ( px * sr + py * cr ) / l, h = 1 / l;
	// ( u cos p - h sin p is its rise once the view is pitched by p )
	const lift = Math.atan2( h, u ), off = Math.acos( clamp( dy / far / Math.hypot( u, h ), - 1, 1 ) ), p0 = wrap( off - lift ), p1 = wrap( - off - lift );
	f.pitch = clamp( Math.abs( p0 ) < Math.abs( p1 ) ? p0 : p1, - 89.5 * Math.PI / 180, 89.5 * Math.PI / 180 );
	f.yaw = Math.atan2( - dx, - dz ) + Math.atan2( r, h * Math.cos( f.pitch ) + u * Math.sin( f.pitch ) );
	f.span = 2 * far * h * t;

}

/** the least a second subject stands in front of the camera (m) */
const NEAREST = 0.6;

/**
 * Turns a framing so that a second point stands at ( x, y ) of the frame, nearer the camera than the
 * anchor, which keeps its own place and size. The horizon stays level.
 *
 * Seen from the camera the anchor's place is known, and the second point lies on a known ray at a
 * known distance from the anchor: a quadratic. That gives the way from one to the other as the camera
 * sees it; the world gives the same way as it is; and the turn that carries one onto the other without
 * a lean is a pitch, then a yaw.
 *
 * - Where the two stand so far apart that the second would be behind the camera or in its face, the
 *   lens grows longer until it stands NEAREST in front, as a cameraman steps back and changes the lens.
 * - Where they stand too close together to be that far apart in the frame, the second comes as near
 *   its place as it can.
 */
export function faceBoth( f: Framing, other: Readonly<Vec3>, x: number, y: number, aspect: number, [ low, high ]: readonly [ number, number ] ): void {

	const wx = other.x - f.anchor.x, wy = other.y - f.anchor.y, wz = other.z - f.anchor.z, length = Math.hypot( wx, wy, wz );
	if ( length < 1e-3 ) return;
	const bx = f.x * aspect * f.span / 2, by = f.y * f.span / 2;
	// how far along the view the second stands, with a lens whose half height is `t` at a metre
	const near = ( t: number ): number => {

		const d = f.span / ( 2 * t ), rx = x * aspect * t, ry = y * t, a = rx * rx + ry * ry + 1, b = rx * bx + ry * by + d, c = bx * bx + by * by + d * d - length * length;
		return ( b - Math.sqrt( Math.max( b * b - a * c, 0 ) ) ) / a;

	};
	let t = Math.tan( f.fov / 2 );
	if ( near( t ) < NEAREST ) {

		let long = t / 64;
		for ( let k = 0; k < 40; k ++ ) {

			const m = ( long + t ) / 2;
			if ( near( m ) < NEAREST ) t = m; else long = m;

		}
		t = long;
		f.fov = 2 * Math.atan( t );

	}
	const s = near( t ), vx = s * x * aspect * t - bx, vy = s * y * t - by, vz = f.span / ( 2 * t ) - s, l = Math.hypot( vx, vy, vz );
	// ( vy cos p + vz sin p is the way's rise once the view is pitched by p )
	const m = Math.hypot( vy, vz ), middle = Math.atan2( vz, vy ), off = Math.acos( clamp( wy / length * l / Math.max( m, 1e-9 ), - 1, 1 ) );
	const p0 = wrap( middle - off ), p1 = wrap( middle + off );
	f.pitch = clamp( Math.abs( p0 ) < Math.abs( p1 ) ? p0 : p1, low, high );
	f.yaw = Math.atan2( wx, wz ) - Math.atan2( vx, vz * Math.cos( f.pitch ) - vy * Math.sin( f.pitch ) );

}
