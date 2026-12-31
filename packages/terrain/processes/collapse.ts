// Collapse: rock that its own strength cannot hold comes down.
//
// A piece stands over its neighbours by as much as the rock's free wall and the slope its rubble
// rests at. What stands higher tires, the sooner the higher, and then falls to that slope. Weak
// rock tires at once, which leaves even slopes; strong rock takes long, which leaves walls that
// step back one piece at a time. The pieces are the chart's cells, or the rock's own blocks where
// its cracks are wider apart than a cell. Seen closely, the same thing happens to single beds: the
// soft ones give way first, and chips fall between the cracks.
import type { Blocks, Chart, Heap, Process, Setting, Spot } from '../kernel/types.ts';
import { beside, cellX, cellZ } from '../kernel/chart.ts';
import { eachCell, shared } from '../kernel/crew.ts';
import { roofed } from '../kernel/hollow.ts';
import { clamp, coneOf, hash, layered, noise3, ramp } from '../kernel/maths.ts';

/** how long a free wall of the full height the rock holds lasts, years */
const LASTS = 20000;

/** `firm`: how high the hard rock reaches that stands in the ground of a cell, where the rock knows of any: what slides off it leaves it standing */
interface Scratch { rests: Float32Array; stands: Float32Array; firm: Float64Array | null; held: Uint8Array; block: Int32Array; edge: Int32Array; sum: Float64Array; count: Int32Array; floor: Float64Array; floors: Int32Array; heaps: Heap[]; steps: number }

/** what the rock at the top of a cell holds */
type Holds = Pick<Scratch, 'rests' | 'stands' | 'firm'>;
function ask( chart: Chart, { rock }: Setting, { rests, stands }: Holds, k: number, x: number, z: number ): void {

	rests[ k ] = rock.rests( x, chart.rock[ k ], z, chart.cell );
	stands[ k ] = rock.stands( x, chart.rock[ k ], z, chart.cell );

}
const asks = shared<Holds>( 'what the rock of each cell holds', ( chart, set, holds, from, to ) => eachCell( chart, from, to, ( k, x, z ) => {

	if ( chart.part[ k ] < 0 ) return;
	ask( chart, set, holds, k, x, z );
	if ( holds.firm ) holds.firm[ k ] = set.rock.firm!( x, z, 0, Infinity );

} ) );

export function collapse(): Process {

	let s: Scratch;
	return {
		name: 'collapse',
		begin( chart, set ) {

			const n = chart.rock.length, b = chart.blocks, m = b ? b.top.length : 0;
			s = { rests: beside( chart, Float32Array ), stands: beside( chart, Float32Array ), firm: ! b && set.rock.firm ? beside( chart, Float64Array ) : null, held: new Uint8Array( m ), block: new Int32Array( b ? n : 0 ), edge: new Int32Array( b ? n : 0 ), sum: new Float64Array( m ), count: new Int32Array( m ), floor: new Float64Array( 2 * m ), floors: new Int32Array( 2 * m ), heaps: [], steps: 0 };
			if ( b ) placeCells( chart, b, set, s );

		},
		step( chart, set, years ) {

			if ( chart.blocks ) blocks( chart, chart.blocks, set, years, s );
			else {

				if ( s.steps % 4 === 0 ) asks( chart, set, { rests: s.rests, stands: s.stands, firm: s.firm } );
				cells( chart, set, years, s );

			}
			s.steps ++;

		},
		left: () => s.heaps,
		at: chips,
	};

}

function cells( chart: Chart, set: Setting, years: number, s: Scratch ): void {

	const { w, h, rock, fixed, part, order, tired, cell } = chart, { rests, stands, firm } = s;
	// from the outlets up, so that a whole slope settles in one pass
	for ( let q = 0; q < order.length; q ++ ) {

		const k = order[ q ];
		if ( fixed[ k ] ) continue;
		const i = k % w, j = ( k - i ) / w, own = part[ k ];
		const at = ( a: number, b: number ): number => {

			const c = b * w + a;
			return a < 0 || b < 0 || a >= w || b >= h || ( part[ c ] !== own && ! fixed[ c ] ) ? Infinity : rock[ c ];

		};
		const lowest = Math.min( at( i - 1, j ), at( i + 1, j ) ), other = Math.min( at( i, j - 1 ), at( i, j + 1 ) ), rise = rests[ k ] * cell;
		// the slope is measured along the true way down, between the two axes, or a cone would come out with eight corners
		const lo = Math.min( lowest, other ), gap = Math.abs( lowest - other );
		const low = gap < rise ? 0.5 * ( lowest + other + Math.sqrt( 2 * rise * rise - gap * gap ) ) : lo + rise;
		const load = rock[ k ] - low;
		if ( ! ( load > 0 ) ) continue;
		tired[ k ] += load / stands[ k ] * years / LASTS;
		if ( tired[ k ] < 0.4 + 1.2 * hash( chart.i0 + i, chart.j0 + j, 2, set.seed ) ) continue;
		const to = low - set.rock.clears * ( low - lo ), stays = firm !== null && rock[ k ] > firm[ k ] && to < firm[ k ];
		rock[ k ] = stays ? firm[ k ] : to;
		tired[ k ] = 0;
		if ( stays ) ask( chart, set, s, k, cellX( chart, k ), cellZ( chart, k ) );

	}

}

