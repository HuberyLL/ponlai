// What stands about a building and is no part of its frame: a pot, a stele, a furnace, a bell. A skeleton says where one
// stands and how high it is there, by the name of a post; a list says under that name what it is. Each is drawn in its
// own metres and set as large as that post is high.
import type { Carved, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import type { Post } from '../../../packages/render/building.ts';
import { X, carved, from, jog } from './Laying.ts';

/** `high`: how high it is as it is drawn, or how long where it runs from its foot to its head. `climbs`: it does, its upper side away from what it leans on. */
export interface Thing { as: 'thing'; of: readonly Carved[]; high: number; climbs?: boolean; variants?: number; /** its thinnest wall, metres: it keeps that however far away it is seen from */ thin?: number }
export const thing = ( high: number, ...of: Carved[] ): Thing => ( { as: 'thing', of, high } );

/** A thing set down: what it is, where, how high it is there, which way its front looks, radians from x toward - z. */
export const put = ( of: string, [ x, y, z ]: Vec, high: number, turn = 0, lean: readonly [ number, number ] = [ 0, 0 ] ): Post => ( { of, foot: [ x, y, z ], head: [ x + lean[ 0 ] * high, y + high, z + lean[ 1 ] * high ], radius: 0.1, corner: false, way: [ Math.cos( turn ), 0, - Math.sin( turn ) ] } );

export function setUp( s: Structure, name: string, { foot, head, way = X }: Post, { of, high, climbs, variants = 2, thin = Math.min( 0.03, 0.25 * high ) }: Thing ): void {

	const d: Vec = [ head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ], size = Math.hypot( ...d ) / high, side: Vec = [ way[ 0 ], way[ 1 ], way[ 2 ] ];
	for ( const [ k, one ] of of.entries() ) {

		// ( however far away it is seen from, a bowl keeps its wall and a ladder its rungs )
		const kind = carved( s, of.length > 1 ? `${ name } ${ k }` : name, one, variants, thin );
		// ( what climbs is drawn along x; the rest stands: its y is the way from its foot to its head )
		if ( climbs ) s.place( kind, foot, d, side, { size, older: jog( s, 0.12 ) } );
		else { const t = ( side[ 0 ] * d[ 0 ] + side[ 1 ] * d[ 1 ] + side[ 2 ] * d[ 2 ] ) / ( d[ 0 ] ** 2 + d[ 1 ] ** 2 + d[ 2 ] ** 2 ); s.place( kind, foot, from( side, d, - t ), d, { size, older: jog( s, 0.12 ) } ); }

	}

}
