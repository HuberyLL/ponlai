// White and flowing buildings that go round something: a saucer on a stem with its ramp, a wound band that widens as it
// climbs, floors with bands round them that flow from one tower to the next, a tower that turns, an arena under foil.
// Each is a skeleton with its numbers: where the drawn curves run and what lies on them, never of what.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Curved, type Skeleton, bones, cornered, curveThrough, outlines, oval, ribbon, turnedBody } from '../../../../packages/render/building.ts';
import { disc, slab, upright } from './Shapes.ts';


/** A saucer on a stem: 16 m high and 50 m across, one stem 9 m thick, a band of glass all round that leans out, and a ramp that winds up to it. */
export function saucer( { across = 50, high = 16, stem = 4.4 } = {} ): Skeleton {

	const R = across / 2, H = high, low: Point[] = [ [ stem, - 0.4 ], [ stem, 1.2 ], [ stem + 0.35, 2.3 ], [ stem + 1.7, 3.15 ], [ 0.4 * R, 3.8 ], [ 0.54 * R, 4.75 ], [ 0.64 * R, 6 ], [ 0.69 * R, 7.35 ] ], glass: Point[] = [ [ 0.69 * R, 7.4 ], [ 0.8 * R, 9.75 ], [ 0.905 * R, 12.1 ] ], up: Point[] = [ [ 0.91 * R, 12.15 ], [ 0.95 * R, 13.9 ], [ R, H - 0.08 ], [ R, H - 0.08 ], [ 0.994 * R, H ], [ 0.994 * R, H ], [ 0.9 * R, H - 0.2 ], [ 0.6 * R, H + 0.3 ], [ 0.3 * R, H + 0.7 ], [ 0.02, H + 0.85 ] ];
	// ( the ramp leaves the square, turns back, climbs in a high loop and comes down into the band of glass )
	const way: Vec[] = [ [ - 62, 0.05, 72 ], [ - 47, 1.4, 65.5 ], [ - 31, 3, 57.5 ], [ - 16, 4.4, 49.5 ], [ - 6, 5.1, 43 ], [ - 2.9, 5.4, 36 ], [ - 7, 6, 30.8 ], [ - 14, 7.5, 29 ], [ - 22, 9.4, 30.5 ], [ - 29.3, 11, 28 ], [ - 28.5, 11.6, 21.5 ], [ - 21.5, 11.3, 18.8 ], [ - 14.5, 10.2, 17.6 ], [ - 9, 8.8, 14.8 ] ], wide = 2.6, belly: Point[] = [ [ - wide - 0.12, 0.02 ], [ - wide - 0.12, 0.02 ], [ - wide - 0.12, - 0.16 ], [ - wide - 0.12, - 0.16 ], [ - 0.62 * wide, - 0.62 ], [ 0, - 0.74 ], [ 0.62 * wide, - 0.62 ], [ wide + 0.12, - 0.16 ], [ wide + 0.12, - 0.16 ], [ wide + 0.12, 0.02 ] ], line = curveThrough( way ), rail = ( s: number, of: string ): Curved => ( { of, lines: ribbon( way, [ [ s * wide, 0.05 ], [ s * wide, 1 ] ], 80 ), thick: 0.02, bare: true, nets: [ { of: 'rail panel', net: { as: 'squares', long: 2.4, tall: 1 } } ], trails: [ { of: 'hand rail', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 1 ] ), out: 0 } ] } );
	return bones( {
		surfaces: [
			{ of: 'shell', lines: turnedBody( low, { n: 24 } ), round: true, ends: { first: 'upright' }, thick: 0.4 },
			{ of: 'shell', lines: turnedBody( up, { n: 24 } ), round: true, ends: { last: 'level' }, thick: 0.4 },
			{ of: 'window', lines: turnedBody( glass, { n: 24 } ), round: true, thick: 0.1, bare: true, nets: [ { of: 'window', net: { as: 'squares', long: 2.05, tall: 1.8 }, out: 0 } ] },
			{ of: 'ramp', lines: ribbon( way, belly, 80 ), thick: 0.3 }, { of: 'way', lines: ribbon( way, [ [ wide, 0.04 ], [ - wide, 0.04 ] ], 80 ), thick: 0.1 }, rail( 1, 'rail' ), rail( - 1, 'rail' ),
		],
		floors: [ slab( 'floor', disc( 0.69 * R - 0.3 ), 7.4, 0.3 ), slab( 'ceiling', disc( 0.88 * R ), 12.4, 0.25 ), slab( 'pool', disc( 11.5 ), 0.06, 0.05 ) ],
		posts: [ { of: 'pier', foot: [ line( 0.51 )[ 0 ], 0, line( 0.51 )[ 2 ] ], head: [ line( 0.51 )[ 0 ], line( 0.51 )[ 1 ] - 0.5, line( 0.51 )[ 2 ] ], radius: 0.6, wide: [ 0.35, 0.6 ], corner: false }, { of: 'column', foot: [ line( 0.72 )[ 0 ], 0, line( 0.72 )[ 2 ] ], head: [ line( 0.72 )[ 0 ], line( 0.72 )[ 1 ] - 0.5, line( 0.72 )[ 2 ] ], radius: 0.95, corner: false } ],
	} );

}

