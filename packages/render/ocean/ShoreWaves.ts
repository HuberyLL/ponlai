/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { Fn, If, texture, uniform, uv, float, int, uint, vec2, vec3, vec4, dot, cross, normalize, length, sqrt, max, min, mix, smoothstep, exp, select, atan, fract, pow, abs, clamp, cos, sin, mx_noise_float, storage, atomicAdd, atomicStore, instanceIndex } from 'three/tsl';
import type { OceanFFT } from './OceanFFT.ts';
import type { Shared } from '../shared.ts';
import type { ShoreField } from '../RenderTypes.ts';
import { foreshorePixels, shoreBoundaryPixels, shoreShelterPixels, surfFieldPixels, type FieldPixels, type SurfCoast } from './ShoreWaveField.ts';
import { seaState } from './OceanSpectrum.ts';
import { REFERENCE_SPEED } from '../weather/Wind.ts';
import { SURF, amplitudeAt, breaking, faceAndRoller, phaseAt, profile, swash, waveAmplitude, whiteWater as surfWhiteWater, type SurfClock } from './Surf.ts';
import { COAST_SWELL, waveDamping } from './WaveDamping.ts';
import { TEMPORAL } from '../post/Antialiasing.ts';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type U = THREE.Node<'uint'>;

// The shore's waves: the white water at the rock and the surf on the beaches, as one field.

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
/** How far off a beach (m) the surf is evaluated, fading out over its last quarter. */
export const SURF_REACH = 40;
/** The cover of the shore's foam (its surface field's A) above which it is fresh white water, a
 * burst at the rock; below it, foam the water carries (Water.ts reads the two apart for
 * SurfFoam.ts). On the beaches the field holds only foam the water carries, under it (the foam
 * the bores shed, the spray's deposit): their fresh white water is the breaker band's (`bandAt`). */
export const SHORE_FRESH = 0.6;
/** The foam the breakers' spray leaves where it falls back into the water (tidewater's shore
 * simulation's deposit): the grid's cell (m, tidewater's), the fixed point its counts are added in,
 * the foam a drop's worth leaves (`gain`, tidewater's `depositGain`) and the time constant it fades
 * with (`life`, s: tidewater's foam life in the surf zone); the spray counts the drops that fell
 * within `window` (s) of now. */
export const SPRAY_DEPOSIT = { cell: 0.5, scale: 1024, gain: 0.02, life: 2.6, window: 7.8 } as const;

// A field's texels as a texture (filtered, no mips).
function fieldTexture( field: FieldPixels, name: string ): THREE.DataTexture {

	const texture = new THREE.DataTexture( field.pixels, field.nx, field.nz, THREE.RGBAFormat, THREE.FloatType );
	texture.name = name;
	texture.minFilter = texture.magFilter = THREE.LinearFilter;
	texture.generateMipmaps = false; texture.flipY = false; texture.needsUpdate = true;
	return texture;

}

