/*!
 * The blackbody colour and the flame's emission adapted from threejs-fire-pro by Daniel Greenheck
 * (https://github.com/dgreenheck/threejs-fire-pro): its blackbody table and its flame emission
 * shader.
 * SPDX-FileCopyrightText: 2026 Daniel Greenheck
 * SPDX-License-Identifier: MIT
 */

// The campfire's baked volume as data: the asset's layout, the flame's blackbody colour and the light it gives.
//
// Plain code without three.js, shared by the bake (tools/render/bake-campfire.mjs, which writes the
// asset) and the playback (fire/Campfires.ts, which reads it).
//
// The asset (public/effects/campfire.bin, gzipped): the bytes `PFIR`, a little-endian uint32 with
// the length of a JSON header (`FireHeader`), the header, padding to 4 bytes, then two volumes, each its frames
// one after the other, each frame its box's voxels x fastest, then y, then z:
// - the flame, on the simulation's fine lattice (5 cm) in a box round where it ever glows, two
//   bytes a voxel: its glow, 0 to 1 (fire-pro's glow of its flame lifetime, clamp( 5 life, 0, 1 ),
//   full until the last fifth of a flame's life), and its temperature as the heat's share
//   h / ( h + 2 ), 0 to 1: the blackbody's temperature is 800 K + this share of
//   ( look.temperature - 800 K );
// - the smoke, on the simulation's coarse lattice (10 cm) in a larger box, two bytes a voxel: its
//   density, coded as the square root of its share of `smokeScale`, which keeps the thin wisps'
//   precision, and the gas's temperature share there (the flame's averaged onto the lattice,
//   weighted by its glow): the hot soot glows at it, which carries the flame's tips on past where
//   its glow ends.
// Each box is fire-pro's, in still air, and holds what the loop holds.
// The frames loop: the last runs into the first (the bake crossfades its end into its start).
// Beside them the header holds the look's parameters as the bake's preset set them, and each
// frame's light: the intensity (linear rgb, the illuminance at 1 m in the volume's own radiance
// units) and the point it is centred on (m, from the fire's foot); and each frame's bounds, the box
// round what it holds (m, from the fire's foot).
//
// The flame's emission is fire-pro's (fire-emission.wgsl): a flame glowing at g absorbs g x
// look.opacity per metre and emits the blackbody radiance of its temperature times that absorption
// (Kirchhoff's law), times look.brightness; the smoke absorbs look.smokeDensity per metre per unit
// of density, of which a share 1 - albedo is absorption, and its hot soot glows at the same
// temperature with look.sootGlow of that absorption. Its light is the emission summed over the
// volume, as for an optically thin source: I = sum( emission x voxel volume ).

/** The look's parameters, fire-pro's campfire preset's (its options' names). */
export interface FireLook {
	/** the blackbody's temperature at full heat (K) */
	temperature: number;
	/** the flame's emission scale */
	brightness: number;
	/** the flame's absorption at full glow (1 / m) */
	opacity: number;
	/** the hot soot's share of its absorption it emits */
	sootGlow: number;
	/** the smoke's extinction per unit of density (1 / m) */
	smokeDensity: number;
	/** the smoke's single-scattering albedo, linear rgb */
	smokeAlbedo: [ number, number, number ];
	/** the smoke's Henyey-Greenstein anisotropy */
	anisotropy: number;
	/** the fire's light on the scene over its emission's sum: fire-pro's art gain (twice its
	 * lighting intensity, as its scene lights take it) */
	light: number;
}

/** A volume's lattice. */
export interface FireLattice {
	/** a voxel's edge (m) */
	cell: number;
	/** voxels per axis */
	size: [ number, number, number ];
	/** the box's lowest corner (m), from the fire's foot */
	origin: [ number, number, number ];
}

export interface FireHeader {
	version: 4;
	/** frames, and the frames a second they play at */
	frames: number;
	fps: number;
	flame: FireLattice;
	smoke: FireLattice;
	/** the smoke density a coded 255 stands for */
	smokeScale: number;
	look: FireLook;
	/** per frame, linear rgb intensity (the illuminance at 1 m, in the volume's radiance units) */
	intensity: number[];
	/** per frame, the light's centre (m), from the fire's foot */
	centre: number[];
	/** per frame, the box round what it holds: its lowest and highest corners (m), from the fire's foot */
	bounds: number[];
}

const MAGIC = 0x52494650; // 'PFIR'

/** The asset's header and its volumes (frames x box x 2 bytes each). */
export function parseFire( buffer: ArrayBuffer ): { header: FireHeader; flame: Uint8Array; smoke: Uint8Array } {

	const view = new DataView( buffer );
	if ( view.getUint32( 0, true ) !== MAGIC ) throw new Error( 'campfire asset: not a PFIR file' );
	const length = view.getUint32( 4, true );
	const header = JSON.parse( new TextDecoder().decode( new Uint8Array( buffer, 8, length ) ) ) as FireHeader;
	const start = 8 + Math.ceil( length / 4 ) * 4;
	if ( header.version !== 4 ) throw new Error( `campfire asset: version ${ header.version }, not 4` );
	const count = ( l: FireLattice ) => l.size[ 0 ] * l.size[ 1 ] * l.size[ 2 ] * header.frames;
	const flame = new Uint8Array( buffer, start, count( header.flame ) * 2 );
	const smoke = new Uint8Array( buffer, start + flame.length, count( header.smoke ) * 2 );
	return { header, flame, smoke };

}

