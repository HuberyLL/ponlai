/*!
 * The flame's emission adapted from threejs-fire-pro by Daniel Greenheck
 * (https://github.com/dgreenheck/threejs-fire-pro): its flame emission shader.
 * SPDX-FileCopyrightText: 2026 Daniel Greenheck
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Break, Fn, If, Loop, abs, clamp, cameraPosition, cameraViewMatrix, dot, exp, float, floor, fract, instancedBufferAttribute, int,
	ivec2, max, min, mix, mod, normalize, output, positionWorld, screenCoordinate, select, texture, texture3D, textureLoad,
	textureSize, uniform, varying, vec2, vec3, vec4,
} from 'three/tsl';
import type { Declarations } from '../Extensions.ts';
import { fetchAsset } from '../FetchAsset.ts';
import { tuneApply } from '../debug/Tune.ts';
import type { LocalLightKind, LocalSourceSpec } from '../lighting/LocalLights.ts';
import { overlayVelocity, velocityOutput } from '../post/Motion.ts';
import type { SceneLatents } from '../post/ExtraPass.ts';
import { BLACKBODY_SIZE, blackbodyTable, parseFire, type FireHeader } from './FireFormat.ts';

// Campfires: a baked fluid simulation's flame and smoke played back in a loop, ray-marched in boxes over the scene.
//
// A campfire is a box of baked volume over the ground, drawn after the scene's surfaces (in the
// rain's pass under aa=off, the overlay pass under the temporal modes: post/PipelinePasses.ts), and
// a local light that flickers with it. Its flame and smoke are a fluid simulation's, baked once and
// played back here: threejs-fire-pro's campfire preset (Daniel Greenheck, MIT), run, read and packed
// by tools/render/bake-campfire.mjs into the asset fire/FireFormat.ts describes
// (effects/campfire.bin). The simulation itself never runs in the page.
//
// - The volume: each frame of the loop a box of voxels (10 cm), three bytes each: the flame's glow,
//   its temperature and the smoke's density. The frames lie side by side in one 3D texture (an
//   atlas of tiles in x and z, each tile one frame), sampled with its filter, clamped half a voxel
//   inside its tile so a frame never bleeds into the next.
// - The clock: the frame is the scene clock's (`update`'s `time`) at the bake's rate, wrapped round
//   the loop; each fire starts at its own phase (the golden ratio's multiples of its index, so two
//   fires side by side do not flicker together), and the march mixes the two frames on either side
//   of the moment. So a paused frame is a function of the scene clock alone: a fresh load and a scene
//   jump draw the same fire (testMode 'stateless'), and a fire in sight changes nothing by its
//   history.
// - The march: each fire's box is drawn as its back faces, without the depth test, so a fragment
//   runs once wherever the box covers the screen, the camera inside it too. Its ray from the camera
//   enters the box (or starts at the eye) and leaves it, or ends at the nearest surface the frame
//   drew (the surface depth resolve's view z: the land, the sea, anything opaque), and takes
//   `campfireSteps` samples along that span (Quality.ts, by tier), each offset by an interleaved
//   gradient noise of the pixel (a still pattern, so a paused frame is the same frame). It integrates
//   the emission and the in-scattered light over each step under Beer's law and stops once the
//   light left behind falls under half a percent. The fire writes no depth; the haze over it is the
//   haze over the surface behind it.
// - The flame (fire-pro's fire-emission.wgsl): a flame glowing at g absorbs g x opacity per metre
//   and emits that absorption times the blackbody radiance of its temperature (Kirchhoff's law),
//   times the look's brightness; the hot soot in the smoke glows the same way at the soot's share.
//   The blackbody's colour and radiance by temperature are a table (FireFormat.ts `blackbodyTable`,
//   from the CIE observer's analytic fit), as fire-pro's is.
// - The smoke absorbs and scatters with the bake's albedo (dark soot), lit by the sky's light (half
//   the sky's irradiance over 2 pi, as a uniform upper hemisphere would give), the key (the sun's or
//   the moon's on the land, through a Henyey-Greenstein phase of the bake's anisotropy) and the
//   fire's own light from its centre, all without shadows: the smoke is dark enough that its own
//   shadow hardly shows.
// - Its light: a kind of local light (lighting/LocalLights.ts `LocalLightKind`, `always`: lit at
//   every hour at its own intensity, the art gain and the night's strength left out), one source
//   per fire at the light's centre the bake gives for the moment's frame, with the bake's intensity
//   (the flame's and the soot's emission summed over the box: the light an optically thin fire
//   sheds) times fire-pro's own gain on its scene light (`FireLook.light`, twice its lighting
//   intensity), and range RANGE. The light on the fire's own smoke takes the bake's intensity alone.
// - Its brightness follows the lamps' rule (the yunpeng's, island/world/Yunpeng.ts): the bake's
//   radiance times DISPLAY and times 2 to minus the exposure's `nightMeterLift`, a constant: a clear
//   night shows the fire as set, it shows later in the dusk, and by day, under an exposure some
//   seventeen stops lower, it all but vanishes (its flame barely shows against the sunlit ground,
//   its light none).
// - Several fires are one instanced draw (at most MAX_FIRES), each instance a box, sorted far to
//   near each frame so overlapping fires blend in order. Placing fires is the app's: `add( foot )`,
//   the point on the ground under the fire's middle. The asset loads at the first `add`; until it
//   has, nothing draws and the settled signal waits (`pending`).
// - Under the temporal modes the fire keeps the velocity under it (Motion.ts overlayMRT) and raises
//   the reactive weight by its opacity, so the resolve trusts its history less where it burns.
//
// Wind does not bend it: the bake is upright (bake-campfire.mjs leaves out the preset's wind).

/** The most fires drawn at once (a fixed capacity keeps one shader: three-behaviour.md, Instance matrices). */
export const MAX_FIRES = 64;
/** The fire's light's range (m): its illuminance there under a hundredth of its value a metre off. */
const RANGE = 12;
/** The bake's radiance to the scene's, before the lamps' constant 2 to minus the night's lift: on the
 * island's clear night (its metered exposure about 7e6 by the scene's radiance scale) the flame's
 * core shows just short of white, and with fire-pro's own gain on the light (`FireLook.light`) the
 * ground a metre from the stones shows about as bright as a lit grey card. Set on the campfire
 * scene's night views (`campfire.stops`: 0, 2 and 4 stops over 1 / 400 tried; 2 kept). */
