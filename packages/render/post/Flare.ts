import { tune, tuneUniform } from '../debug/Tune.ts';
import * as THREE from 'three/webgpu';
import { uniform, texture, textureLoad, ivec2, vec2, float, clamp, dot, select, max, vec3 } from 'three/tsl';
import { SUN_DISC_RADIUS } from '../lighting/SunDisc.ts';
import { MOON_ANGULAR_RADIUS } from '../sky/NightSky.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

// The flare of the sun or the moon: the eye's and the lens's scattering of the bright disk.

const _grey = new THREE.Color();
// The sun's flare's visibility: the share of FLARE_TAPS depth taps in a disc of the drawn disk's
// angular radius (lighting/SunDisc.ts SUN_DISC_RADIUS) round the sun's place on screen that read the
// sky; 16 dim it as branches cross the disk without visible steps.
const FLARE_TAPS = 16;
// The sun's glow, the eye's and the lens's wide scattering of the disk: a Lorentzian in screen
// space, C / ( 1 + r^2 / w^2 ), r the distance from the sun's place on screen in frame heights, so
// its size follows the frame, not the field of view. Its half width w; C, its radiance at the sun
// over the key's irradiance, by the sun's elevation (degrees): about nine times the sky 7 - 15
// degrees off a high sun at 0.06 - 0.1 frame heights, and at a low sun, whose sky beside it is
// bright against its dimmed light, about 1.3 times that sky at 0.03 - 0.06; a little warmer than
// the disk. It reaches the high sun's level by 7 degrees: the glow's tail, which carries the halo
// 7 - 50 degrees from the sun, is the same at every height from there up. The glare's factor
// (`post.glare`, 0.0429) scales all of it: what shows is about two fifths of the sky 7 - 15 degrees
// off a high sun.
const GLOW_WIDTH = 0.045;
const GLOW = { low: 0.8, high: 1.9, from: 4, to: 7 };
const GLOW_TINT = vec3( 1.15, 1, 1 );
// The moon's flare, while the moon is the key: the same Lorentzian round the drawn disk, its
// width w (`width`, frame heights) its own, a little narrower than the sun's (0.035 against
// GLOW_WIDTH's 0.045); its C the sun's algorithm on the moon's elevation and its key irradiance
// (Sky.ts `keyColor`), times `gain`. Its colour is the key's moved `white` of the way to its
// luminance, near white (red over green about 0.99, blue over green 1.02): the eye's scatter of a
// small bright source, not the moonlight's blue. Tunable on debug pages (`post.moonFlare.*`).
const MOON_FLARE = {
	width: tuneUniform( 'post.moonFlare.width', 0.0347, { min: 0.02, max: 0.15, scale: 'log' } ),
	gain: tune( 'post.moonFlare.gain', 14.8, { min: 0.1, max: 1000, scale: 'log' } ),
	white: 0.95,
};

/** The flare of the sun, or of the moon: a wide glow measured in frame heights (GLOW_WIDTH, GLOW),
 * near white at its core and falling off as the square of the distance, past half the frame; no
 * ring, streaks or ghosts. It is not added to the image: it goes into the bloom's first level
 * (PhysicalBloom.ts `extra`), so it shows only through the bloom, divided by the bloom's strength
 * there. It is scaled by its visibility (`occlusion`: the share of depth taps over the disk that see
 * the sky, times the clouds' mean transmittance over the disk, Sky.ts `discCloudTransmittance`), by
 * the share of the disk inside the frame (a sun outside the frame casts none, and one crossing its
 * edge fades with the share), and by the haze's transmittance toward it. While the moon is the key
 * (Sky.ts `keyIsMoon`) the flare is the moon's instead (`setMoon`, MOON_FLARE): the same glow round
 * the drawn moon (Sky.ts `moonDir`, the night key's direction), its own width and a near-white
 * colour, taken through the same visibility over the moon's disk (its depth taps, the clouds' mean
 * over it: the sky constants' second channel), share in the frame and haze. The atmosphere's own
 * glow round the sun is the sky's, the air's round the moon and the shafts the haze's
 * (VolumetricHaze.ts). A camera-side effect: it leaves the sky's radiometry unchanged. */