/** Which block each cell is in, and which open crack it lies on: 2 * the crack's edge + its family, or - 1. */
function placeCells( chart: Chart, b: Blocks, set: Setting, s: Scratch ): void {

	const c = set.rock.cracks!, p = new Float64Array( 2 ), half = 0.75 * chart.cell;
	// a roof that stands is held by what it leans on, and holds that in turn
	if ( chart.hollows.length ) for ( let q = 0; q < b.top.length; q ++ ) {

		c.centre( b.i0 + q % b.w, b.j0 + Math.floor( q / b.w ), p );
		if ( roofed( chart.hollows, p[ 0 ], p[ 1 ], 1.5 ) ) s.held[ q ] = 1;

	}
	for ( let k = 0; k < chart.rock.length; k ++ ) {

		s.block[ k ] = - 1;
		s.edge[ k ] = - 1;
		if ( chart.part[ k ] < 0 ) continue;
		c.across( cellX( chart, k ), cellZ( chart, k ), p );
		const i = c.index( 0, p[ 0 ] ), j = c.index( 1, p[ 1 ] ), q = ( j - b.j0 ) * b.w + i - b.i0;
		s.block[ k ] = q;
		// the nearest open crack within reach; the edge between blocks q and its neighbour is kept with the later one
		let near = half;
		const sides: [ number, number, number, 0 | 1 ][] = [
			[ p[ 0 ] - c.line( 0, i ), c.open( 0, i, j ), q, 0 ], [ c.line( 0, i + 1 ) - p[ 0 ], c.open( 0, i + 1, j ), q + 1, 0 ],
			[ p[ 1 ] - c.line( 1, j ), c.open( 1, j, i ), q, 1 ], [ c.line( 1, j + 1 ) - p[ 1 ], c.open( 1, j + 1, i ), q + b.w, 1 ],
		];
		for ( const [ d, open, edge, family ] of sides ) if ( open > 0.3 && d < near ) {

			near = d;
			s.edge[ k ] = 2 * edge + family;

		}

	}

}

/** the mean height of each block's cells and of the cells along each open crack, and from those the free walls */
function measure( chart: Chart, b: Blocks, s: Scratch ): void {

	const { rock } = chart, { block, edge, sum, count, floor, floors } = s;
	sum.fill( 0 ); count.fill( 0 ); floor.fill( 0 ); floors.fill( 0 );
	for ( let k = 0; k < rock.length; k ++ ) {

		if ( block[ k ] < 0 ) continue;
		if ( edge[ k ] >= 0 ) {

			floor[ edge[ k ] ] += rock[ k ];
			floors[ edge[ k ] ] ++;

		} else {

			sum[ block[ k ] ] += rock[ k ];
			count[ block[ k ] ] ++;

		}

	}
	for ( let q = 0; q < b.top.length; q ++ ) if ( b.part[ q ] >= 0 && count[ q ] ) b.top[ q ] = sum[ q ] / count[ q ];
	for ( let q = 0; q < b.top.length; q ++ ) {

		if ( b.part[ q ] < 0 ) continue;
		for ( let e = 0; e < 4; e ++ ) {

			const other = e === 0 ? q - 1 : e === 1 ? q + 1 : e === 2 ? q - b.w : q + b.w;
			const f = e === 0 ? 2 * q : e === 1 ? 2 * ( q + 1 ) : e === 2 ? 2 * q + 1 : 2 * ( q + b.w ) + 1;
			b.foot[ 4 * q + e ] = Math.min( other >= 0 && other < b.top.length ? b.top[ other ] : Infinity, floors[ f ] ? floor[ f ] / floors[ f ] : Infinity );

		}

	}

}