const DISPLAY = 1 / 100;
/** The share of the light left behind under which the march stops. */
const OPAQUE = 0.005;
/** The near field's softening of the fire's light on its own smoke (m^2). */
const SOFT = 0.25;

/** What the campfires declare (Extensions.ts): their cost's setting and their test-mode behaviour. */
export const CAMPFIRE_DECLARATIONS: Declarations = { cost: 'campfireSteps', testMode: 'stateless' };

type V3 = THREE.Node<'vec3'>;

// a Data3DTexture of RGBA8, linearly filtered: the atlas's format (a placeholder until the asset loads)
function atlasTexture( data: Uint8Array, width: number, height: number, depth: number ): THREE.Data3DTexture {

	const t = new THREE.Data3DTexture( data, width, height, depth );
	t.format = THREE.RGBAFormat;
	t.type = THREE.UnsignedByteType;
	t.minFilter = t.magFilter = THREE.LinearFilter;
	t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
	t.unpackAlignment = 1;
	t.generateMipmaps = false;
	t.needsUpdate = true;
	return t;

}

// the blackbody table, rgba half floats in a row (a placeholder until the asset loads)
function tableTexture( table: Float32Array ): THREE.DataTexture {

	const half = new Uint16Array( table.length );
	for ( let i = 0; i < table.length; i ++ ) half[ i ] = THREE.DataUtils.toHalfFloat( table[ i ] );
	const t = new THREE.DataTexture( half, table.length / 4, 1, THREE.RGBAFormat, THREE.HalfFloatType );
	t.minFilter = t.magFilter = THREE.LinearFilter;
	t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
	t.generateMipmaps = false;
	t.needsUpdate = true;
	return t;

}

interface Fire { foot: THREE.Vector3; phase: number }

/** The campfires: their draw (`group`, in the rain's scene), their light (`lights`) and their placement (`add`). */
export class Campfires {

