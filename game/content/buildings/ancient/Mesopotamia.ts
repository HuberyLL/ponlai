// Buildings of Mesopotamia as skeletons: a temple hill of mud brick in steps, a gate of glazed brick, a guest house
// of reeds.
//
// Their stone is earth. A great body of it is kept from looking like a heap by shallow piers all along its sides,
// which cast a line of shadow each, and its sides lean, so that the rain runs off. What the reeds of the marshes
// build has no wall and no roof but one skin over a row of arches, each a bundle set in the ground at both ends.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Ground, type Panel, type Skeleton, type Wall, bones, buttressed, oblongArea } from '../../../../packages/render/building.ts';
import { about, apart, flight, mass, oblong } from '../Bodies.ts';

/** `stages`: each with its front, its depth, its height and how far it stands behind the middle of the first; `piers`: how wide, how far apart, how far out; `lean`: metres in for each up; `stair`: how wide, how far out from the wall the one in the middle begins; `gate`: how high the house is in which the three meet. */
export interface HillPlan { stages: ReadonlyArray<readonly [ wide: number, deep: number, high: number, back: number ]>; piers: { wide: number; apart: number; out: number }; lean: number; stair: { wide: number; run: number; rise: number }; gate: number; shrine: readonly [ wide: number, deep: number, high: number ] }
export function templeHill( { stages, piers, lean, stair: { wide, run, rise }, gate, shrine }: HillPlan ): Skeleton {

	const grounds: Ground[] = [], flights: Skeleton[ 'flights' ] = [], walls: Wall[] = [], side = 1.1;
	let y = 0;
	stages.forEach( ( [ w, d, h, back ], k ) => {

		const from = about( w, d, 0, - back ), body = mass( k ? 'upper stage' : 'stage', buttressed( from, { ...piers, corner: 1.7 * piers.wide } ), y, h, lean * h );
		grounds.push( body );
		const z = d / 2 - back, inner = z - lean * h;
		if ( k === 0 ) {

			// (three stairs that meet before a gate: one straight out, two along the wall)
			const land = wide + 2 * side + 1.4, reach = 0.98 * w / 2 - land / 2;
			flights.push( flight( 'stair', [ 0, h, z + land - 0.6 ], [ 0, 1 ], run, 0, wide, rise ) );
			for ( const e of [ - 1, 1 ] ) {

				flights.push( flight( 'stair', [ e * land / 2, h, z + 0.4 + wide / 2 ], [ e, 0 ], reach, 0, wide, rise ) );
				// (each between two walls that climb with it)
				flights.push( flight( 'stair wall', [ e * land / 2, h, z + 0.4 + wide + side / 2 ], [ e, 0 ], reach, 0, side, rise, { ramp: true, over: 1 } ), flight( 'stair wall', [ e * ( wide + side ) / 2, h, z + land - 0.6 ], [ 0, 1 ], run, 0, side, rise, { ramp: true, over: 1 } ) );
				// (a tower fills the corner between two of them)
				grounds.push( mass( 'bastion', oblong( Math.min( e * land / 2, e * ( land / 2 + 7.2 ) ), Math.max( e * land / 2, e * ( land / 2 + 7.2 ) ), z + 0.4 + wide + side, z + 0.4 + wide + side + 7.2 ), 0, 0.86 * h, 0.07 * h ) );

			}
			grounds.push( mass( 'landing', oblong( - land / 2, land / 2, z - 0.5, z + land - 0.6 ), 0, h ) );
			// (and the gate over their meeting, open on all its sides)
			const o = land / 2, zz = z + land / 2 - 0.4, corner = [ [ - o, zz + o ], [ o, zz + o ], [ o, zz - o ], [ - o, zz - o ] ] as const;
			corner.forEach( ( [ a, b ], i ) => { const [ c, e ] = corner[ ( i + 1 ) % 4 ], l = Math.hypot( c - a, e - b ), hole = wide - 0.2; walls.push( { as: 'wall', of: 'gatehouse', from: [ a, h, b ], to: [ c, h, e ], thick: 0.9, head: [ [ 0, gate ], [ l, gate ] ], out: [ - ( e - b ) / l, 0, ( c - a ) / l ], holes: [ { at: l / 2, wide: hole, foot: 0, head: 0.42 * gate, rise: hole / 2, ring: 0.3, arch: 'arc' } ] } ); } );

		} else flights.push( flight( 'stair', [ 0, y + h, inner + 0.02 ], [ 0, 1 ], h * 1.05 + lean * h, y, wide, rise ), ...[ - 1, 1 ].map( ( e ) => flight( 'stair wall', [ e * ( wide + side ) / 2, y + h, inner + 0.02 ], [ 0, 1 ], h * 1.05 + lean * h, y, side, rise, { ramp: true, over: 0.7 } ) ) );
		y += h;

	} );
	const [ w, d, h ] = shrine, back = stages[ stages.length - 1 ][ 3 ];
	grounds.push( mass( 'shrine', buttressed( about( w, d, 0, - back ), { wide: 0.7 * piers.wide, apart: 0.7 * piers.apart, out: 0.8 * piers.out, corner: piers.wide } ), y, h, 0.02 * h, { recesses: [] } ) );
	return bones( { grounds, flights, walls } );

}

