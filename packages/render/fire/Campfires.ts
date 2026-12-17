/*!
 * The flame's emission adapted from threejs-fire-pro by Daniel Greenheck
 * (https://github.com/dgreenheck/threejs-fire-pro): its flame emission shader.
 * SPDX-FileCopyrightText: 2026 Daniel Greenheck
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Break, Fn, If, Loop, abs, clamp, cameraPosition, cameraViewMatrix, cos, cross, dot, exp, float, floor, fract, hash,
	instancedBufferAttribute, int, ivec2, length, max, min, mix, mod, normalize, output, positionGeometry, positionWorld,
	screenCoordinate, select, sin, smoothstep, sqrt, texture, texture3D, textureLoad, textureSize, uniform, uv, varying, vec2,
	vec3, vec4,
} from 'three/tsl';
import type { Declarations } from '../Extensions.ts';
import { fetchAsset } from '../FetchAsset.ts';
import { tuneApply } from '../debug/Tune.ts';
import type { LocalLightKind, LocalSourceSpec } from '../lighting/LocalLights.ts';
import { overlayVelocity, velocityOutput } from '../post/Motion.ts';
import type { SceneLatents } from '../post/ExtraPass.ts';
import { BLACKBODY_SIZE, blackbodyTable, parseFire, type FireHeader, type FireLattice } from './FireFormat.ts';

// Campfires: a baked fluid simulation's flame and smoke played back in a loop, ray-marched in boxes over the scene.
//
// A campfire is a box of baked volume over the ground, drawn after the scene's surfaces (in the
// rain's pass under aa=off, the overlay pass under the temporal modes: post/PipelinePasses.ts), and
// a local light that flickers with it. Its flame and smoke are a fluid simulation's, baked once and
// played back here: threejs-fire-pro's campfire preset (Daniel Greenheck, MIT), run, read and packed
// by tools/render/bake-campfire.mjs into the asset fire/FireFormat.ts describes
// (effects/campfire.bin). The simulation itself never runs in the page.
//
// - The volume: each frame of the loop two boxes of voxels, two bytes each: the flame's glow and
//   temperature on the simulation's fine lattice (5 cm), the smoke's density and the gas's
//   temperature on its coarse one (10 cm). Each box's frames lie side by side in a 3D texture (an
//   atlas of tiles in x and z, each tile one frame), sampled with its filter, clamped half a voxel
//   inside its tile so a frame never bleeds into the next.
// - The air is still: the bake is the fire without wind, and the scene's wind does not lean it.
// - Its size: the bake's fire is a bonfire's (its flame some 1.6 m across); the app draws every fire
//   at a scale of it (`setScale`, 1 the bake's own), as fires of one kind follow each other in
//   size: lengths times the scale, and the clock times one over its square root (Froude scaling:
//   a smaller fire's plume rises and puffs faster, as a pool fire's puffing goes as one over the
//   root of its width). The march runs in the bake's own lengths (the ray's start and the surface's
//   distance divided by the scale), so its steps, its optical depths and the radiance it gives are
//   the bake's: a smaller fire looks the same, smaller. Its light is the bake's times the scale
//   squared (the same radiance over a projected area that much smaller), from the light's centre at
//   the scale; its sparks fly the bake's paths at the scale and the scaled clock.
// - The clock: the frame is the scene clock's (`update`'s `time`) at the bake's rate, wrapped round
//   the loop; each fire starts at its own phase, a hash of where it stands (`seedOf`: so two fires
//   side by side do not flicker together, and a fire lit again, or lit on a fresh load, burns as it
//   would have), and the march mixes the two frames on either side of the moment. So a paused frame
//   is a function of the scene clock and the fires' places alone, never of the order they were lit
//   in: a fresh load and a scene jump draw the same fire (testMode 'stateless'), and a fire in sight
//   changes nothing by its history.
// - The march: each fire's box, round what its two frames hold (the header's bounds), is drawn as its back faces, without the depth test, so a fragment runs once wherever
//   the box covers the screen, the camera inside it too. Its ray from the camera enters the box (or
//   starts at the eye) and leaves it, or ends at the nearest surface the frame drew (the surface
//   depth resolve's view z: the land, the sea, anything opaque), and steps FINE apart inside the
//   flame's box and COARSE past it, at most `campfireSteps` steps (Quality.ts, by tier; fewer, and
//   every step is longer alike), the first offset by an interleaved gradient noise of the pixel (a
//   still pattern, so a paused frame is the same frame). The flame's atlas is read only inside its
//   box. It integrates the emission and the in-scattered light over each step under Beer's law and
//   stops once the light left behind falls under half a percent. The fire writes no depth; the haze over it is the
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
//   radiance times DISPLAY and times 2 to minus the exposure's `nightMeterLift`, a constant, so a
//   clear night shows the fire as set. Its light keeps that rule, and by day, under an exposure
//   some seventeen stops lower, it all but vanishes, as a real fire's light does in the sun. The
//   flame's own radiance takes, besides, the base exposure's fall from the night's (sky/Sky.ts
//   `grade.exposure`, by the sun's elevation and the weather: the same at a fresh load and after a
//   jump) to the power DAY_SHARE, so by day it still shows as a lit flame: a real wood fire's
//   flame is a few stops darker than a white card in the sun, not seventeen. (A share of the
//   exposure an emissive surface follows, as HDRP's exposure weight on emission sets it.)
// - Its sparks: SPARKS slots a fire, each a spark after spark, a function of the scene clock alone
//   (each slot's own period and phase; each spark's start, speed, size and heat drawn from the fire's
//   seed, the slot and the spark's count by a hash), so they too are 'stateless'. An ember leaves low in the flame
//   carried by the plume, fast in the flame and slowing over a drag time to the buoyant column's
//   rise above it, turned about the column by its eddies (wider as it climbs), twinkling as it
//   tumbles, and cools from orange to dull red over its life of about a second, glowing as a
//   blackbody (the flame's table) at the flame's brightness. The air is still for them as for the
//   flame: a spark leaning with the scene's wind over an upright flame reads as wrong. It is drawn as the streak it travels in the eye's exposure, at least
//   a pixel wide; drawn wider or longer than it is, its light is spread over the larger streak
//   (lifted a little where it is far under a pixel, as the rain's drops are: RainDrops.ts). One
//   instanced draw for every fire's sparks, depth-tested against the scene, added over the fires.
// - Several fires are one instanced draw (at most MAX_FIRES), each instance a box, sorted far to
//   near each frame so overlapping fires blend in order. Placing fires is the app's: `add( foot )`,
//   the point on the ground under the fire's middle, gives the fire's handle (null while MAX_FIRES
//   burn), and `remove( handle )` puts it out (a fire that burns down, or a game's campfire taken
//   away): its flame, sparks and light go at once, as the rules' fire stops at once. The asset loads
//   at the first `add`, or before any with `preload` (a page where a fire may be lit at any moment:
//   the 3D textures are built and uploaded then, off the frame a fire is first lit in, through the
//   `upload` the stage gives); until it has, nothing draws and the settled signal waits (`pending`).
// - Under the temporal modes the fire keeps the velocity under it (Motion.ts overlayMRT) and raises
//   the reactive weight by its opacity, so the resolve trusts its history less where it burns.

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
/** The share of the base exposure's fall from the night's that the flame's radiance makes up for:
 * by day, some seventeen stops under the night's, the flame shows DAY_SHARE of them brighter than
 * the lamps' rule leaves it. Set on the campfire scene's noon and late-afternoon views
 * (`campfire.dayShare`: 0.6, 0.7 and 0.8 tried; from the game camera 0.7 left the flame faint, 0.8
 * shows it orange and yellow against the sunlit ground). */
