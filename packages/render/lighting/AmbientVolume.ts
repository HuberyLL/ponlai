import * as THREE from 'three/webgpu';
import { Fn, float, instanceIndex, int, ivec3, normalGeometry, positionGeometry, select, storage, storageTexture, texture3D, textureLoad, uint, uniform, varyingProperty, vec3 } from 'three/tsl';
import { LAMP_VEC4S, META_VEC4, PROBE_STRIDE, type AmbientLattice } from './ProbeFormat.ts';
import { shEvaluate, toMat3 } from './Harmonics.ts';
import { onSceneCut, renderEvent } from '../post/SceneEvents.ts';

// The ambient light's probes on the GPU: the lattice's buffer and the irradiance 3D texture.
//
// The ambient light's probes on the GPU: the merged lattice (world/AmbientProbes.ts, merged in
// ChunkMerge.ts, its invalid probes filled from their neighbours there) as one read-only storage
// buffer of vec4, described by uniforms, for the relight (AmbientRelight.ts) to read; and the
// relight's output, the probes' irradiance, as a 3D texture (`irradiance`; its layout and how a
// material reads it: AmbientRelight.ts).
//
// - The buffer: PROBE_STRIDE / 4 = 20 vec4 per probe. For the coefficient i (0 .. 8, three.js's
//   SphericalHarmonics3 order, y up) the vec4 i holds ( sky visibility, bounced r, g, b ): the
//   projections, not yet convolved with the cosine lobe ( pi, 2 pi / 3, pi / 4 ); the sky
//   visibility counts only the rays that leave upward. The vec4 9 to 15 hold the groves' in-scatter
//   among the bounced light, r g b per coefficient in turn (ProbeFormat.ts SCATTER_VEC4).
//   The vec4 16 to 18 (SEA_VEC4) hold the sea's visibility, the nine coefficients of the rays that
//   leave downward and reach the sea's surface unblocked, then the name of the probe's lamps'
//   record (ProbeFormat.ts LAMP_INDEX: 0 for none) and two spare. The vec4 19 (META_VEC4)
//   holds
//   ( the probe's offset from its lattice point, valid ): a probe moved out of a solid was baked at
//   the offset point; an invalid one (valid 0, no offset) lay deeper in a solid, and holds the mean
//   of its neighbours the merge filled it with (world/AmbientProbes.ts `mergeProbes`).
// - The probes: `dims` ( nx, ny, nz ) probes in rows ( z, then y, then x ), the probe ( i, j, k ) at
//   `origin` + ( i, j, k ) `spacing` (the index ( k ny + j ) nx + i); then ny more, the open sea's
//   probe per level (the index nx ny nz + j), for every point outside the box. Inside the box a
//   square without land near holds copies of it too.
// - The data is the merge's, a function of the land's chunks, so every load of a land holds the
//   same buffer bit for bit (`hash`). A layer above may bake some chunks again and write them into
//   the lattice in place (the island's world/BuiltProbes.ts, round what people built);
//   `probesChanged` then writes the ranges that changed again, and nothing else.
// - The fade: the relight does not jump to the changed probes, it mixes from the probes before the
//   change to them over FADE seconds of the scene clock (`fade`, eased), lamps' light included, as
//   a probe volume's temporal hysteresis does, so a building that appears does not switch the light
//   round it a moment later. The probes before (`previous`, `previousLamps`) are a second buffer of
//   the lattice's size, made at the first change (a page where nothing is built has none), kept
//   equal to the lattice everywhere but where the last change was; the lamps' records alternate
//   between two buffers. A paused clock, and so the test mode, ends the fade at once, as a cut does
//   (`onSceneCut`): a paused frame and a jump's draw what a fresh load does. While it runs, `fading`
//   is true (the page's settled signal waits for it).
// - The lamps' records (`lamps`, `setLamps`): what the static lamps round some probes light as one
//   bounce (ProbeFormat.ts LAMP_INDEX), LAMP_VEC4S vec4 each, a second read-only buffer the relight
//   adds from. It starts as one record of zeros (none is named); a larger set takes a new buffer of
//   the next power of two records, set as the node's value (no new pipeline).
// - The debug view (`ambientProbes=sky|bounce|irradiance` on a debug page, the GUI's Ground
//   folder): a small sphere at every probe of the box, at the point it was baked at, coloured at
//   its normal by: `sky` the sky visibility convolved with the cosine lobe, over pi (white where a
//   side sees the whole sky); `bounce` the bounced sky visibility likewise (eight times brighter);
//   `irradiance` the relight's output (times its storage scale), E( n ) / pi, the light a white Lambertian surface would
//   reflect lit by the probes alone, in the scene's units. Red where invalid in the first two (the
//   third shows the fill's value). Built on first show, so its pipeline exists only in an app that
//   shows it.

