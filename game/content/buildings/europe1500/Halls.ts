// The age of steam: halls of iron and glass, a mill, a gasworks.
//
// A hall is one span said again and again ( render/building/plan/Spans.ts ): a station's great arch, the light roof
// of a street of shops, the bent ribs of a house for palms. What holds water, steam or gas is a vessel
// ( render/building/plan/Vessels.ts ). The brick round them is planned as any block in bays.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type LeadPlan, Leads, type LedTo, ORDERS, SPANS, type Skeleton, type Wall, bones, box, carried, drum, gridded, ironLadder, mainOn, moveOut, moved, parted, pieces, pilastered, ranged, ringWalk, ringWall, roofed, roundPath, sideOf, spanAlong, spanHall, spanPoints, spanScreen, spanned, stepsUp, skeletonsTogether as together, walkRound, walledAs } from '../../../../packages/render/building.ts';
import type { Piped } from './Building.ts';
import { level, runsOn } from './Palaces.ts';

const { corinthian, ionic } = ORDERS;
export interface Station { wide: number; bay: number; bays: number; platforms: readonly ( readonly [ from: number, to: number ] )[] }
/** The roof of a great station: one arch from wall to wall, that stands on the platforms themselves; brick walls with openings between its feet; a screen of glass over the far end; platforms and rails. */
export function trainShed( { wide, bay, bays, platforms }: Station ): Skeleton {

	const span = SPANS.greatArch, long = bays * bay, hall = spanHall( { span, wide, bay, bays, foot: 0, between: 2, skins: [ { from: 0.155, to: 0.315, as: 'sheet', apart: bay / 2 }, { from: 0.315, to: 0.685, as: 'glass', apart: 0.62, most: 1.25, over: 0.22 }, { from: 0.685, to: 0.845, as: 'sheet', apart: bay / 2 } ], purlins: { every: 2, size: [ 0.34, 0.2 ], truss: { every: 1, deep: 1.1 } } } );
	const all: Skeleton[] = [ hall ];
	// ---- the walls between the arches' feet: pillars and pointed openings, a string, a parapet
	for ( const e of [ - 1, 1 ] ) {

		const x = e * ( wide / 2 + 0.35 ), run = ( from: number, to: number, y: number, high: number, thick: number, of: string, off = 0 ) => { const p: Vec = [ x + e * off, y, from ], q: Vec = [ x + e * off, y, to ]; return walledAs( e > 0 ? { from: q, to: p, thick, head: level( Math.abs( to - from ), high ) } : { from: p, to: q, thick, head: level( Math.abs( to - from ), high ) }, of ); };
		const wall = run( 0, - long, 0, 8.4, 0.9, 'station wall' ), at = Array.from( { length: bays }, ( _, k ) => [ 0.3, 0.7 ].map( ( t ) => ( k + t ) * bay ) ).flat();
		wall.holes = at.map( ( s ) => ( { at: s, wide: 2.1, foot: 2.6, head: 5.2, arch: 'pointed' as const, rise: 1.6, ring: 0.4 } ) );
		all.push( bones( { walls: [ wall ], bands: [ { of: 'pale string', on: [ run( 0, - long, 2.3, 9, 0.9, 'run' ) ], at: 0, size: 2.4, inside: true }, { of: 'pale string', on: [ run( 0, - long, 7.7, 9, 0.9, 'run' ) ], at: 0, size: 3, inside: true } ] } ) );

	}
	// ---- the far end
	all.push( spanScreen( { span, wide: wide - 0.6, foot: 0, z: - long - 0.5, from: 9.5, apart: 1.55, rows: 1.9, of: 'screen' } ), bones( { bars: [ { as: 'beam', of: 'screen girder', from: [ - wide / 2, 9.2, - long - 0.5 ], to: [ wide / 2, 9.2, - long - 0.5 ], high: 0.7, wide: 0.5 }, ...[ - 0.3, - 0.1, 0.1, 0.3 ].map( ( t ) => ( { as: 'strut' as const, of: 'screen girder', from: [ t * wide, 9.2, - long - 0.3 ] as Vec, to: [ t * wide, spanPoints( span.upper, 100 )[ Math.round( 100 * ( t + 0.5 ) ) ][ 1 ] * wide - 0.4, - long - 0.3 ] as Vec, high: 0.5, wide: 0.3, off: [ 0, 0, 1 ] as Vec } ) ) ] } ) );
	all.push( bones( { posts: [ 1, 2, 3, 4, 5 ].map( ( k ) => ( { of: 'station pier', foot: [ - wide / 2 + wide * k / 6, 0, - long - 0.5 ] as Vec, head: [ - wide / 2 + wide * k / 6, 8.9, - long - 0.5 ] as Vec, radius: 0.4, corner: false, wide: [ 0.4, 0.4 ] as const, way: [ 1, 0, 0 ] as Vec } ) ) } ) );
	// ---- platforms, rails, lamps
	for ( const [ a, b ] of platforms ) all.push( bones( { floors: [ { as: 'floor', of: 'platform', corners: [ [ a, 1 ], [ b, 1 ], [ b, - long - 6 ], [ a, - long - 6 ] ], holes: [], top: 0, thick: 0.95, way: [ 1, 0, 0 ] } ] } ), pieces( 'platform lamp', b - a < 5 ? [] : Array.from( { length: Math.floor( bays / 2 ) + 1 }, ( _, k ) => [ [ ( a + b ) / 2, 0, - ( 2 * k + 0.6 ) * bay ], [ 0, 0, 1 ] ] as const ) ) );
	const tracks = platforms.slice( 1 ).flatMap( ( [ a ], i ) => { const from = platforms[ i ][ 1 ], m = Math.max( 1, Math.round( ( a - from ) / 3.6 ) ); return Array.from( { length: m }, ( _, k ) => from + ( a - from ) * ( k + 0.5 ) / m ); } );
	for ( const x of tracks ) all.push( bones( { bars: [ ...[ - 0.7175, 0.7175 ].map( ( d ) => ( { as: 'beam' as const, of: 'rail iron', from: [ x + d, - 0.82, 1 ] as Vec, to: [ x + d, - 0.82, - long - 6 ] as Vec, high: 0.15, wide: 0.07 } ) ), ...Array.from( { length: Math.round( ( long + 6 ) / 0.75 ) }, ( _, k ) => ( { as: 'beam' as const, of: 'sleeper', from: [ x - 1.3, - 0.95, 0.6 - 0.75 * k ] as Vec, to: [ x + 1.3, - 0.95, 0.6 - 0.75 * k ] as Vec, high: 0.13, wide: 0.25 } ) ) ] } ) );
	all.push( bones( { floors: [ { as: 'floor', of: 'ballast', corners: [ [ - wide / 2, 1 ], [ wide / 2, 1 ], [ wide / 2, - long - 6 ], [ - wide / 2, - long - 6 ] ], holes: [], top: - 0.98, thick: 0.2, way: [ 1, 0, 0 ] } ] } ), pieces( 'station clock', [ [ [ 0, 11.6, - long + 0.2 ], [ 0, 0, 1 ] ] ] ) );
	return together( ...all );

}