export class Flare {

	// (tunable on debug pages, debug/Tune.ts: `post.glare`)
	readonly glare = tuneUniform( 'post.glare', 0.0429, { min: 0, max: 0.2 } );
	private readonly sun = { direction: new THREE.Vector3( 0, 1, 0 ), color: new THREE.Color( 0, 0, 0 ) };
	private readonly moon = { on: false, direction: new THREE.Vector3( 0, 1, 0 ), color: new THREE.Color() };
	// The flare's body: the sun, or the moon while it is the key (`setMoon`). Its place on screen,
	// 1 for the moon, its colour, the share of its drawn disk inside the frame, and the glow's
	// radiance over its irradiance (GLOW).
	private readonly flareUV = uniform( new THREE.Vector2( 0.5, 0.5 ) );
	private readonly moonFlare = uniform( 0 );
	private readonly flareColor = uniform( new THREE.Color( 0, 0, 0 ) );
	private readonly onScreen = uniform( 0 );
	private readonly glow = uniform( 0 );
	// The disk's transmittance through fog between the camera and the sky.
	private readonly fogVisibility = uniform( 1 );
	/** Whether the flare joins the bloom (the player's option; off, its share in the frame is 0). */
	on = true;
	private readonly clip = new THREE.Vector4();
	// the flare's drawn disk's angular radius on screen, in uv per axis (see `occlusion`)
	private readonly discRadius = uniform( new THREE.Vector2() );

	/** The flare's visibility, the same for every pixel of a frame (PipelineDisplay.ts evaluates it
	 * once, in its constants pass): the share of FLARE_TAPS taps of `surfaceDepth` (the nearest
	 * surface's view z, the sky's below -9e4) in a disc of the drawn disk's radius round the
	 * flare's body's place on screen that read the sky, times the clouds' mean transmittance over
	 * its disk (`sunCloud`, or `moonCloud` for the moon's). The taps lie on a Vogel spiral, held
	 * inside the frame. */
	occlusion( surfaceDepth: THREE.Texture, size: V2, sunCloud: F, moonCloud: F ): F {

		const depth = texture( surfaceDepth );
		const golden = Math.PI * ( 3 - Math.sqrt( 5 ) );
		let open: F = float( 0 );
		for ( let i = 0; i < FLARE_TAPS; i ++ ) {

			const r = Math.sqrt( ( i + 0.5 ) / FLARE_TAPS ), a = i * golden;
			const at = this.flareUV.add( this.discRadius.mul( vec2( r * Math.cos( a ), r * Math.sin( a ) ) ) );
			const px = ivec2( clamp( at.mul( size ), vec2( 0 ), size.sub( 1 ) ) );
			open = open.add( select( ( textureLoad( depth, px ) as unknown as F ).lessThan( - 9e4 ), float( 1 ), float( 0 ) ) );

		}
		return open.mul( 1 / FLARE_TAPS ).mul( select( this.moonFlare.greaterThan( 0.5 ), moonCloud, sunCloud ) );

	}

	/** The flare's radiance at screen uv `q` for the bloom's input (PhysicalBloom.ts `extra`):
	 * C / ( 1 + |( dx a, dy )|^2 / w^2 ), a the aspect ratio, w GLOW_WIDTH (the moon's: MOON_FLARE's
	 * `width`), C the glow's radiance at the body times `visible` (`occlusion`, as a pass
	 * evaluated it), the disk's share in the frame and the haze's transmittance, divided by `gain`
	 * (the bloom's strength, which the bloom's result is added with). Below a gain of 0.001 the
	 * flare is left out: divided by a vanishing gain it would overflow the bloom's half-float levels
	 * to infinity and the frame to NaN. */
	radiance( q: V2, aspect: F, visible: F, gain: F ): V3 {

		const offset = q.sub( this.flareUV ).mul( vec2( aspect, 1 ) );
		const r2 = dot( offset, offset ).toVar();
		// (both built before the choice, the sun's as it always was)
		const sunGlow = GLOW_TINT.mul( this.glow.div( r2.div( GLOW_WIDTH * GLOW_WIDTH ).add( 1 ) ) ).toVar();
		const moonGlow = vec3( this.glow.div( r2.div( MOON_FLARE.width.mul( MOON_FLARE.width ) ).add( 1 ) ) ).toVar();
		const glow = select( this.moonFlare.greaterThan( 0.5 ), moonGlow, sunGlow );
		const scale = visible.mul( this.onScreen ).mul( this.fogVisibility ).mul( this.glare ).div( max( gain, 1e-6 ) );
		return this.flareColor.rgb.mul( glow ).mul( select( gain.greaterThanEqual( 1e-3 ), scale, float( 0 ) ) );

	}