/** A gate between two towers, all of it under glazed brick. `wide`, `high`: the front; `tower`: how wide each is, how far it stands out; `arch`: how wide and how high the way through; `rows`: how high the lowest row of animals stands, how far apart two rows are and how many there are; `street`: how long a piece of the walls before it, how high, how far apart. */
export interface GatePlan { wide: number; high: number; deep: number; tower: readonly [ wide: number, out: number, higher: number ]; arch: readonly [ wide: number, high: number ]; /** a border with flowers and a narrow one: how high each is */ borders: readonly [ flowers: number, strip: number ]; rows: readonly [ foot: number, apart: number, count: number ]; beast: readonly [ wide: number, high: number ]; street?: { long: number; high: number; apart: number; lion: readonly [ wide: number, high: number ] } }
export function blueGate( { wide, high, deep, tower: [ broad, out, higher ], arch: [ open, tall ], borders: [ bh1, bh2 ], rows: [ foot, by, count ], beast: [ bw, bh ], street }: GatePlan ): Skeleton {

	const walls: Wall[] = [], panels: Panel[] = [], inner = wide / 2 - broad, merlon = 1.05, box = ( x0: number, x1: number, z0: number, z1: number, h: number, of: string, thick = 1.6, holes: Wall[ 'holes' ] = [], sides = [ 0, 1, 2, 3 ] ) => { const c = oblong( x0 + thick / 2, x1 - thick / 2, z0 + thick / 2, z1 - thick / 2 ); for ( const i of sides ) { const [ a, b ] = c[ i ], [ u, v ] = c[ ( i + 1 ) % 4 ], l = Math.hypot( u - a, v - b ), o: Vec = [ - ( v - b ) / l, 0, ( u - a ) / l ]; walls.push( { as: 'wall', of, from: [ a, 0, b ], to: [ u, 0, v ], thick, head: [ [ 0, h ], [ l, h ] ], out: o, holes: i % 2 ? [] : holes } ); walls.push( { as: 'free', of: 'merlons', from: [ a + o[ 0 ] * 0.45, h, b + o[ 2 ] * 0.45 ], to: [ u + o[ 0 ] * 0.45, h, v + o[ 2 ] * 0.45 ], thick: 0.5, head: [ [ 0, merlon ], [ l, merlon ] ], out: o } ); } };
	const rows = Array.from( { length: count }, ( _, r ) => foot + r * by ), beasts = ( x0: number, x1: number, z: number, n: number, of: ( row: number ) => string, ys: readonly number[] = rows ) => { const each = ( x1 - x0 ) / n; for ( const [ r, y ] of ys.entries() ) for ( let i = 0; i < n; i ++ ) { const x = x0 + ( i + 0.5 ) * each; panels.push( { of: of( r ), at: [ x, y, z ], along: [ 1, 0, 0 ], out: [ 0, 0, 1 ], area: oblongArea( - bw / 2, bw / 2, 0, bh ) } ); } };
	const turns = ( r: number ) => r % 2 ? 'dragon' : 'bull';
	/** a strip of a border on a face, from one place of it to another; it stands out by what it is thick */
	const strip = ( of: string, a: Vec, b: Vec, h: number, out: Vec ) => { const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ); if ( l > 0.1 ) panels.push( { of, at: a, along: [ d[ 0 ] / l, d[ 1 ] / l, d[ 2 ] / l ], out, area: oblongArea( 0, l, - h / 2, h / 2 ) } ); };
	/** the borders of a face that looks toward `out`: up its two edges, and with flowers under its crest */
	const framed = ( a: Vec, along: Vec, l: number, h: number, out: Vec, sides: readonly [ boolean, boolean ] = [ true, true ] ) => {

		const at = ( u: number, v: number ): Vec => [ a[ 0 ] + along[ 0 ] * u, a[ 1 ] + v, a[ 2 ] + along[ 2 ] * u ], top = h - 0.55 - bh1, e = 0.12 + bh2 / 2;
		sides.forEach( ( is, k ) => { if ( is ) strip( 'strip', at( k ? l - e : e, 0.9 ), at( k ? l - e : e, top - bh1 / 2 ), bh2, out ); } );
		strip( 'flowers', at( 0.004, top ), at( l - 0.004, top ), bh1, out );

	};
	for ( const e of [ - 1, 1 ] ) {

		const [ x0, x1 ] = e < 0 ? [ - wide / 2, - inner ] : [ inner, wide / 2 ];
		box( x0, x1, - deep, out, high + higher, 'glazed' );
		framed( [ x0, 0, out ], [ 1, 0, 0 ], broad, high + higher, [ 0, 0, 1 ] );
		framed( e < 0 ? [ x1, 0, out ] : [ x0, 0, 0 ], [ 0, 0, e < 0 ? - 1 : 1 ], out, high + higher, [ - e, 0, 0 ], e < 0 ? [ true, false ] : [ false, true ] );
		beasts( x0 + 0.5, x1 - 0.5, out, Math.max( 1, Math.floor( broad / ( 1.25 * bw ) ) ), ( r ) => `${ turns( r ) } ${ e < 0 ? 'right' : 'left' }` );

	}
	// (its ends go in behind the towers; its two faces meet in the middle, so that the way through has a side all along)
	box( - inner - 0.8, inner + 0.8, - deep, 0, high, 'glazed', deep / 2, [ { at: inner + 0.8 - deep / 4, wide: open, foot: 0, head: tall - open / 2, rise: open / 2, arch: 'arc' } ], [ 0, 2 ] );
	// (round the arch the flowers go in single stones, and where it springs they turn outward and run to the towers)
	const R = open / 2 + 0.04 + bh1 / 2, spring = tall - open / 2, stones = Math.round( Math.PI * R / ( 1.5 * bh1 ) ), each = Math.PI * R / stones;
	for ( let k = 0; k < stones; k ++ ) { const a = Math.PI * ( 1 - ( k + 0.5 ) / stones ), c = Math.cos( a ), s = Math.sin( a ); panels.push( { of: 'arch flowers', at: [ R * c, spring + R * s, 0 ], along: [ s, - c, 0 ], out: [ 0, 0, 1 ], area: oblongArea( - each / 2, each / 2, - bh1 / 2, bh1 / 2 ) } ); }
	framed( [ - inner, 0, 0 ], [ 1, 0, 0 ], 2 * inner, high, [ 0, 0, 1 ], [ false, false ] );
	for ( const e of [ - 1, 1 ] ) { const a: Vec = [ e < 0 ? - inner : open / 2 + 0.04, spring - bh1 / 2, 0 ], b: Vec = [ e < 0 ? - open / 2 - 0.04 : inner, spring - bh1 / 2, 0 ]; strip( 'flowers', a, b, bh1, [ 0, 0, 1 ] ); const x = e * ( open / 2 + 0.04 + bh2 / 2 ); strip( 'strip', [ x, 0.3, 0 ], [ x, spring - bh1, 0 ], bh2, [ 0, 0, 1 ] ); }
	const beside = inner - open / 2 - bh2;
	if ( beside > 1.05 * bw ) for ( const e of [ - 1, 1 ] ) beasts( e < 0 ? - inner : open / 2 + bh2, e < 0 ? - open / 2 - bh2 : inner, 0, 1, ( r ) => `${ turns( r ) } ${ e < 0 ? 'right' : 'left' }`, [ ...rows.filter( ( y ) => y + bh < spring - bh1 ), ...rows.map( ( y ) => y - foot + spring + 0.35 ).filter( ( y ) => y + bh < high - 0.8 - bh1 ) ] );
	if ( street ) for ( const e of [ - 1, 1 ] ) {

		const { long, high: h, apart: a, lion: [ lw, lh ] } = street, x = e * a / 2, thick = 1.6, z0 = out + 0.8, length = long;
		walls.push( { as: 'wall', of: 'glazed', from: e < 0 ? [ x - thick / 2, 0, z0 + length ] : [ x + thick / 2, 0, z0 ], to: e < 0 ? [ x - thick / 2, 0, z0 ] : [ x + thick / 2, 0, z0 + length ], thick, head: [ [ 0, h ], [ length, h ] ], out: [ - e, 0, 0 ] }, { as: 'free', of: 'merlons', from: e < 0 ? [ x - 0.35, h, z0 + length ] : [ x + 0.35, h, z0 ], to: e < 0 ? [ x - 0.35, h, z0 ] : [ x + 0.35, h, z0 + length ], thick: 0.5, head: [ [ 0, merlon ], [ length, merlon ] ], out: [ - e, 0, 0 ] } );
		const n = Math.floor( length / ( 1.25 * lw ) ), run = ( of: string, y: number, high: number ) => strip( of, [ x, y, e < 0 ? z0 : z0 + length ], [ x, y, e < 0 ? z0 + length : z0 ], high, [ - e, 0, 0 ] );
		run( 'flowers', 0.32 * h - 0.3 - bh1 / 2, bh1 );
		run( 'flowers', 0.32 * h + lh + 0.45 + bh1 / 2, bh1 );
		run( 'strip', h - 0.5, bh2 );
		for ( let i = 0; i < n; i ++ ) panels.push( { of: e < 0 ? 'lion right' : 'lion left', at: [ x, 0.32 * h, z0 + ( i + 0.5 ) * length / n ], along: [ 0, 0, e ], out: [ - e, 0, 0 ], area: oblongArea( - lw / 2, lw / 2, 0, lh ) } );

	}
	return bones( { walls, panels } );

}

