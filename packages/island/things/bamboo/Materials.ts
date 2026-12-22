import * as THREE from 'three/webgpu';
import { attribute, float, fract, fwidth, mix, mx_noise_float, positionGeometry, smoothstep, vec3 } from 'three/tsl';
import { SurfaceLightingModel, CANOPY_SHADE, receiveScreenAO, receiveScreenShadow, screenThickness, type Shared, CROWN_DRAG, branchBend, mainBend, useSpecular, useVegetationMotion, placeVertex, type PlantDraw, type PlantInstances, IDENTITY_COLOUR, LeafPainter, leafMaterial as treeLeaves, plantTint, type LeafAtlas, type PlantTint, rootHash, writeMeter, tuneUniform } from '../../../render/index.ts';
import { mulberry32 } from '../../../render/data.ts';
import { CULM, LEAF_MEAN, MOTTLE } from './Colours.ts';
import { GROVES } from './Groves.ts';

// The bamboo's surfaces (Draw.ts): its culms and its leaves.
//
// Culms: smooth with a soft sheen, a warm olive green (Colours.ts CULM): fresh the first year,
// then, as a whole, yellower and duller at the same lightness (the culm's age, from its `look` x,
// softened by a slow noise along the culm); on the old culms a dull light brown mottle in soft
// patches of a few centimetres to a few tens (MOTTLE), its cover growing with the age and thinning
// up the culm; a thin pale yellowish ring at each node with a darker band above it (NODE_RING), a
// paler band of wax just under it, a fine streaking along the grain; each culm a little lighter or
// darker than the next (`CULM_TINT`, by a hash of its foot). They are the plants' own colour, a
// little darker than the leaves: olive stems against the light, lit where the sun finds them,
// never the palest thing in a grove. Their specular is close to a leaf's (`CULM_F0`), a smooth
// cuticle.
// The node's ring is narrower than a pixel at a distance: where `fwidth` of the internode's phase
// says so, it fades to its mean over the internode, so a far culm shows no bands.
// The sky reaches a culm's lower part only through its grove's canopy, so a grove is dark inside
// and its culms light where the sun finds them: the ambient volume's irradiance
// (lighting/AmbientSample.ts) sees the grove and darkens it, read at the culm's own normal, so a
// face toward the grove's open side takes more than one toward its inside; without the volume the
// `culm` attribute's third (Draw.ts) darkens it on the environment's irradiance.
// No maps: the colour is a function of the rest position, so it holds still on a swaying culm.
//
// Leaves: narrow, lance-shaped, about a hand long and a finger wide, on a short stalk, widest a
// little over a third along and drawn out to a long fine point, curving a little, darker at the stalk
// and lighter toward the tip; two to four at a twig's end in an open fan pointing on with it (the
// painters' 个, not a star), the twigs off a branchlet that zigzags a little at its nodes (a 2x2 atlas
// of sprays on the trees' painter, vegetation/TreeSurfaces.ts). The atlas is a clear green with small
// changes of lightness between its leaves, a few old yellow ones and a quarter of them with a
// browned, dried tip (LEAF_DRY); a card's back face, the leaves' undersides, a duller, bluer green
// (LEAF_BACK). Each plant lays its own colour over it from a band (LEAF_BAND: a clear saturated green
// to a pale yellow green), at its place on the band carried in its instance's `look` w (Draw.ts, from
// the culm's seed), so crown differs from crown in hue and lightness while their mean stays the
// crowns'.
// The leaves the wind takes off the crowns (world/FallingLeaves.ts) are one such leaf on a card
// of its own (`singleLeaf`), tinted per leaf in the plants' colours along the band (`LEAF_TINTS`).

/** The wax under the nodes (linear albedo): about 1.3 times the culms' lightness (Colours.ts CULM). */
const WAX = [ 0.1, 0.115, 0.06 ] as const;
/** The ring at each node: its width (of the internode), its colour over the internode's (a pale
 * yellowish band, its luminance about 1.37 times), and the darker band of the same width above it. */
