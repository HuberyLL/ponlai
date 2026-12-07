/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { Fn, If, texture, uniform, uv, float, int, vec2, vec3, vec4, dot, length, sqrt, max, min, mix, smoothstep, exp, select, atan, fract, pow, cos, sin, mx_noise_float } from 'three/tsl';
import type { OceanFFT } from './OceanFFT.ts';
import type { Shared } from '../shared.ts';
import type { ShoreField } from '../RenderTypes.ts';
import { coastPixels, shoreBoundaryPixels, shoreShelterPixels, surfFieldPixels, waveBed, type FieldPixels, type SurfCoast } from './ShoreWaveField.ts';
import { seaState } from './OceanSpectrum.ts';
import { REFERENCE_SPEED } from '../weather/Wind.ts';
import { SURF, amplitudeAt, phaseAt, swash, type SurfClock } from './Surf.ts';
import { COAST_SWELL, waveDamping } from './WaveDamping.ts';
import { TEMPORAL } from '../post/Antialiasing.ts';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

// The shore's waves as one field.
// The white water at the rock, the coast's swell and the small waves that lap on the beaches.

// The white water at the rock (see the note at the class): `omega` the one frequency (rad/s) its
// phase takes the incident wave at (a 3.1 s wave's: the waves that reach the rock run about 3.3 s
// in the kept weathers), `crest` the share of a wave's cycle from the
// start of its surge to its crest; `energy` the incident amplitude (m) from which a wave striking
// square on pushes from nothing to all it can; `waves` how many waves' foam lies on the water at
// once (the latest and those before it, a period apart); `life` how long a wave's foam lasts (s),
// for a small push and a full one; `reach` how far (m) it spreads from the wall as the wave
// drains, small and full: the sea's everyday waves, a decimetre or two, leave a narrow band hugging
// the rock, not the wide fields of a surf day; `drift` how fast (m/s) the backwash carries it off
// after, at most `farthest` (m); `tongues` the scale (per metre) and pace (per second) of the noise
// that carries it farther out in some stretches than in others, `patches` those of the noise it
// breaks into as it ages. `lace` the faint lace under it all: its cover at most (the water draws a
// cover this low as lace alone), how far out it lies (m) where the rock is least and most exposed,
// the scale and pace of the noise it breathes with.
const FOAM = { omega: 2, crest: 0.15, energy: [ 0.006, 0.08 ], waves: 6, life: [ 2.5, 6 ], reach: [ 0.15, 0.5 ], drift: 0.12, farthest: 3,
	tongues: [ 0.4, 0.03 ], patches: [ 0.8, 0.06 ], lace: { cover: 0.2, reach: [ 0.3, 1.1 ], breathe: [ 0.15, 0.04 ] } };
const PERIOD = 2 * Math.PI / FOAM.omega;
// Each cascade's waves at the rock, for their amplitude: the frequency (rad/s) of the waves that
// carry most of its energy (deep water, omega^2 = g k), about 36, 15 and 4 m long; and how far
// upwave (m) the amplitude is read a second time, a quarter of the waves that reach the rock.
const CASCADE_OMEGA = [ 1.3, 2, 4 ];
const QUARTER = 4;

// The reflected surface's texel (m): a 96 m field over 512 texels, whatever the shore field's
// extent, so the contact strip along the rock stays as sharp on any land.
const TEXEL = 96 / 512;
/** The cover of the shore's foam (its surface field's A) above which it is fresh white water (a
 * burst at the rock); below it, foam the water
 * carries (Water.ts reads the two apart for SurfFoam.ts). */
export const SHORE_FRESH = 0.6;
/** How far off the shore (m) the swash reads the height the shallows on the swell's way let
 * through (`swashCoast`): off the beach's own last shallows, which hold every wave under their
 * film of water. */
const SWASH_OFFSHORE = 25;

// A field's texels as a texture (filtered, no mips).
function fieldTexture( field: FieldPixels, name: string ): THREE.DataTexture {

	const texture = new THREE.DataTexture( field.pixels, field.nx, field.nz, THREE.RGBAFormat, THREE.FloatType );
	texture.name = name;
	texture.minFilter = texture.magFilter = THREE.LinearFilter;
	texture.generateMipmaps = false; texture.flipY = false; texture.needsUpdate = true;
	return texture;

}

// A scalar field over the shore field's bounds, filtered as the world's floor field is: a bed's
// height (m) under the water (SurfCoast `floor`, or the waves' bed of it).
function bedTexture( field: Pick<ShoreField, 'data' | 'nx' | 'nz'>, name: string ): THREE.DataTexture {

	const texture = new THREE.DataTexture( field.data, field.nx, field.nz, THREE.RedFormat, THREE.FloatType );
	texture.name = name;
	texture.minFilter = texture.magFilter = THREE.LinearFilter;
	texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
	texture.generateMipmaps = false; texture.flipY = false; texture.needsUpdate = true;
	return texture;

}