const DAY_SHARE = 0.8;
/** Sparks a fire: slots, each a spark after spark (about half of them alight at a time). */
const SPARKS = 24;
/** The eye's exposure (s): a spark is seen as the streak it travels meanwhile (the rain's). */
const EXPOSURE = 0.032;
/** Under a pixel, the power a spark's spread light is lifted by (1: spread as it is): each drawn
 * spark stands for the glints the eye catches. */
const SPARK_LIFT = 0.5;
/** A spark's brightness over a blackbody surface's at the flame's brightness: the eye catches a
 * spark's glint brighter than its streak's mean. Set on the campfire scene's night views
 * (`campfire.sparkStops` over 1: 3 and 6 stops tried, 4.5 kept): at 3 the sparks hardly showed from
 * the game camera, at 6 they burnt white near. */
const SPARK_GAIN = 2 ** 4.5;
/** The share of the light left behind under which the march stops. */
const OPAQUE = 0.005;
/** The near field's softening of the fire's light on its own smoke (m^2). */
const SOFT = 0.25;
/** The march's step (m): in the flame's box, its voxel (5 cm), the jitter spreading the samples
 * between; past it, through the smoke alone, one and a half of its voxels. Against steps of 4 and
 * 10 cm the overlay pass took about a quarter less, and the near view changed by under a tenth of
 * a level on average. */
const FINE = 0.05;
const COARSE = 0.15;

/** What the campfires declare (Extensions.ts): their cost's setting and their test-mode behaviour. */
export const CAMPFIRE_DECLARATIONS: Declarations = { cost: 'campfireSteps', testMode: 'stateless' };

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