const NODE_RING = { width: 0.025, light: [ 1.45, 1.38, 1.12 ], dark: 0.85 } as const;
/** The leaves' own colours in the atlas (sRGB) and their shares: a clear green about the band's
 * middle (LEAF_BAND), a little darker and lighter ones, and a few old yellow leaves; each leaf a
 * little lighter or darker again (`leafAtlas`). A crown's colour is its plant's,
 * from the band; the atlas keeps only small changes of lightness between its leaves. */
const LEAF_COLOURS = [ [ 74, 105, 53 ], [ 67, 98, 49 ], [ 81, 112, 57 ], [ 150, 132, 76 ] ] as const;
const LEAF_SHARE = [ 0.45, 0.27, 0.25, 0.03 ] as const;
/** The leaves' dry tips: the `share` of the leaves whose tip has browned and dried, painted over the
 * leaf from `from` of its length, rising to `strength` at `full` and held to the tip, in a straw
 * brown between `colours` (sRGB, tidewater's palm leaflets' dry tips) by a draw per leaf. `area` is
 * the share of a leaf's area that covers, weighted by its rise (the outline's,
 * `leafHalf`, past `from`). */
const LEAF_DRY = { share: 0.25, from: 0.8, full: 0.86, strength: 0.85, colours: [ [ 140, 122, 74 ], [ 110, 91, 57 ] ], area: 0.046 } as const;
/** The leaves' undersides over their upper faces (linear factors): duller and a little bluer, the
 * glaucous underside of a Phyllostachys leaf, about as light as the upper face. A card's front faces
 * out from the culm and up (Draw.ts), as a leaf's upper face does. */
const LEAF_BACK = [ 0.84, 0.9, 1 ] as const;

const LIGHT = [ 0.103, 0.148, 0.035 ] as const;

/** The band each plant's leaves take their colour from (linear albedo): a clear saturated green at
 * its dark end and a pale yellow green at its light end (a linear luminance of 0.13), hue and
 * lightness moving together along it, the plants spread evenly over it (`leafBandAt`). The dark end
 * is what makes the plants' mean the crowns' (`LEAF_MEAN`), the light end mirrored about that
 * mean: its luminance comes out about 0.105. No darker: a dull grey green of 0.03 (below charcoal's
 * 0.04, where a leaf's is about 0.05 to 0.1), under the crown's own shade of its inner leaves
 * (Draw.ts), stood near black in full sun. */
const LEAF_BAND = {
	light: LIGHT,
	// the mean over the plants is ( dark + light ) / 2
	dark: LEAF_MEAN.map( ( m, c ) => 2 * m - LIGHT[ c ] ) as [ number, number, number ],
} as const;

/** A plant's place on the leaf band (0 the dark end, 1 the light end) from its seed
 * (Place.ts CulmSite `seed`), by a hash of its own. */
export function leafBandAt( seed: number ): number {

	return leafBandOf( mulberry32( seed ^ 0x1eafba4d )() );

}

/** The place on the leaf band at `u`, a uniform draw (0..1). */
function leafBandOf( u: number ): number {

	return u;

}

/** The leaf band's colour at `t` (linear). */
function leafBandColour( t: number ): [ number, number, number ] {

	const { dark, light } = LEAF_BAND;
	return [ 0, 1, 2 ].map( ( c ) => dark[ c ] + ( light[ c ] - dark[ c ] ) * t ) as [ number, number, number ];

}

/** The atlas's mean colour (linear), its leaves' colours by their shares, with the dry tips' brown
 * over their share of the leaves' area. */
const DRY_COVER = LEAF_DRY.share * LEAF_DRY.area * LEAF_DRY.strength;
const LEAF_ATLAS_MEAN = [ 0, 1, 2 ].map( ( c ) => {

	const leaves = LEAF_COLOURS.reduce( ( sum, rgb, k ) => sum + srgbToLinear( rgb[ c ] ) * LEAF_SHARE[ k ], 0 );
	const dry = LEAF_DRY.colours.reduce( ( sum, rgb ) => sum + srgbToLinear( rgb[ c ] ), 0 ) / LEAF_DRY.colours.length;
	return leaves * ( 1 - DRY_COVER ) + dry * DRY_COVER;

} ) as [ number, number, number ];