/** The debug view's modes. */
export type AmbientView = 'off' | 'sky' | 'bounce' | 'irradiance';
const MODES: Record<AmbientView, number> = { off: 0, sky: 0, bounce: 1, irradiance: 2 };

/** The output's texels per probe along y: seven slabs of ny levels (AmbientRelight.ts). */
export const IRRADIANCE_SLABS = 7;

// the debug view's spheres (m), and its gains: the colours are drawn unlit into the scene's HDR
// target, where a fair noon's exposure puts about 0.04 at the top of the tone curve, so a side that
// sees the whole sky shows just under white; the bounce's values are a tenth of the sky's
const RADIUS = 0.18, SKY_GAIN = 0.03, BOUNCE_GAIN = 0.24;
// the fade's length (s of the scene clock)
const FADE = 1;
const VEC4S = PROBE_STRIDE / 4;

export class AmbientVolume {

	/** the probe ( 0, 0, 0 )'s point (m) */
	readonly origin = uniform( new THREE.Vector3() );
	/** ( nx, ny, nz ): the box's probes per axis (whole numbers, as floats) */
	readonly dims = uniform( new THREE.Vector3() );
	/** the lattice's spacing (m), set from the lattice's own */
	readonly spacing = uniform( 0 );
	/** the probes: VEC4S vec4 each (see the header) */
	readonly probes;
	/** the lamps' records: LAMP_VEC4S vec4 each (see the header) */
	readonly lamps;
	/** the probes before the last change and their lamps' records, which the relight fades from (see
	 * the header) */
	readonly previous;
	readonly previousLamps;
	/** the fade's weight on the probes now (1: no fade; eased), for the relight */
	readonly fade = uniform( 1 );
	/** what the relight multiplies the lamps' records by, as the local lights multiply their sources'
	 * intensity (LocalLights.ts `scale`: the night's strength times the gain; the frame sets it) */
	readonly lampScale = uniform( 0 );
	/** the relight's output, for its kernel to write (AmbientRelight.ts) */
	readonly irradianceStore;
	/** the relight's output, for materials to sample (filtered) or load (AmbientRelight.ts) */
	readonly irradiance;
	/** the output's storage scale at a shader (AmbientRelight.ts `storageGain`, which sets it): its
	 * readers multiply what they read by it */
	storageGain: () => THREE.Node<'float'> = () => float( 1 );
	readonly lattice: AmbientLattice;
	private readonly attribute: THREE.StorageBufferAttribute;
	private lampAttribute = lampBuffer( 1 );
	// the lamps' records' other buffer, which held the records before the last ones
	private spareLamps = lampBuffer( 1 );
	// the probes before the last change (a placeholder of one probe until the first), and the ranges
	// where it differs from the lattice
	private previousAttribute: THREE.StorageBufferAttribute | null = null;
	private stale: [ number, number ][] = [];
	// the fade's progress (0 .. 1)
	private faded = 1;
	private readonly mode = uniform( 0 );
	private readonly gain = uniform( SKY_GAIN );
	private view: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshBasicNodeMaterial> | null = null;

