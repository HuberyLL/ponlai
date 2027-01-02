// The soft colours of a person's skin, from their numbers.
//
// The points of the shared mesh lie two to five millimetres apart on the face, closer than anything
// soft on a skin changes: its pigment and blood, the tan, what is redder and what paler, the
// roots of the hair, the spots of age. So all of these are worked out once, here, at the points, and
// a person's skin costs no texture. What has a sharp edge (the lips, the lids' edges, freckles,
// moles, nails) the shader draws from distances and densities (skin.wgsl).
//
// The colours are linear rgb. The pigments follow what they do in a real skin: each dims the light by
// its own amount of every colour, so more of one deepens the hue as it darkens (Donner and Jensen
// 2006, "A Spectral BSSRDF for Shading Human Skin", its two pigments).
import type { PersonNumbers, SharedFile, Triple } from './PeopleFile.ts';

// a skin without pigment, and what a full measure of melanin and of blood dims it by, by colour
const WHITE: Triple = [ 0.655, 0.445, 0.345 ];
export const MELANIN: Triple = [ 1.33, 1.66, 2.02 ], BLOOD: Triple = [ 0.06, 0.50, 0.40 ];

const smooth = ( a: number, b: number, x: number ): number => {

	const t = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return t * t * ( 3 - 2 * t );

};
const clamp01 = ( x: number ): number => Math.min( Math.max( x, 0 ), 1 );

/** A skin's colour (linear) for so much melanin and blood: 0.08 a pale northern skin, 0.25 one that lives
 * indoors, 0.3 to 0.6 one that lives in the sun, 1 a dark African one. */
export function skinTone( mel: number, blood: number ): Triple {

	return WHITE.map( ( w, k ) => w * Math.exp( - MELANIN[ k ] * mel - BLOOD[ k ] * ( blood - 0.5 ) ) ) as Triple;

}

/** How far the years have come, from 0 at forty to 1 at eighty. */
export const years = ( age: number ): number => smooth( 40, 80, age );

export interface SkinPaint {
	/** a point's row: its colour as square roots, and how much hair stands on it */
	colour: Uint16Array;
	/** a point's row: how oily, how deep its pores, how freckled, how many spots of age */
	kind: Uint8Array;
}

/** the masks a skin is painted by: broad and finer unevenness (two of each), then where something lies */
const MASKS = [
	'big0', 'mid0', 'big1', 'mid1', 'red', 'blush', 'pale', 'lids', 'rim', 'oil',
	'pore', 'sun', 'palm', 'blot', 'flush', 'freck', 'aged', 'lid', 'head',
] as const;

/** The skin of one person at the shared mesh's points. `mark` is their own row of each point: the
 * roots of their hair, the shade of the brow's hairs and of the lids' fold, and what of the light comes
 * through the hair that lies on it, which is the shader's to use. */