function shelterTexture( field: FieldPixels & { info: Record<string, unknown> } ): THREE.DataTexture {

	const texture = fieldTexture( field, 'shoreWaveShelter' );
	texture.userData.shoreWaveShelter = field.info;
	return texture;

}

// Tidewater's FFT supplies every incident wave at the rock. This rocky boundary is a Ponlai
// extension: a weak mirrored response and whitewater use that wave's height and orbital velocity.
//
// The coast's swell (`swellAt`): the FFT's waves are one field over the whole sea that knows nothing
// of the island, so near it the swell is drawn from the surf field instead. Its crests are the
// lines of the swell's travel time (ShoreWaveField.ts `surfFieldPixels`): they turn over the shelf
// to meet the shore, wrap round the island into its lee and cross there, at the share that arrives
// (the shelter's, or the share bent round into the shadow) and under the height the shallowest
// water on the way let through, so a lagoon behind a reef's crest keeps small waves. It is one wave
// of the swell's period, with the surf's sets and offshore amplitude (Surf.ts `waveAmplitude`,
// SURF.amplitude: the FFT's swell, 2.7 m significant at the gentle wind, would raise half-metre
// waves on every reef flat), Green's law shoaling, its wavelength the shallow-water one; it holds the water where
// WaveDamping.ts gives it a share (COAST_SWELL: the shelf and the lee), and the FFT's longest
// cascade gives way there.
//
// The waves do not break as shapes: no face stands up, no lip is thrown. The swell comes in low,
// held under the depth it runs over, and what the shore is decides what happens there (the
// beach's share of the coast, ShoreWaveField.ts `coastPixels`). On the sand the swash takes the wave
// over on its phase and runs it up the sand and back (`swashAt`, which the island's sand
// reads). On the rock the wave strikes and turns white (below), and the rock's reflected wave
// rides on either. All are closed forms of the land, the swell and the scene clock, with no
// history.
//
// The white water (A): where a wave runs into the rock it surges up the wall and turns white, then
// drains back, and the foam it leaves spreads seaward, thins into lace (the water's foam pattern,
// Water.ts) and fades. The foam follows the waves the water shows and nothing else: the incident
// wave just off the wall, the long and medium cascades as the water weights them, is taken as one
// oscillation of height h = a cos( phase ) and rise dh/dt = - a omega sin( phase ), so that its
// phase says how long ago the last crest struck (FOAM.omega: one frequency for the sea's mix of
// periods). How hard is the waves' envelope there: each cascade's amplitude at its own waves'
// frequency, averaged with the same read a quarter of a wave upwave, so it changes with the sets
// and not within each wave (read once, with the one frequency, it swung by a third within each wave
// and all the foam swelled and shrank with it). The sea's waves are short-crested and uneven, so where
// one runs high the rock turns white and where it runs low it does not, as the eye sees them
// arrive; both change smoothly with the clock (the phase jumps only where a is near nothing, where
// there is no foam to jump). A wave turns white only as it strikes: a wall in deep water does not
// break the wave before it. Noises over the coast and a count of the waves picked bursts and sets
// before, and a site's own threshold where it foamed; the count stepped whenever the phase did,
// and the foam jumped with it, and the fixed thresholds kept some rocks white and others bare: both
// read as fake. How hard a wave pushes on the wall is its amplitude, taken into its band, times
// the share of it that strikes the wall square on (the wall's facing against the swell's heading);
// the push sets how white the fresh foam is, how far it spreads and how long it stays, which
// together fall off about as the square of the facing, as a wave's push on a wall does (measured:
// at 45 degrees half the head's, at 60 a fifth, sliding along the flank almost none), so no white
// line chases round the island. A wave's foam does not go with it: it lasts several seconds,
// thinning to lace, so the foam of the waves before still lies on the water when the next strikes,
// and each new one brightens it and pushes it out rather than starting it again. So the foam is
// the sum of the latest wave's and of those before it, a period apart, each faded, thinned and
// drifted out by its age, at the push the latest has (the sea changes it only slowly). The backwash
// does not carry it out evenly: it runs out in tongues in some stretches and hugs the rock in
// others, and it breaks into patches as it ages, so it does not lie in a ring at one distance from
// the rock. Under it all lies a faint lace, as much as the rock's exposure brings (its facing, out
// of the island's wave shadow), breathing with a slow noise over the coast and the clock. The lee's waves are
// small (the water's weights, WaveDamping.ts) and its rock is not exposed, so it keeps no foam.
// A paused frame holds the same foam however it was reached.
//
// The surface field is baked once per change of the scene clock or of the reflection, by its pass
// on the frame graph (`shoreSurfacePass`), ahead of the wave maps and the water, which read it;
// the tick only marks it due (`update`). Under the temporal modes
// (Antialiasing.ts) it alternates between two targets, so the one baked before stays readable as
// the field a step of the clock ago (`previousSurfaceAt`): the water's motion vectors take its
// vertices' previous heights from it (Water.ts). `texture` and `previous` swap their targets at
// each bake; whoever samples them follows.
export class ShoreWaves {