	constructor( lattice: AmbientLattice ) {

		this.lattice = lattice;
		const attribute = probeBuffer( lattice );
		this.attribute = attribute;
		this.probes = storage( attribute, 'vec4', attribute.count ).toReadOnly();
		this.lamps = storage( this.lampAttribute, 'vec4', this.lampAttribute.count ).toReadOnly();
		this.previousLamps = storage( this.spareLamps, 'vec4', this.spareLamps.count ).toReadOnly();
		const placeholder = new THREE.StorageBufferAttribute( new Float32Array( PROBE_STRIDE ), 4 );
		placeholder.name = 'ambientProbesBefore';
		this.previous = storage( placeholder, 'vec4', placeholder.count ).toReadOnly();
		onSceneCut( () => this.endFade() );
		const output = outputTexture( lattice );
		this.irradianceStore = storageTexture( output );
		this.irradiance = texture3D( output );
		this.setUniforms( lattice );

	}

	/** The lattice's probes changed in place (some of its chunks baked again, the island's
	 * world/BuiltProbes.ts): `ranges` [ start, count ) of its floats, `before` their values before,
	 * in the same order. Those ranges are written again before the next relight reads them, the fade
	 * starts from the values before (see the header), and the scene event says so, which starts the
	 * rests that read them over (the haze's, the temporal resolve's: post/TemporalRest.ts). */
	probesChanged( ranges: readonly [ number, number ][], before: Float32Array ): void {

		const probes = this.lattice.probes, fresh = this.previousAttribute === null;
		let attribute = this.previousAttribute;
		if ( attribute === null ) {

			// (made whole at its first change, so uploaded whole: no ranges)
			attribute = this.previousAttribute = new THREE.StorageBufferAttribute( probes.slice(), 4 );
			attribute.name = 'ambientProbesBefore';
			this.previous.value = attribute;

		} else for ( const [ start, count ] of this.stale ) {

			( attribute.array as Float32Array ).set( probes.subarray( start, start + count ), start );
			attribute.addUpdateRange( start, count );

		}
		let o = 0;
		for ( const [ start, count ] of ranges ) {

			( attribute.array as Float32Array ).set( before.subarray( o, o + count ), start );
			if ( ! fresh ) attribute.addUpdateRange( start, count );
			this.attribute.addUpdateRange( start, count );
			o += count;

		}
		attribute.needsUpdate = true;
		this.attribute.needsUpdate = true;
		this.stale = ranges.map( ( [ start, count ] ) => [ start, count ] );
		this.faded = 0;
		this.fade.value = 0;
		renderEvent( 'ambient probes' );

	}

	/** Whether the relight still fades from the probes before their last change (see the header). */
	get fading(): boolean {

		return this.faded < 1;

	}

	/** Once a frame, before the relight: the fade's step over the scene clock's step `dt` (s; 0 while
	 * paused, which ends it). */
	advance( dt: number ): void {

		if ( this.faded >= 1 ) return;
		if ( dt <= 0 ) { this.endFade(); return; }
		this.faded = Math.min( this.faded + dt / FADE, 1 );
		const f = this.faded;
		this.fade.value = f * f * ( 3 - 2 * f );

	}

	private endFade(): void {

		this.faded = 1;
		this.fade.value = 1;

	}

	/** The lamps' records the lattice names (the island's world/AmbientProbes.ts `nameLampRecords`),
	 * LAMP_VEC4S vec4 each: written before the next relight reads them (see the header). */
	setLamps( records: Float32Array ): void {

		// (the records before stay in their buffer for the fade, the new ones take the other)
		const floats = LAMP_VEC4S * 4, count = Math.max( records.length / floats, 1 );
		let attribute = this.spareLamps;
		if ( count * floats > attribute.array.length ) attribute = lampBuffer( 2 ** Math.ceil( Math.log2( count ) ) );
		this.spareLamps = this.lampAttribute;
		this.previousLamps.value = this.lampAttribute;
		this.lampAttribute = attribute;
		this.lamps.value = attribute;
		const array = attribute.array as Float32Array;
		array.fill( 0 );
		array.set( records );
		attribute.needsUpdate = true;

	}

