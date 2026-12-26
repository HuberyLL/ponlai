// White and flowing buildings that go round something: a saucer on a stem with its ramp, a wound band that widens as it
// climbs, floors with bands round them that flow from one tower to the next, a tower that turns, an arena under foil.
// Each is a skeleton with its numbers: where the drawn curves run and what lies on them, never of what.
import { type Curved, type Point, type Skeleton, type Vec, bones, cornered, curveThrough, outlines, oval, ribbon, turnedBody } from '../../../render/building.ts';

/** A round floor or anything level, as a skeleton takes its corners: the front first and then to the right. */
export const disc = ( r: number, n = 48, [ x, z ]: Point = [ 0, 0 ] ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = k / n * 2 * Math.PI; return [ x + r * Math.sin( a ), z + r * Math.cos( a ) ]; } );
const slab = ( of: string, corners: Point[], top: number, thick: number, holes: Point[][] = [] ) => ( { as: 'floor' as const, of, corners, holes, top, thick, way: [ 1, 0, 0 ] as Vec } );

/** A saucer on a stem: 16 m high and 50 m across, one stem 9 m thick, a band of glass all round that leans out, and a ramp that winds up to it. */
export function saucer( { across = 50, high = 16, stem = 4.4 } = {} ): Skeleton {

	const R = across / 2, H = high, low: Point[] = [ [ stem, - 0.4 ], [ stem, 1.6 ], [ stem + 0.25, 2.9 ], [ stem + 1.7, 3.9 ], [ 0.42 * R, 4.45 ], [ 0.6 * R, 5.1 ], [ 0.7 * R, 6 ] ], glass: Point[] = [ [ 0.7 * R, 6.05 ], [ 0.79 * R, 7.9 ], [ 0.88 * R, 9.75 ] ], up: Point[] = [ [ 0.885 * R, 9.8 ], [ 0.94 * R, 11.7 ], [ 0.985 * R, 13.7 ], [ R, 15.1 ], [ 0.993 * R, H - 0.35 ], [ 0.97 * R, H - 0.3 ], [ 0.92 * R, H - 0.75 ], [ 0.6 * R, H + 0.2 ], [ 0.3 * R, H + 0.7 ], [ 0.02, H + 0.85 ] ];
	// ( the ramp leaves the square, turns back over itself and comes in level with the floor )
	const way: Vec[] = [ [ - 74, 0.05, 44 ], [ - 60, 1, 41 ], [ - 45, 2.1, 38.5 ], [ - 30, 3.1, 37.5 ], [ - 17.5, 4, 36 ], [ - 10.5, 4.5, 31.5 ], [ - 13, 4.9, 26.8 ], [ - 22, 5.35, 25 ], [ - 32, 5.75, 23 ], [ - 38.5, 6.05, 17 ], [ - 37, 6.2, 9.5 ], [ - 29, 6.2, 6 ], [ - 17, 6.2, 4.2 ] ], wide = 2.6, belly: Point[] = [ [ - wide - 0.12, 0.02 ], [ - wide - 0.12, 0.02 ], [ - wide - 0.12, - 0.16 ], [ - wide - 0.12, - 0.16 ], [ - 0.62 * wide, - 0.62 ], [ 0, - 0.74 ], [ 0.62 * wide, - 0.62 ], [ wide + 0.12, - 0.16 ], [ wide + 0.12, - 0.16 ], [ wide + 0.12, 0.02 ] ], line = curveThrough( way ), rail = ( s: number, of: string ): Curved => ( { of, lines: ribbon( way, [ [ s * wide, 0.05 ], [ s * wide, 1 ] ], 80 ), thick: 0.02, bare: true, nets: [ { of: 'rail panel', net: { as: 'squares', long: 1.5, tall: 1 } } ], trails: [ { of: 'hand rail', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 1 ] ), out: 0 } ] } );
	return bones( {
		surfaces: [
			{ of: 'shell', lines: turnedBody( low, { n: 24 } ), round: true, ends: { first: 'upright' }, thick: 0.4 },
			{ of: 'shell', lines: turnedBody( up, { n: 24 } ), round: true, ends: { last: 'level' }, thick: 0.4 },
			{ of: 'window', lines: turnedBody( glass, { n: 24 } ), round: true, thick: 0.1, bare: true, nets: [ { of: 'window', net: { as: 'squares', long: 2.05, tall: 1.35 }, out: 0 } ] },
			{ of: 'ramp', lines: ribbon( way, belly, 80 ), thick: 0.3 }, { of: 'way', lines: ribbon( way, [ [ wide, 0.04 ], [ - wide, 0.04 ] ], 80 ), thick: 0.1 }, rail( 1, 'rail' ), rail( - 1, 'rail' ),
		],
		floors: [ slab( 'floor', disc( 0.7 * R - 0.3 ), 6.05, 0.3 ), slab( 'ceiling', disc( 0.86 * R ), 10.2, 0.25 ), slab( 'pool', disc( 11.5 ), 0.06, 0.05 ) ],
		posts: [ { of: 'pier', foot: [ line( 0.36 )[ 0 ], 0, line( 0.36 )[ 2 ] ], head: [ line( 0.36 )[ 0 ], line( 0.36 )[ 1 ] - 0.5, line( 0.36 )[ 2 ] ], radius: 0.6, wide: [ 0.35, 0.6 ], corner: false }, { of: 'column', foot: [ line( 0.76 )[ 0 ], 0, line( 0.76 )[ 2 ] ], head: [ line( 0.76 )[ 0 ], line( 0.76 )[ 1 ] - 0.5, line( 0.76 )[ 2 ] ], radius: 0.95, corner: false } ],
	} );

}