// The bed's height (m) under the water the surf reads (SurfCoast `floor`), filtered as the world's
// floor field is.
function bedTexture( field: ShoreField ): THREE.DataTexture {

	const texture = new THREE.DataTexture( field.data, field.nx, field.nz, THREE.RedFormat, THREE.FloatType );
	texture.name = 'surfBed';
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
// cascade gives way there. On a beach the surf grows out of it, on the same phase.
//
// One system along the coast: the island's world gives each point the
// beach's share of its coast, which takes the beaches' surf (Surf.ts, from tidewater's beach waves),
// and the rest, the cliffs, takes the rock's reflection and
// white water; where a beach meets a cliff they blend by that share. The surf is the swell's own
// waves grown in the shallows: it reads the swell's travel time and heading to each point and the
// share of it that arrives there (ShoreWaveField.ts `surfFieldPixels`, from the floor's depth, the
// island's wave shadow and the coast's facing), and the swell's size and period (its scale, which
// the wind's sea state sets), so a beach facing the swell has the biggest surf and a leeward one
// only laps. It grows in from the open sea's waves where the water is three times as deep as the
// waves break in and ends at the shore, where the swash on the sand takes over (`swashAt`, which
// the island's sand reads). Both are closed forms of the land, the swell and the scene clock, with
// no history. As tidewater's, the surf's foam is two quantities: the fresh white water of the
// plunge and the roller, which belongs to the wave and moves with its parcels (the breaker band's
// vertices carry it, `bandAt`: off the band there is none), and the foam the bores shed, which
// the water carries behind them (the surface field's A, broken into patches over the coast).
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
// The surface field is baked once per change of the scene clock or of the reflection, and when the
// breakers' spray has written a new deposit (`bakeDue`), by its pass on the frame graph
// (`shoreSurfacePass`), after the breakers' pass and ahead of the wave maps and the water, which
// read it; the tick only marks it due (`update`). Under the temporal modes
// (Antialiasing.ts) it alternates between two targets, so the one baked before stays readable as
// the field a step of the clock ago (`previousSurfaceAt`): the water's motion vectors take its
// vertices' previous heights from it (Water.ts). `texture` and `previous` swap their targets at
// each bake; whoever samples them follows.
//
// On the beaches the bake adds the foam that the breakers' spray left where it fell back into the
// water (BreakerSpray.ts, `SPRAY_DEPOSIT`), held under SHORE_FRESH as foam the water carries. It reads
// the grid of drops that the breakers' pass clears and fills whenever the spray's kernels run (a
// paused frame keeps the last), which is why the bake runs after that pass.
export class ShoreWaves {

	readonly direction = uniform( new THREE.Vector2() );
	readonly reflection = uniform( 0.25 );
	readonly boundary: THREE.TextureNode;
	readonly shelter: THREE.TextureNode;
	/** The beaches' surf field (ShoreWaveField.ts `surfFieldPixels`): R the swell's travel time (s), GB
	 * its direction times the share arriving, A the beach's share of the coast. */
	readonly surf: THREE.TextureNode;
	/** The coast's swell's field (ShoreWaveField.ts `surfFieldPixels`, its `train`): R the share
	 * arriving, G its amplitude's limit (m), BA its travel direction. */
	readonly swellField: THREE.TextureNode;
	/** The beaches' foreshore slope over the surf field's texels (ShoreWaveField.ts `foreshorePixels`),
	 * in R. */
	readonly foreshore: THREE.TextureNode;
	/** The surf's offshore amplitude (m) and period (s), from the swell (Surf.ts SURF). */
	readonly surfAmplitude = uniform( 0 );
	readonly surfPeriod = uniform( 9 );
	// RGBA: local reflected height, its x/z slopes, the white water's cover (0..1).
	readonly texture: THREE.TextureNode;
	// The surface field as baked before the current one (temporal modes; otherwise the current one).
	readonly previous: THREE.TextureNode;
	readonly surfaceAt: ( p: V2, time: F ) => THREE.Node<'vec4'>;
	/** The surface field at the clock's previous bake (see the note above). */
	readonly previousSurfaceAt: ( p: V2 ) => THREE.Node<'vec4'>;
	/** The spray's deposit (`SPRAY_DEPOSIT`): its grid's cells over the shore field and the kernel
	 * that clears it, which the breakers' pass dispatches before their spray (none without a coast). */
	readonly deposit: { nx: number; nz: number; clear: THREE.ComputeNode } | null;
	/** The island's shore distance field and the coast the surf reads (none: no surf), for the
	 * breakers' stations (BreakerStations.ts). */
	readonly shoreField: ShoreField;
	readonly coast: SurfCoast | undefined;
	/** The surf's clock (Surf.ts), a world xz to the shore fields' uv, the still water's level, the
	 * bed's height under the water (SurfCoast `floor`) and the shore's distance (m, positive in the
	 * water) at a world xz. */
	readonly clock: SurfClock;
	readonly toUV: ( p: V2 ) => V2;
	readonly waterAt: Shared[ 'waterLevel' ];
	readonly floorAt: ( p: V2 ) => F;
	readonly distanceAt: ( p: V2 ) => F;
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
	// the spray's deposit's counts, added to atomically (`depositAt`)
	private depositCounts: THREE.StorageBufferNode<'uint'> | null = null;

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
		this.setDirection( fft );
		this.boundary = texture( fieldTexture( shoreBoundaryPixels( shoreField ), 'shoreWaveBoundary' ) );
		const shelter = shoreShelterPixels( shoreField, this.direction.value );
		this.shelter = texture( shelterTexture( shelter ) );
		const [ surf, swell ] = this.surfTextures( shelter );
		this.surf = texture( surf );
		this.swellField = texture( swell );
		this.foreshore = texture( fieldTexture( coast ? foreshorePixels( shoreField, shelter.nx, shelter.nz, coast ) : { pixels: new Float32Array( 4 ), nx: 1, nz: 1 }, 'surfForeshore' ) );
		this.setSurf( fft );
		this.revision = fft.spectrumRevision;
		this.clock = { amplitude: this.surfAmplitude, period: this.surfPeriod, time: shared.time };
		const toUV = ( p: V2 ) => p.sub( shared.shoreXform.xy ).mul( shared.shoreXform.zw );
		this.toUV = toUV;
		this.waterAt = shared.waterLevel;
		// the surf's floor is the bed under the water (the coast's `floor`), the damping's the world fields'
		const bed = coast ? bedTexture( coast.floor ) : floor;
		const floorAt = ( p: V2 ) => texture( bed, toUV( p ) ).level( float( 0 ) ).r;
		this.floorAt = floorAt;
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
		// (its slopes read 0.12 m to either side), the white water by FOAM.farthest and the surf by
		// SURF_REACH off a beach (it fades out by depth before that on all but the flattest floor). Only those
		// strips evaluate the waves, so the pass costs by the coast's length rather than the field's
		// area.
		const e = 0.12;
		// The beaches' surf at p (Surf.ts), sd m from the shore, from the surf field's texel there:
		// ( height, its x and z slopes, the white water's cover ).
		// The coast's swell at p (see the note at the class), whose place along the coast is `at`
		// (its nearest shore point, as the surf's), from the surf field's texel there and the swell's:
		// ( height, its x and z slopes ), at its share `coast` (WaveDamping.ts COAST_SWELL).
		const swellAt = ( p: V2, at: V2, field: THREE.Node<'vec4'>, swell: THREE.Node<'vec4'>, coast: F ) => Fn( () => {

			const dir = swell.zw.div( max( length( swell.zw ), 1e-4 ) ).toVar();
			const d = this.waterAt.sub( floorAt( p ) ).toVar();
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
		const surfAt = ( p: V2, sd: F, field: THREE.Node<'vec4'>, boundary: THREE.Node<'vec4'>, swell: V3 ) => Fn( () => {

			const arriving = length( field.yz ).toVar();
			const dir = field.yz.div( max( arriving, 1e-4 ) ).toVar();
			// (a point's place along the coast is its nearest shore point's)
			const q = p.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( sd ) ).toVar();
			const d = this.waterAt.sub( floorAt( p ) ).toVar();
			const { m, u } = phaseAt( field.x, q, this.clock );
			const A = amplitudeAt( m, u, q, this.surfAmplitude ).mul( arriving ).toVar();
			const lam = sqrt( d.clamp( 0.3, 25 ).mul( 9.81 ) ).mul( this.surfPeriod ).toVar();
			// the depth under the wave's crest sets how far it is through breaking, handing over to the
			// point's own at the troughs, where the next wave takes over
			const crestDepth = this.waterAt.sub( floorAt( p.add( dir.mul( u.mul( lam ) ) ) ) );
			const P = breaking( A, mix( crestDepth, d, smoothstep( 0.3, 0.5, abs( u ) ) ) );
			// It grows in from the open sea's waves where the water is three times as deep as the wave
			// breaks in, and ends at the shore, where the swash on the sand takes over (Surf.ts `swash`).
			const env = smoothstep( P.db.mul( 3 ), P.db.mul( 1.5 ), d ).mul( smoothstep( 0.02, 0.15, d ) ).toVar();
			// The height at this point of the water (the profile displaces the water shoreward: the
			// water here rested about that far up the wave, a first-order inverse), and a step on.
			const heightAt = ( v: F ) => {

				const rest = profile( v, lam, P );
				return profile( v.add( rest.x.mul( env ).div( lam ) ), lam, P ).y;

			};
			const h0 = heightAt( u ).toVar();
			const slope = dir.mul( heightAt( u.sub( float( 0.15 ).div( lam ) ) ).sub( h0 ).div( 0.15 ) ).mul( env );
			// the foam the bores shed, fading behind them: this wave's and the two before (the bores'
			// own white water is the band's, `bandAt`)
			const shed = float( 0 ).toVar();
			for ( let k = 0; k < 3; k ++ ) {

				const since = u.add( k );
				const Ak = k === 0 ? A : waveAmplitude( m.sub( k ), q, this.surfAmplitude ).mul( arriving );
				const db = pow( Ak.mul( 3.556 / SURF.gamma ), 0.8 );
				const bore = smoothstep( 0.85, 1.35, db.sub( d ).div( db.mul( SURF.span ) ) );
				shed.assign( max( shed, bore.mul( exp( since.mul( this.surfPeriod ).div( - SURF.foam ) ) ).mul( smoothstep( 0, 0.05, since ) )
					.mul( k === 2 ? float( 1 ).sub( smoothstep( 2.2, 2.5, since ) ) : float( 1 ) ) ) );

			}
			// (held under SHORE_FRESH, so that the water reads it as carried foam, and broken into
			// patches over the coast, different for every wave)
			const patches = smoothstep( - 0.5, 0.45, mx_noise_float( vec3( q.mul( 0.06 ), m.mul( 2.9 ).add( shared.time.mul( 0.05 ) ) ) ) );
			const foam = shed.mul( SHORE_FRESH ).mul( mix( float( 0.3 ), float( 1 ), patches ) ).mul( env ).mul( smoothstep( 0.01, 0.06, arriving ) );
			// (the surf grows out of the coast's swell, which holds the water outside it)
			const outside = float( 1 ).sub( env );
			return vec4( h0.mul( env ).add( swell.x.mul( outside ) ), slope.add( swell.yz.mul( outside ) ), foam );

		} )();
		// The spray's deposit (SPRAY_DEPOSIT): drops' worth per cell in fixed point, cleared by the
		// breakers' pass and added to by their spray whenever the spray's kernels run; the bake reads
		// it bilinearly from loads.
		let depositFoam: ( ( p: V2 ) => F ) | null = null;
		if ( coast ) {

			const nx = Math.ceil( shoreField.nx * shoreField.cell / SPRAY_DEPOSIT.cell ), nz = Math.ceil( shoreField.nz * shoreField.cell / SPRAY_DEPOSIT.cell );
			const count = nx * nz;
			const buffer = new THREE.StorageBufferAttribute( new Uint32Array( count ), 1 );
			const counts = this.depositCounts = storage( buffer, 'uint', count ).toAtomic();
			const read = storage( buffer, 'uint', count ).toReadOnly();
			const clear = Fn( () => {

				If( instanceIndex.lessThan( uint( count ) ), () => {

					atomicStore( counts.element( instanceIndex ), uint( 0 ) );

				} );

			} )().compute( count, [ 64 ] ).setName( 'Breakers.DepositClear' ) as THREE.ComputeNode;
			this.deposit = { nx, nz, clear };
			depositFoam = ( p ) => {

				const c = toUV( p ).mul( vec2( nx, nz ) ).sub( 0.5 ).toVar();
				const i0 = c.floor().toVar(), f = c.sub( i0 ).toVar();
				const at = ( dx: number, dz: number ) => {

					const ij = clamp( i0.add( vec2( dx, dz ) ), vec2( 0 ), vec2( nx - 1, nz - 1 ) );
					return float( read.element( uint( ij.y ).mul( uint( nx ) ).add( uint( ij.x ) ) ) );

				};
				const drops = mix( mix( at( 0, 0 ), at( 1, 0 ), f.x ), mix( at( 0, 1 ), at( 1, 1 ), f.x ), f.y );
				return drops.mul( SPRAY_DEPOSIT.gain / SPRAY_DEPOSIT.scale );

			};

		} else this.deposit = null;
		const surface = ( p: V2 ) => Fn( () => {

			const q = toUV( p ).toVar(), edge = min( q.div( shared.shoreXform.zw ), vec2( 1 ).sub( q ).div( shared.shoreXform.zw ) );
			const sd = texture( shore, q ).level( float( 0 ) ).r.toVar();
			const out = vec4( 0 ).toVar();
			// the coast's swell, wherever it has a share
			const coast = waveDamping( damping, p ).coast.toVar();
			const field = this.surf.sample( q ).level( float( 0 ) ).toVar();
			const swell = vec3( 0 ).toVar();
			If( sd.greaterThan( 0 ).and( coast.greaterThan( 1e-3 ) ), () => {

				const boundary = this.boundary.sample( q ).level( float( 0 ) );
				const at = p.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( sd ) );
				swell.assign( swellAt( p, at, field, this.swellField.sample( q ).level( float( 0 ) ), coast ) );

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
			// One system along the coast: the beach's share of it takes the surf (grown out of the coast's
			// swell), the rest the coast's swell, the rock's reflection and white water.
			If( sd.greaterThan( - 0.5 ).and( sd.lessThan( SURF_REACH ) ), () => {

				const beach = field.w.mul( smoothstep( SURF_REACH, SURF_REACH * 0.75, sd ) ).toVar();
				const surf = vec4( swell, 0 ).toVar();
				If( beach.mul( length( field.yz ) ).greaterThan( 0.003 ).and( min( edge.x, edge.y ).greaterThan( 4 / TEXEL ) ), () => {

					surf.assign( surfAt( p, sd, field, this.boundary.sample( q ).level( float( 0 ) ), swell ) );

				} );
				const white = max( out.w.mul( float( 1 ).sub( beach ) ), surf.w.mul( beach ) ).toVar();
				// the foam the breakers' spray left where it fell back, held under SHORE_FRESH as the
				// bores' shed foam is: foam the water carries
				if ( depositFoam ) white.assign( min( white.add( depositFoam( p ).mul( SHORE_FRESH ) ), max( white, SHORE_FRESH ) ) );
				out.assign( vec4( mix( out.xyz, surf.xyz, beach ), white ) );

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

	/** Has the surface field baked again this frame: the spray's deposit changed with the clock
	 * unchanged (BreakerSpray.ts `update`). */
	bakeDue(): void {

		this.due = true;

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

	/** Adds `amount` (drops' worth in SPRAY_DEPOSIT's fixed point) to the spray's deposit at a world
	 * xz p: a statement of a compute kernel (the breakers' spray). Outside the grid it is dropped. */
	depositAt( p: V2, amount: U ): void {

		if ( ! this.depositCounts || ! this.deposit ) return;
		const counts = this.depositCounts, { nx, nz } = this.deposit;
		const c = this.toUV( p ).mul( vec2( nx, nz ) ).floor().toVar();
		If( c.x.greaterThanEqual( 0 ).and( c.y.greaterThanEqual( 0 ) ).and( c.x.lessThan( nx ) ).and( c.y.lessThan( nz ) ), () => {

			atomicAdd( counts.element( uint( c.y ).mul( uint( nx ) ).add( uint( c.x ) ) ), amount ).toStack();

		} );

	}

	/**
	 * What the swash reads of the shore at p (world, m): `coast`, ( the swell's travel time there,
	 * the share of its waves arriving on the beach, the nearest shore point ), and `foreshore`, the
	 * beach's foreshore slope there. They vary over metres, so the island's ground reads them per
	 * vertex (`swashAt`).
	 */
	swashCoast( p: V3 ): { coast: THREE.Node<'vec4'>; foreshore: F } {

		const boundary = this.boundary.sample( this.toUV( p.xz ) ).level( float( 0 ) ).toVar();
		// (a point's place along the coast is its nearest shore point's, as the surf's on the water,
		// and the swell is read there too: the land's cells only copy the nearest water's)
		const at = p.xz.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( boundary.r ) ).toVar();
		const field = this.surf.sample( this.toUV( at ) ).level( float( 0 ) );
		return { coast: vec4( field.x, field.w.mul( length( field.yz ) ), at ), foreshore: this.foreshore.sample( this.toUV( at ) ).level( float( 0 ) ).r };

	}

	/**
	 * The swash on the beach's sand at p (world, m), from what it reads of the shore there
	 * (`swashCoast`: `coast`, `foreshore`), where the sand rises at `slope` (rise over run) and a
	 * pixel covers `footprint` (m), its foam on the surf's lace `lace` (SurfFoam.ts) lit from
	 * `sunDir`: ( sheet, film, wet, foam ) of Surf.ts `swash`, its foam's `shade` and the swash
	 * marks' `mark`, the lapping alone off the beaches. For the island's sand (BeachSand.ts), which
	 * reads it in place of a fixed wet band at the water's edge.
	 */
	swashAt( coast: THREE.Node<'vec4'>, foreshore: F, p: V3, slope: F, footprint: F, lace: THREE.Texture | THREE.TextureNode, sunDir: V3 ): { swash: THREE.Node<'vec4'>; shade: F; mark: F } {

		const berm = float( this.coast ? this.coast.berm : 1 );
		const { sheet, film, wet, foam, shade, mark } = swash( { h: p.y.sub( this.waterAt ), p: p.xz, slope, foreshore, berm, beach: coast.y, arriving: float( 1 ), T: coast.x, q: coast.zw, dir: this.direction, footprint, clock: this.clock, lace, sunDir } );
		return { swash: vec4( sheet, film, wet, foam ), shade, mark };

	}

	/**
	 * The beaches' surf's height (m, above the still water) at a world xz p at the scene time `time`
	 * (s), times the beach's share: what the surface field holds there of the surf (`surfAt` in the
	 * constructor), without the rock's reflected wave and at any time, not only the frame's. For a
	 * reader that follows the surf back in time (the breakers' spray, BreakerSpray.ts). Compute and
	 * vertex stages.
	 */
	surfHeightAt( p: V2, time: F ): F {

		const out = float( 0 ).toVar();
		const q = this.toUV( p ).toVar();
		const sd = this.distanceAt( p ).toVar();
		If( sd.greaterThan( - 0.5 ).and( sd.lessThan( SURF_REACH ) ), () => {

			const field = this.surf.sample( q ).level( float( 0 ) ).toVar();
			const beach = field.w.mul( smoothstep( SURF_REACH, SURF_REACH * 0.75, sd ) ).toVar();
			const arriving = length( field.yz ).toVar();
			If( beach.mul( arriving ).greaterThan( 0.003 ), () => {

				// (as `surfAt`: the crest's depth sets the breaking, the rest height a first-order inverse)
				const dir = field.yz.div( max( arriving, 1e-4 ) ).toVar();
				const boundary = this.boundary.sample( q ).level( float( 0 ) );
				const at = p.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( sd ) ).toVar();
				const d = this.waterAt.sub( this.floorAt( p ) ).toVar();
				const { m, u } = phaseAt( field.x, at, { ...this.clock, time } );
				const A = amplitudeAt( m, u, at, this.surfAmplitude ).mul( arriving ).toVar();
				const lam = sqrt( d.clamp( 0.3, 25 ).mul( 9.81 ) ).mul( this.surfPeriod ).toVar();
				const crestDepth = this.waterAt.sub( this.floorAt( p.add( dir.mul( u.mul( lam ) ) ) ) );
				const P = breaking( A, mix( crestDepth, d, smoothstep( 0.3, 0.5, abs( u ) ) ) );
				const env = smoothstep( P.db.mul( 3 ), P.db.mul( 1.5 ), d ).mul( smoothstep( 0.02, 0.15, d ) ).toVar();
				const rest = profile( u, lam, P );
				out.assign( profile( u.add( rest.x.mul( env ).div( lam ) ), lam, P ).y.mul( env ).mul( beach ) );

			} );

		} );
		return out;

	}

	/**
	 * The surf of the breaker band's water at time `time` (s), for a parcel of water resting at p
	 * (world xz, m): what the band's vertices (Water.ts, BreakerBand.ts) take in place of the surface
	 * field's height. The surface field is Eulerian, a height at each point, so it cannot hold a
	 * face that leans forward or curls; the band follows tidewater's water mesh (its
	 * `shoreEvaluate`) and moves each parcel along the wave's cross-section (Surf.ts `profile`),
	 * shoreward as well as up. `shift` the parcel's displacement shoreward (world xz, m); `rise` its
	 * height less the surface field's at p (m), so the band's height is the field's plus `rise`
	 * and the rock's reflected wave stays in it; `normal` the surface's normal there, from the
	 * cross-section a step shoreward on, tilted by the roller's lumps; `face` the share of the
	 * clear face of a plunging wave; `white` the fresh white water the parcel carries (tidewater's
	 * `shoreWhitewater` at the parcel's place on the cross-section); `wave` ( the waves' direction
	 * here (xz), the wave's amplitude (m), its breaking b ); `weight` the beach's share (as the
	 * surface field blends the surf with the rock's waves). Each but the normal, the amplitude and b
	 * is multiplied by the beach's share, so off the beaches the band is the surface field's water.
	 * Read in the vertex stage only.
	 */
	bandAt( p: V2, time: F ): { shift: V2; rise: F; normal: V3; face: F; white: F; wave: THREE.Node<'vec4'>; weight: F } {

		const out = { shift: vec2( 0 ).toVar(), rise: float( 0 ).toVar(), normal: vec3( 0, 1, 0 ).toVar(), face: float( 0 ).toVar(), white: float( 0 ).toVar(),
			wave: vec4( 0 ).toVar(), weight: float( 0 ).toVar() };
		const q = this.toUV( p ).toVar();
		const sd = this.distanceAt( p ).toVar();
		If( sd.greaterThan( - 0.5 ).and( sd.lessThan( SURF_REACH ) ), () => {

			const field = this.surf.sample( q ).level( float( 0 ) ).toVar();
			const beach = field.w.mul( smoothstep( SURF_REACH, SURF_REACH * 0.75, sd ) ).toVar();
			const arriving = length( field.yz ).toVar();
			If( beach.mul( arriving ).greaterThan( 0.003 ), () => {

				// (as the surface field's surf, `surfAt` in the constructor)
				const dir = field.yz.div( max( arriving, 1e-4 ) ).toVar();
				const boundary = this.boundary.sample( q ).level( float( 0 ) );
				const at = p.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( sd ) ).toVar();
				const d = this.waterAt.sub( this.floorAt( p ) ).toVar();
				const { m, u } = phaseAt( field.x, at, { ...this.clock, time } );
				const A = amplitudeAt( m, u, at, this.surfAmplitude ).mul( arriving ).toVar();
				const lam = sqrt( d.clamp( 0.3, 25 ).mul( 9.81 ) ).mul( this.surfPeriod ).toVar();
				const crestDepth = this.waterAt.sub( this.floorAt( p.add( dir.mul( u.mul( lam ) ) ) ) );
				const P = breaking( A, mix( crestDepth, d, smoothstep( 0.3, 0.5, abs( u ) ) ) );
				const env = smoothstep( P.db.mul( 3 ), P.db.mul( 1.5 ), d ).mul( smoothstep( 0.02, 0.15, d ) ).toVar();
				// the parcel's place on the cross-section, and the surface field's height here (its
				// first-order inverse of the shoreward displacement)
				const s0 = profile( u, lam, P ).toVar();
				const field0 = profile( u.add( s0.x.mul( env ).div( lam ) ), lam, P ).y;
				// The normal: the parcel a step shoreward on rests a step on and a phase behind (the
				// waves run shoreward as s falls), and the surface runs from this parcel to that one.
				const e = 0.15;
				const s1 = profile( u.sub( float( e ).div( lam ) ), lam, P );
				const dX = s1.x.sub( s0.x ).mul( env ).add( e ), dY = s1.y.sub( s0.y ).mul( env );
				const along = vec3( dir.x.mul( dX ), dY, dir.y.mul( dX ) );
				const across = vec3( dir.y.negate(), 0, dir.x );
				// (never a zero vector, never facing down: the water does not overhang, the lip does)
				const n = normalize( cross( across, along ).add( vec3( 0, 1e-4, 0 ) ) ).toVar();
				const mask = faceAndRoller( u, P ).mul( env ).toVar();
				const lift = float( 0 ).toVar();
				const normal = normalize( vec3( n.x, max( n.y, 0.04 ), n.z ) ).toVar();
				// The roller is no smooth tube: lumps of foam tumble along its front and over its top, a
				// few decimetres of relief, bigger and fewer in some stretches, a lower churn in others,
				// different for every wave (noise, not sines: a row of like bumps reads as puffs).
				If( mask.y.greaterThan( 0 ), () => {

					const crest = dot( at, vec2( dir.y.negate(), dir.x ) ), sx = u.mul( lam );
					const lumpy = mx_noise_float( vec2( crest.mul( 0.045 ), m.mul( 3.7 ) ) ).mul( 1.2 ).add( 0.55 ).clamp( 0, 1 );
					const amp = mask.y.mul( mix( float( 0.25 ), float( 0.7 ), lumpy ) ).toVar();
					const q1 = vec2( crest.mul( 0.28 ), sx.mul( 0.7 ).sub( time.mul( 0.8 ) ) ).toVar();
					const q2 = vec2( crest.mul( 0.8 ).add( 11.3 ), sx.mul( 1.6 ).sub( time.mul( 1.5 ) ) ).toVar();
					const noise = ( a: V2, b: V2 ) => mx_noise_float( q1.add( a ) ).mul( 0.7 ).add( mx_noise_float( q2.add( b ) ).mul( 0.3 ) );
					const eL = 0.25;
					const L0 = noise( vec2( 0 ), vec2( 0 ) ).toVar();
					const La = noise( vec2( eL * 0.28, 0 ), vec2( eL * 0.8, 0 ) ).toVar();
					const Ls = noise( vec2( 0, eL * 0.7 ), vec2( 0, eL * 1.6 ) ).toVar();
					// (rounded caps standing up from the roller, flatter troughs between them)
					const up = L0.mul( 1.5 ).add( 0.2 ).greaterThan( - 0.3 );
					lift.assign( max( L0.mul( 1.5 ).add( 0.2 ), - 0.3 ).mul( amp ) );
					const dAlong = select( up, La.sub( L0 ).div( eL ).mul( 1.5 ), float( 0 ) );
					const dShore = select( up, Ls.sub( L0 ).div( eL ).mul( 1.5 ), float( 0 ) ).negate();
					const g = vec2( dir.y.negate(), dir.x ).mul( dAlong ).add( dir.mul( dShore ) ).mul( amp ).mul( n.y );
					normal.assign( normalize( vec3( n.x.sub( g.x ), max( n.y, 0.04 ), n.z.sub( g.y ) ) ) );

				} );
				out.shift.assign( dir.mul( s0.x.mul( env ) ).mul( beach ) );
				out.rise.assign( s0.y.sub( field0 ).mul( env ).add( lift ).mul( beach ) );
				out.normal.assign( normal );
				out.face.assign( mask.x );
				out.white.assign( surfWhiteWater( s0.x.sub( u.mul( lam ) ), lam, P ).mul( env ).mul( smoothstep( 0.01, 0.06, arriving ) ).mul( beach ) );
				// (the waves' direction where the parcel is now, not where it rests: the band's triangles
				// are interpolated where they are drawn, and a face's parcels have come metres shoreward,
				// so their resting directions would bend the foam's flow at every edge)
				const there = this.surf.sample( this.toUV( p.add( out.shift ) ) ).level( float( 0 ) ).yz.toVar();
				const dirThere = select( length( there ).greaterThan( 1e-3 ), there.div( max( length( there ), 1e-3 ) ), dir );
				out.wave.assign( vec4( dirThere.mul( beach ), A, P.b ) );
				out.weight.assign( beach );

			} );

		} );
		return out;

	}

	// The surf field's texture and the coast's swell's for a shelter field (none without a coast: no
	// beach and no floor anywhere).
	private surfTextures( shelter: FieldPixels ): [ THREE.DataTexture, THREE.DataTexture ] {

		const field = this.coast
			? surfFieldPixels( this.shoreField, shelter, this.coast, this.direction.value, this.waterLevel )
			: { pixels: new Float32Array( 4 ), train: new Float32Array( 4 ), nx: 1, nz: 1 };
		return [ fieldTexture( field, 'surfField' ), fieldTexture( { pixels: field.train, nx: field.nx, nz: field.nz }, 'coastSwellField' ) ];

	}

	// The surf's amplitude and period from the swell: its scale, which the wind's sea state sets,
	// against its scale at the reference wind (SURF.amplitude's), and its peak period.
	private setSurf( fft: OceanFFT ): void {

		this.surfAmplitude.value = SURF.amplitude * fft.swell.scale / seaState( REFERENCE_SPEED ).swell;
		this.surfPeriod.value = THREE.MathUtils.clamp( 2 * Math.PI / fft.swellState().omega, SURF.period[ 0 ], SURF.period[ 1 ] );
	}

	private setDirection( fft: OceanFFT ): void {

		const angle = fft.swellDirection * Math.PI / 180;
		this.direction.value.set( - Math.cos( angle ), - Math.sin( angle ) );

	}

}

/** The shore's surface field's bake on the frame graph, after the breakers' pass and ahead of the
 * passes that read the field (the wave maps, the water). */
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