/** A street of shops under glass: two fronts that face one another, each of shops, a gallery of windows and one more storey between flat columns, a light rib over every bay. Seen along it: the street goes to - z. */
export function shoppingArcade( { wide, bay, bays, storeys: [ a, b, c ] }: { wide: number; bay: number; bays: number; storeys: readonly [ number, number, number ] } ): Skeleton {

	const long = bays * bay, high = a + b + c, all: Skeleton[] = [];
	for ( const e of [ - 1, 1 ] ) {

		// ( a block whose front is the side to the street )
		const on = box( long, 4, [ 0, - wide / 2 - 2 ] ), order = ionic, d = 0.52, places = Array.from( { length: bays + 1 }, ( _, k ) => k * bay ).map( ( v ) => Math.min( long - 0.26, Math.max( 0.26, v ) ) ), all1: Skeleton[] = [];
		all1.push( ranged( { on, of: [ 'marbled', null, null, null ], thick: 0.45, bays: [ bays, 0, 0, 0 ], tiers: [ { high: a, of: [ 'marbled', null, null, null ], rows: [ { as: 'arched shop', wide: bay - 1.4, high: a - 1.45 - ( bay - 1.4 ) / 2 - 0.5, foot: 0.5, arch: 'arc', rise: ( bay - 1.4 ) / 2, ring: 0, bays: ( k ) => k % 3 !== 1 }, { as: 'arched shop door', wide: bay - 1.4, high: a - 1.45 - ( bay - 1.4 ) / 2, foot: 0.02, arch: 'arc', rise: ( bay - 1.4 ) / 2, ring: 0, bays: ( k ) => k % 3 === 1 } ] }, { high: b, of: [ 'fine', null, null, null ], rows: [ { as: 'arcade window', wide: 1.5, high: b - 2.35, foot: 0.85, arch: 'arc', rise: 0.75, ring: 0 } ] }, { high: c, of: [ 'fine', null, null, null ], rows: [ { as: 'arcade upper window', wide: 1.35, high: c - 2.1, foot: 0.95, ring: 0, rests: 0.12 } ] } ] } ) );
		all1.push( pilastered( on, [ places, null, null, null ], order, { foot: 0, high: a - 0.95 - 0.8, d, flat: 0.2, load: 0.75, pedestal: 0.8, round: false, of: 'marble flat' } ), pilastered( on, [ places, null, null, null ], corinthian, { foot: a, high: b - 0.86, d: 0.46, flat: 0.2, load: 0.75, round: false } ), pilastered( on, [ places, null, null, null ], corinthian, { foot: a + b, high: c - 1, d: 0.42, flat: 0.2, load: 0.8, round: false } ) );
		// ( over each arch a shell and a garland, on each column a lamp on a long arm )
		for ( let k = 0; k < bays; k ++ ) { const x = - long / 2 + ( k + 0.5 ) * bay; all1.push( pieces( 'garland', [ [ [ x, a + b - 1.02, - wide / 2 + 0.03 ], [ 0, 0, 1 ] ] ] ) ); }
		all1.push( pieces( 'globe lamp', places.slice( 1, - 1 ).map( ( v ) => [ [ - long / 2 + v, a - 0.55, - wide / 2 + 0.1 ], [ 0, 0, 1 ] ] as const ) ) );
		all.push( moved( together( ...all1 ), [ 0, 0, - long / 2 ], e < 0 ? - Math.PI / 2 : Math.PI / 2 ) );

	}
	// ---- the roof: a rib over every column, two light ones between, glass all over
	all.push( spanHall( { span: SPANS.shopArch, wide: wide + 0.1, bay, bays, foot: high, between: 2, skins: [ { from: 0, to: 1, as: 'glass', apart: 0.42, most: 0.9 } ], purlins: { every: 2, size: [ 0.09, 0.05 ] } } ) );
	all.push( bones( { floors: [ { as: 'floor', of: 'marble floor', corners: [ [ - wide / 2, 0 ], [ wide / 2, 0 ], [ wide / 2, - long ], [ - wide / 2, - long ] ], holes: [], top: 0.01, thick: 0.1, way: [ 1, 0, 0 ] } ] } ) );
	// ---- its far end: an arch, a fan of glass over it
	const end: Corner[] = box( wide, 0.8, [ 0, - long - 0.4 ] );
	all.push( carried( { on: end, of: 'fine', thick: 0.39, storeys: [ { high, opens: [ [ { as: 'bare', at: wide / 2, wide: 4, high: a - 0.7, foot: 0, ring: 0, rests: 0.12 }, { as: 'end window', at: wide / 2, wide: 1.9, high: b - 2.2, foot: a + 0.75, arch: 'arc', rise: 0.95, ring: 0 } ], undefined, [ { as: 'bare', at: wide / 2, wide: 4, high: a - 0.7, foot: 0, ring: 0, rests: 0.12 }, { as: 'end window', at: wide / 2, wide: 1.9, high: b - 2.2, foot: a + 0.75, arch: 'arc', rise: 0.95, ring: 0 } ] ] } ] } ), spanScreen( { span: SPANS.shopArch, wide: wide - 0.1, foot: high, z: - long - 0.1, from: high, apart: 0.9, rows: 1.2, of: 'screen' } ), pieces( 'station clock', [ [ [ 0, a + b + 0.5 * c + 0.2, - long + 0.06 ], [ 0, 0, 1 ] ] ], 0.5 ), pilastered( [ [ - wide / 2, - long ], [ wide / 2, - long ], [ wide / 2, - long - 1 ], [ - wide / 2, - long - 1 ] ], [ [ 0.5, wide / 2 - 2.35, wide / 2 + 2.35, wide - 0.5 ], null, null, null ], corinthian, { foot: a, high: b - 0.86, d: 0.46, flat: 0.2, load: 0.75, round: false } ), pilastered( [ [ - wide / 2, - long ], [ wide / 2, - long ], [ wide / 2, - long - 1 ], [ - wide / 2, - long - 1 ] ], [ [ 0.5, wide / 2 - 2.35, wide / 2 + 2.35, wide - 0.5 ], null, null, null ], ionic, { foot: 0, high: a - 0.95, d: 0.52, flat: 0.2, load: 0.75, round: false, of: 'marble flat' } ) );
	return together( ...all );

}

