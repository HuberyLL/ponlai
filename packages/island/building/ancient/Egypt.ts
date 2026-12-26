// Buildings of ancient Egypt as skeletons: the gate towers of a temple, its hall of columns, a temple in terraces
// under a cliff, a pyramid as it was and as it is.
//
// Four rules make them look like that. A wall leans on its outside only, one part in ten, and ends in one hollow
// moulding. A column is five to six times as high as it is thick, and one to one and a half times its own thickness
// is left between two. What stands higher in the middle lets the light in at its sides. And a pyramid's slope is
// so many hands across for each ell up: the Great Pyramid's five and a half to seven.
import { type Bar, type Corner, type Floor, type Ground, type Panel, type Post, type Skeleton, type Vec, type Wall, bones, oblongArea, ringAt, together } from '../../../render/building.ts';
import { about, apart, crowned, flight, mass, oblong, rolled, sunk } from './Shapes.ts';

/** Two towers with a gate between them. `wide`, `high`: the whole front; `deep`: a tower at its foot; `gate`: how wide the way through is, how high, how high its own walls stand; `masts`: how many before each tower; `needle`: how high the two before it are, their pedestal not counted; `seated`: how high the figures on either side of the way are. */
export interface PylonPlan { wide: number; high: number; deep: number; gate: readonly [ wide: number, high: number, walls: number ]; masts: number; mast: number; needle?: number; seated?: number; lean?: number }
export function pylon( { wide, high, deep, gate: [ open, tall, walls ], masts, mast, needle = 0, seated = 0, lean = 0.1 }: PylonPlan ): Skeleton {

	const cornice = 0.085 * high, body = high - cornice, half = wide / 2, jamb = 0.42 * open, inner = open / 2 + jamb, one = half - inner, grounds: Ground[] = [], bars: Bar[] = [], bands: Skeleton[ 'bands' ] = [];
	for ( const e of [ - 1, 1 ] ) {

		const at = apart( masts, 0.36 * one ).map( ( a ) => one / 2 + a ), tower = mass( 'tower', e < 0 ? oblong( - half, - inner, - deep / 2, deep / 2 ) : oblong( inner, half, - deep / 2, deep / 2 ), 0, body, lean * body, { recesses: sunk( 0, at, 0.048 * one, 0, 0.62 * body, 0.17 * deep, { upright: true, of: 'slot' } ) } );
		grounds.push( tower );
		bands.push( crowned( tower, 'cornice', cornice ) );
		bars.push( ...rolled( tower, 'roll', 0.03 * high ) );
		const front = e < 0 ? - half : inner;
		for ( const a of at ) { const z = deep / 2 - 0.55 * 0.17 * deep; bars.push( { as: 'strut', of: 'mast', from: [ front + a, 0, z ], to: [ front + a, mast, z ], high: 0.75, wide: 0.75 } ); }

	}
	// (the gate stands between them, lower, with a cornice of its own, its two sides upright)
	const door = ( x0: number, x1: number ) => mass( 'jamb', oblong( x0, x1, - 0.36 * deep, 0.36 * deep ), 0, tall, [ 0.03 * tall, 0, 0.03 * tall, 0 ] ), over = mass( 'lintel', oblong( - inner, inner, - 0.36 * deep + 0.03 * tall, 0.36 * deep - 0.03 * tall ), tall, walls - tall, [ 0.03 * ( walls - tall ), 0, 0.03 * ( walls - tall ), 0 ] );
	grounds.push( door( - inner, - open / 2 ), door( open / 2, inner ), over );
	bands.push( crowned( over, 'gate cornice', 0.1 * walls ) );
	if ( needle ) for ( const e of [ - 1, 1 ] ) {

		const w = needle / 9.8, x = e * ( inner + 0.6 * w ), z = deep / 2 + 0.62 * needle, step = 0.09 * needle, tip = 0.115 * needle, shaft = mass( 'needle', about( w, w, x, z ), step, needle - tip, 0.15 * w ), top = ringAt( shaft );
		grounds.push( mass( 'pedestal', about( 1.65 * w, 1.65 * w, x, z ), 0, step, 0.02 * step ), shaft, mass( 'needle tip', top as Corner[], step + needle - tip, tip, 0.499 * ( top[ 1 ][ 0 ] - top[ 0 ][ 0 ] ), { bare: true } ) );

	}
	if ( seated ) for ( const e of [ - 1, 1 ] ) { const w = 0.4 * seated, d = 0.66 * seated, x = e * ( inner + 0.32 * w ), z = deep / 2 + 0.62 * d, base = 0.09 * seated; grounds.push( mass( 'plinth', about( 1.12 * w, 1.1 * d, x, z ), 0, base ), mass( 'seated', about( w, d, x, z ), base, seated - base ) ); }
	return bones( { grounds, bars, bands } );

}