/** The asset's bytes from its header and voxels. */
export function encodeFire( header: FireHeader, voxels: Uint8Array ): Uint8Array {

	const json = new TextEncoder().encode( JSON.stringify( header ) );
	const start = 8 + Math.ceil( json.length / 4 ) * 4;
	const out = new Uint8Array( start + voxels.length );
	const view = new DataView( out.buffer );
	view.setUint32( 0, MAGIC, true );
	view.setUint32( 4, json.length, true );
	out.set( json, 8 );
	out.fill( 32, 8 + json.length, start );
	out.set( voxels, start );
	return out;

}

// ---- the blackbody colour (fire-pro's blackbody table)

// The CIE 1931 observer by Wyman, Sloan and Shirley's multi-lobe fit (JCGT 2013, Eq. 4 and Table 1,
// https://jcgt.org/published/0002/02/01/paper.pdf): per channel, lobes of height, centre (nm) and
// widths below and above the centre.
const LOBES = [
	[ [ 0.362, 442, 0.0624, 0.0374 ], [ 1.056, 599.8, 0.0264, 0.0323 ], [ - 0.065, 501.1, 0.049, 0.0382 ] ],
	[ [ 0.821, 568.8, 0.0213, 0.0247 ], [ 0.286, 530.9, 0.0613, 0.0322 ] ],
	[ [ 1.217, 437, 0.0845, 0.0278 ], [ 0.681, 459, 0.0385, 0.0725 ] ],
];
const OBSERVER = Array.from( { length: 95 }, ( _, i ) => {

	const wavelength = 360 + i * 5;
	const xyz = LOBES.map( ( channel ) => channel.reduce( ( sum, [ height, centre, below, above ] ) => {

		const d = ( wavelength - centre ) * ( wavelength < centre ? below : above );
		return sum + height * Math.exp( - 0.5 * d * d );

	}, 0 ) );
	return { wavelength, xyz };

} );

// Planck's spectral radiance (W sr^-1 m^-3) at a wavelength (nm)
function planck( nm: number, kelvin: number ): number {

	const w = nm * 1e-9, h = 6.62607015e-34, c = 299792458, k = 1.380649e-23;
	return 2 * h * c * c / ( w ** 5 * Math.expm1( h * c / ( w * k * kelvin ) ) );

}

// linear sRGB of the blackbody at `kelvin`, integrated over the visible against the observer
function blackbodyRGB( kelvin: number ): [ number, number, number ] {

	let x = 0, y = 0, z = 0;
	for ( const s of OBSERVER ) {

		const r = planck( s.wavelength, kelvin ) * 5e-9;
		x += s.xyz[ 0 ] * r; y += s.xyz[ 1 ] * r; z += s.xyz[ 2 ] * r;

	}
	return [
		Math.max( 0, 3.2406 * x - 1.5372 * y - 0.4986 * z ),
		Math.max( 0, - 0.9689 * x + 1.8758 * y + 0.0415 * z ),
		Math.max( 0, 0.0557 * x - 0.204 * y + 1.057 * z ),
	];

}

/** Entries of the blackbody table. */
export const BLACKBODY_SIZE = 256;
/** The blackbody's temperature at no heat (K). */
const COLD = 800;

/** The flame's thermal radiance by temperature share t (0 to 1, the asset's second channel): rgba
 * per entry, the rgb the blackbody's colour at 800 K + t ( temperature - 800 K ) times its radiance
 * relative to 1800 K's (fire-pro's normalisation: its colour's peak at 1800 K is 1), a 1. */
export function blackbodyTable( look: FireLook ): Float32Array {

	const reference = Math.max( ...blackbodyRGB( 1800 ) );
	const table = new Float32Array( BLACKBODY_SIZE * 4 );
	for ( let i = 0; i < BLACKBODY_SIZE; i ++ ) {

		const rgb = blackbodyRGB( COLD + i / ( BLACKBODY_SIZE - 1 ) * ( look.temperature - COLD ) );
		table.set( [ rgb[ 0 ] / reference, rgb[ 1 ] / reference, rgb[ 2 ] / reference, 1 ], i * 4 );

	}
	return table;

}

/** A voxel's emission (rgb into `out`, the volume's radiance per metre) from its glow, temperature
 * share and smoke density, as the playback's march computes it (fire/Campfires.ts). */
export function emission( glow: number, t: number, smoke: number, look: FireLook, table: Float32Array, out: number[] ): number[] {

	const f = Math.min( Math.max( t, 0 ), 1 ) * ( BLACKBODY_SIZE - 1 );
	const i = Math.min( Math.floor( f ), BLACKBODY_SIZE - 2 ), w = f - i;
	for ( let c = 0; c < 3; c ++ ) {

		const thermal = table[ i * 4 + c ] * ( 1 - w ) + table[ i * 4 + 4 + c ] * w;
		const source = glow * look.opacity + ( 1 - look.smokeAlbedo[ c ] ) * smoke * look.smokeDensity * look.sootGlow;
		out[ c ] = thermal * source * look.brightness;

	}
	return out;

}
