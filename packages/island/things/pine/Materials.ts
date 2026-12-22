import { float, smoothstep, vec2, vec4 } from 'three/tsl';
import { CROWN_DRAG, LeafPainter, pnoise, smooth, type BarkBake, type LeafAtlas } from '../../../render/index.ts';
import { mulberry32 } from '../../../render/data.ts';
import { linearRgb } from '../../world/PlantNodes.ts';
import { ATLAS, canopyTint, cardColour, toSrgb, type CanopyLook, type Palette } from '../CanopyMaterials.ts';

// The pine's surfaces: its needles and its bark, in the materials the leaved plants share.
//
// The needles: bottle-brush sprays (`pineAtlas`, on the leaves' painter): a shoot with side shoots,
// needles along every shoot angled forward and a fan at each shoot's tip; each card a
// dark pine green from its darker to its lighter value, the most exposed sometimes the paler green
// of a new shoot (SHOOTS); each tree's colour on a tint of three greens (`PINE_LOOK`).
// The bark (`PINE_BARK`): reddish grey brown in plates between dark fissures.

// the needles' greens (linear): a grown needle's, and a new shoot's
const NEEDLES: Palette = [ [ 0x2a3f22, 0x3b5230 ], [ 0x55702f, 0x6f8838 ] ].map( ( pair ) => pair.map( linearRgb ) );
// each tree's green: darker, the cards' own, lighter
const TREES: Palette = [ [ 0x253a1f, 0x34492a ], [ 0x2a3f22, 0x3b5230 ], [ 0x30472a, 0x435a33 ] ].map( ( pair ) => pair.map( linearRgb ) );

/** A needle spray's tile (each a card): a shoot up its middle from the tile's foot, side shoots
 * off it, and needles along every shoot. Lengths are shares of the tile's side: the shoot's, the
 * side shoots' (shortest, longest) and a needle's (about 12 cm on a card of about 1.2 m); a
 * needle's width (px at 1024), the needles' spacing along a shoot, their angle forward of it (at
 * the shoot's foot and at its tip, radians), and the needles fanned at a shoot's tip. */
const SPRAY = {
	seed: 0x9e37, shoot: 0.86, sides: [ 0.22, 0.42 ] as const, side: { from: 0.12, step: 0.11, angle: 0.75 },
	needle: { length: 0.1, width: 3 }, spacing: 0.011, angle: [ 0.85, 0.35 ] as const, tip: 9,
};

/** A needle: long, straight and nearly as wide as it is at its foot to its sharp tip. */
function needlePath( length: number, width: number ): Path2D {

	const path = new Path2D();
	path.moveTo( 0, - width / 2 );
	path.lineTo( length * 0.82, - width * 0.4 );
	path.lineTo( length, 0 );
	path.lineTo( length * 0.82, width * 0.4 );
	path.lineTo( 0, width / 2 );
	path.closePath();
	return path;

}

/** The pine's atlas of needle sprays, drawn once (a fixed seed): colour (greys), silhouette and
 * ids, on the leaves' painter (render/vegetation/TreeSurfaces.ts LeafPainter) at the leaved plants'
 * atlas grey (CanopyMaterials.ts ATLAS, which the cards' colours divide by). */