	/** The flare's body's direction: the moon's while it is the key (`setMoon`), else the sun's
	 * (Pipeline.ts takes the haze's transmittance toward it). */
	get direction(): THREE.Vector3 { return this.moon.on ? this.moon.direction : this.sun.direction; }

	/** The sun's direction and its direct irradiance. */
	setSun( direction: THREE.Vector3, color: THREE.Color ): void {

		this.sun.direction.copy( direction );
		this.sun.color.copy( color );

	}

	/** The drawn moon's direction (Sky.ts `moonDir`), the key's irradiance and whether the moon is
	 * the key (Sky.ts `keyIsMoon`): while it is, the flare is the moon's (MOON_FLARE). */
	setMoon( direction: THREE.Vector3, color: THREE.Color, on: boolean ): void {

		this.moon.on = on;
		this.moon.direction.copy( direction );
		const luminance = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
		this.moon.color.copy( color ).lerp( _grey.setScalar( luminance ), MOON_FLARE.white );

	}

	/** The frame's camera and the haze's transmittance toward the body (`direction`). `projection`: the
	 * camera's projection without the temporal modes' jitter (Jitter.ts), which the body's place on
	 * screen leaves out: jittered, the glow would shake by a fraction of a pixel each frame. */
	update( camera: THREE.PerspectiveCamera, fogVisibility: number, projection: THREE.Matrix4 ): void {

		const isMoon = this.moon.on;
		const body = isMoon ? this.moon : this.sun, radius = isMoon ? MOON_ANGULAR_RADIUS : SUN_DISC_RADIUS;
		const d = body.direction;
		this.moonFlare.value = isMoon ? 1 : 0;
		this.flareColor.value.copy( body.color );
		this.fogVisibility.value = fogVisibility;
		const c = this.clip.set( d.x, d.y, d.z, 0 ).applyMatrix4( camera.matrixWorldInverse ).applyMatrix4( projection );
		const forward = c.w > 1e-6;
		const x = forward ? c.x / c.w : 0, y = forward ? c.y / c.w : 0;
		this.flareUV.value.set( x * 0.5 + 0.5, 0.5 - y * 0.5 );
		// the disk's share inside the frame, per axis: its radius in NDC from the projection's scale;
		// fading as the body sets
		const e = projection.elements;
		const share = ( p: number, r: number ) => THREE.MathUtils.clamp( ( 1 - Math.abs( p ) + r ) / ( 2 * r ), 0, 1 );
		const setting = THREE.MathUtils.smoothstep( d.y, - 0.02, 0.02 );
		this.onScreen.value = forward && this.on ? share( x, radius * e[ 0 ] ) * share( y, radius * e[ 5 ] ) * setting : 0;
		const elevation = THREE.MathUtils.radToDeg( Math.asin( THREE.MathUtils.clamp( d.y, - 1, 1 ) ) );
		this.glow.value = THREE.MathUtils.lerp( GLOW.low, GLOW.high, THREE.MathUtils.smoothstep( elevation, GLOW.from, GLOW.to ) ) * ( isMoon ? MOON_FLARE.gain() : 1 );
		const t = Math.tan( radius );
		this.discRadius.value.set( t * e[ 0 ] * 0.5, t * e[ 5 ] * 0.5 );

	}

}
