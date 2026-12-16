import * as THREE from 'three/webgpu';
import { css } from './dom.ts';

// A small stage of the interface standing in the world: flat pieces placed in one 3D frame.
//
// A small stage of the interface standing in the world (docs/design/ui.md, Screen and world): the
// information card's pieces (words, bars, icons) each stand at a place and a turn of one frame
// anchored to a point of the island. The frame is upright, faces a heading of the world and is seen
// from above as the camera sees the land, so it turns as the camera goes round it. Its units are the
// interface's pixels at the size it is read at, and its perspective is its own, stronger than the
// camera's: through the game's long lens (27 degrees, from 35 m and more) a sheet a few metres wide
// shows none, and would read as a label stuck on the screen.
//
// Each piece is an element with its own matrix3d, never a child of a transformed parent: the type
// is drawn at the screen's resolution, and a piece fades alone. Strokes are not laid in as images (a
// thin stroke resampled in perspective breaks into dashes): their points are mapped by `point` and
// the outline is drawn on the screen.

const FOCAL = 520;
/** an element's own pixels to a unit of the frame: drawn larger and laid down, so its type stays sharp */
export const DRAWN = 2;
const _m = new THREE.Matrix4(), _f = new THREE.Matrix4();

export interface Local { x: number; y: number; z: number }
/** A point on the screen (interface px) and how much larger than life it is seen there. */
export interface Seen { x: number; y: number; scale: number }

export class Stand {

	private readonly matrix = new THREE.Matrix4();

	/** The frame at ( x, y ) on screen, `scale` its size, turned `yaw` (its right side away from the
	 * viewer for a positive one) and seen from `pitch` above (radians). */
	set( x: number, y: number, scale: number, yaw: number, pitch: number ): void {

		const cy = Math.cos( yaw ), sy = Math.sin( yaw ), cp = Math.cos( pitch ), sp = Math.sin( pitch );
		// its axes (x right, y down, z toward the viewer): turned about the upright, then seen from
		// above, which brings its top toward the viewer and sets what stands nearer lower
		const r = [ cy, 0, sy, - sy * sp, cp, cy * sp, - sy * cp, - sp, cy * cp ];
		// (rows: screen x, screen y, w; the perspective divides by 1 - z / FOCAL)
		const s = scale, x1 = [ r[ 0 ] * s, r[ 1 ] * s, r[ 2 ] * s, 0 ], y1 = [ r[ 3 ] * s, r[ 4 ] * s, r[ 5 ] * s, 0 ];
		const w = [ - r[ 6 ] / FOCAL, - r[ 7 ] / FOCAL, - r[ 8 ] / FOCAL, 1 ];
		for ( let k = 0; k < 4; k ++ ) {

			x1[ k ] += x * w[ k ];
			y1[ k ] += y * w[ k ];

		}
		this.matrix.set( ...x1 as [ number, number, number, number ], ...y1 as [ number, number, number, number ], 0, 0, 1, 0, ...w as [ number, number, number, number ] );

	}

	/** Where a point of the frame is seen. */
	point( p: Local, out: Seen ): Seen {

		const e = this.matrix.elements;
		const w = e[ 3 ] * p.x + e[ 7 ] * p.y + e[ 11 ] * p.z + e[ 15 ];
		out.x = ( e[ 0 ] * p.x + e[ 4 ] * p.y + e[ 8 ] * p.z + e[ 12 ] ) / w;
		out.y = ( e[ 1 ] * p.x + e[ 5 ] * p.y + e[ 9 ] * p.z + e[ 13 ] ) / w;
		out.scale = 1 / w;
		return out;

	}

	/** Lay an element in the frame: its top left corner at `at`, its x running along the frame's
	 * horizontal turned by `turn` about the upright (its right side away from the viewer for a
	 * positive one), its y down. */
	lay( e: HTMLElement | SVGElement, at: Local, turn = 0 ): void {

		const c = 1 / DRAWN;
		_f.set(
			Math.cos( turn ) * c, 0, 0, at.x,
			0, c, 0, at.y,
			- Math.sin( turn ) * c, 0, 0, at.z,
			0, 0, 0, 1 );
		const m = _m.multiplyMatrices( this.matrix, _f ).elements;
		m[ 2 ] = m[ 6 ] = m[ 14 ] = 0;
		m[ 10 ] = 1;
		let s = 'matrix3d(';
		for ( let k = 0; k < 16; k ++ ) s += ( k ? ',' : '' ) + ( Math.abs( m[ k ] ) < 1e-9 ? 0 : m[ k ].toPrecision( 7 ) );
		css( e, 'transform', s + ')' );

	}

}