export function pineAtlas( size = 1024 ): LeafAtlas {

	const rng = mulberry32( SPRAY.seed );
	const grey = toSrgb( ATLAS.grey * 0.94 );
	const paint = new LeafPainter( size, rng, 24, `rgb(${ grey },${ grey },${ grey })`, true );
	const twig = `rgb(${ toSrgb( ATLAS.grey * 0.55 ) },${ toSrgb( ATLAS.grey * 0.45 ) },${ toSrgb( ATLAS.grey * 0.35 ) })`;
	const scale = size / 1024;
	// needles along a shoot from ( x0, y0 ) to ( x1, y1 ) (px), both sides, then a fan at its tip
	const shoot = ( x0: number, y0: number, x1: number, y1: number, tile: number ) => {

		const dx = x1 - x0, dy = y1 - y0, len = Math.hypot( dx, dy ), dir = Math.atan2( dy, dx );
		const needle = SPRAY.needle.length * tile, width = SPRAY.needle.width * scale;
		paint.twig( x0, y0, x1, y1, Math.max( 1, 2.2 * scale * len / ( SPRAY.shoot * tile ) + 1 ), twig );
		const draw = ( t: number, side: number, angle: number, l: number ) => {

			const g = ATLAS.grey * ( 0.86 + 0.24 * rng() );
			const v = toSrgb( g * 0.95 );
			paint.leaf( needlePath( l, width ), x0 + dx * t, y0 + dy * t, dir + side * angle, width, [ v, v, v ] );

		};
		const step = SPRAY.spacing * tile / len;
		for ( let t = 0.04; t < 0.94; t += step * ( 0.7 + 0.6 * rng() ) ) for ( const side of [ - 1, 1 ] ) {

			const angle = SPRAY.angle[ 0 ] + ( SPRAY.angle[ 1 ] - SPRAY.angle[ 0 ] ) * t + ( rng() - 0.5 ) * 0.3;
			draw( t, side, angle, needle * ( 0.8 + 0.4 * rng() ) * ( 1 - 0.25 * t ) );

		}
		for ( let k = 0; k < SPRAY.tip; k ++ ) draw( 0.94 + 0.06 * rng(), 1, ( k / ( SPRAY.tip - 1 ) - 0.5 ) * 0.9, needle * ( 0.9 + 0.3 * rng() ) );

	};
	for ( let t = 0; t < 4; t ++ ) paint.tile( t, ( ox, oy, tile ) => {

		// the shoot from the tile's foot (the card's base, at the canvas's bottom: the texture's v 0)
		// up its middle, a little bent
		const x0 = ox + tile * ( 0.5 + ( rng() - 0.5 ) * 0.08 ), y0 = oy + tile * 0.97;
		const lean = ( rng() - 0.5 ) * 0.2;
		const x1 = x0 + Math.sin( lean ) * SPRAY.shoot * tile, y1 = y0 - Math.cos( lean ) * SPRAY.shoot * tile;
		// side shoots off it, alternately, longest low down
		let side = rng() < 0.5 ? - 1 : 1;
		for ( let f = SPRAY.side.from; f < 0.8; f += SPRAY.side.step * ( 0.8 + 0.4 * rng() ) ) {

			const sx = x0 + ( x1 - x0 ) * f, sy = y0 + ( y1 - y0 ) * f;
			const l = ( SPRAY.sides[ 1 ] - ( SPRAY.sides[ 1 ] - SPRAY.sides[ 0 ] ) * f ) * tile * ( 0.85 + 0.3 * rng() );
			const a = - Math.PI / 2 + lean + side * ( SPRAY.side.angle + ( rng() - 0.5 ) * 0.3 );
			shoot( sx, sy, sx + Math.cos( a ) * l, sy + Math.sin( a ) * l, tile );
			side = - side;

		}
		shoot( x0, y0, x1, y1, tile );

	} );
	return paint.finish( 'pine needles' );

}

/** The bark's bake (TreeSurfaces.ts BarkBake): one tile once round a limb and 1.5 m along it;
 * plates between dark fissures, longer along the wood than across, over a fine grain: R the height,
 * B the tone (the plates' tops paler), A the fissures' depth. */
export const PINE_BARK: BarkBake = {
	name: 'pine bark',
	tile: { around: 1, along: 1.5 },
	relief: { bark: 0.008, dead: 0.004 },
	bake: ( q ) => {

		const across = float( 1 ).sub( pnoise( q.mul( vec2( 7, 3 ) ), vec2( 7, 3 ) ).abs().mul( 1.8 ) ).clamp( 0, 1 );
		const along = float( 1 ).sub( pnoise( q.mul( vec2( 3, 5 ) ).add( 0.37 ), vec2( 3, 5 ) ).abs().mul( 1.4 ) ).clamp( 0, 1 );
		const plate = across.mul( along ).toVar();
		const fine = pnoise( q.mul( vec2( 32, 24 ) ), vec2( 32, 24 ) ).mul( 0.5 ).add( 0.5 ).clamp( 0, 1 );
		const height = plate.mul( 0.75 ).add( fine.mul( 0.25 ) ).toVar();
		return vec4( height, 0, smoothstep( 0.4, 0.8, plate ).mul( 0.4 ).add( 0.6 ), float( 1 ).sub( height ) );

	},
};

/** The pine's surfaces: its names, tint, wind and bark (CanopyMaterials.ts CanopyLook). */
export const PINE_LOOK: CanopyLook = {
	name: 'pine', tint: canopyTint( TREES, 1 ),
	wind: { rate: 0.045, drag: 2 + CROWN_DRAG.v, flutter: 2 },
	bark: { colours: { plate: linearRgb( 0x7b6250 ), fissure: linearRgb( 0x3b2c22 ), dead: linearRgb( 0x7b6250 ), hollow: linearRgb( 0x3b2c22 ), tone: 0.4, fissureAo: 0.75 }, along: PINE_BARK.tile.along },
	// the crown begins at the lowest whorl and draws in at its foot (Draw.ts PINE.branch `base`), so the trunk
	// under it sees the sky's band beneath the crown: with a broadleaf's 0.4 it stood near black
	// against the meadow at its foot, which the pine's crown does not shade
	trunkSky: 0.65,
};

// the share of the most exposed cards that are a new shoot's
const SHOOTS = 0.2;

/** A card's colour: a grown needle's green at its random `cr`, or a shoot's on some of the most
 * exposed (`card` its other random, `exposure` mat y). */
export function needleColour( cr: number, card: number, exposure: number ): number[] {

	return cardColour( cr, NEEDLES, card < SHOOTS * smooth( 0.6, 0.95, exposure ) ? 1 : 0 );

}