/** The right half of an upper line from its foot to its crown, as how far in and how high, metres. */
const halfOf = ( rise: number, wide: number, n: number, bulge = 1 ): Point[] => Array.from( { length: n + 1 }, ( _, k ): Point => { const a = Math.PI / 2 * k / n; return [ wide * ( 1 - Math.pow( Math.cos( a ), bulge ) ), rise * Math.sin( a ) ]; } );
/** A house for palms: a high middle, a low curve all round it and a second one on a row of upright windows, and two long wings with round ends; all of thin bent ribs on a low wall of stone. */
export function palmHouse( { long, middle: [ midLong, midWide, midHigh ], wing: [ wingWide, wingHigh ] }: { long: number; middle: readonly [ number, number, number ]; wing: readonly [ number, number ] } ): Skeleton {

	const foot = 1, all: Skeleton[] = [], rib = [ 0.26, 0.11 ] as const, between = { every: 3, chord: [ 0.12, 0.05 ] as const }, rails = { every: 3, size: [ 0.09, 0.05 ] as const }, apart = 0.3, half = midLong / 2, r = wingWide / 2;
	for ( const e of [ - 1, 1 ] ) {

		const on = box( ( long - midLong ) / 2, wingWide, [ e * ( half + ( long - midLong ) / 4 ), 0 ] ), way = roundPath( on, r - 0.01, 1.27, [ e > 0 ? 3 : 1 ] )[ 0 ];
		all.push( spanAlong( halfOf( wingHigh - foot, r, 10 ), way, foot, { chord: rib, between, apart, rails } ), bones( { walls: way.slice( 1 ).map( ( b, k ) => { const a = way[ k ]; return walledAs( { from: [ a.at[ 0 ] - a.out[ 0 ] * 0.15, 0, a.at[ 1 ] - a.out[ 1 ] * 0.15 ], to: [ b.at[ 0 ] - b.out[ 0 ] * 0.15, 0, b.at[ 1 ] - b.out[ 1 ] * 0.15 ], thick: 0.45, head: level( 1, foot ) }, 'plinth' ); } ) } ), bones( { bars: [ { as: 'purlin', of: 'ridge iron', from: [ e * half, wingHigh + 0.1, 0 ], to: [ e * ( long / 2 - r ), wingHigh + 0.1, 0 ], high: 0.22, wide: 0.3 } ] } ), pieces( 'finial', [ [ [ e * ( long / 2 - r ), wingHigh + 0.15, 0 ], [ 0, 0, 1 ] ] ] ) );

	}
	// ---- the middle: the low curve goes in so far and up to the walk, the high one from there to the ridge
	const inner = 6.6, walk = 8.9, glass = 1.9, on = box( midLong, midWide ), high = moveOut( on, () => - inner ), low = halfOf( walk - foot, inner * 1.18, 12 ).filter( ( [ x ] ) => x <= inner ), top = midHigh - walk - glass, wide = midWide / 2 - inner;
	low.push( [ inner, walk - foot ] );
	all.push( spanAlong( low, roundPath( on, inner - 0.02, 1.27 )[ 0 ], foot, { chord: rib, between, apart, rails } ), bones( { walls: ringWall( on, { high: foot, thick: 0.45, of: 'plinth' } ) } ), spanAlong( halfOf( top, wide, 10 ), roundPath( high, wide - 0.02, 1.27 )[ 0 ], walk + glass, { chord: rib, between, apart, rails } ) );
	for ( let i = 0; i < 4; i ++ ) { const s = sideOf( high, i ); all.push( bones( { fronts: [ gridded( s.put( 0.1, - 0.05, walk ), s.put( s.long - 0.1, - 0.05, walk ), s.out, parted( s.long - 0.2, 0.64 ), [ 0, glass ], () => 'upright glass', 'upright' ) ], bars: [ walk, walk + glass ].map( ( y ) => ( { as: 'purlin' as const, of: 'ridge iron', from: s.put( - 0.1, 0, y ), to: s.put( s.long + 0.1, 0, y ), high: 0.28, wide: 0.24 } ) ) } ), ( ( { rails: rr } ) => bones( { rails: rr } ) )( walkRound( high, [ i ], { top: walk + 0.12, deep: 0.7, thick: 0.06, rail: 0.85, of: 'walk' } ) ) ); }
	all.push( bones( { bars: [ { as: 'purlin', of: 'ridge iron', from: [ - midLong / 2 + inner + wide, midHigh + 0.1, 0 ], to: [ midLong / 2 - inner - wide, midHigh + 0.1, 0 ], high: 0.3, wide: 0.4 } ] } ), pieces( 'finial', [ - 1, 1 ].map( ( e ) => [ [ e * ( midLong / 2 - inner - wide ), midHigh + 0.2, 0 ], [ 0, 0, 1 ] ] as const ) ) );
	// ---- a porch of glass before each long side
	for ( const e of [ 1, - 1 ] ) {

		const w = 5.2, deep = 2.4, h = 4.3, z = midWide / 2 + deep, porch = together( bones( { fronts: [ gridded( [ - w / 2, 0.35, z ], [ w / 2, 0.35, z ], [ 0, 0, 1 ], [ 0, 1.3, 2.6, 3.9, 5.2 ], [ 0, 0.9, 2.9, h ], ( c, q ) => c === 1 || c === 2 ? [ 'glass door', '^', 'upright glass' ][ q ] : q ? 'upright glass' : 'iron panel', 'upright' ), ...[ - 1, 1 ].map( ( s ) => gridded( [ s * w / 2, 0.35, s > 0 ? z : midWide / 2 - 1.5 ], [ s * w / 2, 0.35, s > 0 ? midWide / 2 - 1.5 : z ], [ s, 0, 0 ], parted( deep + 1.5, 1 ), [ 0, 0.9, 2.9, h ], ( _, q ) => q ? 'upright glass' : 'iron panel', 'upright' ) ) ], posts: [ - 1, 1 ].map( ( s ) => ( { of: 'porch pilaster', foot: [ s * ( w / 2 + 0.1 ), 0, z ] as Vec, head: [ s * ( w / 2 + 0.1 ), h + 0.35, z ] as Vec, radius: 0.24, corner: false, wide: [ 0.22, 0.22 ] as const, way: [ 1, 0, 0 ] as Vec } ) ) } ), bones( { bands: [ { of: 'string', on: runsOn( box( w + 0.5, 2 * ( deep + 0.2 ) , [ 0, z - deep ] ), h + 0.3 ).slice( 0, 1 ), at: 0, size: 2 } ] } ), spanHall( { span: { ...SPANS.bentRib, upper: { as: 'arc', rise: 0.22 }, panels: 8 }, wide: w, bay: ( deep + 3 ) / 2, bays: 2, foot: h + 0.5, skins: [ { from: 0, to: 1, as: 'glass', apart } ], weight: 9 } ) );
		// ( the hall's first rib lies at z = 0: it is brought to the porch's front )
		const vault = { ...porch, bars: porch.bars.map( ( b ) => b.of?.startsWith( 'rib' ) ? { ...b, from: [ b.from[ 0 ], b.from[ 1 ], b.from[ 2 ] + z ] as Vec, to: [ b.to[ 0 ], b.to[ 1 ], b.to[ 2 ] + z ] as Vec } : b ), fronts: porch.fronts.map( ( f ) => f.of === 'glass' ? { ...f, from: [ f.from[ 0 ], f.from[ 1 ], f.from[ 2 ] + z ] as Vec, to: [ f.to[ 0 ], f.to[ 1 ], f.to[ 2 ] + z ] as Vec } : f ) };
		all.push( moved( vault, [ 0, 0, 0 ], e > 0 ? 0 : Math.PI ), moved( stepsUp( [ 0, 0.35, z + 0.4 ], [ 0, 0, 1 ], { wide: 3.4, high: 0.35, count: 2, tread: 0.34 } ), [ 0, 0, 0 ], e > 0 ? 0 : Math.PI ) );

	}
	// ---- on both ridges a lantern: a low row of upright panes under a small curve, that lets the damp out
	const ridge = ( from: number, to: number, y: number, w: number, h: number ) => { const on = box( to - from, w, [ ( from + to ) / 2, 0 ] ); for ( let i = 0; i < 4; i ++ ) { const s = sideOf( on, i ); all.push( bones( { fronts: [ gridded( s.put( 0, 0, y ), s.put( s.long, 0, y ), s.out, parted( s.long, 0.64 ), [ 0, h ], () => 'upright glass', 'upright' ) ] } ) ); } all.push( moved( spanHall( { span: { ...SPANS.bentRib, upper: { as: 'arc', rise: 0.3 }, panels: 8 }, wide: w + 0.2, bay: 1.27, bays: Math.max( 1, Math.round( ( to - from ) / 1.27 ) ), foot: y + h, skins: [ { from: 0, to: 1, as: 'glass', apart: 0.32 } ], weight: 9 } ), [ to, 0, 0 ], Math.PI / 2 ) ); };
	for ( const e of [ - 1, 1 ] ) ridge( e < 0 ? - long / 2 + r + 0.6 : half - 1, e < 0 ? - half + 1 : long / 2 - r - 0.6, wingHigh - 0.35, 2.7, 0.95 );
	ridge( - half + inner + wide - 1.2, half - inner - wide + 1.2, midHigh - 0.6, 4.4, 1.3 );
	return together( ...all );

}