	readonly direction = uniform( new THREE.Vector2() );
	readonly reflection = uniform( 0.25 );
	readonly boundary: THREE.TextureNode;
	readonly shelter: THREE.TextureNode;
	/** The surf field (ShoreWaveField.ts `surfFieldPixels`): R the swell's travel time (s), GB its
	 * direction times the share arriving, A the place along the crest (m). */
	readonly surf: THREE.TextureNode;
	/** The coast's swell's field (ShoreWaveField.ts `surfFieldPixels`, its `train`): R the share
	 * arriving, G its amplitude's limit (m), BA its travel direction. */
	readonly swellField: THREE.TextureNode;
	/** What the shore's waves read of the coast itself over the surf field's texels
	 * (ShoreWaveField.ts `coastPixels`): R the beaches' foreshore slope, G the beach's share of the
	 * coast. */
	readonly coastField: THREE.TextureNode;
	/** The waves' offshore amplitude (m) and period (s) at the shore, from the swell (Surf.ts SURF). */
	readonly surfAmplitude = uniform( 0 );
	readonly surfPeriod = uniform( 9 );
	// RGBA: local reflected height, its x/z slopes, the white water's cover (0..1).
	readonly texture: THREE.TextureNode;
	// The surface field as baked before the current one (temporal modes; otherwise the current one).
	readonly previous: THREE.TextureNode;
	readonly surfaceAt: ( p: V2, time: F ) => THREE.Node<'vec4'>;
	/** The surface field at the clock's previous bake (see the note above). */
	readonly previousSurfaceAt: ( p: V2 ) => THREE.Node<'vec4'>;
	/** The island's shore distance field and the coast the shore's waves read (none: no swash). */
	readonly shoreField: ShoreField;
	readonly coast: SurfCoast | undefined;
	/** The waves' clock (Surf.ts), a world xz to the shore fields' uv, the still water's level, the
	 * bed's height under the water (SurfCoast `floor`: where the water meets the ground), the depth
	 * (m) the waves feel (over the waves' bed, ShoreWaveField.ts `waveBed`) and the shore's distance
	 * (m, positive in the water) at a world xz. */
	readonly clock: SurfClock;
	readonly toUV: ( p: V2 ) => V2;
	readonly waterAt: Shared[ 'waterLevel' ];
	readonly floorAt: ( p: V2 ) => F;
	readonly depthAt: ( p: V2 ) => F;
	readonly distanceAt: ( p: V2 ) => F;
	/** The waves' bed (ShoreWaveField.ts `waveBed`), on the CPU; none without a coast. */
	readonly waveBed: ShoreField | null;
	private readonly waterLevel: number;
	private revision = - 1;
	private renderer: THREE.WebGPURenderer;
	// the surface field's targets: [ current, previous ] (one under aa=off)
	private surfaces: THREE.RenderTarget[];
	private quad: THREE.QuadMesh;
	private lastTime: number | undefined;
	private lastReflection = - 1;
	// whether the surface field waits for its bake (`update` sets it, `render` bakes it)
	private due = false;