/** A piece of a hall of columns, looked at along its middle aisle. `middle`, `side`: how high a column is with its slab, how thick, how far from the next along the hall; `rows`: how many rows of the lower ones on either side; `aisles`: from axis to axis over the middle, from there to the first row, and between two rows. */
export interface HallPlan { long: number; middle: readonly [ high: number, thick: number, apart: number ]; side: readonly [ high: number, thick: number, apart: number ]; rows: number; aisles: readonly [ number, number, number ]; beam: number; roofed?: number }
export function columnHall( { long, middle: [ tall, big, wideApart ], side: [ low, small, near ], rows, aisles: [ nave, first, next ], beam, roofed = 1 }: HallPlan ): Skeleton {

	const posts: Post[] = [], bars: Bar[] = [], walls: Wall[] = [], floors: Floor[] = [], panels: Panel[] = [], put = ( of: string, x: number, z: number, high: number, thick: number ) => posts.push( { of, foot: [ x, 0, z ], head: [ x, high, z ], radius: thick / 2, corner: false } );
	const row = ( of: string, x: number, high: number, thick: number, by: number ) => { const n = Math.floor( long / by ); for ( const z of apart( n, by ) ) put( of, x, z, high, thick ); for ( let k = 0; k <= n; k ++ ) { const a = ( k - n / 2 ) * by - ( k ? 0.5 : 0 ) * by, b = Math.min( a + by, n / 2 * by ); if ( b - a > 0.3 ) bars.push( { as: 'beam', of: 'architrave', from: [ x, high + beam / 2, a ], to: [ x, high + beam / 2, b - 0.01 ], high: beam, wide: 0.72 * thick } ); } };
	for ( const e of [ - 1, 1 ] ) {

		row( 'flower', e * nave / 2, tall, big, wideApart );
		for ( let k = 0; k < rows; k ++ ) row( 'bud', e * ( nave / 2 + first + k * next ), low, small, near );
		// (over the first low row stands a wall of piers with stone lattices between, up to the roof of the middle)
		const x = e * ( nave / 2 + first ), foot = low + beam, high = tall + beam - foot, n = Math.floor( long / near ), length = n * near, out: Vec = [ e, 0, 0 ], holes = apart( n, near ).map( ( z ) => ( { at: z + length / 2, wide: near - 1.7, foot: 0.7, head: high - 0.7 } ) );
		walls.push( { as: 'wall', of: 'clerestory', from: [ x, foot, - length / 2 ], to: [ x, foot, length / 2 ], thick: 1.15, head: [ [ 0, high ], [ length, high ] ], out, holes } );
		for ( const h of holes ) panels.push( { of: 'lattice', at: [ x + e * 0.3, foot + h.foot, h.at - length / 2 ], along: [ 0, 0, - e ], out, area: oblongArea( - h.wide / 2, h.wide / 2, 0, h.head - h.foot ) } );
		const wide = first + ( rows - 1 ) * next + small / 2;
		floors.push( { as: 'roof', of: 'slabs', corners: oblong( Math.min( x - e * 0.6, x + e * ( wide - first + 0.4 ) ), Math.max( x - e * 0.6, x + e * ( wide - first + 0.4 ) ), - length / 2, length / 2 ), holes: [], top: foot + 0.9, thick: 0.9, way: [ 0, 0, 1 ] } );

	}
	const z0 = - long / 2, z1 = z0 + long * roofed;
	floors.push( { as: 'roof', of: 'slabs', corners: oblong( - nave / 2 - first - 0.5, nave / 2 + first + 0.5, z0, z1 ), holes: [], top: tall + beam + 1, thick: 1, way: [ 1, 0, 0 ] } );
	return bones( { posts, bars, walls, floors, panels } );

}

