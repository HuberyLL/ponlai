import * as THREE from 'three/webgpu';

// The fit of a per-frame light map's orthographic camera to what the view sees.
//
// The two maps drawn every frame along a light over the view (MovingShadows.ts, SwimmerShadows.ts)
// fit their cameras the same way once each has found the stretch of the view's rays it covers;
// this is that shared half. The caller sets the light's frame (`begin`), adds the points its view
// segments reach (`add`) and the near edge's (`addNear`), handles a view that reaches nothing
// itself (`empty`), then places the camera (`place`):
// - the light's frame: z toward the light, y the world's -z across it, x completing it;
// - the span: the points' extent across the light, rounded up to a quarter of an octave between
//   the least and the most span, so a slow change of the view keeps the same map;
// - the centre: the middle of the points, held within the span about the near edge's mean (where
//   the view's bottom rows reach the ground first), then rounded to whole texels, so a still view
//   draws the same texels on every frame and a moving one does not make the shadows crawl;
// - the camera: over the centre, along the light, its near plane at a height `top`; its depth
//   range holds `depth` metres under `top` across the whole map: the near and far planes face the
//   light, so a level surface climbs along them by the light's slant, up to half a span times
//   ( |x.y| + |y.y| ) from the centre at the corners. `slope` is the light's y (the sine of its
//   elevation) the heights are divided by, which a map may hold up from a grazing light.
// Each map's view segments differ in their floating-point steps, and so would the fits if they
// were made one: they stay in each map's class, with what a map does when its view reaches
// nothing. A change to the order of the operations here moves the maps' texels, which a paused
// frame's byte comparison sees.

/** What `place` takes: the span's least and most (m), the map's texels a side for the centre's
 * rounding, the light's slope, the height of the near plane (m) and the depth under it (m). */
export interface LightMapPlacement {
	least: number;
	most: number;
	texels: number;
	slope: number;
	top: number;
	depth: number;
}

const _basis = new THREE.Matrix4();

export class LightMapFit {

	/** The light's frame: x and y across the light. */
	readonly x = new THREE.Vector3();
	readonly y = new THREE.Vector3();
	/** The last placement's span (m) and texel (m). */
	span = 0;
	texel = 0;
	private x0 = Infinity;
	private x1 = - Infinity;
	private y0 = Infinity;
	private y1 = - Infinity;
	private nx = 0;
	private ny = 0;
	private near = 0;

	/** Sets the light's frame for `L`, the unit direction toward the light, and clears the bounds. */
	begin( L: THREE.Vector3 ): void {

		this.y.set( 0, 0, - 1 ).addScaledVector( L, L.z ).normalize();
		this.x.crossVectors( this.y, L );
		this.x0 = Infinity; this.x1 = - Infinity; this.y0 = Infinity; this.y1 = - Infinity;
		this.nx = 0; this.ny = 0; this.near = 0;

	}

	/** Takes a point into the bounds across the light. */
	add( p: THREE.Vector3 ): void {

		const a = p.dot( this.x ), b = p.dot( this.y );
		this.x0 = Math.min( this.x0, a ); this.x1 = Math.max( this.x1, a ); this.y0 = Math.min( this.y0, b ); this.y1 = Math.max( this.y1, b );

	}

	/** Takes a point of the view's near edge into its mean. */
	addNear( p: THREE.Vector3 ): void {

		this.nx += p.dot( this.x ); this.ny += p.dot( this.y ); this.near ++;

	}

	/** Whether no point has been added since `begin`. */
	get empty(): boolean {

		return this.x1 < this.x0;

	}

	/** Places `c` over the points along `L` (the header), and sets `span` and `texel`. */
	place( c: THREE.OrthographicCamera, L: THREE.Vector3, { least, most, texels, slope, top, depth }: LightMapPlacement ): void {

		const _x = this.x, _y = this.y;
		const extent = Math.max( this.x1 - this.x0, this.y1 - this.y0, least );
		const span = Math.min( least * 2 ** ( Math.ceil( 4 * Math.log2( extent / least ) ) / 4 ), most );
		let cx = ( this.x0 + this.x1 ) / 2, cy = ( this.y0 + this.y1 ) / 2;
		if ( this.near > 0 ) {

			const nx = this.nx / this.near, ny = this.ny / this.near;
			cx = THREE.MathUtils.clamp( cx, nx - span / 2 + 2, nx + span / 2 - 2 );
			cy = THREE.MathUtils.clamp( cy, ny - span / 2 + 2, ny + span / 2 - 2 );

		}
		// (whole texels)
		const texel = span / texels;
		cx = Math.round( cx / texel ) * texel;
		cy = Math.round( cy / texel ) * texel;
		const cz = ( top - _x.y * cx - _y.y * cy ) / slope;
		c.position.set( 0, 0, 0 ).addScaledVector( _x, cx ).addScaledVector( _y, cy ).addScaledVector( L, cz );
		c.quaternion.setFromRotationMatrix( _basis.makeBasis( _x, _y, L ) );
		c.left = c.bottom = - span / 2;
		c.right = c.top = span / 2;
		const slant = span / 2 * ( Math.abs( _x.y ) + Math.abs( _y.y ) ) / slope;
		c.near = - slant;
		c.far = depth / slope + slant;
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
		this.span = span;
		this.texel = texel;

	}

}
