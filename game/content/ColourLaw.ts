// How far the colours of this world stand from those of the real one, told once for all that grows and lies in it.
//
// Every plant and ground is written with the colours of the real thing. The world is a little beyond real: its greens are
// quiet and lie close together, so that no leaf calls out of the hillside; its stone is greyer and darker than a quarry's
// and its moss deeper, so that the two part. What is meant to be seen keeps the colour it has: petals, red leaves, red
// earth, jade, ice and fire. So it is a law and not another set of numbers: the catalogues ( plants/index.ts,
// ground/index.ts ) pass what they hold through it, and a new thing is still written as it is in nature.
//
// Lightness, vividness and hue are those of OKLab ( Ottosson 2020 ), where the same step looks as large in every colour.
import type { GroundNumbers } from '../../packages/render/ground.ts';
import type { PlantNumbers, Rind, Sheet } from '../../packages/render/plants.ts';
import { smoothstep } from '../../packages/render/data.ts';

type Colour = readonly [ number, number, number ];
/** lightness 0 to 1, vividness ( a leaf has 0.1 ), hue in degrees */
type Seen = readonly [ light: number, vivid: number, hue: number ];
type Skin = GroundNumbers[ 'skin' ];

const mix = ( a: number, b: number, k: number ) => a + ( b - a ) * k, RAD = Math.PI / 180;

function seen( [ r, g, b ]: Colour ): Seen {

	const l = Math.cbrt( 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b ), m = Math.cbrt( 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b ), s = Math.cbrt( 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b );
	const u = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, v = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	return [ 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot( u, v ), Math.atan2( v, u ) / RAD ];

}

function colourOf( [ light, vivid, hue ]: Seen ): Colour {

	const u = vivid * Math.cos( hue * RAD ), v = vivid * Math.sin( hue * RAD );
	const l = ( light + 0.3963377774 * u + 0.2158037573 * v ) ** 3, m = ( light - 0.1055613458 * u - 0.0638541728 * v ) ** 3, s = ( light - 0.0894841775 * u - 1.291485548 * v ) ** 3;
	return [ 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, - 1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, - 0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s ].map( ( c ) => Math.max( 0, + c.toFixed( 4 ) ) ) as unknown as Colour;

}

/** So much of the way from one colour to the other. */
const between = ( a: Colour, b: Colour, k: number ): Colour => a.map( ( c, i ) => mix( c, b[ i ], k ) ) as unknown as Colour;
/** Within these hues, softly: from the first to the second it comes in, from the third to the fourth it goes. */
const among = ( hue: number, a: number, b: number, c: number, d: number ) => smoothstep( a, b, hue ) * ( 1 - smoothstep( c, d, hue ) );

/** How much a plant's colour is a leaf's green, 0 to 1: not bark, not petals. */
const leafy = ( [ , vivid, hue ]: Seen ) => among( hue, 98, 112, 161, 175 ) * smoothstep( 0.015, 0.045, vivid );

/** A plant's colour: the greens a little darker and quieter, the loudest by far the most. */
export function leafTone( c: Colour ): Colour {

	const was = seen( c ), [ light, vivid, hue ] = was;
	return between( c, colourOf( [ 0.96 * light, 0.85 * vivid / Math.hypot( 1, vivid / 0.12 ), hue - 1 ] ), leafy( was ) );

}

/** How much a ground's colour is moss, or what dries among it, 0 to 1: not a leaf as yellow as gold, not jade. */
const mossy = ( [ , vivid, hue ]: Seen ) => among( hue, 88, 102, 140, 154 ) * smoothstep( 0.03, 0.06, vivid ) * ( 1 - smoothstep( 0.09, 0.115, vivid ) );

/** How much it is common stone or earth, 0 to 1: grey, or a quiet brown; not red earth or gold sand, not jade or ice. */
const stony = ( [ , vivid, hue ]: Seen ) => ( 1 - smoothstep( 0.04, 0.075, vivid ) ) * mix( 1, among( hue, 20, 40, 122, 136 ), smoothstep( 0.012, 0.028, vivid ) );

/** A ground's colour: stone and earth greyer and darker, moss deeper and of one green. What is far from grey, and what is as white as snow, stays. */
export function groundTone( c: Colour ): Colour {

	const was = seen( c ), [ light, vivid, hue ] = was, stone = colourOf( [ light * mix( 0.92, 1, smoothstep( 0.76, 0.9, light ) ), 0.62 * vivid, hue ] );
	return between( between( c, stone, stony( was ) ), colourOf( [ 0.84 * light, 0.86 * vivid, mix( hue, 126, 0.6 ) ] ), mossy( was ) );

}

function surfaceToned<S extends Sheet | Rind>( s: S ): S {

	const ages = s.ages.map( leafTone ) as unknown as S[ 'ages' ];
	if ( s.kind !== 'sheet' ) return { ...s, ages };
	// ( the light through a leaf is as much quieter as the leaf is )
	const green = leafy( seen( s.ages[ 2 ] ) );
	return { ...s, ages, through: s.through.map( ( v ) => mix( v, 1, 0.4 * green ) ) as unknown as Colour };

}

/** A plant under the law. */
export const plantToned = <P extends PlantNumbers>( plant: P ): P => ( { ...plant, surfaces: Object.fromEntries( Object.entries( plant.surfaces ).map( ( [ name, s ] ) => [ name, surfaceToned( s ) ] ) ) } );

/** A rock or a loose ground under the law: all that its skin shows. */
export function groundToned<G extends { skin: Skin }>( ground: G ): G {

	const { skin } = ground, { beds, coats, grime, iron, bare, moss } = skin, toned = <T extends { colour: Colour }>( one: T ): T => ( { ...one, colour: groundTone( one.colour ) } );
	return { ...ground, skin: {
		...skin, beds: beds.map( groundTone ), grime: toned( grime ), coats: coats.map( ( coat ) => ( { ...coat, colour: [ groundTone( coat.colour[ 0 ] ), groundTone( coat.colour[ 1 ] ) ] as const } ) ),
		...iron && { iron: toned( iron ) }, ...bare && { bare: toned( bare ) }, ...moss && { moss: { ...moss, under: groundTone( moss.under ) } },
	} };

}