// a Data3DTexture of two bytes a voxel, linearly filtered: an atlas's format (a placeholder until
// the asset loads)
function atlasTexture( data: Uint8Array, width: number, height: number, depth: number ): THREE.Data3DTexture {

	const t = new THREE.Data3DTexture( data, width, height, depth );
	t.format = THREE.RGFormat;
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

/** A fire as placed: the handle `add` gives and `remove` takes. */
export interface Campfire { readonly foot: THREE.Vector3; readonly phase: number; readonly seed: number }

// A fire's seed from where it stands (its foot to the centimetre, x and z): its phase in the loop and
// its sparks' hash, the same wherever and whenever it is lit. Under 2^18, so a spark slot's number
// (seed times SPARKS plus the slot) stays exact in a float.
function seedOf( foot: THREE.Vector3 ): number {

	let h = Math.imul( Math.round( foot.x * 100 ) | 0, 0x27d4eb2d ) ^ Math.imul( Math.round( foot.z * 100 ) | 0, 0x165667b1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85ebca6b );
	h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
	return ( h ^ ( h >>> 16 ) ) >>> 14;

}

// a lattice's atlas as loaded: the frames side by side in a 3D texture, tiles in x and z, each a frame
interface Atlas { texture: THREE.Data3DTexture; size: THREE.Vector3; atlasSize: THREE.Vector3; tiles: number; cell: number; origin: THREE.Vector3 }

function atlasOf( header: FireLattice, frames: number, bytes: Uint8Array ): Atlas {

	const [ sx, sy, sz ] = header.size;
	const tiles = Math.ceil( Math.sqrt( frames ) );
	const rows = Math.ceil( frames / tiles );
	const width = sx * tiles, depth = sz * rows;
	const atlas = new Uint8Array( width * sy * depth * 2 );
	const per = sx * sy * sz;
	for ( let f = 0; f < frames; f ++ ) {

		const x0 = ( f % tiles ) * sx, z0 = Math.floor( f / tiles ) * sz;
		for ( let z = 0; z < sz; z ++ ) for ( let y = 0; y < sy; y ++ ) {

			const from = ( f * per + ( z * sy + y ) * sx ) * 2;
			atlas.set( bytes.subarray( from, from + sx * 2 ), ( ( ( z0 + z ) * sy + y ) * width + x0 ) * 2 );

		}

	}
	return {
		texture: atlasTexture( atlas, width, sy, depth ), size: new THREE.Vector3( sx, sy, sz ),
		atlasSize: new THREE.Vector3( width, sy, depth ), tiles, cell: header.cell, origin: new THREE.Vector3().fromArray( header.origin ),
	};

}

// the bake as loaded: its header, its two atlases, its mean light (intensity) and the light's mean
// centre (m, from the foot)
interface Bake { header: FireHeader; flame: Atlas; smoke: Atlas; light: THREE.Vector3; centre: THREE.Vector3 }

// a lattice's uniforms: its texture, voxels per frame, its size in voxels, tiles a row, a voxel's
// edge (m) and the box's corner from the foot (m)
function lattice() {

	return {
		atlas: texture3D( atlasTexture( new Uint8Array( 2 ), 1, 1, 1 ) ),
		size: uniform( new THREE.Vector3( 1, 1, 1 ) ),
		atlasSize: uniform( new THREE.Vector3( 1, 1, 1 ) ),
		tiles: uniform( 1 ),
		cell: uniform( 0.1 ),
		origin: uniform( new THREE.Vector3() ),
	};

}
type Lattice = ReturnType<typeof lattice>;

function setLattice( l: Lattice, a: Atlas ): void {

	l.atlas.value = a.texture;
	l.size.value.copy( a.size );
	l.atlasSize.value.copy( a.atlasSize );
	l.tiles.value = a.tiles;
	l.cell.value = a.cell;
	l.origin.value.copy( a.origin );

}

/** The campfires: their draw (`group`, in the rain's scene), their light (`lights`) and their placement (`add`, `remove`). */
export class Campfires {

	/** what draws them: one instanced box per fire, in the scene the rain draws in */
	readonly group = new THREE.Group();
	/** their light, registered on the local lights by the stage that makes them */
	readonly lights: LocalLightKind;
	/** the bake, once it has loaded */
	bake: Bake | null = null;
	private readonly fires: Campfire[] = [];
	private readonly mesh: THREE.InstancedMesh;
	// the sparks: one quad an instance, SPARKS a fire; per instance the fire's foot and the slot's
	// number (the fire's seed times SPARKS plus the slot)
	private readonly sparks: THREE.Mesh;
	private readonly sparkSlots = new THREE.InstancedBufferAttribute( new Float32Array( MAX_FIRES * SPARKS * 4 ), 4 );
	private readonly sparkMaterial: THREE.MeshBasicNodeMaterial;
	// per fire: its foot and the moment's first frame; the box to march (m, from the foot) and the
	// moment's weight of the second frame; the box's top corner and the second frame
	private readonly instance = new THREE.InstancedBufferAttribute( new Float32Array( MAX_FIRES * 4 ), 4 );
	private readonly low = new THREE.InstancedBufferAttribute( new Float32Array( MAX_FIRES * 4 ), 4 );
	private readonly high = new THREE.InstancedBufferAttribute( new Float32Array( MAX_FIRES * 4 ), 4 );
	private loading: Promise<void> | null = null;
	private readonly upload: ( ( texture: THREE.Texture ) => void ) | null;
	// the moment in the loop, in frames (0 to the loop's length)
	private clock = 0;
	private readonly order: number[] = [];
	private readonly lift: number;
	// the base exposure by night, and the flame's share of the exposure's fall from it
	private readonly nightExposure: number;
	private dayShare = DAY_SHARE;
	private exposure = 0;
	private stops = 0;
	private lightStops = 0;
	private readonly u = {
		flame: lattice(),
		smoke: lattice(),
		smokeScale: uniform( 0 ),
		// the bake's mean light on the smoke (scene units) and its centre (m, from the foot)
		light: uniform( new THREE.Vector3() ),
		centre: uniform( new THREE.Vector3() ),
		// the flame's box (m, from the foot)
		flameLow: uniform( new THREE.Vector3() ),
		flameHigh: uniform( new THREE.Vector3() ),
		table: texture( tableTexture( new Float32Array( 8 ) ) ),
		surface: texture( new THREE.Texture() ),
		steps: uniform( 64, 'int' ),
		// the look: the flame's opacity, brightness and the soot's glow; the smoke's density
		optics: uniform( new THREE.Vector4( 1, 1, 1, 1 ) ),
		albedo: uniform( new THREE.Vector3() ),
		anisotropy: uniform( 0 ),
		// the bake's radiance to the scene's
		gain: uniform( 0 ),
		// the sparks' clock (s, the scene clock at the fires' pace, wrapped) and a pixel's angle (rad)
		time: uniform( 0 ),
		// the fires' size over the bake's, and the square root of it, which their speeds scale by
		scale: uniform( 1 ),
		pace: uniform( 1 ),
		pixelAngle: uniform( 0.001 ),
		// the sparks' brightness over the flame's (debug pages: `campfire.sparkStops`)
		sparkGain: uniform( 1 ),
		// the flame's: `gain` times the share of the exposure's fall it makes up for
		flameGain: uniform( 0 ),
	};
	private sky: V3 = vec3( 0 );
	private keyDirection: V3 = vec3( 0, 1, 0 );
	private key: V3 = vec3( 0 );
	private readonly material: THREE.MeshBasicNodeMaterial;

	/** `steps`: the march's samples (Quality.ts `campfireSteps`); `nightMeterLift`: the exposure's
	 * night lift (look/ExposureLook.ts), whose 2^-lift sets the fire's brightness as a lamp's;
	 * `nightExposure`: the base exposure by night (look/ExposureLook.ts `night`), which the flame's
	 * day brightness is measured from; `upload`: puts a texture on the GPU now (the renderer's
	 * `initTexture`), so its first draw does not. */
	constructor( { steps, nightMeterLift, nightExposure, upload }: { steps: number; nightMeterLift: number; nightExposure: number; upload?: ( texture: THREE.Texture ) => void } ) {

		this.upload = upload ?? null;
		this.lift = nightMeterLift;
		this.nightExposure = nightExposure;
		this.exposure = nightExposure;
		this.u.steps.value = steps;
		// (debug pages: `campfire.stops` brightens or dims the fire and its light, in stops)
		tuneApply( 'campfire.stops', 0, { min: - 24, max: 24 }, ( stops ) => {

			this.stops = stops;
			this.applyGain();

		} );
		// (`campfire.dayShare` the flame's share of the exposure's fall by day)
		tuneApply( 'campfire.dayShare', DAY_SHARE, { min: 0, max: 1 }, ( share ) => {

			this.dayShare = share;
			this.applyGain();

		} );
		// (`campfire.sparkStops` the sparks alone)
		tuneApply( 'campfire.sparkStops', 0, { min: - 24, max: 24 }, ( stops ) => {

			this.u.sparkGain.value = 2 ** stops;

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
		this.sparkMaterial = new THREE.MeshBasicNodeMaterial( { side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: false } );
		this.sparkMaterial.name = 'campfireSparks';
		this.sparkMaterial.forceSinglePass = true;
		// added: the premultiplied blend with no opacity
		this.sparkMaterial.blending = THREE.CustomBlending;
		this.sparkMaterial.blendSrc = this.sparkMaterial.blendSrcAlpha = THREE.OneFactor;
		this.sparkMaterial.blendDst = this.sparkMaterial.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
		this.sparks = new THREE.Mesh( new THREE.PlaneGeometry( 1, 1 ), this.sparkMaterial );
		this.sparks.name = 'campfireSparks';
		this.sparks.count = 0;
		this.sparks.visible = false;
		this.sparks.frustumCulled = false;
		// over the fires, before the rain's drops
		this.sparks.renderOrder = - 9;
		this.group.add( this.sparks );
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

	/** The size every fire burns at, over the bake's own (1): see the header, Its size. */
	setScale( scale: number ): void {

		this.u.scale.value = scale;
		this.u.pace.value = Math.sqrt( scale );

	}

	/** The march's samples (Quality.ts `campfireSteps`). */
	setSteps( steps: number ): void {

		this.u.steps.value = steps;

	}

	/** Loads the asset now, before any fire is lit. */
	preload(): void {

		this.loading ??= this.load();

	}

	/** Lights a fire with its foot (the ground under its middle) at `foot` (m); returns its handle,
	 * or null while MAX_FIRES burn. */
	add( foot: THREE.Vector3 ): Campfire | null {

		if ( this.fires.length >= MAX_FIRES ) return null;
		const seed = seedOf( foot );
		const fire: Campfire = { foot: foot.clone(), phase: seed / 2 ** 18, seed };
		// kept in the seeds' order: the spark slots, the lights and the draw's ties are then the same
		// for the same fires, whatever order they were lit in
		const at = this.fires.findIndex( ( f ) => f.seed > seed );
		this.fires.splice( at < 0 ? this.fires.length : at, 0, fire );
		this.writeSparks();
		this.loading ??= this.load();
		return fire;

	}

	/** Puts a fire out: its flame, sparks and light go from the next frame. */
	remove( fire: Campfire ): void {

		const index = this.fires.indexOf( fire );
		if ( index < 0 ) return;
		this.fires.splice( index, 1 );
		this.writeSparks();
		if ( this.fires.length === 0 ) this.clear();

	}

	/** Takes every fire away. */
	clear(): void {

		this.fires.length = 0;
		this.mesh.count = 0;
		this.mesh.visible = false;
		this.sparks.count = 0;
		this.sparks.visible = false;

	}

	// every fire's spark slots, in the fires' order: its foot and each slot's number
	private writeSparks(): void {

		const slots = this.sparkSlots.array as Float32Array;
		this.fires.forEach( ( { foot, seed }, index ) => {

			for ( let k = 0; k < SPARKS; k ++ ) slots.set( [ foot.x, foot.y, foot.z, seed * SPARKS + k ], ( index * SPARKS + k ) * 4 );

		} );
		this.sparkSlots.clearUpdateRanges();
		this.sparkSlots.addUpdateRange( 0, this.fires.length * SPARKS * 4 );
		this.sparkSlots.needsUpdate = true;

	}

	/** The fires' count. */
	get count(): number {

		return this.fires.length;

	}

	/** Something to draw this frame. */
	get visible(): boolean {

		return this.mesh.visible;

	}

	/** The assets are still loading: the settled signal waits (post/Settled.ts). */
	get pending(): boolean {

		return this.loading !== null && this.bake === null;

	}

	/** Registers the draw as a latent draw of the pass it draws in (the rain's or the overlay), so the
	 * frame graph's warm-up compiles it. */
	registerLatent( graph: SceneLatents ): Promise<void> {

		return graph.latent( 'rain', [ this.group ], [] );

	}

	/** Once a frame, before the local lights read their sources: the moment in the loop from the
	 * scene clock `time` (s), the flame's brightness from the frame's base exposure `exposure`
	 * (sky/Sky.ts `grade.exposure`), and the boxes in order from the camera, far to near. */
	update( time: number, camera: THREE.Camera, exposure: number ): void {

		if ( exposure !== this.exposure ) {

			this.exposure = exposure;
			this.applyGain();

		}

		const bake = this.bake;
		const shown = bake !== null && this.fires.length > 0;
		this.mesh.visible = this.sparks.visible = shown;
		if ( ! shown ) return;
		const h = bake.header, frames = h.frames;
		const scale = this.u.scale.value, paced = time / this.u.pace.value;
		this.clock = ( ( paced * h.fps ) % frames + frames ) % frames;
		// (the sparks' clock wrapped every hour, so its float keeps its precision: the sparks alight
		// then start over, once an hour)
		this.u.time.value = ( ( paced % 3600 ) + 3600 ) % 3600;
		this.sparks.count = this.fires.length * SPARKS;
		const fov = ( camera as THREE.PerspectiveCamera ).fov;
		const height = ( this.u.surface.value.image as { height?: number } | undefined )?.height ?? 0;
		if ( fov && height > 0 ) this.u.pixelAngle.value = 2 * Math.tan( fov * Math.PI / 360 ) / height;
		const eye = camera.position;
		this.order.length = 0;
		for ( let i = 0; i < this.fires.length; i ++ ) this.order.push( i );
		const far = ( i: number ) => this.fires[ i ].foot.distanceToSquared( eye );
		this.order.sort( ( a, b ) => far( b ) - far( a ) || a - b );
		// each fire's box: what its two frames hold
		const m = new THREE.Matrix4(), lo = new THREE.Vector3(), hi = new THREE.Vector3(), middle = new THREE.Vector3(), extent = new THREE.Vector3();
		const data = this.instance.array as Float32Array, low = this.low.array as Float32Array, high = this.high.array as Float32Array;
		const pad = h.flame.cell;
		this.order.forEach( ( index, slot ) => {

			const fire = this.fires[ index ];
			const f = ( this.clock + fire.phase * frames ) % frames;
			const a = Math.floor( f ), b = ( a + 1 ) % frames, w = f - a;
			lo.setScalar( Infinity ); hi.setScalar( - Infinity );
			for ( const k of [ a, b ] ) for ( let c = 0; c < 3; c ++ ) {

				lo.setComponent( c, Math.min( lo.getComponent( c ), h.bounds[ k * 6 + c ] - pad ) );
				hi.setComponent( c, Math.max( hi.getComponent( c ), h.bounds[ k * 6 + 3 + c ] + pad ) );

			}
			extent.subVectors( hi, lo ).multiplyScalar( scale );
			middle.addVectors( lo, hi ).multiplyScalar( 0.5 * scale ).add( fire.foot );
			m.makeScale( extent.x, extent.y, extent.z ).setPosition( middle );
			this.mesh.setMatrixAt( slot, m );
			data.set( [ fire.foot.x, fire.foot.y, fire.foot.z, a ], slot * 4 );
			low.set( [ lo.x, lo.y, lo.z, w ], slot * 4 );
			high.set( [ hi.x, hi.y, hi.z, b ], slot * 4 );

		} );
		this.mesh.count = this.fires.length;
		this.mesh.instanceMatrix.clearUpdateRanges();
		this.mesh.instanceMatrix.addUpdateRange( 0, this.fires.length * 16 );
		this.mesh.instanceMatrix.needsUpdate = true;
		for ( const attribute of [ this.instance, this.low, this.high ] ) {

			attribute.clearUpdateRanges();
			attribute.addUpdateRange( 0, this.fires.length * 4 );
			attribute.needsUpdate = true;

		}

	}

	// each fire's light at the moment: the bake's two frames either side of it mixed
	private sources(): LocalSourceSpec[] {

		const bake = this.bake;
		if ( ! bake ) return [];
		const h = bake.header;
		const scale = this.u.scale.value;
		const gain = this.u.gain.value * h.look.light * 2 ** this.lightStops * scale * scale;
		const frames = h.frames;
		return this.fires.map( ( fire ) => {

			const f = ( this.clock + fire.phase * frames ) % frames;
			const a = Math.floor( f ), b = ( a + 1 ) % frames, w = f - a;
			const at = ( list: 'centre' | 'intensity', c: number ) => h[ list ][ a * 3 + c ] * ( 1 - w ) + h[ list ][ b * 3 + c ] * w;
			return {
				position: new THREE.Vector3( at( 'centre', 0 ), at( 'centre', 1 ), at( 'centre', 2 ) ).multiplyScalar( scale ).add( fire.foot ),
				intensity: new THREE.Vector3( at( 'intensity', 0 ), at( 'intensity', 1 ), at( 'intensity', 2 ) ).multiplyScalar( gain ),
				range: RANGE,
			};

		} );

	}

	// the bake: its atlases, and its mean light and the light's mean centre, for the light on the
	// smoke; the blackbody table and the look's uniforms
	private async load(): Promise<void> {

		const response = await fetchAsset( 'effects/campfire.bin' );
		if ( ! response.ok || ! response.body ) throw new Error( `campfire: HTTP ${ response.status }` );
		const bytes = await new Response( response.body.pipeThrough( new DecompressionStream( 'gzip' ) ) ).arrayBuffer();
		const { header, flame, smoke } = parseFire( bytes );
		const mean = [ 0, 0, 0, 0, 0, 0 ];
		for ( let f = 0; f < header.frames; f ++ ) for ( let c = 0; c < 3; c ++ ) {

			mean[ c ] += header.intensity[ f * 3 + c ] / header.frames;
			mean[ 3 + c ] += header.centre[ f * 3 + c ] / header.frames;

		}
		const bake: Bake = {
			header,
			flame: atlasOf( header.flame, header.frames, flame ), smoke: atlasOf( header.smoke, header.frames, smoke ),
			light: new THREE.Vector3( mean[ 0 ], mean[ 1 ], mean[ 2 ] ), centre: new THREE.Vector3( mean[ 3 ], mean[ 4 ], mean[ 5 ] ),
		};
		const look = header.look, u = this.u;
		this.upload?.( bake.flame.texture );
		this.upload?.( bake.smoke.texture );
		setLattice( u.flame, bake.flame );
		setLattice( u.smoke, bake.smoke );
		u.smokeScale.value = header.smokeScale;
		u.centre.value.copy( bake.centre );
		u.flameLow.value.copy( bake.flame.origin );
		u.flameHigh.value.copy( bake.flame.size ).multiplyScalar( bake.flame.cell ).add( bake.flame.origin );
		u.table.value = tableTexture( blackbodyTable( look ) );
		u.optics.value.set( look.opacity, look.brightness, look.sootGlow, look.smokeDensity );
		u.albedo.value.fromArray( look.smokeAlbedo );
		u.anisotropy.value = look.anisotropy;
		this.bake = bake;
		this.applyGain();

	}

	// the bake's radiance to the scene's, and the mean light on the smoke with it
	private applyGain(): void {

		this.u.gain.value = DISPLAY * 2 ** ( this.stops - this.lift );
		this.u.flameGain.value = this.u.gain.value * Math.max( 1, this.nightExposure / this.exposure ) ** this.dayShare;
		if ( this.bake ) this.u.light.value.copy( this.bake.light ).multiplyScalar( this.u.gain.value );

	}

	// the material's nodes: the march, its colour and its opacity
	private build(): void {

		const u = this.u;
		const fire = varying( instancedBufferAttribute( this.instance ), 'vCampfire' ) as THREE.Node<'vec4'>;
		const boxLow = varying( instancedBufferAttribute( this.low ), 'vCampfireLow' ) as THREE.Node<'vec4'>;
		const boxHigh = varying( instancedBufferAttribute( this.high ), 'vCampfireHigh' ) as THREE.Node<'vec4'>;
		const sky = this.sky, keyDirection = this.keyDirection, key = this.key;
		const march = Fn( () => {

			// the ray from the foot, in the bake's lengths, and the span inside the fire's box before the
			// nearest surface
			const foot = fire.xyz;
			const rd = normalize( positionWorld.sub( cameraPosition ) ).toVar();
			const ro = cameraPosition.sub( foot ).div( u.scale ).toVar();
			const rf = rd;
			const away = ( c: THREE.Node<'float'> ) => select( abs( c ).lessThan( 1e-6 ), float( 1e-6 ), c );
			const safe = vec3( away( rf.x ), away( rf.y ), away( rf.z ) );
			const a = boxLow.xyz.sub( ro ).div( safe ), b = boxHigh.xyz.sub( ro ).div( safe );
			const near = min( a, b ), far = max( a, b );
			const t0 = max( max( near.x, near.y ), max( near.z, 0 ) ).toVar();
			const t1 = min( min( far.x, far.y ), far.z ).toVar();
			const depth = textureLoad( u.surface, ivec2( clamp( screenCoordinate.xy, vec2( 0 ), vec2( textureSize( u.surface ) as unknown as THREE.Node<'ivec2'> ).sub( 1 ) ) ) ).r;
			const along = cameraViewMatrix.mul( vec4( rd, 0 ) ).z;
			t1.assign( min( t1, select( along.lessThan( - 1e-6 ), depth.div( along ).div( u.scale ), float( 1e9 ) ) ) );
			// the moment's two frames and the second's weight
			const first = fire.w, second = boxHigh.w, w = boxLow.w;
			// a lattice's sample at p (m from the foot) in a frame's tile; 0 outside its box
			const read = ( l: Lattice, p: V3, frame: THREE.Node<'float'> ) => {

				const q = p.sub( l.origin ).div( l.cell );
				const inside = q.x.greaterThan( 0 ).and( q.y.greaterThan( 0 ) ).and( q.z.greaterThan( 0 ) )
					.and( q.x.lessThan( l.size.x ) ).and( q.y.lessThan( l.size.y ) ).and( q.z.lessThan( l.size.z ) );
				const c = clamp( q, vec3( 0.5 ), l.size.sub( 0.5 ) );
				const tile = vec3( mod( frame, l.tiles ).mul( l.size.x ), 0, floor( frame.div( l.tiles ) ).mul( l.size.z ) );
				return select( inside, l.atlas.sample( c.add( tile ).div( l.atlasSize ) ).level( float( 0 ) ).xy, vec2( 0 ) );

			};
			// the fire at p: the flame's glow (read only where `flame`), the temperature share (the
			// flame's own where it glows, the gas's on the smoke's lattice past it) and the smoke's density
			const sample = ( p: V3, flame: THREE.Node<'bool'> ) => {

				const f = vec2( 0 ).toVar();
				If( flame, () => {

					f.assign( mix( read( u.flame, p, first ), read( u.flame, p, second ), w ) );

				} );
				const g = mix( read( u.smoke, p, first ), read( u.smoke, p, second ), w );
				return vec3( f.x, mix( g.y, f.y, clamp( f.x.mul( 20 ), 0, 1 ) ), g.x.mul( g.x ).mul( u.smokeScale ) );

			};
			// the light on the smoke that does not change along the ray: the sky's over the sphere's
			// share of the upper hemisphere, the key's through the phase
			const g = u.anisotropy;
			const cosine = dot( rd, keyDirection );
			const phase = float( 1 ).sub( g.mul( g ) ).div( max( float( 1 ).add( g.mul( g ) ).sub( g.mul( 2 ).mul( cosine ) ), 1e-3 ).pow( 1.5 ) ).mul( 1 / ( 4 * Math.PI ) );
			const ambient = sky.mul( 1 / ( 2 * Math.PI ) ).add( key.mul( phase ) );
			const centre = u.centre;
			const own = u.light.mul( 1 / ( 4 * Math.PI ) );
			const radiance = vec3( 0 ).toVar();
			const transmittance = float( 1 ).toVar();
			If( t1.greaterThan( t0 ), () => {

				// the flame's box along the ray, for the steps' count
				const fa = u.flameLow.sub( ro ).div( safe ), fb = u.flameHigh.sub( ro ).div( safe );
				const fIn = max( max( min( fa, fb ).x, min( fa, fb ).y ), max( min( fa, fb ).z, t0 ) );
				const fOut = min( min( max( fa, fb ).x, max( fa, fb ).y ), min( max( fa, fb ).z, t1 ) );
				const flameSpan = max( fOut.sub( fIn ), 0 );
				// samples FINE apart in the flame's box and COARSE past it; on a tier of fewer
				// `campfireSteps` than that takes, every step longer alike
				const wanted = flameSpan.div( FINE ).add( t1.sub( t0 ).sub( flameSpan ).div( COARSE ) );
				const stretch = max( wanted.div( float( u.steps ) ), 1 );
				const fine = stretch.mul( FINE ), coarse = stretch.mul( COARSE );
				// interleaved gradient noise (Jimenez 2014): a still offset per pixel
				const jitter = fract( float( 52.9829189 ).mul( fract( dot( screenCoordinate.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) );
				const t = t0.add( jitter.mul( fine ) ).toVar();
				Loop( { start: int( 0 ), end: u.steps.add( 2 ), type: 'int', condition: '<' }, () => {

					If( t.greaterThanEqual( t1 ), () => {

						Break();

					} );
					const p = ro.add( rf.mul( t ) ).toVar();
					const inFlame = p.x.greaterThan( u.flameLow.x ).and( p.y.greaterThan( u.flameLow.y ) ).and( p.z.greaterThan( u.flameLow.z ) )
						.and( p.x.lessThan( u.flameHigh.x ) ).and( p.y.lessThan( u.flameHigh.y ) ).and( p.z.lessThan( u.flameHigh.z ) );
					const dt = min( select( inFlame, fine, coarse ), t1.sub( t ) ).toVar();
					t.addAssign( dt );
					const here = sample( p, inFlame );
					const glow = here.x, share = here.y, smoke = here.z;
					const flame = glow.mul( u.optics.x );
					const soot = smoke.mul( u.optics.w );
					const sigma = flame.add( soot );
					If( sigma.greaterThan( 1e-5 ), () => {

						const thermal = u.table.sample( vec2( share.mul( BLACKBODY_SIZE - 1 ).add( 0.5 ).div( BLACKBODY_SIZE ), 0.5 ) ).level( float( 0 ) ).rgb;
						const emitted = thermal.mul( vec3( flame ).add( vec3( 1 ).sub( u.albedo ).mul( soot ).mul( u.optics.z ) ) ).mul( u.optics.y );
						const d = centre.sub( p );
						const scattered = u.albedo.mul( soot ).mul( ambient.add( own.div( dot( d, d ).add( SOFT ) ) ) );
						const step = exp( sigma.mul( dt ).negate() );
						radiance.addAssign( emitted.mul( u.flameGain ).add( scattered ).mul( transmittance ).mul( step.oneMinus().div( sigma ) ) );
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
		this.buildSparks();

	}

	// the sparks' nodes: each instance's spark at the moment, its streak and its glow
	private buildSparks(): void {

		const u = this.u;
		const slot = instancedBufferAttribute( this.sparkSlots ) as THREE.Node<'vec4'>;
		const index = slot.w.toUint();
		// the slot's period (s) and phase, and which spark of it burns now and its age (s)
		const random = ( k: number, n: THREE.Node<'uint'> ) => hash( index.mul( 32 ).add( k ).add( n.mul( 49157 ) ) ) as unknown as F;
		const fixed = ( k: number ) => hash( index.mul( 32 ).add( k ) ) as unknown as F;
		const period = fixed( 0 ).mul( 1.6 ).add( 1.6 );
		const cycle = u.time.add( fixed( 1 ).mul( period ) ).div( period );
		const n = floor( cycle ).toUint();
		const age = fract( cycle ).mul( period );
		// this spark: its life (s) and its start low in the flame (m from the foot)
		const life = random( 2, n ).mul( 1.2 ).add( 0.8 );
		const t = age.div( life );
		const alight = t.lessThan( 1 );
		const turn = random( 3, n ).mul( 2 * Math.PI ), r = sqrt( random( 4, n ) ).mul( 0.25 );
		const start = vec3( cos( turn ).mul( r ), random( 5, n ).mul( 0.4 ).add( 0.2 ), sin( turn ).mul( r ) );
		// the plume carries it up: fast in the flame, slowing over the drag time to the buoyant
		// column's rise above it
		const rise = random( 6, n ).mul( 2 ).add( 2 ), drag = random( 7, n ).mul( 0.5 ).add( 0.4 );
		const column = random( 8, n ).mul( 0.5 ).add( 0.5 );
		const push = exp( age.div( drag ).negate() );
		const height = rise.mul( drag ).mul( push.oneMinus() ).add( column.mul( age ) );
		const climb = rise.mul( push ).add( column );
		// the plume's eddies turn it about the column, wider as it climbs, either way round
		const spin = random( 9, n ).mul( 3 ).add( 2 ).mul( select( random( 10, n ).lessThan( 0.5 ), float( - 1 ), float( 1 ) ) );
		const a = random( 11, n ).mul( 2 * Math.PI ).add( age.mul( spin ) );
		const grow = random( 14, n ).mul( 0.1 ).add( 0.06 );
		const radius = grow.mul( age );
		const swirl = vec3( cos( a ), 0, sin( a ) ).mul( radius );
		const swirlRate = vec3( cos( a ), 0, sin( a ) ).mul( grow ).add( vec3( sin( a ).negate(), 0, cos( a ) ).mul( radius.mul( spin ) ) );
		// (the bake's paths at the fires' scale, at their pace)
		const at = slot.xyz.add( start.add( vec3( 0, height, 0 ) ).add( swirl ).mul( u.scale ) );
		const velocity = vec3( 0, climb, 0 ).add( swirlRate ).mul( u.pace );
		// the streak: back along the velocity from the spark, across toward the eye, at least a pixel wide
		const speed = max( length( velocity ), 1e-4 );
		const axis = velocity.div( speed );
		const toEye = cameraPosition.sub( at );
		const side = normalize( cross( axis, toEye ).add( vec3( 1e-6, 0, 0 ) ) );
		const size = random( 12, n ).mul( 0.003 ).add( 0.002 );
		const width = max( size, length( toEye ).mul( u.pixelAngle ).mul( 1.3 ) );
		const streak = max( speed.mul( EXPOSURE ), size ).add( width );
		const shown = select( alight, float( 1 ), float( 0 ) );
		this.sparkMaterial.positionNode = at.add( axis.mul( positionGeometry.y.sub( 0.5 ).mul( streak ) ).add( side.mul( positionGeometry.x.mul( width ) ) ).mul( shown ) );
		// its heat (the table's share: 800 K and up) cooling over its life, and its light spread over
		// the streak, faded in and out at its ends
		// (on the flame's own scale of heat, fire-pro's: an ember starts as hot as the flame's orange
		// edge and ends a dull red)
		const share = varying( random( 13, n ).mul( 0.12 ).add( 0.38 ).mul( t.mul( - 0.45 ).add( 1 ) ), 'vSparkShare' );
		const spread = size.mul( size ).div( width.mul( streak ) ).pow( SPARK_LIFT );
		const tumble = sin( age.mul( random( 15, n ).mul( 20 ).add( 15 ) ).add( random( 16, n ).mul( 6.3 ) ) );
		const twinkle = tumble.mul( tumble ).mul( 0.6 ).add( 0.4 );
		const energy = varying( spread.mul( twinkle ).mul( smoothstep( 0, 0.05, t ) ).mul( smoothstep( 0.7, 1, t ).oneMinus() ), 'vSparkEnergy' );
		const q = uv();
		const across = abs( q.x.sub( 0.5 ) ).mul( 2 );
		const profile = float( 1 ).sub( across.mul( across ) ).mul( smoothstep( 0, 0.25, q.y ) ).mul( smoothstep( 0, 0.25, float( 1 ).sub( q.y ) ) );
		const thermal = u.table.sample( vec2( share.mul( BLACKBODY_SIZE - 1 ).add( 0.5 ).div( BLACKBODY_SIZE ), 0.5 ) ).level( float( 0 ) ).rgb;
		this.sparkMaterial.colorNode = vec4( thermal.mul( u.optics.y ).mul( u.flameGain ).mul( u.sparkGain ).mul( SPARK_GAIN ).mul( energy ).mul( profile ), 0 );
		// (the overlay keeps the velocity under it; a spark covers too little to weigh in the resolve)
		this.sparkMaterial.mrtNode = velocityOutput( overlayVelocity( 0 ) );
		this.sparkMaterial.needsUpdate = true;

	}

}
