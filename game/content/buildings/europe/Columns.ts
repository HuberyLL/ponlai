// A column of stone, wherever one stands: under an arcade, in the open, in the corner of a doorway's jamb. Its
// shaft is as long as it has to be; its foot and its capital are drawn once and laid as large as it is thick.
import type { Carved, Point, Structure } from '../../../../packages/render/making.ts';
import type { Post } from '../../../../packages/render/building.ts';
import { type CoatedTimber, X, Y, carved, from, jog, timber } from '../Laying.ts';

/** A column of round stones between a foot and a capital, drawn for a shaft `radius` thick and laid as large as the skeleton's; `high`: how high the two are, drawn. */
export interface Column { as: 'column'; look: Omit<Carved, 'form'>; radius: number; foot: Carved; head: Carved; high: readonly [ foot: number, head: number ]; drum: number; sides?: number }
/** Something that stands on its own foot: a pinnacle, a cross, a weathercock. As it is drawn it is so high. */
export interface Finial { as: 'finial'; of: Carved | CoatedTimber; high: number }

/** A post of stone, or what stands for one. */
export function raised( s: Structure, post: Pick<Post, 'of' | 'foot' | 'head' | 'radius' | 'way'>, kit: Column | Finial ): void {

	const { foot, head, radius, way = X } = post, high = head[ 1 ] - foot[ 1 ], name = post.of ?? 'post';
	if ( kit.as === 'finial' ) { s.place( 'size' in kit.of ? timber( s, name, kit.of, 2 ) : carved( s, name, kit.of, 2 ), foot, way, Y, { size: high / kit.high, older: jog( s, 0.08 ) } ); return; }
	const size = radius / kit.radius, [ low, top ] = kit.high.map( ( v ) => v * size ), room = high - low - top, n = Math.max( 1, Math.round( room / kit.drum ) ), each = room / n, R = Math.round( radius * 1000 ) / 1000, { sides } = kit;
	s.place( carved( s, `${ name } foot`, kit.foot, 2 ), foot, way, Y, { size, older: jog( s, 0.1 ) } );
	const ring = sides ? Array.from( { length: sides }, ( _, k ): Point => { const a = ( k + 0.5 ) * 2 * Math.PI / sides; return [ R / Math.cos( Math.PI / sides ) * Math.cos( a ), R / Math.cos( Math.PI / sides ) * Math.sin( a ) ]; } ) : [], long = Math.round( ( each - 0.004 ) * 1000 ) / 1000;
	for ( let k = 0; k < n; k ++ ) s.place( carved( s, `${ name } drum`, { ...kit.look, form: sides ? { kind: 'run', straight: true, long, line: ring } : { kind: 'turned', line: [ [ - long / 2, 0 ], [ - long / 2, R ], [ - long / 2, R ], [ long / 2, R ], [ long / 2, R ], [ long / 2, 0 ] ] } }, 4 ), from( foot, Y, low + ( k + 0.5 ) * each ), Y, sides ? [ way[ 2 ], 0, - way[ 0 ] ] : [ Math.cos( 7 * k ), 0, Math.sin( 7 * k ) ], { older: jog( s, 0.1 ) } );
	s.place( carved( s, `${ name } head`, kit.head, 2 ), from( foot, Y, high - top ), way, Y, { size, older: jog( s, 0.06 ) } );

}