	// `shoreField`: the island's shore distance field (the island's world data `shore`), which `shore`
	// holds as a texture; `floor`: the seabed's height over the shore field's bounds
	// (WorldFields.floor), for the waves' shallow-water damping (as the water's, OceanFFT.attenuation)
	// and, with no coast, for `floorAt`; `coast`: the beaches and the bed's heights the surf reads
	// (`floorAt` with them; none: no surf, as on the test scenes' neutral ground)
	constructor( renderer: THREE.WebGPURenderer, shoreField: ShoreField, shared: Shared, shore: THREE.Texture | THREE.TextureNode, fft: OceanFFT,
		floor: THREE.Texture | THREE.TextureNode, coast?: SurfCoast ) {

		this.renderer = renderer;
		this.shoreField = shoreField;
		this.coast = coast;
		this.waterLevel = shared.waterLevel.value;
		this.waveBed = coast ? waveBed( coast.floor, this.waterLevel, coast.berm ) : null;
		this.setDirection( fft );
		this.boundary = texture( fieldTexture( shoreBoundaryPixels( shoreField ), 'shoreWaveBoundary' ) );
		const shelter = shoreShelterPixels( shoreField, this.direction.value );
		this.shelter = texture( shelterTexture( shelter ) );
		const [ surf, swell ] = this.surfTextures( shelter );
		this.surf = texture( surf );
		this.swellField = texture( swell );
		this.coastField = texture( fieldTexture( coast ? coastPixels( shoreField, shelter.nx, shelter.nz, coast ) : { pixels: new Float32Array( 4 ), nx: 1, nz: 1 }, 'surfCoast' ) );
		this.setSurf( fft );
		this.revision = fft.spectrumRevision;
		this.clock = { amplitude: this.surfAmplitude, period: this.surfPeriod, time: shared.time };
		const toUV = ( p: V2 ) => p.sub( shared.shoreXform.xy ).mul( shared.shoreXform.zw );
		this.toUV = toUV;
		this.waterAt = shared.waterLevel;
		// the surf's floor is the bed under the water (the coast's `floor`), the damping's the world fields';
		// the waves' depth is over the waves' bed (the floor without one)
		const bed = coast ? bedTexture( coast.floor, 'surfBed' ) : floor;
		const floorAt = ( p: V2 ) => texture( bed, toUV( p ) ).level( float( 0 ) ).r;
		this.floorAt = floorAt;
		const wavesBed = this.waveBed ? bedTexture( this.waveBed, 'surfWaveBed' ) : floor;
		const depthAt = ( p: V2 ) => this.waterAt.sub( texture( wavesBed, toUV( p ) ).level( float( 0 ) ).r );
		this.depthAt = depthAt;
		this.distanceAt = ( p: V2 ) => texture( shore, toUV( p ) ).level( float( 0 ) ).r;
		// The white water at a distance sd from the wall, from the incident wave's height and rise there
		// ( h, dh/dt ), the wall's confidence and facing against the swell (1 square on, 0 along it),
		// the contact point and the scene's clock (see the note above).
		const whiteWater = Fn( ( [ wave, a, sd, confidence, facing, exposure, at, here, time ]: [ V2, F, F, F, F, F, V2, V2, F ] ) => {

			// 0 as the water starts to surge up the wall, the crest at FOAM.crest, then the drain
			const cycle = fract( atan( wave.y.div( FOAM.omega ).negate(), wave.x ).div( 2 * Math.PI ).add( 1 + FOAM.crest ) ).toVar();
			// this wave's push on the wall: its height, times the share striking it square on
			const push = smoothstep( FOAM.energy[ 0 ], FOAM.energy[ 1 ], a ).mul( max( facing, 0 ) ).toVar();
			// the backwash carries the foam farther out in some stretches than in others, and it breaks
			// into patches as it ages
			const tongue = mx_noise_float( vec3( at.mul( FOAM.tongues[ 0 ] ).add( 7.7 ), time.mul( FOAM.tongues[ 1 ] ) ) ).mul( 1.2 ).add( 1 ).clamp( 0.15, 2.2 ).toVar();
			const patches = smoothstep( - 0.25, 0.3, mx_noise_float( vec3( here.mul( FOAM.patches[ 0 ] ), time.mul( FOAM.patches[ 1 ] ) ) ) ).toVar();
			const life = mix( float( FOAM.life[ 0 ] ), float( FOAM.life[ 1 ] ), push ).toVar();
			const spreads = mix( float( FOAM.reach[ 0 ] ), float( FOAM.reach[ 1 ] ), push ).toVar();
			// The foam of this wave and of those before it, each struck a period before the next: the
			// latest turns white as its crest strikes, and each fades, thins and drifts out with its age
			// (the push of those before is taken as this one's, which the sea changes only slowly). A
			// wave's term at the end of its cycle is the next one's at the start of the next, so the sum
			// runs on through each new surge; the oldest fades out before it leaves the sum.
			const foam = float( 0 ).toVar();
			for ( let k = 0; k < FOAM.waves; k ++ ) {

				const age = max( cycle.sub( FOAM.crest ).add( k ).mul( PERIOD ), 0 );
				const appear = k === 0 ? smoothstep( 0, FOAM.crest * 0.8, cycle ) : float( 1 );
				const reach = spreads.mul( float( 1 ).sub( exp( age.div( - 0.8 ) ) ) ).add( age.mul( FOAM.drift ).mul( tongue ) ).add( 0.06 ).min( FOAM.farthest );
				// (its edge thins over two texels at least: a sharper edge steps along the texels)
				const spread = float( 1 ).sub( smoothstep( reach.mul( 0.3 ), reach.add( 2 * TEXEL ), sd ) ).mul( mix( float( 1 ), float( 0.45 ), min( sd.div( reach ), 1 ) ) );
				foam.addAssign( appear.mul( exp( age.negate().div( life ) ) ).div( age.mul( 0.25 ).add( 1 ) ).mul( spread )
					.mul( mix( float( 1 ), patches, smoothstep( 0.5, 4, age ) ) )
					.mul( float( 1 ).sub( smoothstep( ( FOAM.waves - 1.5 ) * PERIOD, ( FOAM.waves - 0.2 ) * PERIOD, age ) ) ) );

			}
			const fresh = float( 1 ).sub( exp( foam.mul( - 1.3 ) ) ).mul( pow( push, 0.7 ) ).mul( smoothstep( 0, 0.15, push ) );
			// the faint lace under it all, as much as the rock's exposure brings, breathing slowly along
			// the coast
			const breathe = mx_noise_float( vec3( at.mul( FOAM.lace.breathe[ 0 ] ), time.mul( FOAM.lace.breathe[ 1 ] ) ) ).add( 0.55 ).clamp( 0, 1 );
			const lace = exposure.mul( breathe ).toVar();
			const laceReach = mix( float( FOAM.lace.reach[ 0 ] ), float( FOAM.lace.reach[ 1 ] ), lace ).mul( tongue );
			const left = lace.mul( FOAM.lace.cover ).mul( patches.mul( 0.7 ).add( 0.3 ) ).mul( float( 1 ).sub( smoothstep( laceReach.mul( 0.2 ), laceReach.add( 2 * TEXEL ), sd ) ) )
				.mul( mix( float( 1 ), float( 0.4 ), min( sd.div( laceReach ), 1 ) ) );
			return max( fresh, left ).mul( confidence ).mul( smoothstep( 0, 0.02, sd ) );

		} ).setLayout( { name: 'rockWhiteWater', type: 'float', inputs: [ { name: 'wave', type: 'vec2' }, { name: 'a', type: 'float' }, { name: 'sd', type: 'float' },
			{ name: 'confidence', type: 'float' }, { name: 'facing', type: 'float' }, { name: 'exposure', type: 'float' }, { name: 'at', type: 'vec2' },
			{ name: 'here', type: 'vec2' }, { name: 'time', type: 'float' } ] } );
		const damping = { fft, shared, shore, seabedHeight: floor, shoreWaves: this };
		// Sampling stays in each material graph; reusable layout functions take explicit values,
		// so their uniforms/samplers cannot be cached from a different render pass.
		// The incident wave at p: ( height, its rise dh/dt, its squared amplitude ) of the long and
		// medium cascades, weighted as the water weights them; the amplitude each cascade's own, at its
		// waves' frequency. The finest cascade's capillary detail must not spawn separate white
		// dots.
		const incidence = ( p: V2 ) => Fn( () => {

			const w = waveDamping( damping, p ).weights.toVar();
			const ws = [ w.x, w.y, w.z ];
			const surface = vec3( 0 ).toVar();
			for ( let i = 0; i < 3; i ++ ) {

				const at = p.div( fft.sizes[ i ] );
				const height = texture( fft.displacement, at ).depth( int( i ) ).level( float( 0 ) ).y.mul( ws[ i ] ).toVar();
				const rise = texture( fft.velocity, at ).depth( int( i ) ).level( float( 0 ) ).z.mul( ws[ i ] ).toVar();
				surface.addAssign( vec3( height, rise, height.mul( height ).add( rise.div( CASCADE_OMEGA[ i ] ).pow( 2 ) ) ) );

			}
			return surface;

		} )();
		// `at` passes the shore distance and boundary already read at p's texel, so the centre
		// sample does not read them a second time.
		const reflectionHeight = ( p: V2, at?: { q: V2; sd: F; boundary: THREE.Node<'vec4'> } ) => Fn( () => {

			const q = at ? at.q : toUV( p );
			const sd = at ? at.sd : texture( shore, q ).level( float( 0 ) ).r;
			const height = float( 0 ).toVar();
			If( sd.greaterThan( - 0.8 ).and( sd.lessThan( 3.5 ) ), () => {

				const boundary = at ? at.boundary : this.boundary.sample( q ).level( float( 0 ) );
				const normal = boundary.ba.div( max( length( boundary.ba ), 1e-5 ) );
				const waterP = p.add( normal.mul( max( sd.negate(), 0 ) ) );
				const waterSD = max( sd, 0 );
				const mirror = waterP.sub( normal.mul( waterSD.mul( 2 ) ) );
				// (the long and medium cascades as the water weights them at the mirrored point)
				const w = waveDamping( damping, mirror ).weights.toVar();
				const heightAt = ( c: number ) => texture( fft.displacement, mirror.div( fft.sizes[ c ] ) ).depth( int( c ) ).level( float( 0 ) ).y;
				const reflected = heightAt( 0 ).mul( w.x ).add( heightAt( 1 ).mul( w.y ) ).add( heightAt( 2 ).mul( w.z ).mul( 0.7 ) );
				// Extend height into solid rock for filtering/derivatives only, with no land flow or foam.
				// A ghost sample mirrored across a locally planar wall shares the incoming phase.
				// It is a weak boundary approximation, not a reflection/diffraction fluid solver.
				height.assign( reflected
					.mul( boundary.g ).mul( this.reflection ).mul( exp( sd.mul( - 0.8 ) ) )
					.mul( float( 1 ).sub( smoothstep( 2, 3.5, sd ) ) ) );

			} );
			return height;

		} )();
		// Every channel is zero away from the coast: the reflection fades out by 3.5 m from the rock
		// (its slopes read 0.12 m to either side), and the white water by FOAM.farthest. Only those strips evaluate
		// them, so the pass costs by the coast's length rather than the field's area.
		const e = 0.12;
		// The coast's swell at p (see the note at the class), whose place along the crest is `at`
		// (the surf field's, as the surf's), from the surf field's texel there and the swell's:
		// ( height, its x and z slopes ), at its share `coast` (WaveDamping.ts COAST_SWELL).
		const swellAt = ( p: V2, at: V2, field: THREE.Node<'vec4'>, swell: THREE.Node<'vec4'>, coast: F ) => Fn( () => {

			const dir = swell.zw.div( max( length( swell.zw ), 1e-4 ) ).toVar();
			const d = depthAt( p ).toVar();
			const { m, u } = phaseAt( field.x, at, this.clock );
			// Green's law from the depth the coast's swell starts at, under the limit the shallowest
			// water it crossed set
			const shoal = pow( float( COAST_SWELL.deep ).div( d.clamp( 0.35, COAST_SWELL.deep ) ), 0.25 );
			const A = min( amplitudeAt( m, u, at, this.surfAmplitude ).mul( swell.x ).mul( shoal ), swell.y ).mul( coast ).mul( smoothstep( 0.02, 0.15, d ) ).toVar();
			const lam = sqrt( d.clamp( 0.3, COAST_SWELL.deep ).mul( 9.81 ) ).mul( this.surfPeriod ).toVar();
			// h = A cos( 2 pi s ), s = ( t - T ) / period: s falls by 1 / lam per metre along the travel
			const phase = u.mul( 2 * Math.PI ).toVar();
			return vec3( A.mul( cos( phase ) ), dir.mul( A.mul( sin( phase ) ).mul( 2 * Math.PI ).div( lam ) ) );

		} )();
		const surface = ( p: V2 ) => Fn( () => {

			const q = toUV( p ).toVar(), edge = min( q.div( shared.shoreXform.zw ), vec2( 1 ).sub( q ).div( shared.shoreXform.zw ) );
			const sd = texture( shore, q ).level( float( 0 ) ).r.toVar();
			const out = vec4( 0 ).toVar();
			// the coast's swell, wherever it has a share
			const coast = waveDamping( damping, p ).coast.toVar();
			const field = this.surf.sample( q ).level( float( 0 ) ).toVar();
			const swell = vec3( 0 ).toVar();
			If( sd.greaterThan( 0 ).and( coast.greaterThan( 1e-3 ) ), () => {

				swell.assign( swellAt( p, vec2( field.w, 0 ), field, this.swellField.sample( q ).level( float( 0 ) ), coast ) );

			} );
			If( sd.greaterThan( - 1 ).and( sd.lessThan( 3.75 ) ), () => {

				const boundary = this.boundary.sample( q ).level( float( 0 ) ).toVar();
				const normal = boundary.ba.div( max( length( boundary.ba ), 1e-5 ) );
				const impact = float( 0 ).toVar();
				If( sd.greaterThan( 0 ).and( sd.lessThan( FOAM.farthest + 2 * TEXEL ) ), () => {

					const contactP = p.sub( normal.mul( sd ) ).add( normal.mul( 0.16 ) );
					// (the wall's normal points into the water; the swell runs along `direction`)
					const facing = dot( normal, this.direction ).negate().toVar();
					// the rock's exposure: square on to the swell and out of the island's wave shadow (read
					// a little off the rock, where the shadow field is not blurred into the land)
					const open = this.shelter.sample( toUV( contactP.add( normal.mul( 1.5 ) ) ) ).level( float( 0 ) ).r;
					const exposure = smoothstep( 0.35, 0.9, open ).mul( max( facing, 0 ) );
					// The amplitude read at the rock alone rises and falls within each wave wherever the waves'
					// period is not the one assumed, and all the foam swelled and shrank with every wave (a
					// third either way, measured). Read again a quarter of a wave upwave, where the wave is a
					// quarter of a cycle on, the two swings cancel: the mean is the waves' envelope, which
					// changes with the sets.
					const wave = incidence( contactP ).toVar();
					const a = sqrt( wave.z.add( incidence( contactP.sub( this.direction.mul( QUARTER ) ) ).z ).mul( 0.5 ) );
					impact.assign( whiteWater( wave.xy, a, sd, boundary.g, facing, exposure, contactP, p, shared.time ) );

				} );
				const inWater = sd.greaterThan( 0 ).and( min( edge.x, edge.y ).greaterThan( 1 ) );
				const dx = reflectionHeight( p.add( vec2( e, 0 ) ) ).sub( reflectionHeight( p.sub( vec2( e, 0 ) ) ) ).div( 2 * e );
				const dz = reflectionHeight( p.add( vec2( 0, e ) ) ).sub( reflectionHeight( p.sub( vec2( 0, e ) ) ) ).div( 2 * e );
				out.assign( vec4( reflectionHeight( p, { q, sd, boundary } ), dx, dz, select( inWater, impact, float( 0 ) ) ) );

			} );
			out.assign( vec4( out.xyz.add( swell ), out.w ) );
			// the rock's white water only where the shore is not sand
			If( sd.greaterThan( 0 ), () => {

				const sand = this.coastField.sample( q ).level( float( 0 ) ).g;
				out.assign( vec4( out.xyz, out.w.mul( float( 1 ).sub( sand ) ) ) );

			} );
			return out;

		} )();
		const [ width, height ] = surfaceSize( shoreField );
		const field = ( name: string ) => {

			const target = new THREE.RenderTarget( width, height, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false } );
			target.texture.name = name;
			return target;

		};
		this.surfaces = TEMPORAL ? [ field( 'rockWaveSurface' ), field( 'rockWaveSurfacePrevious' ) ] : [ field( 'rockWaveSurface' ) ];
		this.texture = texture( this.surfaces[ 0 ].texture );
		this.previous = texture( this.surfaces[ this.surfaces.length - 1 ].texture );
		const material = new THREE.NodeMaterial();
		material.fragmentNode = Fn( () => surface( uv().div( shared.shoreXform.zw ).add( shared.shoreXform.xy ) ) )();
		this.quad = new THREE.QuadMesh( material );
		this.surfaceAt = ( p, _time ) => this.texture.sample( toUV( p ) ).level( float( 0 ) );
		this.previousSurfaceAt = ( p ) => this.previous.sample( toUV( p ) ).level( float( 0 ) );

	}

	/** This frame's state, set in the tick (no rendering): the shelter and the surf when the swell
	 * turned, and whether the surface field is due for a bake (the scene clock or the reflection
	 * changed). */
	update( fft: OceanFFT, time?: number ): void {

		if ( this.revision !== fft.spectrumRevision ) {

			const previous = this.direction.value.clone();
			this.setDirection( fft );
			if ( ! previous.equals( this.direction.value ) ) {

				const old = [ this.shelter.value, this.surf.value, this.swellField.value ];
				const shelter = shoreShelterPixels( this.shoreField, this.direction.value );
				this.shelter.value = shelterTexture( shelter );
				[ this.surf.value, this.swellField.value ] = this.surfTextures( shelter );
				for ( const texture of old ) texture.dispose();

			}
			this.setSurf( fft );
			this.revision = fft.spectrumRevision;
			this.lastTime = undefined;

		}
		// (a paused page whose wind changes rebuilds the FFT's spectrum, above, and bakes again)
		if ( time === undefined || ( time === this.lastTime && this.lastReflection === this.reflection.value ) ) return;
		this.due = true;
		this.lastTime = time;
		this.lastReflection = this.reflection.value;

	}

	/** The bake (the graph's pass, `shoreSurfacePass`): the surface field, when `update` found its
	 * inputs changed. */
	render(): void {

		if ( ! this.due ) return;
		const previousTarget = this.renderer.getRenderTarget();
		// (temporal modes: the surface is baked into the target that held the field before last)
		if ( this.surfaces.length > 1 ) {

			this.surfaces.reverse();
			this.texture.value = this.surfaces[ 0 ].texture;
			this.previous.value = this.surfaces[ 1 ].texture;

		}
		this.renderer.setRenderTarget( this.surfaces[ 0 ] );
		this.quad.render( this.renderer );
		this.renderer.setRenderTarget( previousTarget );
		this.due = false;

	}

	/**
	 * What the swash reads of the shore at p (world, m): `coast`, ( the swell's travel time there,
	 * the share of its waves arriving on the beach, its place along the crest ), and `shore`, ( the
	 * beach's foreshore slope there, the uprush's direction in xz ). The uprush runs along the swell's
	 * travel where it meets this stretch of shore, and up the shore's inward normal where no swell
	 * arrives; it is not unit (normalise it where it is used). They vary over metres, so the island's
	 * ground reads them per vertex (`swashAt`).
	 */
	swashCoast( p: V3 ): { coast: THREE.Node<'vec4'>; shore: V3 } {

		const boundary = this.boundary.sample( this.toUV( p.xz ) ).level( float( 0 ) ).toVar();
		const outward = boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).toVar();
		// (the sand reads the swell at its nearest shore point, the place along the crest with it,
		// so the swash is on the phase of the water it runs up from: the land's cells only copy the
		// nearest water's)
		const at = p.xz.sub( outward.mul( boundary.r ) ).toVar();
		const field = this.surf.sample( this.toUV( at ) ).level( float( 0 ) ).toVar();
		const coast = this.coastField.sample( this.toUV( at ) ).level( float( 0 ) );
		const swell = length( field.yz ).toVar();
		// (the share of the waves arriving, under what the shallowest water on their way in let
		// through, read a few metres off the shore, where that limit is not yet the shore's own film
		// of water: a lagoon's beach behind a reef's crest takes the small waves the crest let pass)
		const offshore = this.swellField.sample( this.toUV( at.add( outward.mul( SWASH_OFFSHORE ) ) ) ).level( float( 0 ) ).g;
		const arriving = min( swell, offshore.div( max( this.surfAmplitude.mul( SURF.top ), 1e-3 ) ) );
		const uprush = mix( outward.negate(), field.yz.div( max( swell, 1e-5 ) ), smoothstep( 0, 0.05, swell ) );
		return { coast: vec4( field.x, coast.g.mul( arriving ), field.w, 0 ), shore: vec3( coast.r, uprush ) };

	}

	/**
	 * The swash on the beach's sand at p (world, m), from what it reads of the shore there
	 * (`swashCoast`: `coast`, `shore`), where the sand rises at `slope` (rise over run) and a
	 * pixel covers `footprint` (m), its foam on the surf's lace `lace` (SurfFoam.ts) lit from
	 * `sunDir`: ( sheet, film, wet, foam ) of Surf.ts `swash`, its foam's `shade` and the swash
	 * marks' `mark`, the still lap alone off the beaches. For the island's sand (GroundLook.ts), which
	 * reads it in place of a fixed wet band at the water's edge.
	 */
	swashAt( coast: THREE.Node<'vec4'>, shore: V3, p: V3, slope: F, footprint: F, lace: THREE.Texture | THREE.TextureNode, sunDir: V3 ): { swash: THREE.Node<'vec4'>; shade: F; mark: F } {

		const berm = float( this.coast ? this.coast.berm : 1 );
		// (the uprush's direction, interpolated between vertices: normalised again)
		const dir = shore.yz.div( max( length( shore.yz ), 1e-4 ) );
		const { sheet, film, wet, foam, shade, mark } = swash( { h: p.y.sub( this.waterAt ), p: p.xz, slope, foreshore: shore.x, berm, beach: coast.y, arriving: float( 1 ), T: coast.x, q: coast.zw, dir, footprint, clock: this.clock, lace, sunDir } );
		return { swash: vec4( sheet, film, wet, foam ), shade, mark };

	}

	// The surf field's texture and the coast's swell's for a shelter field (none without a coast: no
	// floor anywhere).
	private surfTextures( shelter: FieldPixels ): [ THREE.DataTexture, THREE.DataTexture ] {

		// (the swell travels at the speed of the depth it feels: over the waves' bed)
		const field = this.coast
			? surfFieldPixels( this.shoreField, shelter, { ...this.coast, floor: this.waveBed! }, this.direction.value, this.waterLevel )
			: { pixels: new Float32Array( 4 ), train: new Float32Array( 4 ), nx: 1, nz: 1 };
		const { nx, nz } = field;
		return [ fieldTexture( field, 'surfField' ), fieldTexture( { pixels: field.train, nx, nz }, 'coastSwellField' ) ];

	}

	// The waves' amplitude and period at the shore from the swell: its scale, which the wind's sea
	// state sets, against its scale at the reference wind (SURF.amplitude's), and its peak period.
	private setSurf( fft: OceanFFT ): void {

		this.surfAmplitude.value = SURF.amplitude * fft.swell.scale / seaState( REFERENCE_SPEED ).swell;
		this.surfPeriod.value = THREE.MathUtils.clamp( 2 * Math.PI / fft.swellState().omega, SURF.period[ 0 ], SURF.period[ 1 ] );

	}

	private setDirection( fft: OceanFFT ): void {

		const angle = fft.swellDirection * Math.PI / 180;
		this.direction.value.set( - Math.cos( angle ), - Math.sin( angle ) );

	}

}

/** The shore's surface field's bake on the frame graph, ahead of the passes that read the field
 * (the wave maps, the water). */
export function shoreSurfacePass<Frame>( g: FrameGraph<Frame>, shore: () => ShoreWaves | null ): void {

	g.addPass( 'shoreSurface', 'callback', () => ( {
		label: 'shore surface', size: { of: 'fixed', width: 1, height: 1 }, neverCull: true,
		run: () => shore()?.render(),
	} ) );

}

// The reflected surface's targets for a shore field: TEXEL over its extent.
function surfaceSize( shore: ShoreField ): [ number, number ] {

	return [ Math.ceil( shore.nx * shore.cell / TEXEL ), Math.ceil( shore.nz * shore.cell / TEXEL ) ];

}