/** Each plant's factor over the atlas at the band's two ends and its middle (linear), the plant's
 * colour over the atlas's mean, which the leaves' material lays over the atlas (BAMBOO_TINT). */
const LEAF_BAND_FACTORS = [ 0, 0.5, 1 ].map( ( t ) => leafBandColour( t ).map( ( v, c ) => v / LEAF_ATLAS_MEAN[ c ] ) as [ number, number, number ] );

/** The atlas's ground under its leaves (sRGB): their mean colour, so its mips keep the leaves'
 * colour at their edges (vegetation/TreeSurfaces.ts LeafPainter). A card's back face takes LEAF_BACK
 * over the atlas's colour (`leafMaterial`). */
const LEAF_UNDER = `rgb(${ LEAF_ATLAS_MEAN.map( ( v ) => Math.round( 255 * linearToSrgb( v ) ) ).join( ',' ) })`;

/** An 8-bit sRGB value in linear. */
function srgbToLinear( v: number ): number {

	const c = v / 255;
	return c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;

}

function linearToSrgb( v: number ): number {

	return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** ( 1 / 2.4 ) - 0.055;

}

/** The culms' specular reflectance (vegetation/Material.ts useSpecular). */
const CULM_F0 = 0.016;

/** The culms' occlusion on the ambient volume's path: a soft grounding alone, the culm `foot`
 * darker at its foot and back to its light by `footHeight` m up (the ground at the foot has no term
 * of its own). The grove's darkness is the volume's: a culm in a grove's shade takes more light
 * than the floor at its foot, which looks up into the canopy while the culm's sides look out level
 * through the grove. A share of the canopy's height term kept on the volume (the `culm`
 * attribute's third) darkened them twice: without it the culms in a grove's shade came out about a
 * quarter lighter, those at its edge as light as the open shade's ground beside them. */
const CULM_SHADE = { foot: 0.05, footHeight: 1 } as const;

/** Each culm's own colour over its leaves (TreeSurfaces.ts plantTint, at its place on the leaf
 * band): the band's keys as overlay keys over the atlas (an overlay on an albedo below a half
 * multiplies it by twice the key, so a key is half the plant's factor over the atlas's mean), none
 * of the atlas's colour kept, so the band's ends take the atlas's lightness to about 0.85 and 1.05
 * times. */
const BAMBOO_TINT: PlantTint = { keys: LEAF_BAND_FACTORS.map( ( f ) => f.map( ( v ) => v / 2 ) as [ number, number, number ] ), keep: 0, matrix: IDENTITY_COLOUR };
/** Each culm's own lightness on its wood: 0.85 to 1.15 times by a hash of its foot (overlay keys
 * about 0.5), apart from its leaves' tint. */
const CULM_TINT: PlantTint = { keys: [ [ 0.425, 0.425, 0.425 ], [ 0.5, 0.5, 0.5 ], [ 0.575, 0.575, 0.575 ] ], keep: 0, matrix: IDENTITY_COLOUR };

/** The mottle's noise: two octaves of MaterialX's Perlin noise, their sum's standard deviation
 * (measured over 400 000 points), which sets the threshold for a cover. */
const MOTTLE_SD = 0.29;

/** The bamboo's wind: the culms' sway rate (swings a metre of the plants' travel, Deform.ts
 * mainBend: 0.9 Hz on a fair day), the drag's exponent of the wind, its leaved crown's
 * (2 + Deform.ts CROWN_DRAG.v), and the narrow leaves' flutter (Hz). */
export const BAMBOO_WIND = { rate: 0.095, drag: 2 + CROWN_DRAG.v, flutter: 2.6 } as const;

/** The culms and branches of a plant draw (PlantInstances.ts): their colour by the culm's age
 * (its instance's `look` x) and place in the internode (the `culm` attribute), bending from the
 * culm's foot by `leafSway` x, the prototype's eta^2, eta (its share of the culm's height) in w,
 * under the culm's wind load (its instance's); a branch then bends on its own about its start
 * (Deform.ts branchBend, `branchFrom`, `branchTo`, placed with the culm). */
