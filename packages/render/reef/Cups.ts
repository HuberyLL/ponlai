// The cups that a hard coral's skin is made of: a little tube with a wall, a mouth and a hollow, each
// the seat of one polyp.
//
// Which way they lean, how far they stand out and how wide they gape is what tells one coral from
// another at arm's length: scales that lean to the branch's tip, blunt beads, wide rings.
import type { Rng } from '../util/noise.ts';
import { type Vec, mix, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import { LIKE_SKIN } from './Colony.ts';

export interface Cup {
	surface: string;
	/** metres: its radius at the mouth, and how far it stands out */
	radius: number;
	length: number;
	/** its foot's radius against its mouth's */
	foot: number;
	/** how thick its wall is, as a share of its radius, and how deep its hollow, as a share of its length */
	wall: number;
	deep: number;
	/** how much further its under side runs out than its upper one, as a share of its length: a scale, a spout */
	lip?: number;
	/** thin walls that run in from the rim: how many, and how far they stand up, as a share of the depth */
	septa?: { count: number; high: number };
	sides: number;
	/** how much younger its rim is than the skin, and how much older its hollow */
	rim?: number;
	hollow?: number;
	/** how much darker the hollow is, a factor */
	dark?: number;
	vary?: number;
}

/** One cup, standing along x, its upper side toward y. `shape`: how much further out than round its wall stands, at an angle from y toward z: what its neighbours leave it. */
export function addCup( mesh: GrownMesh, cup: Cup, rng: Rng, shape?: ( angle: number ) => number ): void {

	const { sides, wall, deep, lip = 0, septa, rim = 0.12, hollow = 0.06, dark = 0.45 } = cup, v = cup.vary ?? 0.18;
	const r = cup.radius * vary( rng, v ), long = cup.length * vary( rng, v ), out = mesh.surface( cup.surface ), first = out.count, round = septa ? septa.count * 4 : sides;
	// (a wide cup's lip is a round roll, a small one's a few points)
	const roll = round >= 20 ? 7 : 3, high = Math.min( 0.3, 0.5 * wall * r / long ), lipped = Array.from( { length: roll }, ( _, i ): readonly [ number, number, number, number ] => {

		const w = Math.PI * i / ( roll - 1 );
		return [ 1 - high + high * Math.sin( w ), 1 - wall * ( 0.5 - 0.5 * Math.cos( w ) ), - rim * ( 0.7 + 0.3 * Math.sin( w ) ), 1 + 0.05 * Math.sin( w ) ];

	} );
	/** out along it, out from its line, its age against the skin's, its lightness */
	const section: readonly ( readonly [ number, number, number, number ] )[] = [
		[ - 0.35, cup.foot * 1.12, 0, 1 ], [ 0.12, cup.foot, 0, 1 ], [ 0.62, mix( cup.foot, 1, 0.8 ), - rim * 0.4, 1 ], ...lipped,
		[ 1 - deep * 0.6, 0.86 - wall * 0.9, hollow, mix( 1, dark, 0.7 ) ], [ 1 - deep, ( 1 - wall ) * 0.4, hollow, dark ], [ 1 - deep * 0.97, 0, hollow, dark ],
	], inner = 3 + Math.floor( roll / 2 );
	const wobble = [ rng() * 6.283, rng() * 6.283 ], points: Vec[] = [], tones: [ number, number ][] = [];
	section.forEach( ( [ along, wide, age, light ], i ) => {

		for ( let j = 0; j <= round; j ++ ) {

			const a = ( j % round ) / round * 2 * Math.PI, uneven = ( 1 + 0.5 * v * Math.sin( 2 * a + wobble[ 0 ] ) + 0.35 * v * Math.sin( 3 * a + wobble[ 1 ] ) ) * ( shape ? mix( 1, shape( a ), Math.min( 1, wide ) ) : 1 );
			// (the side away from y runs on: the lip)
			let x = along * ( along > 0.3 ? 1 + lip * 0.5 * ( - Math.cos( a ) ) : 1 ) * long;
			const w = wide * r * uneven;
			let l = light;
			if ( septa && i >= inner && i < section.length - 1 ) {

				const up = j % 4 === 0 ? 1 : j % 4 === 2 ? 0 : 0.35;
				x += up * septa.high * deep * long * Math.min( 1, ( i - inner + 1 ) / 3 );
				l = mix( l, 1, up * 0.6 );

			}
			points.push( [ x, w * Math.cos( a ), w * Math.sin( a ) ] );
			tones.push( [ LIKE_SKIN + age, l ] );

		}

	} );
	const normals = gridNormals( points, section.length - 1, round, true );
	points.forEach( ( p, k ) => out.vertex( p, normals[ k ], 0, 0, [ tones[ k ][ 0 ], tones[ k ][ 1 ], 0, 0 ], 0, 0, 0 ) );
	out.grid( first, section.length - 1, round );

}