/** A house of reeds. `arches`: how many, an odd number; `bay`: from one to the next; `wide`, `high`: inside, from bundle to bundle and to the crown; `thick`: a bundle at its foot and at the crown; `posts`: how high the four bundles before each end stand. */
export interface ReedPlan { arches: number; bay: number; wide: number; high: number; thick: readonly [ number, number ]; posts: number }
export function reedHouse( { arches, bay, wide, high, thick: [ low, top ], posts }: ReedPlan ): Skeleton {

	const bars: Bar[] = [], walls: Wall[] = [], panels: Panel[] = [], long = ( arches - 1 ) * bay, pieces = 14;
	/** a place on the arch's middle line, from one foot ( 0 ) over the crown to the other ( 1 ): the two bundles go up straight and lean over late */
	const on = ( t: number, out = 0 ): readonly [ number, number ] => { const a = Math.PI * ( 1 - t ), n = 2.5, c = Math.cos( a ), s = Math.sin( a ), x = Math.sign( c ) * Math.abs( c ) ** ( 2 / n ), y = Math.abs( s ) ** ( 2 / n ); return [ ( wide / 2 + low / 2 + out ) * x, ( high + top / 2 + out ) * y ]; };
	const thickAt = ( t: number ) => low + ( top - low ) * Math.sin( Math.PI * Math.min( 1, Math.max( 0, t ) ) ) ** 0.8;
	for ( const z of apart( arches, bay ) ) for ( let k = 0; k < pieces; k ++ ) { const [ a, b ] = [ on( k / pieces ), on( ( k + 1 ) / pieces ) ], d = Math.round( thickAt( ( k + 0.5 ) / pieces ) * 50 ) / 50; bars.push( { as: 'strut', of: 'reed arch', from: [ a[ 0 ], k ? a[ 1 ] : - 0.2, z ], to: [ b[ 0 ], k < pieces - 1 ? b[ 1 ] : - 0.2, z ], high: d, wide: d } ); }
	// (thin bundles run over them from end to end, and on these lie the mats)
	const lines = 16;
	for ( let k = 1; k < lines; k ++ ) { const t = k / lines, [ x, y ] = on( t, thickAt( t ) / 2 + 0.05 ); bars.push( { as: 'purlin', of: 'reed rib', from: [ x, y, - long / 2 - 0.35 ], to: [ x, y, long / 2 + 0.35 ], high: 0.1, wide: 0.1 } ); }
	const cover = 18, grounds: Ground[] = Array.from( { length: cover }, ( _, k ): Ground => { const [ a, b ] = [ on( k / cover, thickAt( k / cover ) / 2 + 0.12 ), on( ( k + 1 ) / cover, thickAt( ( k + 1 ) / cover ) / 2 + 0.12 ) ], up = b[ 1 ] > a[ 1 ], [ p, q ] = up ? [ a, b ] : [ b, a ], z = long / 2 + 0.4, e = Math.sign( p[ 0 ] ) || - 1; return mass( 'mat', e < 0 ? [ [ p[ 0 ], - z ], [ p[ 0 ], z ], [ p[ 0 ] + 40, z ], [ p[ 0 ] + 40, - z ] ] : [ [ p[ 0 ], z ], [ p[ 0 ], - z ], [ p[ 0 ] - 40, - z ], [ p[ 0 ] - 40, z ] ], p[ 1 ], Math.max( 0.02, q[ 1 ] - p[ 1 ] ), [ Math.abs( q[ 0 ] - p[ 0 ] ), 0, 0, 0 ], { seen: [ 0 ], bare: true } ); } );
	// (at each end four bundles that stand free, taller than the crown, and a lattice between them)
	for ( const e of [ - 1, 1 ] ) {

		const z = e * ( long / 2 + 0.25 ), at = [ - 0.5, - 0.19, 0.19, 0.5 ].map( ( u ) => u * ( wide + 0.6 * low ) );
		at.forEach( ( x, k ) => bars.push( { as: 'strut', of: 'reed post', from: [ x, - 0.2, z + e * 0.25 ], to: [ x, posts * ( k % 3 ? 1 : 0.86 ), z + e * 0.25 ], high: 0.95 * low, wide: 0.95 * low } ) );
		const m = 28, curve = Array.from( { length: m + 1 }, ( _, k ): readonly [ number, number ] => { const x = ( k / m - 0.5 ) * wide; let y = 0; for ( let i = 0; i < 60; i ++ ) { const [ a, b ] = [ on( i / 60, - 0.2 ), on( ( i + 1 ) / 60, - 0.2 ) ]; if ( x >= a[ 0 ] && x <= b[ 0 ] ) y = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( x - a[ 0 ] ) / Math.max( 1e-6, b[ 0 ] - a[ 0 ] ); } return [ x + wide / 2, Math.max( 0.05, y ) ]; } ), a: Vec = [ - wide / 2, 0, z ], b: Vec = [ wide / 2, 0, z ], out: Vec = [ 0, 0, e ], door = { at: wide / 2, wide: 1.15, foot: 0, head: 2.05 }, open = 0.17 * wide, lights = [ - 1, 1 ].flatMap( ( q ) => [ [ 0.2, 1.35, 0.3 ], [ 1.7, 2.75, 0.3 ] ].map( ( [ foot, head, u ] ) => ( { at: wide / 2 + q * u * wide, wide: open, foot, head } ) ) ).concat( { at: wide / 2, wide: 0.17 * wide, foot: 2.35, head: 0.76 * high } );
		// (between the bundles the screen is open and only a lattice of reeds closes it, thin bundles across it over and under)
		for ( const o of lights ) panels.push( { of: 'reed lattice', at: [ o.at - wide / 2, o.foot, z + e * 0.02 ], along: [ e, 0, 0 ], out, area: oblongArea( - o.wide / 2, o.wide / 2, 0, o.head - o.foot ) } );
		for ( const y of [ 1.52, 2.9 ] ) bars.push( { as: 'purlin', of: 'reed rib', from: [ - 0.44 * wide, y, z + e * 0.09 ], to: [ 0.44 * wide, y, z + e * 0.09 ], high: 0.13, wide: 0.13 } );
		walls.push( { as: 'gable', of: 'reed screen', from: e < 0 ? b : a, to: e < 0 ? a : b, thick: 0.09, head: curve, out, holes: [ door, ...lights ] } );

	}
	return bones( { bars, walls, grounds, panels } );

}