function culmMaterial( shared: Shared, plants: PlantInstances ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.5, metalness: 0 } );
	const v = plants.vertex(), place = placeVertex( v );
	// (the far level's segments run over several internodes: the phase is its fraction, its change
	// across a pixel the whole's)
	const internodes = attribute<'float'>( 'culm', 'float' );
	const phase = fract( internodes );
	const age = v.lookVarying.x, grove = v.lookVarying.y;
	const eta = attribute<'vec4'>( 'leafSway', 'vec4' ).w;
	// the node's ring: the phase's change across a pixel, taken first (a derivative, in uniform
	// control flow)
	// (floored: on the branches the phase is constant, and smoothstep's edges must differ)
	const across = fwidth( internodes ).max( 1e-4 ).toVar();
	// the culm's age turns it as a whole, a slow noise (a wavelength of metres along it) only
	// softening where the turn has reached: on the prototype's rest position (so it holds still on a
	// swaying culm) moved by the culm's foot (so no two culms of a prototype share it). A noise of an
	// internode's scale would band a culm of middle age in sections.
	const grain = positionGeometry.add( v.footVarying );
	const drift = mx_noise_float( grain.mul( vec3( 2, 0.4, 2 ) ) ).mul( 0.12 );
	const aged = smoothstep( 0.25, 0.75, age.add( drift ) );
	// the brown mottle: soft patches over the noise's threshold for the cover the culm's age and
	// height give (the normal quantile, Schmeiser's approximation, times the noise's deviation)
	const mottleNoise = mx_noise_float( grain.mul( vec3( 4, 2, 4 ) ) ).add( mx_noise_float( grain.mul( vec3( 9.6, 4.8, 9.6 ) ).add( vec3( 31.7, 11.3, 5.1 ) ) ).mul( 0.5 ) );
	const cover = age.mul( MOTTLE.cover ).mul( mix( float( 1 ), float( MOTTLE.top ), smoothstep( 0.15, 0.85, eta ) ) ).clamp( 1e-4, 0.5 );
	const threshold = float( 1 ).sub( cover ).pow( 0.14 ).sub( cover.pow( 0.14 ) ).mul( 4.91 * MOTTLE_SD );
	const mottle = smoothstep( threshold.sub( 0.05 ), threshold.add( 0.05 ), mottleNoise );
	const streak = mx_noise_float( grain.mul( vec3( 160, 1.2, 160 ) ) ).mul( 0.12 ).add( 1 );
	// the ring of wax just under the node above
	const wax = smoothstep( 0.9, 0.96, phase ).mul( float( 1 ).sub( smoothstep( 0.985, 1, phase ) ) ).mul( 0.5 );
	// the node's pale ring at the internode's foot and the darker band over it, faded to their mean
	// where the ring is under two pixels wide and gone to it at one
	const R = NODE_RING.width;
	const ring = float( 1 ).sub( smoothstep( across.negate().add( R ), across.add( R ), phase ) );
	const band = smoothstep( across.negate().add( R ), across.add( R ), phase ).mul( float( 1 ).sub( smoothstep( across.negate().add( 2 * R ), across.add( 2 * R ), phase ) ) );
	const light = vec3( ...NODE_RING.light );
	const rings = mix( vec3( 1 ), light, ring ).mul( mix( float( 1 ), float( NODE_RING.dark ), band ) );
	const ringsMean = vec3( ...NODE_RING.light.map( ( l ) => 1 + ( l - 1 ) * R + ( NODE_RING.dark - 1 ) * R ) );
	const node = mix( rings, ringsMean, smoothstep( 0.5 * R, R, across ) );
	const wood = mix( mix( vec3( ...CULM.green ), vec3( ...CULM.old ), aged ), vec3( ...CULM.mottle ), mottle ).mul( streak );
	// (the foot's hash on z, x: apart from the wind's phase, Deform.ts, which hashes x, z)
	material.colorNode = plantTint( mix( wood, vec3( ...WAX ), wax ).mul( node ), rootHash( v.footVarying.zx ), float( 1 ), CULM_TINT );
	material.roughnessNode = mix( mix( float( 0.62 ), float( 0.55 ), aged ), float( 0.75 ), wax );
	useSpecular( material, float( CULM_F0 ) );
	material.name = 'bamboo culms';
	receiveScreenAO( material );
	// the whole scene's screen-space shade on the key (post/MeadowShadows.ts); as a caster in it, a
	// grown culm's foot diameter deep, so the march does not take a culm for a wall far behind it
	receiveScreenShadow( material );
	screenThickness( material, GROVES.height / GROVES.slender );
	// the ambient volume at degree 2, as the island's other receivers (lighting/AmbientSample.ts)
	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new SurfaceLightingModel( { bands: 2, kind: 'culms' } );
	writeMeter( material );
	let bend: THREE.Node<'vec2'> | undefined;
	const rest = useVegetationMotion( material, shared.wind, {
		rest: place.position,
		displacement: ( wind ) => {

			const bent = mainBend( wind, place.position, place.root, place.sway.x, place.sway.w, place.load, BAMBOO_WIND );
			if ( wind === shared.wind ) bend = bent.sway;
			return bent.position.add( branchBend( wind, place.position, place.root, place.limb( 'branchFrom' ), place.limb( 'branchTo' ), bent.field ) );

		},
		sway: () => bend,
		beforePosition: place.before,
	} );
	// the sky's light past the grove's canopy (`groveSky`'s form by the culm's grove density and
	// the point's share of its height), where the ambient volume does not carry it
	// (AmbientSample.ts CANOPY_SHADE; 1 keeps the occlusion's path for the screen-space one); on the
	// volume's path the foot's grounding alone; the sun keeps its own shadows
	const sky = float( 1 ).sub( grove.mul( GROVES.shade ).mul( float( 1 ).sub( smoothstep( 0.3, 0.9, eta ) ) ) );
	const foot = smoothstep( 0, CULM_SHADE.footHeight, rest.y.sub( v.footVarying.y ) ).mul( CULM_SHADE.foot ).add( 1 - CULM_SHADE.foot );
	material.aoNode = CANOPY_SHADE ? sky : foot;
	return material;

}