	/** Shows the debug view in `mode` under `parent` (built on first show). */
	show( mode: AmbientView, parent: THREE.Object3D ): void {

		if ( mode !== 'off' && ! this.view ) parent.add( this.view = this.buildView() );
		if ( ! this.view ) return;
		this.view.visible = mode !== 'off';
		this.mode.value = MODES[ mode ];
		this.gain.value = mode === 'bounce' ? BOUNCE_GAIN : mode === 'irradiance' ? 1 : SKY_GAIN;

	}

	/** The lattice's description, for the diagnostics. */
	info(): { origin: number[]; dims: number[]; spacing: number; probes: number; bytes: number } {

		const { x0, y0, z0, nx, ny, nz, spacing, probes } = this.lattice;
		return { origin: [ x0, y0, z0 ], dims: [ nx, ny, nz ], spacing, probes: probes.length / PROBE_STRIDE, bytes: probes.byteLength };

	}

	/** SHA-256 of the lattice (its description and every probe's bits), for comparing pages. */
	async hash(): Promise<string> {

		const { x0, y0, z0, nx, ny, nz, spacing, probes } = this.lattice;
		const head = new Float64Array( [ x0, y0, z0, spacing, nx, ny, nz ] );
		const bytes = new Uint8Array( head.byteLength + probes.byteLength );
		bytes.set( new Uint8Array( head.buffer ), 0 );
		bytes.set( new Uint8Array( probes.buffer, probes.byteOffset, probes.byteLength ), head.byteLength );
		const digest = await crypto.subtle.digest( 'SHA-256', bytes );
		return Array.from( new Uint8Array( digest ), ( b ) => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );

	}

	private setUniforms( lattice: AmbientLattice ): void {

		this.origin.value.set( lattice.x0, lattice.y0, lattice.z0 );
		this.dims.value.set( lattice.nx, lattice.ny, lattice.nz );
		this.spacing.value = lattice.spacing;

	}