/** A temple in terraces, each with a hall of pillars across its front, and a ramp up the middle from one to the next. `wide`: all of it; `ramp`: how wide; `stages`: from the lowest up, how high each front is, how far behind the last one it stands, how many rows of pillars. */
export interface TerracePlan { wide: number; ramp: number; stages: ReadonlyArray<{ high: number; back: number; rows: number; apart: number; pillar: number; figures?: boolean }>; cliff?: number }
export function terraces( { wide, ramp, stages, cliff = 0 }: TerracePlan ): Skeleton {

	const grounds: Ground[] = [], posts: Post[] = [], bars: Bar[] = [], floors: Floor[] = [], bands: Skeleton[ 'bands' ] = [], flights: Skeleton[ 'flights' ] = [], deep = 6.2, back = stages.reduce( ( t, q ) => t + q.back, 0 ) + 34;
	let y = 0, z = 0;
	stages.forEach( ( { high, back: far, rows, apart: by, pillar, figures }, k ) => {

		z -= far;
		const slab = 0.55, half = wide / 2, front = z, side = half - ramp / 2 - 1.2;
		// (the earth of the terrace, faced with stone, begins behind the pillars)
		grounds.push( mass( 'terrace', oblong( - half, half, - back, front - deep ), y, high, 0 ) );
		for ( const e of [ - 1, 1 ] ) {

			const x0 = e < 0 ? - half : ramp / 2 + 1.2, n = Math.floor( ( side - pillar ) / by ) + 1, start = x0 + ( side - ( n - 1 ) * by ) / 2;
			for ( let r = 0; r < rows; r ++ ) {

				const zz = front - pillar / 2 - r * ( deep - 0.6 ) / rows;
				for ( let i = 0; i < n; i ++ ) posts.push( { of: figures && r === 0 ? 'figure pillar' : r && k ? 'round pillar' : 'pillar', foot: [ start + i * by, y, zz ], head: [ start + i * by, y + high - slab - 0.6, zz ], radius: pillar / 2, corner: false } );
				bars.push( { as: 'beam', of: 'architrave', from: [ x0, y + high - slab - 0.3, zz ], to: [ x0 + side, y + high - slab - 0.3, zz ], high: 0.6, wide: 0.9 * pillar } );

			}
			for ( const x of [ x0, x0 + side ] ) grounds.push( mass( 'cheek', oblong( x - 0.5, x + 0.5, front - deep, front + 0.35 ), y, high, [ 0.06 * high, 0, 0, 0 ] ) );
			floors.push( { as: 'roof', of: 'slabs', corners: oblong( x0, x0 + side, front - deep, front + 0.1 ), holes: [], top: y + high, thick: slab, way: [ 0, 0, 1 ] } );
			const lip = mass( 'parapet', oblong( x0, x0 + side, front - 0.55, front + 0.05 ), y + high, 0.8, 0 );
			grounds.push( lip );
			bands.push( crowned( { ...lip, foot: y + high - 0.1, high: 0.1 }, 'cornice', 0.55 ) );

		}
		const run = Math.min( far * 0.8, 4.6 * high ), to: Vec = [ 0, y + high, front - deep ];
		flights.push( flight( 'ramp', to, [ 0, 1 ], run + deep, y, ramp, 0.4, { ramp: true } ) );
		for ( const e of [ - 1, 1 ] ) flights.push( { ...flight( 'ramp wall', [ e * ( ramp / 2 + 0.35 ), y + high, front - deep ], [ 0, 1 ], run + deep, y, 0.7, 0.4 ), ramp: true, over: 0.8 } );
		y += high;

	} );
	if ( cliff ) grounds.push( ...rockWall( 1.7 * wide, cliff, - back + 14 ) );
	return bones( { grounds, posts, bars, floors, bands, flights } );

}
/** A wall of rock behind a building: buttresses of stone, one before the other, over a slope of rubble. */
export function rockWall( wide: number, high: number, z: number, count = 9 ): Ground[] {

	return Array.from( { length: count }, ( _, k ): Ground => { const t = ( k + 0.5 ) / count - 0.5, w = 1.5 * wide / count, own = Math.sin( 5.1 * k + 1 ), x = t * wide, front = z + 3.5 * own + 26 * Math.abs( t ) ** 1.6, deep = 26; return mass( 'rock', [ [ x - w * 0.5, front ], [ x - 0.12 * w, front + 5 + 2 * own ], [ x + 0.3 * w, front + 3.4 ], [ x + w * 0.5, front - 2 ], [ x + w * 0.5, front - deep ], [ x - w * 0.5, front - deep ] ], 0, high * ( 0.86 + 0.14 * Math.sin( 3.3 * k ) ), [ 0.14 * high, 0.12 * high, 0.13 * high, 0, 0, 0 ], { seen: [ 0, 1, 2 ] } ); } );

}

/** A pyramid on a square: `hands`: how many hands its side comes in for an ell of seven up. `cased`: its smooth coat still lies on it, else what is seen are the courses under that, so high each. */
export interface PyramidPlan { side: number; hands: number; cased: boolean; course: number; seen?: readonly number[] }
export function pyramid( { side, hands, cased, course, seen }: PyramidPlan ): Skeleton {

	const lean = hands / 7, high = side / 2 / lean;
	if ( cased ) return bones( { grounds: [ mass( 'casing', about( side, side ), 0, high, 0.4999 * side, { seen, bare: true } ) ] } );
	// (the tip is gone with the coat)
	const coat = 1.9, n = Math.floor( ( high - coat / lean ) / course * 0.965 );
	return bones( { grounds: Array.from( { length: n }, ( _, k ) => { const w = side - 2 * coat - 2 * lean * course * k; return mass( 'course', about( w, w ), k * course, course, 0.03, { seen } ); } ) } );

}
/** Several pyramids side by side. */
export const pyramids = ( ...all: ReadonlyArray<readonly [ PyramidPlan, x: number, z: number ]> ): Skeleton => together( ...all.map( ( [ plan, x, z ] ) => { const one = pyramid( plan ); return { ...one, grounds: one.grounds.map( ( g ) => ( { ...g, corners: g.corners.map( ( [ u, v ] ): Corner => [ u + x, v + z ] ) } ) ) }; } ) );