function blocks( chart: Chart, b: Blocks, set: Setting, years: number, s: Scratch ): void {

	measure( chart, b, s );
	const c = set.rock.cracks!, { rock, fixed } = chart, mid = new Float64Array( 2 ), drop = new Float64Array( b.top.length );
	let any = false;
	// a block a given stream runs through is gone
	if ( s.steps === 0 ) {

		const under = new Float64Array( b.top.length ).fill( Infinity );
		for ( let k = 0; k < rock.length; k ++ ) if ( fixed[ k ] && s.block[ k ] >= 0 ) under[ s.block[ k ] ] = Math.min( under[ s.block[ k ] ], rock[ k ] );
		for ( let q = 0; q < under.length; q ++ ) if ( under[ q ] < b.top[ q ] - 2 ) {

			drop[ q ] = under[ q ] + 1;
			any = true;

		}

	}
	for ( let q = 0; q < b.top.length; q ++ ) {

		if ( b.part[ q ] < 0 || drop[ q ] || s.held[ q ] ) continue;
		const i = b.i0 + q % b.w, j = b.j0 + Math.floor( q / b.w );
		let load = 0, low = Infinity, free = 0;
		for ( let e = 0; e < 4; e ++ ) {

			const wall = b.top[ q ] - b.foot[ 4 * q + e ] - 3;
			if ( wall > 0 ) {

				load += wall;
				if ( wall > c.spacing ) free ++;

			}
			low = Math.min( low, b.foot[ 4 * q + e ] );

		}
		if ( load <= 0 ) continue;
		c.centre( i, j, mid );
		// the fewer its neighbours and the thinner it is, the more its own height bears on it
		const thin = c.spacing / Math.min( c.line( 0, i + 1 ) - c.line( 0, i ), c.line( 1, j + 1 ) - c.line( 1, j ) );
		b.tired[ q ] += load * 0.5 * free * thin * thin * thin / set.rock.stands( mid[ 0 ], b.top[ q ], mid[ 1 ], chart.cell ) * years / LASTS;
		// sound rock comes in clumps a few blocks wide
		const sound = ( 0.15 + 0.45 * hash( i, j, 3, set.seed ) ) * ( 1 + 22 * ramp( 0.02, 0.5, layered( mid[ 0 ], mid[ 1 ], 8 * c.spacing, 2, set.seed + 95 ) ) );
		if ( b.tired[ q ] < sound ) continue;
		b.tired[ q ] = 0;
		const foot = low + ( 1 - set.rock.clears ) * c.spacing * set.rock.rests( mid[ 0 ], low, mid[ 1 ], chart.cell );
		const lot = hash( i, j, 40 + s.steps, set.seed );
		// three in ten break off at a bed on the way down, the others at the foot
		drop[ q ] = lot < 0.3 && b.top[ q ] - foot > 25 ? Math.max( foot, set.rock.floor( mid[ 0 ], b.top[ q ] - ( 0.12 + 2 * lot ) * ( b.top[ q ] - foot ), mid[ 1 ] ) ) : foot;
		drop[ q ] = Math.min( drop[ q ], b.top[ q ] - 0.01 );
		const fallen = b.top[ q ] - drop[ q ];
		s.heaps.push( { x: mid[ 0 ], z: mid[ 1 ], height: coneOf( 0.3 * ( 1 - set.rock.clears ) * fallen * c.spacing * c.spacing, set.rock.rests( mid[ 0 ], low, mid[ 1 ], chart.cell ) ) } );
		any = true;

	}
	if ( ! any ) return;
	for ( let k = 0; k < rock.length; k ++ ) {

		const q = s.block[ k ];
		if ( q < 0 || fixed[ k ] ) continue;
		let most = drop[ q ] || Infinity;
		// the crushed rock along a crack is not a wall: it goes with the lower of the blocks it parts
		if ( s.edge[ k ] >= 0 ) {

			const later = s.edge[ k ] >> 1, other = s.edge[ k ] & 1 ? later - b.w : later - 1;
			most = Math.min( most, drop[ later ] || b.top[ later ], other >= 0 ? drop[ other ] || b.top[ other ] : Infinity );

		}
		if ( rock[ k ] > most ) rock[ k ] = most;

	}
	measure( chart, b, s );

}

/** rock that holds a free wall of this height is rough all over, metres */
const FIRM = 2;

/** Metres of rock lost at one spot: soft beds step back, and pieces between the fine cracks have dropped out. Neither frost nor rain comes into a hollow. */
function chips( set: Setting, { x, y, z, inside, i, j, u, v }: Spot, width: number ): number {

	if ( inside ) return 0;
	const { rock, seed } = set, k = rock.bed( x, y, z ), hard = rock.hardness( k );
	const rough = ( width < 2 ? 0.35 * noise3( x / 2.3, y / 1.7, z / 2.3, seed + 5 ) : 0 ) + 0.55 * noise3( x / 6.1, y / 9.7, z / 6.1, seed + 9 );
	// what holds no wall holds no step either
	if ( ! rock.cracks ) return ( 1.1 * ( 0.5 - hard ) + rough ) * Math.min( 1, rock.stands( x, y, z, width ) / FIRM );
	// a block parts into thirds, and what drops out of one is one bed thick, or four, or seven
	const p = 3 * i + clamp( Math.floor( 3 * u ), 0, 2 ), q = 3 * j + clamp( Math.floor( 3 * v ), 0, 2 );
	let sum = 1.2 * clamp( 0.8 - hard, 0, 1 ) + rough;
	for ( let s = 0; s < 3; s ++ ) if ( hash( p, q, Math.floor( k / ( 1 + 3 * s ) ), seed + 6 + s ) < 0.34 - 0.06 * s ) sum += 0.55 + 0.5 * s;
	return sum;

}
