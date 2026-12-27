// What use leaves on a thing, and where: dark and smooth where a hand has held it for years, scuffed where it is set
// down, black where the fire licks it, stained where it spilt.
//
// Each is said by where it happened and how much of it there was, for the whole thing at once: a hand that closes over
// a haft and its lashing darkens both. How a piece's own material wears, at its edges and in its hollows, its own
// numbers say ( Solid.ts ).
import { noise3, smoothstep } from '../util/noise.ts';
import { type Vec, mix } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Rgb } from '../ground/Skin.ts';
import { touched } from './Touch.ts';

/** Held there again and again: from and to which place, how far from that line, metres, and how long ago the thing was new, 0 to 1. */
export interface Held { as: 'held'; from: Vec; to: Vec; reach: number; much: number }
/** Set down on its foot: up to which height over that, metres. Its colour there: what it was put on, or its own, scratched. */
export interface SetDown { as: 'set down'; high: number; colour: Rgb; much: number }
/** Over the fire: from where the flames come, how far up they reach, metres, and how far the soot thins out above. */
export interface Sooted { as: 'sooted'; from: Vec; reach: number; fades: number; much: number }
/** Something ran down it from a place: how far, how broad, metres, and its colour. */
export interface Spilt { as: 'spilt'; at: Vec; long: number; wide: number; colour: Rgb; much: number }
/** Knocked about: small dents and scratches wherever it stands out, their colour, how large one is, metres. */
export interface Knocked { as: 'knocked'; size: number; colour: Rgb; much: number }

export type Use = Held | SetDown | Sooted | Spilt | Knocked;

/** How the points of a surface hold their colour: in the mesh itself, or, as wood and stalks do, on painted sheets, of which the mesh only says how dark they lie. */
export type Coloured = 'mesh' | 'wood' | 'rind';

const near = ( from: Readonly<Vec>, to: Readonly<Vec>, x: number, y: number, z: number ): { off: number; past: number } => {

	const d = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], l2 = d[ 0 ] ** 2 + d[ 1 ] ** 2 + d[ 2 ] ** 2 || 1e-9, t = ( ( x - from[ 0 ] ) * d[ 0 ] + ( y - from[ 1 ] ) * d[ 1 ] + ( z - from[ 2 ] ) * d[ 2 ] ) / l2, s = Math.max( 0, Math.min( 1, t ) );
	return { off: Math.hypot( x - from[ 0 ] - s * d[ 0 ], y - from[ 1 ] - s * d[ 1 ], z - from[ 2 ] - s * d[ 2 ] ), past: Math.max( 0, t - 1, - t ) * Math.sqrt( l2 ) };

};

/** Lays all of it on a grown mesh. `foot`: the lowest place of the whole thing; `coloured`: how a surface holds its colour. */
export function use( mesh: GrownMesh, uses: readonly Use[], foot: number, coloured: ( surface: string ) => Coloured, seed: number ): void {

	const own = seed % 991;
	if ( uses.length ) for ( const name of mesh.surfaces.keys() ) {

		const how = coloured( name );
		touched( mesh, name, ( p ) => {

			const blot = noise3( p.x / 0.03 + own, p.y / 0.03, p.z / 0.03 ), speck = noise3( p.x / 0.004, p.y / 0.004 + own, p.z / 0.004 );
			/** Lays a colour over it, or as much darkness as that is. */
			const lay = ( colour: Rgb, share: number, rough: number ) => {

				if ( share <= 0 ) return;
				if ( how === 'mesh' ) {

					p.r = mix( p.r, colour[ 0 ], share );
					p.g = mix( p.g, colour[ 1 ], share );
					p.b = mix( p.b, colour[ 2 ], share );
					p.rough = mix( p.rough, rough, share );

				} else if ( how === 'wood' ) p.rough = Math.min( 1, p.rough + ( colour[ 0 ] < 0.2 ? 0.75 : - 0.1 ) * share );
				// (a stalk's colours run from pale to dark by its age, and its second number is its lightness)
				else p.g *= mix( 1, colour[ 0 ] < 0.2 ? 0.25 : 1.3, share );

			};
			for ( const u of uses ) switch ( u.as ) {

				case 'held': {

					const { off, past } = near( u.from, u.to, p.x, p.y, p.z ), here = u.much * smoothstep( 1.25, 0.8, off / u.reach ) * smoothstep( 0.03, 0, past ) * ( 0.8 + 0.4 * blot );
					if ( here <= 0 ) break;
					// (what stands out is rubbed bright, what lies low takes the dirt of the hand)
					const low = smoothstep( 0.47, 0.6, p.low );
					if ( how === 'mesh' ) {

						const d = 1 - here * mix( 0.24, 0.6, low );
						p.r *= d;
						p.g *= d * ( 1 - 0.05 * here );
						p.b *= d * ( 1 - 0.12 * here );
						p.rough *= 1 - 0.42 * here * ( 1 - low );

					} else lay( [ 0.05, 0.03, 0.02 ], 0.34 * here * ( how === 'wood' ? 1 : 0.8 ), 0.4 );
					break;

				}
				case 'set down': {

					const h = p.y - foot, here = u.much * smoothstep( 1, 0.15, h / u.high ) * smoothstep( - 0.15, 0.35, speck + 0.6 * blot + 0.25 + ( p.ny < - 0.6 ? 0.25 : 0 ) );
					lay( u.colour, here, 0.85 );
					if ( here > 0.5 && how === 'mesh' ) p.gone = Math.max( p.gone, here );
					break;

				}
				case 'sooted': {

					const d = Math.hypot( p.x - u.from[ 0 ], ( p.y - u.from[ 1 ] ) * 0.8, p.z - u.from[ 2 ] ), here = u.much * smoothstep( u.reach + u.fades, u.reach, d + 0.4 * u.fades * ( blot + 0.4 * noise3( p.x / 0.012, p.y / 0.03 + own, p.z / 0.012 ) ) ) * ( 0.72 + 0.28 * smoothstep( 0.4, - 0.6, p.ny ) );
					lay( [ 0.013, 0.012, 0.012 ], Math.min( 0.97, here ), 0.92 );
					if ( how === 'mesh' ) p.gone = Math.max( p.gone, Math.min( 1, 1.3 * here ) );
					break;

				}
				case 'spilt': {

					const down = u.at[ 1 ] - p.y;
					if ( down < - 0.004 || down > 1.6 * u.long ) break;
					const x = Math.hypot( p.x - u.at[ 0 ], p.z - u.at[ 2 ] ), side = Math.hypot( p.x, p.z ) > 1e-6 ? Math.abs( u.at[ 0 ] * p.z - u.at[ 2 ] * p.x ) / Math.hypot( u.at[ 0 ], u.at[ 2 ] ) : x, sway = 0.5 * u.wide * noise3( p.y / 0.05, own, 2.2 );
					if ( p.x * u.at[ 0 ] + p.z * u.at[ 2 ] < 0 ) break;
					lay( u.colour, u.much * smoothstep( 1.2, 0.5, ( side + sway ) / u.wide ) * smoothstep( 1.1, 0.5, down / u.long + 0.3 * speck ) * smoothstep( - 0.004, 0.002, down ), 0.7 );
					break;

				}
				case 'knocked': {

					const at = noise3( p.x / u.size + own, p.y / u.size, p.z / u.size ), here = u.much * smoothstep( 0.42, 0.6, at + 0.5 * ( 0.5 - p.low ) );
					lay( u.colour, here, 0.8 );
					// (a stalk or a cord gives way and keeps no dent)
					if ( how !== 'rind' ) p.lift -= 0.00035 * here;

				}

			}

		} );

	}

}