/** A round hall round which one band winds four times, wider with every turn, on a long low band that joins it to a smaller round house. */
export function woundHall(): Skeleton {

	const [ X, Z ] = [ 15, - 4 ], turns = 4, base = 9.2, each = 4.55, spiral = ( t: number, more = 0 ): Vec => { const a = 2 * Math.PI * turns * t - 2.6, r = 14.6 + 4.6 * t + more, h = base + each * turns * t; return [ X + r * Math.sin( a ), h, Z + r * Math.cos( a ) ]; }, path = Array.from( { length: 97 }, ( _, k ) => spiral( k / 96 ) ), band: Point[] = [ [ - 0.6, 0 ], [ - 0.6, 0 ], [ - 0.02, 0 ], [ - 0.02, 0 ], [ 0.62, 3.5 ], [ 0.62, 3.5 ], [ 0.35, 3.5 ], [ 0.35, 3.5 ], [ 0.2, 2.2 ], [ 0.2, 2.2 ] ];
	// ( the long band: along the street, round the hall on the right and round the smaller house on the left )
	const low: Vec[] = [ [ - 33, 0, - 20 ], [ - 34, 0, - 6 ], [ - 33.5, 0, 6 ], [ - 30, 0, 13.4 ], [ - 22, 0, 16.2 ], [ - 14, 0, 14.6 ], [ - 4, 0, 14.2 ], [ 6, 0, 16.4 ], [ 15, 0, 18 ], [ 26, 0, 15.6 ], [ 33.5, 0, 8.6 ], [ 36, 0, - 4 ], [ 35.4, 0, - 20 ] ], wall = ( y: number, tall: number, out = 0 ): Point[] => cornered( [ [ out - 0.7, y ], [ out, y ], [ out + 0.14, y + tall ], [ out - 0.16, y + tall ], [ out - 0.2, y + tall - 1 ] ] as Point[] );
	const small = ( r: number, y: number, tall: number, of = 'band' ): Curved => ( { of, lines: turnedBody( cornered( [ [ r - 1, y ], [ r, y ], [ r + 0.25, y + tall ], [ r - 0.05, y + tall ], [ r - 0.1, y + tall - 0.6 ] ] as Point[] ), { at: [ - 21, 0, 2 ], n: 24 } ), round: true, thick: 0.3 } );
	return bones( {
		surfaces: [
			{ of: 'band', lines: ribbon( path, band, 193 ), thick: 0.3 },
			{ of: 'band', lines: ribbon( low, wall( 3.5, 4.4 ), 97 ), thick: 0.3 },
			{ of: 'slot', lines: ribbon( Array.from( { length: 97 }, ( _, k ) => { const p = spiral( k / 96, 0.05 ); return [ p[ 0 ], p[ 1 ] + 3.5, p[ 2 ] ] as Vec; } ), [ [ 0.1, - 0.1 ], [ 0.32, 1.1 ] ], 193 ), thick: 0.05, bare: true, nets: [ { of: 'slot', net: { as: 'squares', long: 1.5, tall: 1.2 } } ] },
			{ of: 'slot', lines: ribbon( low, [ [ - 2.4, 0 ], [ - 2.4, 3.5 ] ], 97 ), thick: 0.05, bare: true, nets: [ { of: 'street', net: { as: 'squares', long: 2.4, tall: 3.5 } } ] },
			small( 10.6, 7.9, 1.4 ), small( 10.9, 11.4, 1.5 ), small( 9.4, 15.2, 2.2 ), { of: 'slot', lines: turnedBody( [ [ 9.6, 8.6 ], [ 9.6, 15.4 ] ], { at: [ - 21, 0, 2 ], n: 24 } ), round: true, thick: 0.05, bare: true, nets: [ { of: 'slot', net: { as: 'squares', long: 1.5, tall: 1.7 } } ] },
			// ( within the band stands the drum the ramp goes round )
			{ of: 'drum', lines: turnedBody( [ [ 13.6, 7.8 ], [ 18.2, base + each * turns ] ], { at: [ X, 0, Z ], n: 24 } ), round: true, thick: 0.3 },
		],
		floors: [ slab( 'roof', [ [ - 33, - 20 ], [ - 33, 6 ], [ - 29, 13 ], [ - 22, 15 ], [ 6, 14.6 ], [ 15, 16.6 ], [ 26, 14 ], [ 33, 8 ], [ 35, - 20 ] ], 7.1, 0.4 ), slab( 'roof', disc( 18.4, 48, [ X, Z ] ), base + each * turns + 2.2, 0.4 ), slab( 'roof', disc( 9.6, 32, [ - 21, 2 ] ), 16.6, 0.4 ), slab( 'floor', [ [ - 32, - 20 ], [ - 32, 6 ], [ - 29, 11 ], [ - 22, 13 ], [ 26, 12 ], [ 33, - 20 ] ], 0.12, 0.2 ) ],
		walls: [ [ [ - 6, 0, - 21.5 ], [ 36, 0, - 21.5 ], [ 0, 0, 1 ] ], [ [ 36, 0, - 21.5 ], [ 36, 0, - 31 ], [ 1, 0, 0 ] ], [ [ - 6, 0, - 31 ], [ - 6, 0, - 21.5 ], [ - 1, 0, 0 ] ] ].map( ( [ from, to, out ] ) => ( { as: 'wall' as const, of: 'behind', from: from as Vec, to: to as Vec, out: out as Vec, thick: 0.4, head: [ [ 0, 41 ], [ Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), 41 ] ] as const } ) ),
	} );

}