	/** what draws them: one instanced box per fire, in the scene the rain draws in */
	readonly group = new THREE.Group();
	/** their light, registered on the local lights by the stage that makes them */
	readonly lights: LocalLightKind;
	/** the asset's header, once loaded */
	header: FireHeader | null = null;
	private readonly fires: Fire[] = [];
	private readonly mesh: THREE.InstancedMesh;
	private readonly instance = new THREE.InstancedBufferAttribute( new Float32Array( MAX_FIRES * 4 ), 4 );
	private loading: Promise<void> | null = null;
	// the moment in the loop, in frames (0 to the loop's length), and the intensities by frame
	private clock = 0;
	private readonly order: number[] = [];
	private readonly lift: number;
	private stops = 0;
	private lightStops = 0;
	// the bake's mean light, intensity and centre
	private readonly mean = { light: new THREE.Vector3(), centre: new THREE.Vector3() };
	private readonly u = {
		atlas: texture3D( atlasTexture( new Uint8Array( 4 ), 1, 1, 1 ) ),
		table: texture( tableTexture( new Float32Array( 8 ) ) ),
		surface: texture( new THREE.Texture() ),
		// voxels per frame; the atlas's size in voxels; tiles a row; frames
		size: uniform( new THREE.Vector3( 1, 1, 1 ) ),
		atlasSize: uniform( new THREE.Vector3( 1, 1, 1 ) ),
		tiles: uniform( 1 ),
		frames: uniform( 1 ),
		clock: uniform( 0 ),
		// a voxel's edge (m), the box's corner from the foot (m)
		cell: uniform( 0.1 ),
		origin: uniform( new THREE.Vector3() ),
		steps: uniform( 64, 'int' ),
		// the look: the flame's opacity, brightness and the soot's glow; the smoke's density and its scale's
		optics: uniform( new THREE.Vector4( 1, 1, 1, 1 ) ),
		smokeScale: uniform( 0 ),
		albedo: uniform( new THREE.Vector3() ),
		anisotropy: uniform( 0 ),
		// the bake's radiance to the scene's
		gain: uniform( 0 ),
		// the fire's mean light on its smoke: intensity (scene units) and centre from the foot (m)
		light: uniform( new THREE.Vector3() ),
		centre: uniform( new THREE.Vector3() ),
	};
	private sky: V3 = vec3( 0 );
	private keyDirection: V3 = vec3( 0, 1, 0 );
	private key: V3 = vec3( 0 );
	private readonly material: THREE.MeshBasicNodeMaterial;