// ----------------------------------------------------------------------------------------- leaves

// the twigs: purple-brown
const TWIG = 'rgb(74,60,56)';
// how far a leaf's facet tilt turns across its width (of the id map's 255)
const CURVE = 30;

/** A bamboo leaf's outline, its stalk at the origin and its tip near ( length, 0 ): a short stalk,
 * the blade rounding out from it to its widest a little over a third along, then drawn out to a
 * long fine point, curving `bend` (of its length) to one side toward the tip. */
function leafPath( length: number, width: number, bend: number ): Path2D {

	const steps = 40;
	const at = ( t: number, sign: number ): [ number, number ] => [ t * length, sign * leafHalf( t ) * width / 2 + bend * t * t ];
	const path = new Path2D();
	path.moveTo( 0, 0 );
	for ( let i = 0; i <= steps; i ++ ) path.lineTo( ...at( i / steps, - 1 ) );
	path.lineTo( length, bend );
	for ( let i = steps; i >= 0; i -- ) path.lineTo( ...at( i / steps, 1 ) );
	path.closePath();
	return path;

}

/** A leaf's half width at share t of its length, as a share of its widest: a short stalk, then sin
 * of a stretched share, so its widest is near 0.37 of the length. */
function leafHalf( t: number ): number {

	const stalk = 0.05;
	const u = t <= stalk ? 0 : ( ( t - stalk ) / ( 1 - stalk ) ) ** 0.7;
	return Math.max( 0.06, Math.sin( Math.PI * u ) ** 1.2 );

}

/** The four sprays, drawn once (a fixed seed): colour, silhouette and per-leaf ids. A tile's
 * foot is where its card meets the branch, its spray reaching up the tile (Draw.ts spray). */