/** Towers like eggs, storey over storey, each with a smooth band round it; where two come near, a floor of the one flows into that of the other: a bridge. */
export function flowingTowers( { storeys = 15, each = 4.2, towers = [ [ - 36, - 4, 31 ], [ 24, 12, 27 ], [ 6, - 48, 29 ], [ 66, - 34, 26 ] ] as ReadonlyArray<readonly [ number, number, number ]>, bridges = [ 2, 3, 7, 8, 9 ] } = {} ): Skeleton {

	const surfaces: Curved[] = [], floors: Skeleton[ 'floors' ] = [];
	for ( let k = 0; k <= storeys; k ++ ) {

		// ( an egg: broadest a third of the way up, and its head comes in fast )
		const y = k * each, t = k / storeys, r = ( w: number ) => w * Math.sqrt( Math.max( 0.02, 1 - ( Math.max( 0, t - 0.28 ) / 0.8 ) ** 2 - 0.16 * Math.max( 0, 0.28 - t ) ) ) * ( 1 + 0.02 * Math.sin( 5 * t ) ), near = bridges.includes( k ) ? 9 : k < 2 ? 5 : 1.6;
		const field = ( x: number, z: number ) => { let s = 0; for ( const [ a, b, w ] of towers ) { const d = Math.hypot( ( x - a ) * 0.92, z - b ) - r( w ); s += Math.exp( - d / near ); } return near * Math.log( s ); }, rings = outlines( field, [ - 90, 110, - 100, 60 ], 1.6, ( long ) => Math.max( 24, Math.round( long / 4.5 ) ) );
		for ( const ring of rings ) {

			const path = ring.map( ( [ x, z ] ): Vec => [ x, y, z ] ), high = 1.55, n = ring.length;
			surfaces.push( { of: 'band', lines: ribbon( path, [ [ - 1.6, - 0.32 ], [ - 0.5, - 0.36 ], [ 0.1, - 0.2 ], [ 0.42, 0.35 ], [ 0.3, high - 0.2 ], [ 0.02, high ], [ - 0.4, high - 0.12 ], [ - 1.6, high - 0.3 ] ], n, true ), round: true, thick: 0.1 } );
			floors.push( slab( k === storeys ? 'top' : 'floor', ring.map( ( [ x, z ], i ): Point => { const [ a, b ] = [ ring[ ( i + n - 1 ) % n ], ring[ ( i + 1 ) % n ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1; return [ x + ( b[ 1 ] - a[ 1 ] ) / l * 0.5, z - ( b[ 0 ] - a[ 0 ] ) / l * 0.5 ]; } ), y, 0.3 ) );
			if ( k < storeys ) surfaces.push( { of: 'glass', lines: ribbon( path, [ [ - 1.7, high - 0.3 ], [ - 1.7, each - 0.3 ] ], n, true ), round: true, thick: 0.02, bare: true, nets: [ { of: 'glass', net: { as: 'squares', long: 1.5, tall: each } } ] } );

		}

	}
	return bones( { surfaces, floors } );

}

/** A tower of the same oval floor over and over, each turned a little further than the one under it, with a balcony all round every one. The turning is slow at the foot and the head and fast between. */
export function turnedTower( { storeys = 56, each = 3.05, wide = 44, deep = 31, turned = 209 } = {} ): Skeleton {

	const H = storeys * each, all = turned * Math.PI / 180, turnAt = ( t: number ) => { const s = Math.max( 0, Math.min( 1, ( t - 0.08 ) / 0.8 ) ); return all * ( 0.1 * t + 0.9 * s * s * ( 3 - 2 * s ) ); }, rings = 57, body = ( off: number ) => Array.from( { length: rings }, ( _, k ) => { const t = k / ( rings - 1 ); return oval( [ 0, 0.02 + H * t, 0 ], wide / 2 - off, deep / 2 - off, 24, { turn: turnAt( t ), power: 2.15 } ); } ), n = storeys;
	return bones( {
		surfaces: [
			{ of: 'balconies', lines: body( 0 ), round: true, thick: 0.1, bare: true, ribs: [ { of: 'slab', way: 'along', count: n + 1, deep: [ 1.9 ], wide: [ 0.2 ] } ], nets: [], trails: Array.from( { length: n }, ( _, k ) => ( { of: 'rail', line: Array.from( { length: 24 }, ( _, i ): Point => [ i / 24, ( k + 0.36 ) / n ] ), closed: true, out: - 0.06 } ) ) },
			{ of: 'inner', lines: body( 1.85 ), round: true, thick: 0.1, bare: true, nets: [ { of: 'panes', net: { as: 'squares', long: 1.5, tall: each } } ], ribs: [ { of: 'divide', way: 'across', count: 16, deep: [ 1.6 ], wide: [ 0.18 ], out: [ 1.55 ] } ] },
			{ of: 'core', lines: body( 6 ), round: true, thick: 0.1 },
		],
	} );

}

/** An arena as large as a hill, round as a tyre, under a skin of rhombs blown up with air. */
export function arena( { long = 258, wide = 227, high = 50 } = {} ): Skeleton {

	const side: ReadonlyArray<readonly [ number, number ]> = [ [ - 15, 4 ], [ - 8, 8 ], [ - 2.2, 15 ], [ 0, 22.5 ], [ - 1.6, 31 ], [ - 7, 39 ], [ - 16, 45.4 ], [ - 28, 49 ], [ - 42, high ], [ - 56, 49.2 ] ], lines = side.map( ( [ o, y ] ) => oval( [ 0, y, 0 ], long / 2 + o, wide / 2 + o, 40, { power: 2.35 } ) );
	return bones( {
		surfaces: [
			{ of: 'foil', lines, round: true, thick: 0.4, bare: true, nets: [ { of: 'foil', net: { as: 'rhombs', long: 9.2, tall: 4.1 } } ], rims: [ 'first' ] },
			{ of: 'behind', lines: side.slice( 0, 8 ).map( ( [ o, y ] ) => oval( [ 0, y, 0 ], long / 2 + o - 3, wide / 2 + o - 3, 40, { power: 2.35 } ) ), round: true, thick: 0.3 },
			{ of: 'foot', lines: ( [ [ - 21, - 0.2 ], [ - 21, 4.2 ], [ - 21, 4.2 ], [ - 14, 4.4 ] ] as const ).map( ( [ o, y ] ) => oval( [ 0, y, 0 ], long / 2 + o, wide / 2 + o, 40, { power: 2.35 } ) ), round: true, thick: 0.2, nets: [ { of: 'gates', net: { as: 'squares', long: 3, tall: 4.2, within: [ 0, 1, 0, 0.38 ] } } ], bare: true },
		],
		posts: Array.from( { length: 48 }, ( _, k ) => { const p = oval( [ 0, 0, 0 ], long / 2 - 12, wide / 2 - 12, 48, { power: 2.35 } )[ k ]; return { of: 'column', foot: p, head: [ p[ 0 ], 6.5, p[ 2 ] ] as Vec, radius: 0.35, corner: false }; } ),
	} );

}