	/** `steps`: the march's samples (Quality.ts `campfireSteps`); `nightMeterLift`: the exposure's
	 * night lift (look/ExposureLook.ts), whose 2^-lift sets the fire's brightness as a lamp's. */
	constructor( { steps, nightMeterLift }: { steps: number; nightMeterLift: number } ) {

		this.lift = nightMeterLift;
		this.u.steps.value = steps;
		// (debug pages: `campfire.stops` brightens or dims the fire and its light, in stops)
		tuneApply( 'campfire.stops', 0, { min: - 24, max: 24 }, ( stops ) => {

			this.stops = stops;
			this.applyGain();

		} );
		// (and `campfire.lightStops` its light alone)
		tuneApply( 'campfire.lightStops', 0, { min: - 24, max: 24 }, ( stops ) => {

			this.lightStops = stops;

		} );
		const geometry = new THREE.BoxGeometry( 1, 1, 1 );
		geometry.deleteAttribute( 'normal' );
		geometry.deleteAttribute( 'uv' );
		this.material = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false } );
		this.material.name = 'campfire';
		this.material.forceSinglePass = true;
		// premultiplied: the emitted and scattered light added, the light behind times the transmittance
		this.material.blending = THREE.CustomBlending;
		this.material.blendSrc = this.material.blendSrcAlpha = THREE.OneFactor;
		this.material.blendDst = this.material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
		this.mesh = new THREE.InstancedMesh( geometry, this.material, MAX_FIRES );
		this.mesh.name = 'campfires';
		this.mesh.count = 0;
		this.mesh.visible = false;
		this.mesh.frustumCulled = false;
		// before the rain's drops, which then draw over a fire behind them
		this.mesh.renderOrder = - 10;
		this.group.name = 'campfires';
		this.group.add( this.mesh );
		this.build();
		this.lights = {
			name: 'campfire', cost: 'none', testMode: 'stateless', moves: true, always: true,
			sources: () => this.sources(),
		};

	}

	/** The surface depth the march ends at (post/Pipeline.ts `surfaceRT`: the nearest surface's view z). */
	bindDepth( surfaceDepth: THREE.Texture ): void {

		this.u.surface.value = surfaceDepth;

	}

	/** The light on the smoke: the sky's irradiance on level ground, the key's direction and its
	 * irradiance on the land (linear rgb, scene units). */
	setLight( sky: V3, keyDirection: V3, key: V3 ): void {

		this.sky = sky;
		this.keyDirection = keyDirection;
		this.key = key;
		this.build();

	}

	/** The march's samples (Quality.ts `campfireSteps`). */
	setSteps( steps: number ): void {

		this.u.steps.value = steps;

	}

	/** Places a fire with its foot (the ground under its middle) at `foot` (m); returns its index. */
	add( foot: THREE.Vector3 ): number {

		if ( this.fires.length >= MAX_FIRES ) throw new RangeError( `campfires: at most ${ MAX_FIRES }` );
		// the golden ratio's multiples: phases far apart for neighbours, the same for every load
		this.fires.push( { foot: foot.clone(), phase: ( this.fires.length * 0.6180339887 ) % 1 } );
		this.loading ??= this.load();
		return this.fires.length - 1;

	}

	/** Takes every fire away. */
	clear(): void {

		this.fires.length = 0;
		this.mesh.count = 0;
		this.mesh.visible = false;

	}

	/** The fires' count. */
	get count(): number {

		return this.fires.length;

	}

	/** Something to draw this frame. */
	get visible(): boolean {

		return this.mesh.visible;

	}

	/** The asset is still loading: the settled signal waits (post/Settled.ts). */
	get pending(): boolean {

		return this.loading !== null && this.header === null;

	}

	/** Registers the draw as a latent draw of the pass it draws in (the rain's or the overlay), so the
	 * frame graph's warm-up compiles it. */
	registerLatent( graph: SceneLatents ): Promise<void> {

		return graph.latent( 'rain', [ this.group ], [] );

	}

	/** Once a frame, before the local lights read their sources: the moment in the loop from the scene
	 * clock `time` (s), and the boxes in order from the camera, far to near. */
	update( time: number, camera: THREE.Camera ): void {

		const h = this.header;
		const shown = h !== null && this.fires.length > 0;
		this.mesh.visible = shown;
		if ( ! shown ) return;
		const frames = h.frames;
		this.clock = ( ( time * h.fps ) % frames + frames ) % frames;
		this.u.clock.value = this.clock;
		const eye = camera.position;
		this.order.length = 0;
		for ( let i = 0; i < this.fires.length; i ++ ) this.order.push( i );
		const far = ( i: number ) => this.fires[ i ].foot.distanceToSquared( eye );
		this.order.sort( ( a, b ) => far( b ) - far( a ) || a - b );
		const m = new THREE.Matrix4(), extent = new THREE.Vector3( h.size[ 0 ], h.size[ 1 ], h.size[ 2 ] ).multiplyScalar( h.cell );
		const middle = new THREE.Vector3();
		const data = this.instance.array as Float32Array;
		this.order.forEach( ( index, slot ) => {

			const fire = this.fires[ index ];
			middle.set( h.origin[ 0 ], h.origin[ 1 ], h.origin[ 2 ] ).addScaledVector( extent, 0.5 ).add( fire.foot );
			m.makeScale( extent.x, extent.y, extent.z ).setPosition( middle );
			this.mesh.setMatrixAt( slot, m );
			data.set( [ fire.foot.x, fire.foot.y, fire.foot.z, fire.phase * frames ], slot * 4 );

		} );
		this.mesh.count = this.fires.length;
		this.mesh.instanceMatrix.clearUpdateRanges();
		this.mesh.instanceMatrix.addUpdateRange( 0, this.fires.length * 16 );
		this.mesh.instanceMatrix.needsUpdate = true;
		this.instance.clearUpdateRanges();
		this.instance.addUpdateRange( 0, this.fires.length * 4 );
		this.instance.needsUpdate = true;

	}

	// each fire's light at the moment: the bake's two frames either side of it mixed
	private sources(): LocalSourceSpec[] {

		const h = this.header;
		if ( ! h ) return [];
		const gain = this.u.gain.value;
		return this.fires.map( ( fire ) => {

			const f = ( this.clock + fire.phase * h.frames ) % h.frames;
			const a = Math.floor( f ), b = ( a + 1 ) % h.frames, w = f - a;
			const at = ( list: number[], c: number ) => ( list[ a * 3 + c ] * ( 1 - w ) + list[ b * 3 + c ] * w );
			return {
				position: new THREE.Vector3( at( h.centre, 0 ), at( h.centre, 1 ), at( h.centre, 2 ) ).add( fire.foot ),
				intensity: new THREE.Vector3( at( h.intensity, 0 ), at( h.intensity, 1 ), at( h.intensity, 2 ) ).multiplyScalar( gain * h.look.light * 2 ** this.lightStops ),
				range: RANGE,
			};

		} );

	}

	// the asset: the atlas, the blackbody table and the look's uniforms
	private async load(): Promise<void> {

		const response = await fetchAsset( 'effects/campfire.bin' );
		if ( ! response.ok || ! response.body ) throw new Error( `campfire: HTTP ${ response.status }` );
		const bytes = await new Response( response.body.pipeThrough( new DecompressionStream( 'gzip' ) ) ).arrayBuffer();
		const { header, voxels } = parseFire( bytes );
		const [ sx, sy, sz ] = header.size;
		const tiles = Math.ceil( Math.sqrt( header.frames ) );
		const rows = Math.ceil( header.frames / tiles );
		const width = sx * tiles, depth = sz * rows;
		const atlas = new Uint8Array( width * sy * depth * 4 );
		const per = sx * sy * sz;
		for ( let f = 0; f < header.frames; f ++ ) {

			const x0 = ( f % tiles ) * sx, z0 = Math.floor( f / tiles ) * sz;
			for ( let z = 0; z < sz; z ++ ) for ( let y = 0; y < sy; y ++ ) for ( let x = 0; x < sx; x ++ ) {

				const s = ( f * per + ( z * sy + y ) * sx + x ) * 3;
				const d = ( ( ( z0 + z ) * sy + y ) * width + x0 + x ) * 4;
				atlas[ d ] = voxels[ s ]; atlas[ d + 1 ] = voxels[ s + 1 ]; atlas[ d + 2 ] = voxels[ s + 2 ]; atlas[ d + 3 ] = 255;

			}

		}
		const u = this.u, look = header.look;
		u.atlas.value = atlasTexture( atlas, width, sy, depth );
		u.table.value = tableTexture( blackbodyTable( look ) );
		u.size.value.set( sx, sy, sz );
		u.atlasSize.value.set( width, sy, depth );
		u.tiles.value = tiles;
		u.frames.value = header.frames;
		u.cell.value = header.cell;
		u.origin.value.fromArray( header.origin );
		u.optics.value.set( look.opacity, look.brightness, look.sootGlow, look.smokeDensity );
		u.smokeScale.value = header.smokeScale;
		u.albedo.value.fromArray( look.smokeAlbedo );
		u.anisotropy.value = look.anisotropy;
		// the mean light and its mean centre, for the light on the smoke
		const mean = [ 0, 0, 0, 0, 0, 0 ];
		for ( let f = 0; f < header.frames; f ++ ) for ( let c = 0; c < 3; c ++ ) {

			mean[ c ] += header.intensity[ f * 3 + c ] / header.frames;
			mean[ 3 + c ] += header.centre[ f * 3 + c ] / header.frames;

		}
		this.mean.light.set( mean[ 0 ], mean[ 1 ], mean[ 2 ] );
		this.mean.centre.set( mean[ 3 ], mean[ 4 ], mean[ 5 ] );
		u.centre.value.copy( this.mean.centre );
		this.applyGain();
		this.header = header;

	}

	// the bake's radiance to the scene's, and the mean light on the smoke with it
	private applyGain(): void {

		this.u.gain.value = DISPLAY * 2 ** ( this.stops - this.lift );
		this.u.light.value.copy( this.mean.light ).multiplyScalar( this.u.gain.value );

	}

	// the material's nodes: the march, its colour and its opacity
	private build(): void {

		const u = this.u;
		const fire = varying( instancedBufferAttribute( this.instance ), 'vCampfire' ) as THREE.Node<'vec4'>;
		const sky = this.sky, keyDirection = this.keyDirection, key = this.key;
		const march = Fn( () => {

			// the ray, and the span inside the box before the nearest surface
			const ro = cameraPosition;
			const toward = positionWorld.sub( ro );
			const rd = normalize( toward ).toVar();
			const away = ( c: THREE.Node<'float'> ) => select( abs( c ).lessThan( 1e-6 ), float( 1e-6 ), c );
			const safe = vec3( away( rd.x ), away( rd.y ), away( rd.z ) );
			const extent = u.size.mul( u.cell );
			const lo = fire.xyz.add( u.origin );
			const a = lo.sub( ro ).div( safe ), b = lo.add( extent ).sub( ro ).div( safe );
			const near = min( a, b ), far = max( a, b );
			const t0 = max( max( near.x, near.y ), max( near.z, 0 ) ).toVar();
			const t1 = min( min( far.x, far.y ), far.z ).toVar();
			const depth = textureLoad( u.surface, ivec2( clamp( screenCoordinate.xy, vec2( 0 ), vec2( textureSize( u.surface ) as unknown as THREE.Node<'ivec2'> ).sub( 1 ) ) ) ).r;
			const along = cameraViewMatrix.mul( vec4( rd, 0 ) ).z;
			t1.assign( min( t1, select( along.lessThan( - 1e-6 ), depth.div( along ), float( 1e9 ) ) ) );
			// the moment's two frames and their tiles (voxels)
			const moment = mod( u.clock.add( fire.w ), u.frames );
			const first = floor( moment );
			const w = moment.sub( first );
			const second = mod( first.add( 1 ), u.frames );
			const tile = ( frame: THREE.Node<'float'> ) => vec3( mod( frame, u.tiles ).mul( u.size.x ), 0, floor( frame.div( u.tiles ) ).mul( u.size.z ) );
			const tileA = tile( first ), tileB = tile( second );
			// the light on the smoke that does not change along the ray: the sky's over the sphere's
			// share of the upper hemisphere, the key's through the phase
			const g = u.anisotropy;
			const cosine = dot( rd, keyDirection );
			const phase = float( 1 ).sub( g.mul( g ) ).div( max( float( 1 ).add( g.mul( g ) ).sub( g.mul( 2 ).mul( cosine ) ), 1e-3 ).pow( 1.5 ) ).mul( 1 / ( 4 * Math.PI ) );
			const ambient = sky.mul( 1 / ( 2 * Math.PI ) ).add( key.mul( phase ) );
			const centre = fire.xyz.add( u.centre );
			const radiance = vec3( 0 ).toVar();
			const transmittance = float( 1 ).toVar();
			If( t1.greaterThan( t0 ), () => {

				const n = float( u.steps );
				const dt = t1.sub( t0 ).div( n ).toVar();
				// interleaved gradient noise (Jimenez 2014): a still offset per pixel
				const jitter = fract( float( 52.9829189 ).mul( fract( dot( screenCoordinate.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) );
				Loop( { start: int( 0 ), end: u.steps, type: 'int', condition: '<' }, ( { i } ) => {

					const t = t0.add( float( i ).add( jitter ).mul( dt ) );
					const p = ro.add( rd.mul( t ) );
					const q = clamp( p.sub( lo ).div( u.cell ), vec3( 0.5 ), u.size.sub( 0.5 ) );
					const va = u.atlas.sample( q.add( tileA ).div( u.atlasSize ) ).level( float( 0 ) );
					const vb = u.atlas.sample( q.add( tileB ).div( u.atlasSize ) ).level( float( 0 ) );
					const v = mix( va, vb, w );
					const glow = v.r, share = v.g;
					const smoke = v.b.mul( v.b ).mul( u.smokeScale );
					const flame = glow.mul( u.optics.x );
					const soot = smoke.mul( u.optics.w );
					const sigma = flame.add( soot );
					If( sigma.greaterThan( 1e-5 ), () => {

						const thermal = u.table.sample( vec2( share.mul( BLACKBODY_SIZE - 1 ).add( 0.5 ).div( BLACKBODY_SIZE ), 0.5 ) ).level( float( 0 ) ).rgb;
						const emitted = thermal.mul( vec3( flame ).add( vec3( 1 ).sub( u.albedo ).mul( soot ).mul( u.optics.z ) ) ).mul( u.optics.y );
						const d = centre.sub( p );
						const own = u.light.mul( 1 / ( 4 * Math.PI ) ).div( dot( d, d ).add( SOFT ) );
						const scattered = u.albedo.mul( soot ).mul( ambient.add( own ) );
						const step = exp( sigma.mul( dt ).negate() );
						radiance.addAssign( emitted.mul( u.gain ).add( scattered ).mul( transmittance ).mul( step.oneMinus().div( sigma ) ) );
						transmittance.mulAssign( step );
						If( transmittance.lessThan( OPAQUE ), () => {

							Break();

						} );

					} );

				} );

			} );
			return vec4( radiance, transmittance.oneMinus() );

		} );
		// (the colour node's alpha is the opacity: NodeMaterial's diffuse colour takes it whole)
		this.material.colorNode = march();
		// the overlay keeps the velocity under the fire; its reactive weight is the fire's opacity
		this.material.mrtNode = velocityOutput( overlayVelocity( clamp( output.a.mul( 2 ), 0, 1 ) ) );
		this.material.needsUpdate = true;

	}

}