export function leafAtlas( size = 512 ): LeafAtlas {

	const rng = mulberry32( 0xb3b0 );
	// the dry tips draw from a stream of their own, so the sprays' layout does not change with them
	const dryRng = mulberry32( 0xd21e );
	const paint = new LeafPainter( size, rng, CURVE, LEAF_UNDER );
	const tile = size / 2;

	const pick = () => {

		let k = rng(), i = 0;
		while ( i < LEAF_SHARE.length - 1 && k >= LEAF_SHARE[ i ] ) k -= LEAF_SHARE[ i ++ ];
		return LEAF_COLOURS[ i ];

	};

	const leaf = ( x: number, y: number, angle: number, length: number ) => {

		const base = pick();
		const tone = 0.88 + 0.24 * rng();
		const [ r, g, b ] = base.map( ( v ) => Math.round( Math.min( 255, v * tone ) ) );
		const width = length * ( 0.13 + 0.04 * rng() );
		const bend = ( rng() - 0.5 ) * length * 0.25;
		const path = leafPath( length, width, bend );
		const dry = dryRng() < LEAF_DRY.share, brown = dryRng();
		paint.leaf( path, x, y, angle, width, [ r, g, b ], ( gc ) => {

			// darker at its stalk, lighter toward its tip; the half away from the light a little
			// darker; the midrib, lighter
			gc.save();
			gc.clip( path );
			const along = gc.createLinearGradient( 0, 0, length, 0 );
			along.addColorStop( 0, 'rgba(20,24,10,0.3)' );
			along.addColorStop( 0.35, 'rgba(20,24,10,0)' );
			along.addColorStop( 1, 'rgba(220,230,140,0.18)' );
			gc.fillStyle = along;
			gc.fillRect( 0, - width - Math.abs( bend ), length * 1.1, 2 * ( width + Math.abs( bend ) ) );
			gc.fillStyle = 'rgba(0,0,0,0.1)';
			gc.fillRect( 0, 0, length * 1.1, width + Math.abs( bend ) );
			gc.restore();
			gc.strokeStyle = `rgba(${ Math.min( 255, r + 30 ) },${ Math.min( 255, g + 30 ) },${ Math.min( 255, b + 18 ) },0.45)`;
			gc.lineWidth = Math.max( 0.5, width * 0.09 );
			gc.beginPath();
			gc.moveTo( 0, 0 );
			for ( let k = 1; k <= 8; k ++ ) gc.lineTo( length * 0.92 * k / 8, bend * ( 0.92 * k / 8 ) ** 2 );
			gc.stroke();
			if ( ! dry ) return;
			// a browned, dried tip over blade and midrib alike, rising from LEAF_DRY.from of its length
			const [ c0, c1 ] = LEAF_DRY.colours;
			const straw = c0.map( ( v, k ) => Math.round( v + ( c1[ k ] - v ) * brown ) ).join( ',' );
			const tip = gc.createLinearGradient( 0, 0, length, 0 );
			tip.addColorStop( LEAF_DRY.from, `rgba(${ straw },0)` );
			tip.addColorStop( LEAF_DRY.full, `rgba(${ straw },${ LEAF_DRY.strength })` );
			tip.addColorStop( 1, `rgba(${ straw },${ LEAF_DRY.strength })` );
			gc.save();
			gc.clip( path );
			gc.fillStyle = tip;
			gc.fillRect( 0, - width - Math.abs( bend ), length * 1.1, 2 * ( width + Math.abs( bend ) ) );
			gc.restore();

		} );

	};

	// a twig: a short stroke, its leaves off its last part alternately and from its end, all
	// pointing on with it in an open fan (the painters' 个), unequal in length
	const twig = ( x0: number, y0: number, angle: number, length: number, fan: number ) => {

		const x1 = x0 + Math.cos( angle ) * length, y1 = y0 + Math.sin( angle ) * length;
		paint.twig( x0, y0, x1, y1, tile * 0.006, TWIG );
		for ( let k = 0; k < fan; k ++ ) {

			// the first ones off the twig's side, the last from its end, between its neighbours
			const at = k === fan - 1 ? 1 : 0.55 + 0.4 * k / fan;
			const side = k === fan - 1 ? 0 : k % 2 === 0 ? 1 : - 1;
			const px = x0 + ( x1 - x0 ) * at, py = y0 + ( y1 - y0 ) * at;
			leaf( px, py, angle + side * ( 0.45 + 0.35 * rng() ) + ( rng() - 0.5 ) * 0.2, tile * ( 0.24 + 0.12 * rng() ) * ( k === fan - 1 ? 1.1 : 1 ) );

		}

	};

	for ( let t = 0; t < 4; t ++ ) paint.tile( t, ( ox, oy ) => {

		// a branchlet up the tile from its foot, twigs off it alternately, a fan at its end
		const bx = ox + tile * ( 0.45 + 0.1 * rng() ), by = oy + tile * 0.99;
		const lean = - Math.PI / 2 + ( rng() - 0.5 ) * 0.3;
		const length = tile * 0.6;
		const steps = 12, bend = ( rng() - 0.5 ) * 0.5;
		let x = bx, y = by, a = lean;
		const points: [ number, number, number ][] = [];
		for ( let i = 0; i < steps; i ++ ) {

			// a little zigzag, turning at every other step, as a branchlet does at its nodes
			const zig = i % 2 === 0 ? ( i % 4 === 0 ? 0.06 : - 0.06 ) : 0;
			const nx = x + Math.cos( a + zig ) * length / steps, ny = y + Math.sin( a + zig ) * length / steps;
			paint.twig( x, y, nx, ny, tile * 0.009 * ( 1 - 0.4 * i / steps ), TWIG );
			points.push( [ nx, ny, a ] );
			x = nx; y = ny; a += bend / steps;

		}
		const twigs = 5 + Math.floor( rng() * 3 );
		for ( let k = 0; k < twigs; k ++ ) {

			const [ px, py, pa ] = points[ Math.floor( ( 0.12 + 0.8 * k / twigs ) * ( steps - 1 ) ) ];
			const side = k % 2 === 0 ? 1 : - 1;
			twig( px, py, pa + side * ( 0.55 + 0.35 * rng() ), tile * ( 0.07 + 0.06 * rng() ), 2 + Math.floor( rng() * 3 ) );

		}
		twig( x, y, a, tile * 0.06, 3 + Math.floor( rng() * 2 ) );

	} );

	return paint.finish( 'bamboo leaves' );

}