export function paintSkin( shared: SharedFile, p: PersonNumbers, mark: Uint8Array ): SkinPaint {

	const { masks: names, points, scale } = shared.numbers, masks = shared.array( 'masks', 'uint8' );
	const place = shared.array( 'place', 'float32' ), row = names.length;
	const at = Object.fromEntries( MASKS.map( ( name ) => {

		const k = names.indexOf( name );
		if ( k < 0 ) throw new Error( `the people's shared file has no mask ${ name }` );
		return [ name, k ];

	} ) ) as Record<typeof MASKS[ number ], number>;
	const { mel, blood, tan = 0.3, freckles = 0, rough = 0.5, oily = 0.5 } = p.life, e = years( p.age );
	const c0 = Math.cos( p.turnOfNoise ), c1 = Math.sin( p.turnOfNoise ), inner = skinTone( mel * 0.42 + 0.03, blood + 0.22 );
	const colour = new Uint16Array( points * 4 ), kind = new Uint8Array( points * 4 ), c: Triple = [ 0, 0, 0 ];
	for ( let i = 0; i < points; i ++ ) {

		const m = ( k: number ): number => masks[ i * row + k ] / 255, x = place[ i * 3 ], y = place[ i * 3 + 1 ], z = place[ i * 3 + 2 ];
		const big = ( m( at.big0 ) * 2 - 1 ) * c0 + ( m( at.big1 ) * 2 - 1 ) * c1;
		const mid = ( m( at.mid0 ) * 2 - 1 ) * c0 + ( m( at.mid1 ) * 2 - 1 ) * c1;
		const multiply = ( r: number, g: number, b: number ): void => { c[ 0 ] *= r; c[ 1 ] *= g; c[ 2 ] *= b; };
		const uneven = 1 + 0.22 * big + 0.10 * mid;
		c[ 0 ] = p.tone[ 0 ] * uneven; c[ 1 ] = p.tone[ 1 ] * uneven; c[ 2 ] = p.tone[ 2 ] * uneven;
		// the darker edge of the lids, what is pale (the bridge of the nose, the chin), what is red (the
		// tip of the nose, the cheeks, the ears), the lids themselves
		const rim = clamp01( clamp01( p.rim * m( at.rim ) ) * ( 0.92 + 0.25 * mid ) );
		multiply( 1 - 0.70 * rim, 1 - 0.78 * rim, 1 - 0.80 * rim );
		const pale = m( at.pale ) * scale.pale;
		multiply( 1 + 0.25 * pale, 1 + 0.32 * pale, 1 + 0.40 * pale );
		const red = clamp01( m( at.red ) + 0.15 * smooth( 0.1, 0.5, mid ) + p.blush * m( at.blush ) );
		multiply( 1 + 0.16 * red, 1 - 0.13 * red, 1 - 0.09 * red );
		const lids = p.lids * m( at.lids );
		multiply( 1 - 0.20 * lids, 1 - 0.28 * lids, 1 - 0.30 * lids );
		// the roots of the hair, but where it is parted
		let roots = mark[ i * 4 ] / 255;
		if ( p.part !== null && roots > 0 ) {

			const [ wide, clear ] = p.parting, wave = p.under > 0 ? 0.030 * Math.sin( 2.3 * z + 1 ) + 0.018 * Math.sin( 5.9 * z ) : 0;
			const off = ( x - p.part * smooth( - 5, 7, z ) - wave ) / wide;
			roots *= 1 - clear * Math.exp( - off * off ) * smooth( 7.5, 9.5, y ) * ( p.partend ? smooth( p.partend[ 0 ], p.partend[ 1 ], z ) : 1 );

		}
		// (white hair has white roots, which darken nothing)
		roots *= 1 - 0.85 * p.white;
		multiply( 1 - 0.76 * roots, 1 - 0.82 * roots, 1 - 0.85 * roots );
		const deep = p.under * roots ** 3;
		multiply( 1 - 0.80 * deep, 1 - 0.82 * deep, 1 - 0.83 * deep );
		// tanned where the sun falls, pale where it does not; the palms and the soles have little of either
		const skin = 1 - mark[ i * 4 ] / 255, sun = m( at.sun );
		const more = ( tan * 0.55 * ( sun - 0.45 ) + 0.05 * e * ( sun - 0.5 ) ) * ( 0.35 + 1.1 * Math.min( mel, 0.6 ) ) * skin;
		multiply( Math.exp( - MELANIN[ 0 ] * more ), Math.exp( - MELANIN[ 1 ] * more ), Math.exp( - MELANIN[ 2 ] * more ) );
		const palm = 0.85 * m( at.palm );
		for ( let k = 0; k < 3; k ++ ) c[ k ] += ( inner[ k ] - c[ k ] ) * palm;
		if ( e > 0 ) {

			// uneven with the years, and with less of its colour
			const spots = e * 0.15 * m( at.blot ) * sun * skin, flush = e * 0.30 * ( m( at.flush ) * 2 - 1 ) * skin;
			for ( let k = 0; k < 3; k ++ ) c[ k ] *= Math.exp( - MELANIN[ k ] * spots - BLOOD[ k ] * flush );
			const grey = ( c[ 0 ] + c[ 1 ] + c[ 2 ] ) / 3, w = 0.14 * e * skin;
			c[ 0 ] += ( grey * 1.22 - c[ 0 ] ) * w; c[ 1 ] += ( grey - c[ 1 ] ) * w; c[ 2 ] += ( grey * 0.80 - c[ 2 ] ) * w;

		}
		// the shade of the brow's hairs and of the fold, and the lid just over its edge
		const shade = mark[ i * 4 + 1 ] / 255 * ( 1 - 0.45 * smooth( 0, 0.12, m( at.lid ) ) * smooth( 3.3, 3.75, y ) );
		for ( let k = 0; k < 3; k ++ ) colour[ i * 4 + k ] = Math.round( Math.sqrt( clamp01( c[ k ] * shade ) ) * 65535 );
		colour[ i * 4 + 3 ] = Math.round( roots * 65535 );
		const oil = clamp01( m( at.oil ) * scale.oil + 0.25 * big ) * ( 0.45 + 1.1 * oily ) * ( 1 - 0.45 * e );
		const pore = m( at.pore ) * scale.pore * ( 0.55 + 0.9 * rough ) * ( 1 + 0.35 * e );
		kind[ i * 4 ] = Math.round( clamp01( oil / OIL ) * 255 );
		kind[ i * 4 + 1 ] = Math.round( clamp01( pore / PORE ) * 255 );
		kind[ i * 4 + 2 ] = Math.round( freckles * m( at.freck ) * skin * 255 );
		kind[ i * 4 + 3 ] = Math.round( e * m( at.aged ) * skin * 255 );

	}
	return { colour, kind };

}

/** What a full `kind` of oil and of pores stands for. */
export const OIL = 1.3, PORE = 1.6;