/** A round hall round which one band winds four times, wider with every turn, on a long low band that joins it to a smaller round house. Inside a ramp goes round an open court under a dome of glass. */
export function woundHall(): Skeleton {

	const [ X, Z ] = [ 15, - 4 ], turns = 4, base = 8.6, each = 4.35, top = base + each * turns, spiral = ( t: number, r: number ): Vec => { const a = 2 * Math.PI * turns * t - 2.6; return [ X + r * Math.sin( a ), base + each * turns * t, Z + r * Math.cos( a ) ]; }, side = ( t: number ) => 14.6 + 4 * t, wound = ( r: ( t: number ) => number, up = 0, n = 97 ) => Array.from( { length: n }, ( _, k ): Vec => { const p = spiral( k / ( n - 1 ), r( k / ( n - 1 ) ) ); return [ p[ 0 ], p[ 1 ] + up, p[ 2 ] ]; } );
	const round = ( of: string, at: Point, line: readonly Point[], more: Partial<Curved> = {} ): Curved => ( { of, round: true, thick: 0.3, lines: turnedBody( line, { at: [ at[ 0 ], 0, at[ 1 ] ], n: 24 } ), ...more } ), house: Point = [ - 21, 2 ], glass = ( of: string, tall: number, long = 1.5 ) => ( { bare: true, thick: 0.05, nets: [ { of, net: { as: 'squares' as const, long, tall } } ] } );
	// ( the long band: along the street, round the hall on the right and round the smaller house on the left )
	const low: Vec[] = [ [ - 33, 0, - 20 ], [ - 34, 0, - 6 ], [ - 33.5, 0, 6 ], [ - 30, 0, 13.4 ], [ - 22, 0, 16.2 ], [ - 14, 0, 14.6 ], [ - 4, 0, 14.2 ], [ 6, 0, 16.4 ], [ 15, 0, 18 ], [ 26, 0, 15.6 ], [ 33.5, 0, 8.6 ], [ 36, 0, - 4 ], [ 35.4, 0, - 20 ] ];
	// ( a terrace with four corners, one of them pointing up the street )
	const prow = cornered( [ [ 1.5, 14.2 ], [ 13.8, 1 ], [ 2.5, - 13.6 ], [ - 15.4, 3.4 ] ] as Point[] ), terrace = cornered( [ [ 0.8, 10.6 ], [ 1, 10.6 ], [ 1.03, 13 ], [ 1.005, 13 ], [ 0.985, 11.6 ] ] as Point[] ).map( ( [ k, y ] ) => prow.map( ( [ x, z ] ): Vec => [ house[ 0 ] + k * x, y, house[ 1 ] + k * z ] ) );
	return bones( {
		surfaces: [
			{ of: 'band', lines: ribbon( wound( side ), cornered( [ [ - 1.6, 0 ], [ 0, 0 ], [ 0.45, 3.3 ], [ 0.15, 3.3 ], [ 0.05, 2.4 ] ] as Point[] ), 193 ), thick: 0.3 }, round( 'band', [ X, Z ], cornered( [ [ 17.4, top - 0.2 ], [ 18.75, top - 0.2 ], [ 19.2, top + 3.2 ], [ 18.8, top + 3.2 ], [ 18.7, top + 2 ] ] as Point[] ) ),
			{ of: 'slot', lines: ribbon( wound( ( t ) => side( t ) - 0.4, 3 ), [ [ 0, 0 ], [ 0.1, 1.6 ] ], 193 ), ...glass( 'slot', 1.6 ) },
			{ of: 'band', lines: ribbon( low, cornered( [ [ - 2.6, 3.9 ], [ 0, 3.9 ], [ 0.14, 8.6 ], [ - 0.2, 8.6 ], [ - 0.25, 7.6 ] ] as Point[] ), 97 ), thick: 0.3 },
			{ of: 'slot', lines: ribbon( low, [ [ - 2.6, 0 ], [ - 2.6, 3.9 ] ], 97 ), ...glass( 'street', 3.9, 2.4 ) }, { of: 'drum', lines: ribbon( low.slice( 0, 6 ), [ [ - 2.2, - 0.1 ], [ - 2.2, 4 ] ], 48 ), thick: 0.3 }, { of: 'drum', lines: ribbon( low.slice( 9 ), [ [ - 2.2, - 0.1 ], [ - 2.2, 4 ] ], 32 ), thick: 0.3 },
			round( 'slot', house, [ [ 9, 8 ], [ 9, 11.4 ] ], glass( 'slot', 1.7 ) ), { of: 'band', round: true, thick: 0.3, lines: terrace }, round( 'slot', house, [ [ 8.4, 11 ], [ 8.4, 15.4 ] ], glass( 'slot', 1.8 ) ), round( 'brim', house, cornered( [ [ 8.6, 15.2 ], [ 11, 15.5 ], [ 11.1, 16 ], [ 8, 16.3 ], [ 0.02, 16.5 ] ] as Point[] ) ),
			// ( inside: a ramp whose edge toward the court is a parapet, and the wall it goes along )
			{ of: 'ramp', lines: ribbon( wound( () => 8.4, - 0.9, 97 ), cornered( [ [ 7.6, 0.05 ], [ 0.12, 0.05 ], [ 0.05, 1 ], [ - 0.12, 0.95 ], [ 0, - 0.35 ], [ 0.6, - 0.55 ], [ 7.6, - 0.45 ] ] as Point[] ), 193 ), thick: 0.05 }, round( 'drum', [ X, Z ], [ [ 13.3, 0 ], [ 13.5, base - 0.4 ], [ 17.5, top + 2 ] ] ),
			round( 'dome', [ X, Z ], [ [ 8.6, top + 2.3 ], [ 6.8, top + 4 ], [ 3.8, top + 5.2 ], [ 0.05, top + 5.6 ] ], { ...glass( 'dome', 1.9, 1.9 ), ribs: [ { of: 'spoke', way: 'across', count: 12, deep: [ 0.7, 0.6, 0.4 ], wide: [ 0.3, 0.2 ] } ] } ),
			upright( 'behind', [ - 30, - 21 ], [ 6, - 21 ], 0, [ [ 0, 41 ], [ 1, 41 ] ] ), upright( 'behind', [ - 30, - 33 ], [ - 30, - 21 ], 0, [ [ 0, 41 ], [ 1, 41 ] ] ), upright( 'behind', [ 6, - 21 ], [ 6, - 33 ], 0, [ [ 0, 41 ], [ 1, 41 ] ] ),
		],
		floors: [ slab( 'roof', [ [ - 33, - 20 ], [ - 33, 6 ], [ - 29, 13 ], [ - 22, 15 ], [ - 14, 13.6 ], [ - 4, 13.2 ], [ 6, 14.6 ], [ 15, 16.6 ], [ 26, 14 ], [ 33, 8 ], [ 35, - 20 ] ], 7.8, 0.4, [ disc( 13.9, 32, [ X, Z ] ).reverse() ] ), slab( 'roof', disc( 18.6, 48, [ X, Z ] ), top + 2.2, 0.4, [ disc( 8.5, 32, [ X, Z ] ).reverse() ] ), slab( 'roof', prow.filter( ( _, k ) => k % 2 === 0 ).map( ( [ x, z ] ): Point => [ house[ 0 ] + 0.98 * x, house[ 1 ] + 0.98 * z ] ), 11.9, 0.4 ), slab( 'court', disc( 13.2, 32, [ X, Z ] ), 0.14, 0.2 ), slab( 'floor', [ [ - 32, - 20 ], [ - 32, 6 ], [ - 29, 11 ], [ - 22, 13 ], [ 26, 12 ], [ 33, - 20 ] ], 0.12, 0.2 ) ],
	} );

}