/** A single leaf's tints (world/FallingLeaves.ts) as linear factors over the clear green it is
 * drawn in, and their shares: the plants' colours at the middles of ten equal shares of their places
 * on the band, and the atlas's old yellow leaves at their share, at the plants' mean factor, so a
 * leaf off the crowns takes their mix of colours. */
const FALLING_TINTS = 10, YELLOW = LEAF_COLOURS.length - 1;
const clearGreen = ( v: number, k: number ) => v / srgbToLinear( LEAF_COLOURS[ 0 ][ k ] );
const LEAF_TINTS: readonly { tint: readonly [ number, number, number ]; share: number }[] = [
	...Array.from( { length: FALLING_TINTS }, ( _, i ) => ( {
		tint: leafBandColour( leafBandOf( ( i + 0.5 ) / FALLING_TINTS ) ).map( clearGreen ) as [ number, number, number ],
		share: ( 1 - LEAF_SHARE[ YELLOW ] ) / FALLING_TINTS,
	} ) ),
	{
		tint: LEAF_COLOURS[ YELLOW ].map( ( v, k ) => clearGreen( srgbToLinear( v ) * LEAF_MEAN[ k ] / LEAF_ATLAS_MEAN[ k ], k ) ) as [ number, number, number ],
		share: LEAF_SHARE[ YELLOW ],
	},
];

/** One bamboo leaf across a square texture in the clear green (the first of LEAF_COLOURS), its
 * stalk at the left edge's middle and its tip near the right edge, with the crowns' midrib and
 * shading: the falling leaves' card (world/FallingLeaves.ts), which tints it per leaf
 * (LEAF_TINTS). */