/** What pipes are led along: sides of a house from its ground to its eaves, its windows and doors in the way. `on( side, a, y )`: a place on one. */
function leadsOn( house: Skeleton, ring: readonly Corner[], sides: readonly number[], high: number ): { leads: Leads; on: ( side: number, a: number, y: number ) => Vec } {

	const faces = sides.map( ( i ) => {

		const s = sideOf( ring, i ), at = s.put( 0, 0, 0 );
		return { at, along: s.along, up: [ 0, 1, 0 ] as Vec, long: s.long, high, but: house.openings.flatMap( ( { at: p, out, hole: { wide, foot, head, rise = 0 } } ) => {

			const d = [ p[ 0 ] - at[ 0 ], p[ 1 ], p[ 2 ] - at[ 2 ] ], away = d[ 0 ] * s.out[ 0 ] + d[ 2 ] * s.out[ 2 ], a = d[ 0 ] * s.along[ 0 ] + d[ 2 ] * s.along[ 2 ], w = wide / 2 + 0.16;
			return Math.abs( away ) < 0.3 && out[ 0 ] * s.out[ 0 ] + out[ 2 ] * s.out[ 2 ] > 0.9 ? [ [ a - w, a + w, p[ 1 ] - 0.25, p[ 1 ] + head - foot + rise + 0.3 ] as const ] : [];

		} ) };

	} );
	return { leads: new Leads( faces, 0.15 ), on: ( side, a, y ) => sideOf( ring, side ).put( a, 0, y ) };

}
/** What iron pipes are led as: water off a roof, one to a place; gas and steam, several side by side. */
const RAIN: LeadPlan = { of: 'rain', strands: [ { of: 'rain pipe', radius: 0.065 } ], off: 0.05, bend: 0.12, every: 1.83 }, FEED: LeadPlan = { of: 'feed', strands: [ { of: 'steam lead', radius: 0.11 }, { of: 'steam lead', radius: 0.11 }, { of: 'gas pipe', radius: 0.055 } ], gap: 0.09, off: 0.1, bend: 0.2, every: 2.2 }, DOWN: LedTo = { as: 'edge', edge: 'down' };