/** Towers like eggs, storey over storey, each with a smooth band round it; where two come near, a floor of the one flows into that of the other, up to the floor `joined`. */
export function flowingTowers( { storeys = 15, each = 4.2, towers = [ [ - 46, - 4, 31 ], [ 30, 10, 29 ], [ - 6, - 66, 28 ], [ 82, - 40, 26 ] ] as ReadonlyArray<readonly [ number, number, number ]>, joined = 4 } = {} ): Skeleton {

	const surfaces: Curved[] = [], floors: Skeleton[ 'floors' ] = [], area = [ - 105, 135, - 115, 65 ] as const, close = ( long: number ) => Math.max( 24, Math.round( long / 4.5 ) );
	/** how far inside the edge of a floor a place lies; an egg is broadest a third of the way up, and its head comes in fast */
	const inside = ( k: number ) => {

		const t = k / storeys, r = Math.sqrt( Math.max( 0.02, 1 - ( Math.max( 0, t - 0.28 ) / 0.765 ) ** 2 - 0.16 * Math.max( 0, 0.28 - t ) ) ) * ( 1 + 0.02 * Math.sin( 5 * t ) ), near = k <= joined ? 14.5 - 0.5 * k : k === joined + 1 ? 6 : 1.6;
		return ( x: number, z: number ) => { let s = 0; for ( const [ a, b, w ] of towers ) s += Math.exp( ( w * r - Math.hypot( ( x - a ) * 0.92, z - b ) ) / near ); return near * Math.log( s ); };

	}, fields = Array.from( { length: storeys + 1 }, ( _, k ) => inside( k ) );
	for ( let k = 0; k <= storeys; k ++ ) {

		const y = k * each, field = fields[ k ], next = fields[ k + 1 ];
		for ( const ring of outlines( field, area, 1.6, close ) ) {

			const n = ring.length;
			// ( a white band as tall as a breast and a beam together, that leans out over the glass below )
			if ( k ) surfaces.push( { of: 'band', lines: ribbon( ring.map( ( [ x, z ] ): Vec => [ x, y, z ] ), [ [ - 1.7, - 0.6 ], [ - 0.4, - 0.95 ], [ 0.3, - 0.9 ], [ 0.5, - 0.6 ], [ 0.4, 0.35 ], [ 0.16, 1.1 ], [ - 0.1, 1.2 ], [ - 0.4, 1.12 ], [ - 0.45, 0.02 ] ], n, true ), round: true, thick: 0.1 } );
			floors.push( slab( k === storeys ? 'top' : 'floor', ring.map( ( [ x, z ], i ): Point => { const [ a, b ] = [ ring[ ( i + n - 1 ) % n ], ring[ ( i + 1 ) % n ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1; return [ x + ( b[ 1 ] - a[ 1 ] ) / l * 0.5, z - ( b[ 0 ] - a[ 0 ] ) / l * 0.5 ]; } ), y, 0.3 ) );

		}
		// ( the glass of a storey stands under the floor above, where that is the smaller of the two )
		if ( next ) for ( const ring of outlines( ( x, z ) => Math.min( field( x, z ), next( x, z ) ) - 1.5, area, 1.6, close ) ) surfaces.push( { of: 'glass', lines: ribbon( ring.map( ( [ x, z ] ): Vec => [ x, y, z ] ), [ [ 0, 0 ], [ 0, each - 0.5 ] ], ring.length, true ), round: true, thick: 0.02, bare: true, nets: [ { of: 'glass', net: { as: 'squares', long: 1.5, tall: each } } ] } );
		// ( and over the last one is a cap of glass )
		else for ( const ring of outlines( ( x, z ) => field( x, z ) - 1, area, 1.6, close ) ) { const [ a, b ] = ring.reduce( ( [ u, w ], [ x, z ] ) => [ u + x / ring.length, w + z / ring.length ], [ 0, 0 ] ); surfaces.push( { of: 'cap', lines: [ [ 1, 0.4 ], [ 0.94, 1.7 ], [ 0.7, 2.9 ], [ 0.38, 3.6 ], [ 0.02, 3.8 ] ].map( ( [ k, up ] ) => ring.map( ( [ x, z ] ): Vec => [ a + k * ( x - a ), y + up, b + k * ( z - b ) ] ) ), round: true, thick: 0.02, bare: true, nets: [ { of: 'cap', net: { as: 'triangles', long: 2.2, tall: 2 } } ] } ); }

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

/** An arena as large as a hill, round as a tyre, under a skin of cushions blown up with air: their joints run level round it one way, and climb it aslant the other. */
export function arena( { long = 258, wide = 227, high = 50 } = {} ): Skeleton {

	const side: ReadonlyArray<readonly [ number, number ]> = [ [ - 15, 4 ], [ - 8, 8 ], [ - 2.2, 15 ], [ 0, 22.5 ], [ - 1.6, 31 ], [ - 7, 39 ], [ - 16, 45.4 ], [ - 28, 49 ], [ - 42, high ], [ - 56, 49.2 ] ], lines = side.map( ( [ o, y ] ) => oval( [ 0, y, 0 ], long / 2 + o, wide / 2 + o, 40, { power: 2.35 } ) );
	return bones( {
		surfaces: [
			{ of: 'foil', lines, round: true, thick: 0.4, bare: true, nets: [ { of: 'foil', net: { as: 'squares', long: 11.5, tall: 4.1, lean: 13 } } ], rims: [ 'first' ] },
			{ of: 'behind', lines: side.slice( 0, 8 ).map( ( [ o, y ] ) => oval( [ 0, y, 0 ], long / 2 + o - 3, wide / 2 + o - 3, 40, { power: 2.35 } ) ), round: true, thick: 0.3 },
			{ of: 'foot', lines: ( [ [ - 21, - 0.2 ], [ - 21, 4.2 ], [ - 21, 4.2 ], [ - 14, 4.4 ] ] as const ).map( ( [ o, y ] ) => oval( [ 0, y, 0 ], long / 2 + o, wide / 2 + o, 40, { power: 2.35 } ) ), round: true, thick: 0.2, nets: [ { of: 'gates', net: { as: 'squares', long: 3, tall: 4.2, within: [ 0, 1, 0, 0.38 ] } } ], bare: true },
		],
		posts: Array.from( { length: 48 }, ( _, k ) => { const p = oval( [ 0, 0, 0 ], long / 2 - 12, wide / 2 - 12, 48, { power: 2.35 } )[ k ]; return { of: 'column', foot: p, head: [ p[ 0 ], 6.5, p[ 2 ] ] as Vec, radius: 0.35, corner: false }; } ),
	} );

}