function singleLeaf( size = 128 ): LeafAtlas {

	const paint = new LeafPainter( size, mulberry32( 0x1eaf ), CURVE, LEAF_UNDER );
	const length = size * 0.9, width = length * 0.15, bend = length * 0.05;
	const path = leafPath( length, width, bend );
	const [ r, g, b ] = LEAF_COLOURS[ 0 ];
	paint.leaf( path, size * 0.05, size / 2 - bend / 2, 0, width, [ r, g, b ], ( gc ) => {

		gc.save();
		gc.clip( path );
		gc.fillStyle = 'rgba(0,0,0,0.1)';
		gc.fillRect( 0, 0, length * 1.1, width + bend );
		gc.restore();
		gc.strokeStyle = `rgba(${ r + 30 },${ g + 30 },${ b + 18 },0.45)`;
		gc.lineWidth = Math.max( 0.5, width * 0.09 );
		gc.beginPath();
		gc.moveTo( 0, 0 );
		for ( let k = 1; k <= 8; k ++ ) gc.lineTo( length * 0.92 * k / 8, bend * ( 0.92 * k / 8 ) ** 2 );
		gc.stroke();

	} );
	return paint.finish( 'falling bamboo leaf' );

}

/** How much light a bamboo leaf lets through (vegetation/Material.ts): the crowns' and a fallen
 * leaf's. Tunable on debug pages (debug/Tune.ts: `lighting.vegetation.bambooTranslucency`). */
const LEAF_TRANSLUCENCY = tuneUniform( 'lighting.vegetation.bambooTranslucency', 0.5, { min: 0.2, max: 1 } );

/** The leaves' material: the trees' leaf material on the atlas over a plant draw's prototype
 * (PlantInstances.ts), swaying with each culm (from its foot), fluttering, toned by the plant's
 * `look` z (1 for every culm), coloured by its place on the leaf band (`look` w,
 * `BAMBOO_TINT`), its cards' back faces the leaves' undersides (`LEAF_BACK`); half translucent
 * (`LEAF_TRANSLUCENCY`: the strength of the light through them, VegetationLighting; a leaf's diffuse
 * does not wrap), firmer leaves than the meadow's blades. */
function leafMaterial( shared: Shared, atlas: LeafAtlas, plants: PlantInstances ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex();
	const material = treeLeaves( shared, atlas, v.foot, {
		name: 'bamboo leaves', roughness: 0.75, wind: BAMBOO_WIND, branches: true, tint: BAMBOO_TINT, tone: 0.22, translucency: LEAF_TRANSLUCENCY, back: LEAF_BACK,
		place: placeVertex( v ), shade: v.lookVarying.z, tintAt: v.lookVarying.w,
	} );
	// the screen-space ambient occlusion (post/GTAO.ts) and shade on the key (post/MeadowShadows.ts)
	receiveScreenAO( material );
	receiveScreenShadow( material );
	// what the leaves over a shaded leaf pass on of the key (vegetation/LeafLight.ts)
	material.userData.keyThrough = true;
	return material;

}

/** The bamboo's parts (Draw.ts): its culms' draws and its leaves'. */
export const BAMBOO_PARTS = [ 'bamboo culms', 'bamboo leaves' ];

/** Each plant draw's material (PlantInstances.ts `material`): the culms' whole draws one, their
 * fading draws one with the level stipple, the leaves one with it (all their draws fade). */
export function bambooMaterials( surfaces: { shared: Shared; atlas: LeafAtlas } ): ( draw: PlantDraw, plants: PlantInstances ) => THREE.Material {

	let whole: THREE.Material | null = null, fading: THREE.Material | null = null, leaves: THREE.Material | null = null;
	const stippled = ( material: THREE.MeshStandardNodeMaterial, plants: PlantInstances ) => {

		plants.useStipple( material );
		return material;

	};
	return ( draw, plants ) => {

		if ( draw.part === 1 ) return leaves ??= stippled( leafMaterial( surfaces.shared, surfaces.atlas, plants ), plants );
		if ( draw.fade === 0 ) return whole ??= culmMaterial( surfaces.shared, plants );
		return fading ??= stippled( culmMaterial( surfaces.shared, plants ), plants );

	};

}

/** A leaf off the crowns, for those the wind takes (world/FallingLeaves.ts): its atlas, painted when
 * asked for, the crowns' tints with their shares, the yellow one last, and its translucency. */
export const looseLeaf = { atlas: singleLeaf, tints: LEAF_TINTS, translucency: LEAF_TRANSLUCENCY };
