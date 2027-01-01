// What the arena (arena.ts) looks like: its land and its pillars as the world draws them, with thin lines a metre apart on them.
import type { Vec3 } from '../../packages/camera/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { Ruled, Shapes, type OpenWorld, type PlainSolid, type Shape, type Shown } from '../../packages/world/index.ts';
import { shapeOf, solidOf } from '../stage/seen.ts';
import { apart, PILLARS, girth, landAt, type Pillar } from './arena.ts';

/** how strong the lines on the land are, and how far from the middle they go (m) */
const LAND_LINES = 0.42, RULED = 120;
const STONE = [ 0.24, 0.22, 0.2 ] as const, ROUGH = 0.9;

function pillar( p: Pillar ): Shape {

	const round = 40, rows = Math.ceil( ( p.height + 2 ) / 0.6 ), position: number[] = [], index: number[] = [];
	for ( let j = 0; j <= rows; j ++ ) for ( let i = 0; i < round; i ++ ) {

		const h = - 2 + ( p.height + 2 ) * j / rows, a = i / round * 2 * Math.PI, r = girth( p, h, a );
		position.push( Math.sin( a ) * r, h, Math.cos( a ) * r );
		if ( j === rows ) continue;
		const k = j * round + i, m = j * round + ( i + 1 ) % round;
		index.push( k, m, k + round, m, m + round, k + round );

	}
	// (its top, with an edge of its own)
	const top = position.length / 3;
	position.push( 0, p.height, 0 );
	for ( let i = 0; i < round; i ++ ) {

		const a = i / round * 2 * Math.PI, r = girth( p, p.height, a );
		position.push( Math.sin( a ) * r, p.height, Math.cos( a ) * r );
		index.push( top, top + 1 + i, top + 1 + ( i + 1 ) % round );

	}
	return shapeOf( solidOf( position, index ) );

}

/** The pillars, for the light to know ( packages/world/plain ), their shade with them. */
export const arenaSolids = (): PlainSolid[] => PILLARS.map( ( p ) => ( { shape: pillar( p ), at: [ p.x, p.foot, p.z ], colour: STONE, rough: ROUGH } ) );

/** how long a pillar takes to open or to close (s), and how near the sight may pass by it (m) */
const FADE = 0.09, NEAR = 0.5;
/** over how much of the way to whom one looks at a pillar is in the way: what stands beside him is not */
const WAY = 0.9;

export class ArenaView {

	private readonly pillars: readonly Shown[];

	/** `solids`: what the world was made with. */
	constructor( kit: Kit, world: OpenWorld, solids: readonly PlainSolid[] ) {

		const shapes = new Shapes( kit, solids.map( ( { shape, colour, rough } ) => ( { shape, colour, rough, lines: 1 } ) ), world.around );
		this.pillars = shapes.shown;
		solids.forEach( ( { at }, k ) => shapes.shown[ k ].matrix.set( at, 12 ) );
		world.guests.push( new Ruled( kit, landAt, { reach: RULED, strong: LAND_LINES } ), shapes );

	}

	/** Opens the pillars that stand between the camera and whom it looks at. */
	open( from: Readonly<Vec3>, to: Readonly<Vec3>, dt: number ): void {

		this.pillars.forEach( ( shown, k ) => {

			let near = Infinity;
			for ( let i = 0; i <= 12; i ++ ) {

				const t = i / 12 * WAY;
				near = Math.min( near, apart( PILLARS[ k ], from.x + ( to.x - from.x ) * t, from.y + ( to.y - from.y ) * t, from.z + ( to.z - from.z ) * t ) );

			}
			const goal = near < NEAR ? 0 : 1, way = goal - shown.whole;
			shown.whole = Math.abs( way ) < 0.01 ? goal : shown.whole + way * ( 1 - Math.exp( - dt / FADE ) );

		} );

	}

}