	// The debug view (see the header): one instanced mesh of spheres over the box's probes.
	private buildView(): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshBasicNodeMaterial> {

		const geometry = new THREE.InstancedBufferGeometry().copy( new THREE.SphereGeometry( RADIUS, 10, 6 ) as unknown as THREE.InstancedBufferGeometry );
		geometry.instanceCount = boxProbes( this.lattice );
		const material = new THREE.MeshBasicNodeMaterial();
		material.fog = false;
		const colour = varyingProperty( 'vec3', 'vAmbientProbe' );
		material.positionNode = Fn( () => {

			const nx = uint( this.dims.x ), ny = uint( this.dims.y );
			const index = instanceIndex;
			const i = index.mod( nx ), j = index.div( nx ).mod( ny ), k = index.div( nx.mul( ny ) );
			const base = index.mul( uint( VEC4S ) ).toVar();
			const offset = this.probes.element( base.add( uint( META_VEC4 ) ) ).toVar();
			const point = vec3( float( i ), float( j ), float( k ) ).mul( this.spacing ).add( this.origin ).add( offset.xyz );
			// the harmonics at the sphere's normal, convolved with the cosine lobe, over pi
			const n = normalGeometry;
			const c = ( m: number ) => this.probes.element( base.add( uint( m ) ) );
			const band1 = c( 1 ).mul( n.y ).add( c( 2 ).mul( n.z ) ).add( c( 3 ).mul( n.x ) ).mul( 0.488603 * 2 / 3 );
			const band2 = c( 4 ).mul( n.x.mul( n.y ).mul( 1.092548 ) )
				.add( c( 5 ).mul( n.y.mul( n.z ).mul( 1.092548 ) ) )
				.add( c( 6 ).mul( n.z.mul( n.z ).mul( 3 ).sub( 1 ).mul( 0.315392 ) ) )
				.add( c( 7 ).mul( n.x.mul( n.z ).mul( 1.092548 ) ) )
				.add( c( 8 ).mul( n.x.mul( n.x ).sub( n.y.mul( n.y ) ).mul( 0.546274 ) ) ).mul( 1 / 4 );
			const e = c( 0 ).mul( 0.282095 ).add( band1 ).add( band2 ).max( 0 ).toVar();
			// the relight's irradiance over pi (AmbientRelight.ts's packing)
			const t = ( s: number ) => textureLoad( this.irradiance, ivec3( int( i ), int( j ).add( int( ny ).mul( s ) ), int( k ) ) );
			const t0 = t( 0 ).toVar(), t1 = t( 1 ).toVar(), t2 = t( 2 ).toVar(), t3 = t( 3 ).toVar(), t4 = t( 4 ).toVar(), t5 = t( 5 ).toVar(), t6 = t( 6 ).toVar();
			const channel = ( low: typeof t0, high: typeof t0, last: THREE.Node<'float'> ) => shEvaluate( toMat3( [ low.x, low.y, low.z, low.w, high.x, high.y, high.z, high.w, last ] ), n );
			const irradiance = vec3( channel( t0, t3, t6.x ), channel( t1, t4, t6.y ), channel( t2, t5, t6.z ) ).max( 0 ).mul( this.storageGain() ).div( Math.PI ).toVar();
			// (the selects pick between values built before them: TSL may branch a select)
			const sky = vec3( e.x ).toVar(), bounce = e.yzw.toVar();
			const baked = select( this.mode.greaterThan( 0.5 ), bounce, sky ).toVar();
			const shown = select( this.mode.greaterThan( 1.5 ), irradiance, baked ).mul( this.gain ).toVar();
			const flagged = select( this.mode.greaterThan( 1.5 ), shown, vec3( SKY_GAIN, 0, 0 ) ).toVar();
			colour.assign( select( offset.w.greaterThan( 0.5 ), shown, flagged ) );
			return point.add( positionGeometry );

		} )();
		material.colorNode = colour;
		const mesh = new THREE.Mesh( geometry, material );
		mesh.name = 'ambient-probes';
		mesh.frustumCulled = false;
		mesh.castShadow = mesh.receiveShadow = false;
		return mesh;

	}

}

// the lattice's buffer: its probes as vec4
function probeBuffer( lattice: AmbientLattice ): THREE.StorageBufferAttribute {

	const attribute = new THREE.StorageBufferAttribute( lattice.probes, 4 );
	attribute.name = 'ambientProbes';
	return attribute;

}

// a buffer of `records` lamps' records
function lampBuffer( records: number ): THREE.StorageBufferAttribute {

	const attribute = new THREE.StorageBufferAttribute( new Float32Array( records * LAMP_VEC4S * 4 ), 4 );
	attribute.name = 'ambientLamps';
	return attribute;

}

// the relight's output for a lattice: ( nx + 1 ) x IRRADIANCE_SLABS ny x nz half-float texels,
// filtered (AmbientRelight.ts)
function outputTexture( lattice: AmbientLattice ): THREE.Storage3DTexture {

	const output = new THREE.Storage3DTexture( lattice.nx + 1, IRRADIANCE_SLABS * lattice.ny, Math.max( lattice.nz, 1 ) );
	output.type = THREE.HalfFloatType;
	output.format = THREE.RGBAFormat;
	output.minFilter = output.magFilter = THREE.LinearFilter;
	output.generateMipmaps = false;
	output.name = 'ambientIrradiance';
	return output;

}

// the probes in the box (the debug view's instances; the open sea's per level follow them)
function boxProbes( lattice: AmbientLattice ): number {

	return lattice.nx * lattice.ny * lattice.nz;

}
