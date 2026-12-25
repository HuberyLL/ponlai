// What a grown colony is written into: its own skins, and the small parts that stand on them many
// times over.
//
// A coral's skin is all cups, a sponge's all pores, a rock's all tufts: tens of thousands on one
// colony. Each kind of them is written once, grown along x with y up, and where one stands takes a
// record of numbers. Its age, lightness and warmth are those of the skin it stands on, so a cup at a
// branch's tip is as pale as the tip.
import { Growing } from '../util/Growing.ts';
import { type Vec, along, cross } from '../vegetation/grown/Axis.ts';
import { GrownMesh, type Tone } from '../vegetation/grown/GrownMesh.ts';

/** the numbers a place takes: its point, its x and its y axis ( as long as its size ), its kind, its tone's four, its reach from the root, its phase */
export const PLACED = 16;

/** the age that a kind's own points are written with where they are as old as the skin under them */
export const LIKE_SKIN = 0.5;

export class Colony {

	readonly mesh = new GrownMesh();
	readonly kinds: GrownMesh[] = [];
	readonly placed = new Growing();
	private readonly known = new Map<object, number[]>();

	/** The numbers of `count` kinds of `of`, grown the first time they are asked for. */
	kindsOf( of: object, count: number, grow: ( kind: GrownMesh, which: number ) => void ): number[] {

		let list = this.known.get( of );
		if ( ! list ) {

			list = [];
			for ( let i = 0; i < count; i ++ ) {

				const kind = new GrownMesh();
				grow( kind, i );
				list.push( this.kinds.push( kind ) - 1 );

			}
			this.known.set( of, list );

		}
		return list;

	}

	place( at: Readonly<Vec>, x: Readonly<Vec>, y: Readonly<Vec>, size: number, kind: number, tone: Readonly<Tone>, reach = 0, phase = 0 ): void {

		this.placed.push( at[ 0 ], at[ 1 ], at[ 2 ], x[ 0 ] * size, x[ 1 ] * size, x[ 2 ] * size, y[ 0 ] * size, y[ 1 ] * size, y[ 2 ] * size, kind, tone[ 0 ], tone[ 1 ], tone[ 2 ], tone[ 3 ], reach, phase );

	}

}

/** Takes a part grown along x with y up into a mesh, at a place and turned to its two axes there, so much older. */
export function addPart( into: GrownMesh, part: GrownMesh, at: Readonly<Vec>, x: Readonly<Vec>, y: Readonly<Vec>, size: number, older = 0, light = 1 ): void {

	const z = cross( x, y ), turned = ( a: number, b: number, c: number ): Vec => [ x[ 0 ] * a + y[ 0 ] * b + z[ 0 ] * c, x[ 1 ] * a + y[ 1 ] * b + z[ 1 ] * c, x[ 2 ] * a + y[ 2 ] * b + z[ 2 ] * c ];
	for ( const [ name, s ] of part.surfaces ) {

		const out = into.surface( name ), first = out.count, { position: p, normal: n, tone: t, uv, sway } = s;
		for ( let i = 0; i < s.count; i ++ ) out.vertex(
			along( at, turned( p.get( i * 3 ), p.get( i * 3 + 1 ), p.get( i * 3 + 2 ) ), size ), turned( n.get( i * 3 ), n.get( i * 3 + 1 ), n.get( i * 3 + 2 ) ), uv.get( i * 2 ), uv.get( i * 2 + 1 ),
			[ Math.max( 0, Math.min( 1, t.get( i * 4 ) + older ) ), t.get( i * 4 + 1 ) * light, t.get( i * 4 + 2 ), t.get( i * 4 + 3 ) ], sway.get( i * 3 ), sway.get( i * 3 + 1 ), sway.get( i * 3 + 2 ),
		);
		for ( let i = 0; i < s.index.length; i ++ ) out.index.push( first + s.index.get( i ) );

	}

}

/** A colony written out whole, each small part in its place: for one that is itself set out many times. */
export function whole( colony: Colony ): GrownMesh {

	const { mesh, kinds, placed: a } = colony;
	for ( let i = 0; i < a.length; i += PLACED ) {

		const size = Math.hypot( a.get( i + 3 ), a.get( i + 4 ), a.get( i + 5 ) ), axis = ( k: number ): Vec => [ a.get( i + k ) / size, a.get( i + k + 1 ) / size, a.get( i + k + 2 ) / size ];
		addPart( mesh, kinds[ a.get( i + 9 ) ], [ a.get( i ), a.get( i + 1 ), a.get( i + 2 ) ], axis( 3 ), axis( 6 ), size, a.get( i + 10 ) - LIKE_SKIN, a.get( i + 11 ) );

	}
	return mesh;

}