/** A chimney of brick, drawn in as it goes up, its head standing out again. */
export function brickChimney( [ x, z ]: Corner, high: number, r0: number, r1: number, of = 'chimney brick' ): Skeleton {

	const n = Math.round( high / 5.5 ), all: Skeleton[] = [], base = 0.12 * high, each = ( 0.94 * high - base ) / n;
	all.push( carried( { on: box( 2.5 * r0, 2.5 * r0, [ x, z ] ), of, thick: 0.6, storeys: [ { high: base, bands: [ { of: 'string', at: base - 0.35, size: 3 } ] } ] } ) );
	for ( let k = 0; k < n; k ++ ) all.push( carried( { on: { round: r0 + ( r1 - r0 ) * k / ( n - 1 ), at: [ x, z ] }, of, thick: 0.5, storeys: [ { high: each } ] }, base + k * each ) );
	let y = base + n * each;
	for ( const [ out, h ] of [ [ 0.18, 0.4 ], [ 0.36, 0.45 ], [ 0.52, 0.9 ], [ 0.3, 0.4 ] ] ) { all.push( carried( { on: { round: r1 + out, at: [ x, z ] }, of: 'chimney head', thick: 0.55, storeys: [ { high: h } ] }, y ) ); y += h; }
	return together( ...all );

}
export interface Mill { bays: readonly [ number, number ]; bay: number; storeys: readonly number[]; shed: { teeth: number; tooth: number; bays: number }; chimney: number }
/** A mill that spins and weaves: a tall block of five floors that is more window than wall, a tower with its stair and its water tank, the engine's house with high round windows, a chimney, and beside them a shed one floor high under a roof like a saw. */
export function cottonMill( { bays: [ nx, nz ], bay, storeys, shed, chimney }: Mill ): Piped {

	const W = nx * bay, D = nz * bay, on = box( W, D ), high = storeys.reduce( ( a, b ) => a + b, 0 ), all: Skeleton[] = [], window = ( h: number, foot = 0.95 ) => ( { as: 'mill window', wide: 0.68 * bay, high: h - foot - 0.75, foot, arch: 'arc' as const, rise: 0.16 * bay, ring: 0.24, rests: 0.12 } );
	all.push( ranged( { on, of: 'mill brick', thick: 0.55, bays: [ nx, nz, nx, nz ], tiers: storeys.map( ( h, k ) => ( { high: h, ...k ? { bands: [ { of: 'pale string', at: - 0.12, size: k === storeys.length - 1 ? 2.2 : 1.2 } ] } : {}, rows: [ window( h ) ] } ) ), head: { of: 'mill brick', thick: 0.4, high: 1.1 } } ), bones( { bands: [ { of: 'string', on: runsOn( on, high - 0.1 ), at: 0, size: 2.4 } ] } ), roofed( moveOut( on, () => - 0.5 ), high + 0.1, { closing: { as: 'hips' }, pitch: 6, eave: 0, rafter: 0.15, cover: 0.05 } ) );
	// ---- the tower at the corner: the same storeys, two more on them, a small dome of copper
	const t = 7.6, at: Corner = [ - W / 2 + t / 2 - 1.2, D / 2 - t / 2 + 1.2 ], tower = box( t, t, at ), up = high + 7.2;
	all.push( ranged( { on: tower, of: 'mill brick', thick: 0.6, bays: [ 2, 0, 0, 2 ], ends: 0.9, tiers: [ ...storeys.map( ( h, k ) => ( { high: h, ...k ? { bands: [ { of: 'pale string', at: - 0.12, size: 1.6 } ] } : {}, rows: [ { as: 'mill window', wide: 1.3, high: h - 1.9, foot: 1, arch: 'arc' as const, rise: 0.3, ring: 0.24 } ] } ) ), { high: 7.2, of: 'mill brick', bands: [ { of: 'string', at: 0.2, size: 2.6 } ] } ], head: { of: 'mill brick', thick: 0.5, high: 1.2 } } ), bones( { bands: [ { of: 'string', on: runsOn( tower, up - 0.3 ), at: 0, size: 3.4 } ] } ), ...[ 0, 1, 3 ].map( ( i ) => pieces( 'clock', i === 1 ? [] : [ [ sideOf( tower, i ).put( t / 2, 0.06, high + 3.8 ), sideOf( tower, i ).out ] ], 1.7 ) ) );
	for ( const [ sx, sz ] of [ [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] ) { const c: Corner = [ at[ 0 ] + sx * ( t / 2 - 0.55 ), at[ 1 ] + sz * ( t / 2 - 0.55 ) ]; all.push( carried( { on: box( 1.3, 1.3, c ), of: 'mill brick', thick: 0.3, storeys: [ { high: 2.6 } ], roof: { closing: { as: 'hips' }, pitch: 55, eave: 0.12, rafter: 0.08, cover: 0.05, of: 'copper' } }, up ) ); }
	const line: Point[] = [ [ 0, 2.9 ], [ 0.3, 2.9 ], ...Array.from( { length: 11 }, ( _, k ): Point => { const a = Math.PI / 2 * k / 10; return [ 0.3 + 3.4 * Math.sin( a ), 0.16 + 2.55 * Math.cos( a ) ]; } ) ];
	all.push( bones( { vessels: [ { as: 'shell', of: 'copper', at: [ at[ 0 ], up + 1, at[ 1 ] ], axis: [ 0, 1, 0 ], line, course: 0.6, plate: 0.6, soft: 0.5 } ] } ), pieces( 'finial', [ [ [ at[ 0 ], up + 4.6, at[ 1 ] ], [ 0, 0, 1 ] ] ] ) );
	// ---- the engine's house at the other end, the boilers' behind it, the chimney
	const e = box( 9.5, 15, [ W / 2 + 4.75, D / 2 - 7.5 ] );
	all.push( ranged( { on: e, of: 'mill brick', thick: 0.5, bays: [ 2, 4, 0, 0 ], ends: 0.6, tiers: [ { high: 8.4, rows: [ { as: 'engine window', wide: 1.9, high: 4.2, foot: 1.6, arch: 'arc', rise: 0.95, ring: 0.36 } ] } ], head: { of: 'mill brick', thick: 0.4, high: 0.9 } } ), bones( { bands: [ { of: 'string', on: runsOn( e, 8.2 ), at: 0, size: 2.4 } ] } ), roofed( moveOut( e, () => - 0.4 ), 8.5, { closing: { as: 'hips' }, pitch: 26, eave: 0, rafter: 0.14, cover: 0.05, of: 'slate' } ), brickChimney( [ W / 2 + 6.5, - D / 2 + 3 ], chimney, 2.5, 1.45 ) );
	// ---- the shed: teeth side by side along x, their steep glass to the left; its front wall follows them
	const { teeth, tooth, bays: deep } = shed, span = SPANS.northlight, eaves = 3.9, x0 = W / 2 + 9.5 + 7, d = deep * 5.2, z0 = D / 2 + 1, z1 = z0 - d, S = teeth * tooth, pts = spanPoints( span.upper, 24 );
	for ( let k = 0; k < teeth; k ++ ) all.push( moved( spanHall( { span, wide: tooth, bay: 5.2, bays: deep, foot: eaves, skins: [ { from: 0.01, to: 0.32, as: 'glass', apart: 0.42, most: 2 }, { from: 0.32, to: 1, as: 'slates', apart: 5.2 } ], weight: 5.5 } ), [ x0 + ( k + 0.5 ) * tooth, 0, z0 - 0.4 ] ) );
	const saw = ( mirror: boolean ): Wall[ 'head' ] => { const p: Point[] = []; for ( let k = 0; k < teeth; k ++ ) for ( const [ x, y ] of pts.filter( ( _, q ) => q === 0 || q === 8 || q === 24 ) ) p.push( [ ( k + 0.5 + x ) * tooth + ( x <= - 0.499 ? 0.001 : x >= 0.499 ? - 0.001 : 0 ), eaves + 0.35 + y * tooth ] ); return mirror ? p.map( ( [ x, y ] ): Point => [ S - x, y ] ).reverse() : p; };
	const holes = Array.from( { length: teeth }, ( _, k ) => ( { at: ( k + 0.5 ) * tooth, wide: 1.5, foot: 1.15, head: 3.05, arch: 'arc' as const, rise: 0.25, ring: 0.24, rests: 0.12 } ) );
	all.push( bones( { walls: [ { ...walledAs( { from: [ x0, 0, z0 - 0.2 ], to: [ x0 + S, 0, z0 - 0.2 ], thick: 0.4, head: saw( false ) }, 'mill brick', 'gable' ), out: [ 0, 0, 1 ], holes }, walledAs( { from: [ x0 + S - 0.2, 0, z0 ], to: [ x0 + S - 0.2, 0, z1 ], thick: 0.4, head: level( 1, eaves + 0.3 ) }, 'mill brick' ), walledAs( { from: [ x0 + 0.2, 0, z1 ], to: [ x0 + 0.2, 0, z0 ], thick: 0.4, head: level( 1, eaves + 0.3 ) }, 'mill brick' ), walledAs( { from: [ x0 + S, 0, z1 + 0.2 ], to: [ x0, 0, z1 + 0.2 ], thick: 0.4, head: level( 1, eaves + 0.3 ) }, 'mill brick' ) ], openings: holes.map( ( hole ) => ( { as: 'shed window', at: [ x0 + hole.at, hole.foot, z0 ] as Vec, along: [ 1, 0, 0 ] as Vec, out: [ 0, 0, 1 ] as Vec, thick: 0.4, hole, of: 'mill brick' } ) ) } ) );
	for ( let k = 0; k < teeth; k ++ ) for ( const [ a, b ] of [ [ pts[ 0 ], pts[ 8 ] ], [ pts[ 8 ], pts[ 24 ] ] ] ) { const p = ( [ x, y ]: Point ): Vec => [ x0 + ( k + 0.5 + x ) * tooth, eaves + 0.4 + y * tooth, z0 - 0.2 ]; all.push( bones( { bars: [ { as: 'strut', of: 'saw coping', from: p( a ), to: p( b ), high: 0.1, wide: 0.52, off: [ 0, 1, 0 ] } ] } ) ); }
	// ( what brings the power there: a pipe of steam on posts from the boilers )
	all.push( mainOn( [ [ W / 2 + 9.3, 6.4, D / 2 - 5 ], [ W / 2 + 13, 6.4, D / 2 - 5 ], [ W / 2 + 13, 6.4, D / 2 - 9 ], [ x0 + 1.1, 6.4, D / 2 - 9 ], [ x0 + 1.1, 4.3, D / 2 - 9 ] ], { radius: 0.28, bend: 0.75, every: 3.2, stands: { every: 6, size: [ 0.2, 0.2 ] }, of: 'steam pipe' } ), pieces( 'gas lamp', [ [ [ W / 2 + 13, 0, D / 2 + 3 ], [ 0, 0, 1 ] ], [ [ - W / 2 + 14, 0, D / 2 + 4 ], [ 0, 0, 1 ] ] ] ) );
	const whole = together( ...all ), mill = leadsOn( whole, on, [ 0, 1, 2 ], high - 0.3 ), engine = leadsOn( whole, e, [ 0, 1 ], 8 );
	for ( const side of [ 0, 2 ] ) for ( let k = 3; k < nx; k += 4 ) mill.leads.lead( RAIN, mill.on( side, k * bay, high - 0.45 ), DOWN );
	engine.leads.lead( FEED, engine.on( 0, 0.5, 0.4 ), { as: 'place', at: engine.on( 1, 5, 7.6 ) } );
	return { ...whole, leads: [ ...mill.leads.led, ...engine.leads.led ] };

}

export interface GasPlan { radius: number; tiers: readonly number[]; columns: number; bell: number }
/** A gasworks: a ring of iron columns in tiers with girders between them, in which a bell of riveted plate goes up and down over its water; beside it the house of the retorts with a raised roof, tall coolers, a tank on legs and the great pipes that join them. */
export function gasworks( { radius, tiers, columns: n, bell }: GasPlan ): Piped {

	const all: Skeleton[] = [], at = ( k: number, r = radius ): Corner => { const a = ( k + 0.5 ) / n * 2 * Math.PI; return [ r * Math.sin( a ), r * Math.cos( a ) ]; };
	let y = 0.9;
	tiers.forEach( ( h, t ) => {

		const r = 0.36 - 0.06 * t, deep = 0.85 - 0.1 * t;
		for ( let k = 0; k < n; k ++ ) {

			const [ x, z ] = at( k ), [ x1, z1 ] = at( k + 1 ), o: Vec = [ x / radius, 0, z / radius ], long = Math.hypot( x1 - x, z1 - z );
			all.push( bones( { posts: [ { of: `tier ${ t + 1 } column`, foot: [ x, y, z ], head: [ x, y + h, z ], radius: r, corner: false, way: [ o[ 2 ], 0, - o[ 0 ] ] } ] } ) );
			all.push( bones( { bars: spanned( { ...SPANS.latticed, upper: { as: 'level', foot: deep / long }, panels: 10, chord: [ 0.014, 0.022 ], brace: [ 0.008, 0.003 ] }, [ x, y + h - deep, z ], [ x1, y + h - deep, z1 ], { of: 'girder' } ) } ), pieces( t === tiers.length - 1 ? 'top cap' : 'tier cap', [ [ [ x, y + h - deep - 0.04, z ], o ] ], 1 - 0.1 * t ) );
			if ( ! t ) all.push( bones( { posts: [ { of: 'pedestal', foot: [ x, 0, z ], head: [ x, y, z ], radius: 0.72, corner: false, wide: [ 0.62, 0.62 ], way: [ o[ 2 ], 0, - o[ 0 ] ] } ] } ) );

		}
		y += h;

	} );
	// ( the rails its rollers run on, inside the columns )
	const inner = radius - 1.5, low = 1.1;
	for ( let k = 0; k < n; k ++ ) { const [ x, z ] = at( k, radius - 0.5 ), [ bx, bz ] = at( k, inner + 0.2 ), top = low + bell; all.push( bones( { bars: [ { as: 'strut', of: 'guide', from: [ x, 0.9, z ], to: [ x, y, z ], high: 0.16, wide: 0.12, off: [ x / radius, 0, z / radius ] }, { as: 'strut', of: 'roller arm', from: [ bx, top + 0.25, bz ], to: [ x * 0.995, top + 0.45, z * 0.995 ], high: 0.22, wide: 0.12, off: [ 0, 1, 0 ] } ] } ) ); }
	all.push( carried( { on: { round: radius + 0.9 }, of: 'tank brick', thick: 0.6, storeys: [ { high: 0.55 } ] } ), bones( { vessels: [ { as: 'shell', of: 'bell', at: [ 0, 0.2, 0 ], axis: [ 0, 1, 0 ], line: [ [ 0, inner + 0.25 ], [ low + bell * 0.45, inner + 0.25 ], [ low + bell * 0.45 + 0.01, inner ], [ low + bell, inner ], ...Array.from( { length: 9 }, ( _, k ): Point => [ low + bell + inner * 0.13 * Math.sin( Math.PI / 2 * ( k + 1 ) / 9 ), Math.max( 0.001, inner * Math.cos( Math.PI / 2 * ( k + 1 ) / 9 ) ) ] ) ], course: 1.25, plate: 2.6, soft: 0.3 } ] } ) );
	// ---- the house of the retorts
	const hx = - radius - 15, hz = 2, W = 15, D = 34, house = box( W, D, [ hx, hz ] ), high = 9;
	all.push( ranged( { on: house, of: 'mill brick', thick: 0.55, bays: [ 3, 8, 3, 8 ], ends: 0.6, tiers: [ { high, rows: [ { as: 'gas window', wide: 2.1, high: 4.2, foot: 1.9, arch: 'arc', rise: 1.05, ring: 0.36 } ], bands: [ { of: 'pale string', at: 1.5, size: 1.5 } ] } ], roof: { closing: { as: 'gables', over: 0 }, pitch: 32, eave: 0.3, rafter: 0.18, cover: 0.05, toward: true, of: 'slate' } } ), carried( { on: box( 4.4, D - 6, [ hx, hz ] ), of: 'louvre', thick: 0.12, storeys: [ { high: 2.2 } ], roof: { closing: { as: 'gables', over: 0.3 }, pitch: 32, eave: 0.35, rafter: 0.12, cover: 0.05, toward: true, of: 'slate' } }, high + 3.9 ), brickChimney( [ hx - 3, hz - D / 2 - 5 ], 34, 1.9, 1.15 ) );
	// ---- coolers in a row, the tank for tar on its legs, the mains
	const cx = - radius - 3.6;
	for ( let k = 0; k < 4; k ++ ) { const z = 13 - 4 * k; all.push( drum( { at: [ cx, 0.5, z ], radius: 1.1, long: 9.5, foot: 'flat', head: [ 'dished', 0.35 ], course: 1.35, plate: 1.75, of: 'cooler' } ), bones( { floors: [ { as: 'floor', of: 'footing', corners: box( 2.9, 2.9, [ cx, z ] ), holes: [], top: 0.5, thick: 0.5, way: [ 1, 0, 0 ] } ] } ), ...k < 3 ? [ mainOn( k % 2 ? [ [ cx, 1.3, z ], [ cx, 1.3, z - 4 ] ] : [ [ cx, 9.4, z ], [ cx, 11.3, z ], [ cx, 11.3, z - 4 ], [ cx, 9.4, z - 4 ] ], { radius: 0.3, bend: 0.7, every: 3, of: 'main' } ) ] : [] ); }
	const tx = - radius + 0.5, tz = radius + 7, legs = box( 4.6, 4.6, [ tx, tz ] ), th = 5.2;
	legs.forEach( ( [ x, z ], i ) => { const [ a, b ] = legs[ ( i + 1 ) % 4 ]; all.push( bones( { posts: [ { of: 'tank leg', foot: [ x, 0, z ], head: [ x, th, z ], radius: 0.16, corner: true, wide: [ 0.15, 0.15 ], way: [ 1, 0, 0 ] } ], bars: [ { as: 'beam', of: 'leg beam', from: [ x, th, z ], to: [ a, th, b ], high: 0.3, wide: 0.16 }, { as: 'strut', of: 'leg brace', from: [ x, 0.4, z ], to: [ a, th - 0.3, b ], high: 0.09, wide: 0.05 }, { as: 'strut', of: 'leg brace', from: [ x, th - 0.3, z ], to: [ a, 0.4, b ], high: 0.09, wide: 0.05 } ] } ) ); } );
	all.push( bones( { bars: [ - 1.4, 0, 1.4 ].map( ( d ) => ( { as: 'beam' as const, of: 'leg beam', from: [ tx - 2.3, th + 0.27, tz + d ] as Vec, to: [ tx + 2.3, th + 0.27, tz + d ] as Vec, high: 0.24, wide: 0.14 } ) ) } ), drum( { at: [ tx, th + 0.4, tz ], radius: 2.15, long: 3.9, head: [ 'cone', 0.28 ], course: 1.3, plate: 1.9, of: 'tar tank' } ), mainOn( [ [ hx + W / 2 - 0.4, 7.2, 13 ], [ cx, 7.2 + 0.001, 13 ] ], { radius: 0.42, every: 2.6, of: 'main' } ), mainOn( [ [ cx, 3.1, 1 ], [ cx + 2.4, 3.1, 1 ], [ cx + 2.4, 3.1, radius + 3 ], [ - 5, 3.1, radius + 3 ], [ - 5, 0.4, radius + 3 ], [ - 5, 0.4, radius ] ], { radius: 0.38, bend: 0.9, every: 3, of: 'main', stands: { every: 5, size: [ 0.18, 0.18 ] } } ), mainOn( [ [ tx, th + 0.4, tz - 1.4 ], [ tx, 3.1, tz - 1.4 ], [ tx, 3.1, radius + 3 ] ], { radius: 0.16, bend: 0.4, every: 2.4, of: 'main' } ) );
	// ( one goes up to the tank by a ladder, and round it on a walk )
	const walk = th + 3.75, r = 2.17;
	all.push( ringWalk( [ tx, tz ], walk, r, { wide: 0.75, n: 12, open: 1 } ), ironLadder( [ tx + ( r + 0.75 ) * Math.SQRT1_2, 0, tz + ( r + 0.75 ) * Math.SQRT1_2 ], [ Math.SQRT1_2, 0, Math.SQRT1_2 ], walk + 0.95, { off: 0.06, every: 40 } ) );
	const whole = together( ...all ), pipes = leadsOn( whole, house, [ 0, 1 ], high - 0.3 );
	pipes.leads.lead( FEED, pipes.on( 1, D - 1.2, 0.5 ), { as: 'place', at: pipes.on( 1, 1.1, 7.6 ) } );
	for ( const k of [ 2, 4, 6 ] ) pipes.leads.lead( RAIN, pipes.on( 1, 0.6 + ( D - 1.2 ) * k / 8, high - 0.45 ), DOWN );
	return { ...whole, leads: pipes.leads.led };

}
