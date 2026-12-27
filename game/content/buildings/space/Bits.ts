// What several of these places have: an arm that reaches, a ship at a door, a lift's cage, a stand under pipes, a
// buggy on wheels of wire. Each is a small skeleton with things, put where it is needed.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Facet, type Module, type Outfit, MODULE_DOOR, boxFacets, cellWing, drumModule, gatheredOutfits, ironLadder, latticeBars, loftedFacets, outfit, cornersAbout, standAt, outfitAt, thingAt } from '../../../../packages/render/building.ts';

export const strut = ( of: string, from: Vec, to: Vec, thick: number, wide = thick, round = thick === wide ): Bar => ( { as: 'strut', of, from, to, high: thick, wide, ...round ? { round } : {} } );
export const plus = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
export const mid = ( a: Vec, b: Vec, t = 0.5 ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
export const unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; };
export const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const times = <T>( n: number, of: ( k: number ) => T ): T[] => Array.from( { length: n }, ( _, k ) => of( k ) );
/** Bars from corner to corner of a frame. */
export const run = ( of: string, line: readonly Vec[], thick: number, wide = thick, closed = false ): Bar[] => ( closed ? [ ...line, line[ 0 ] ] : line ).slice( 1 ).map( ( p, i ) => strut( of, line[ i ], p, thick, wide ) );
/** A body told upward, laid so that its height goes along x and its front looks up. */
export const lying = ( o: Outfit, at: Vec = [ 0, 0, 0 ] ): Outfit => outfitAt( o, standAt( at, [ 0, 0, 1 ], [ 1, 0, 0 ] ) );
/** Flat outlines one over another, each a line of places seen from above, from the front left corner round to the right, and how high it lies. */
export const layered = ( of: Parameters<typeof loftedFacets>[ 1 ], rings: ReadonlyArray<readonly [ readonly Point[], number ]>, ends: { foot?: string; head?: string } = {} ): Facet[] => loftedFacets( rings.map( ( [ line, y ] ) => line.map( ( [ x, z ] ): Vec => [ x, y, z ] ) ), of, ends );
export const oblong = ( w: number, d: number, x = 0, z = 0 ): Point[] => [ [ x - w / 2, z + d / 2 ], [ x + w / 2, z + d / 2 ], [ x + w / 2, z - d / 2 ], [ x - w / 2, z - d / 2 ] ];
/** an oblong with its corners cut off */
export const cut = ( w: number, d: number, c: number, x = 0, z = 0 ): Point[] => ( [ [ - w / 2 + c, d / 2 ], [ w / 2 - c, d / 2 ], [ w / 2, d / 2 - c ], [ w / 2, - d / 2 + c ], [ w / 2 - c, - d / 2 ], [ - w / 2 + c, - d / 2 ], [ - w / 2, - d / 2 + c ], [ - w / 2, d / 2 - c ] ] as Point[] ).map( ( [ a, b ] ) => [ a + x, b + z ] );
export const facets = ( ...all: Facet[][] ): Outfit => outfit( { facets: all.flat() } );
/** A round body told upward. */
export const turned = ( of: string, at: Vec, line: readonly Point[], [ course, plate ]: readonly [ number, number ], axis: Vec = [ 0, 1, 0 ], soft = 0.3 ): Outfit => outfit( { vessels: [ { as: 'shell', of, at, axis: unit( axis ), line, course, plate, soft } ] } );
/** half a round from its foot to its crown, for a dome or the end of a tank */
export const bulge = ( radius: number, high: number, from: number, n = 8, down = false ): Point[] => times( n + 1, ( k ): Point => { const a = Math.PI / 2 * k / n; return down ? [ from - high * Math.cos( a ), Math.max( 0.01, radius * Math.sin( a ) ) ] : [ from + high * Math.sin( a ), Math.max( 0.01, radius * Math.cos( a ) ) ]; } );
export const ball = ( of: string, at: Vec, radius: number, sheet: readonly [ number, number ] = [ 1.6, 2 ] ): Outfit => turned( of, plus( at, [ 0, - radius, 0 ] ), times( 19, ( i ): Point => { const a = Math.PI * i / 18; return [ radius * ( 1 - Math.cos( a ) ), Math.max( 0.01, radius * Math.sin( a ) ) ]; } ), sheet, [ 0, 1, 0 ], 0.4 );

/** An arm with elbows: a boom from each place to the next, a drum that turns at each, fingers at its end. */
export function arm( line: readonly Vec[], thick = 0.35, of = 'boom' ): Outfit {

	const out = outfit();
	line.forEach( ( p, i ) => {

		const q = line[ i + 1 ];
		if ( q ) out.bars.push( strut( `${ of }`, p, q, i === line.length - 2 ? 0.7 * thick : thick ) );
		const d = unit( plus( q ?? p, q ? p : line[ i - 1 ], - 1 ) ), side = unit( cross( d, Math.abs( d[ 1 ] ) > 0.9 ? [ 0, 0, 1 ] : [ 0, 1, 0 ] ) );
		if ( q ) out.things.push( thingAt( 'joint', plus( p, side, - 0.8 * thick ), [ 1.7 * thick, 1.7 * thick, 1.6 * thick ], side, d ) );
		else for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'pipe', p, plus( plus( p, d, 1.2 * thick ), side, 0.5 * e * thick ), 0.25 * thick ) );

	} );
	return out;

}
/** A ship that comes and goes: a blunt cone for the crew before a drum with everything else, wings at its sides, a bell behind. Its door is `fore`. */
export function shipModule( { radius = 1.9, cone = 2.6, long = 6.4, wings = 5 }: { radius?: number; cone?: number; long?: number; wings?: number } = {} ): Module {

	const m = drumModule( { of: 'ship', long, radius, fore: { as: 'door', deep: cone }, aft: { as: 'closed', deep: 0.25 }, windows: [ [ 0.97, 0.7, 0.3 ], [ 0.97, - 0.7, 0.3 ] ], hoops: [ 0.98, 0.5 ], sheet: [ 1.3, 1.5 ] } ), x = - long / 2, extra = outfit( { things: [ thingAt( 'bell', [ x + 0.05, 0, 0 ], [ 1.3 * radius * 0.6, 1.3 * radius * 0.6, 1.1 ], [ - 1, 0, 0 ], [ 0, 1, 0 ] ), ...times( 4, ( k ) => { const a = ( k + 0.5 ) * Math.PI / 2, o: Vec = [ 0, Math.cos( a ), Math.sin( a ) ]; return thingAt( 'jets', plus( [ x + 1.4, 0, 0 ], o, radius ), [ 0.42, 0.42, 0.2 ], o ); } ) ] } );
	return { ...m, body: gatheredOutfits( m.body, extra, ...wings ? [ - 1, 1 ].map( ( e ) => outfitAt( cellWing( { long: wings, wide: 1.9, plate: 1.25, sheets: 1, boom: 0.6, mast: 'scissors', boxes: false } ), { at: [ x + 1.2, 0, e * radius ], x: [ 0, 0, e ], y: [ - e, 0, 0 ], z: [ 0, 1, 0 ] } ) ) : [] ), uses: { power: 0 } };

}
/** A round window to look at home through: six panes that lean in and one before them. */
export function lookoutModule( radius = 1.45 ): Module {

	const deep = 1.35, ring = ( y: number, r: number ) => cornersAbout( [ 0, y, 0 ], r, 6 ), low = ring( 0.45, radius ), top = ring( deep, 0.62 * radius ), body = gatheredOutfits( facets( loftedFacets( [ ring( 0, radius ), low ], 'plate', { foot: 'plate' } ), loftedFacets( [ low, top ], 'glass', { head: 'glass' } ) ), outfit( { bars: [ ...run( 'frame', low, 0.12, 0.09, true ), ...run( 'frame', top, 0.12, 0.09, true ), ...low.map( ( p, i ) => strut( 'frame', p, top[ i ], 0.12, 0.09 ) ) ] } ) );
	return { of: 'lookout', body: gatheredOutfits( outfitAt( body, standAt( [ MODULE_DOOR.deep, 0, 0 ], [ 0, 0, 1 ], [ 1, 0, 0 ] ) ), outfit( { vessels: [ { as: 'shell', of: 'neck', at: [ 0, 0, 0 ], axis: [ 1, 0, 0 ], line: [ [ 0, MODULE_DOOR.ring ], [ MODULE_DOOR.deep, MODULE_DOOR.ring ] ], course: 2, plate: 7 } ] } ) ), hulls: [ { from: [ 0.7, 0, 0 ], to: [ 1.2, 0, 0 ], radius: 1.1 } ], doors: { aft: { at: [ 0, 0, 0 ], out: [ - 1, 0, 0 ], up: [ 0, 1, 0 ] } }, uses: {} };

}
/** Legs in pairs with a beam across, for pipes to lie on, along a line: so many rows of pipes over one another, each a list of how thick they are. */
export function rack( from: Vec, to: Vec, { wide, levels, every = 6, pipes, of = 'column' }: { wide: number; levels: readonly number[]; every?: number; pipes: ReadonlyArray<readonly number[]>; of?: string } ): Outfit {

	const out = outfit(), d = plus( to, from, - 1 ), long = Math.hypot( ...d ), u = unit( d ), side: Vec = [ - u[ 2 ], 0, u[ 0 ] ], n = Math.max( 1, Math.round( long / every ) ), top = levels[ levels.length - 1 ], at = ( t: number, a: number, y: number ): Vec => plus( plus( [ from[ 0 ], y, from[ 2 ] ], u, t * long ), side, a );
	for ( let i = 0; i <= n; i ++ ) {

		for ( const e of [ - 1, 1 ] ) { out.bars.push( strut( of, at( i / n, e * wide / 2, 0 ), at( i / n, e * wide / 2, top + 0.4 ), 0.3, 0.28, false ) ); if ( i % 3 === 1 && i < n ) for ( const [ a, b ] of [ [ 0, 1 ], [ 1, 0 ] ] ) out.bars.push( strut( 'brace', at( ( i + a ) / n, e * wide / 2, 0.3 ), at( ( i + b ) / n, e * wide / 2, levels[ 0 ] - 0.2 ), 0.12, 0.12, false ) ); }
		for ( const y of levels ) out.bars.push( strut( 'joist', at( i / n, - wide / 2, y - 0.16 ), at( i / n, wide / 2, y - 0.16 ), 0.28, 0.2, false ) );

	}
	for ( const e of [ - 1, 1 ] ) for ( const y of levels ) out.bars.push( strut( 'joist', at( 0, e * wide / 2, y - 0.4 ), at( 1, e * wide / 2, y - 0.4 ), 0.24, 0.16, false ) );
	levels.forEach( ( y, l ) => { const row = pipes[ l ] ?? [], sum = row.reduce( ( a, r ) => a + 2 * r, 0 ), gap = ( wide - 0.6 - sum ) / Math.max( 1, row.length - 1 ); let a = - wide / 2 + 0.3; for ( const r of row ) { out.vessels.push( { as: 'main', of: 'main', line: [ at( - 0.2 / long, a + r, y + r ), at( 1 + 0.2 / long, a + r, y + r ) ], radius: r, bend: 2.2 * r, every: 11 } ); a += 2 * r + gap; } } );
	return out;

}
/** A tower of columns and beams, storey on storey, with a stair of ladders in it and rails round its floors. */
export function steelTower( [ x, z ]: Point, [ wide, deep ]: Point, levels: readonly number[], { of = '', floors = true, thick = 0.4, bays = [ 1, 1 ] }: { of?: string; floors?: boolean; thick?: number; bays?: readonly [ number, number ] } = {} ): Outfit {

	const out = outfit(), name = ( n: string ) => `${ of } ${ n }`.trim(), xs = times( bays[ 0 ] + 1, ( i ) => x - wide / 2 + wide * i / bays[ 0 ] ), zs = times( bays[ 1 ] + 1, ( i ) => z - deep / 2 + deep * i / bays[ 1 ] ), top = levels[ levels.length - 1 ], edge = xs.flatMap( ( a, i ) => zs.filter( ( _, j ) => ! i || i === bays[ 0 ] || ! j || j === bays[ 1 ] ).map( ( b ): Point => [ a, b ] ) );
	for ( const [ a, b ] of edge ) out.bars.push( strut( name( 'column' ), [ a, levels[ 0 ], b ], [ a, top, b ], thick, thick, false ) );
	levels.forEach( ( y, l ) => {

		for ( const b of zs ) out.bars.push( strut( name( 'joist' ), [ xs[ 0 ], y - thick / 2, b ], [ xs[ bays[ 0 ] ], y - thick / 2, b ], 0.8 * thick, 0.6 * thick, false ) );
		for ( const a of xs ) out.bars.push( strut( name( 'joist' ), [ a, y - thick / 2, zs[ 0 ] ], [ a, y - thick / 2, zs[ bays[ 1 ] ] ], 0.8 * thick, 0.6 * thick, false ) );
		if ( floors && l ) { out.facets.push( ...boxFacets( name( 'deck' ), [ x + 0.12 * wide, y, z ], [ 0.76 * wide, 0.05, deep ] ) ); out.rails.push( { as: 'rail', of: 'rail', line: [ [ xs[ 0 ], y + 0.05, zs[ 0 ] ], [ xs[ bays[ 0 ] ], y + 0.05, zs[ 0 ] ], [ xs[ bays[ 0 ] ], y + 0.05, zs[ bays[ 1 ] ] ], [ xs[ 0 ], y + 0.05, zs[ bays[ 1 ] ] ], [ xs[ 0 ], y + 0.05, zs[ 0 ] ] ], high: 1.1 } ); }
		if ( ! l ) return;
		const low = levels[ l - 1 ], braced = ( p: Point, q: Point, turn: boolean ) => { const m: Vec = [ ( p[ 0 ] + q[ 0 ] ) / 2, turn ? y - thick : low, ( p[ 1 ] + q[ 1 ] ) / 2 ]; for ( const [ a, b ] of [ p, q ] ) out.bars.push( strut( name( 'brace' ), [ a, turn ? low : y - thick, b ], m, 0.5 * thick, 0.5 * thick, false ) ); };
		for ( const b of [ zs[ 0 ], zs[ bays[ 1 ] ] ] ) for ( let i = 0; i < bays[ 0 ]; i ++ ) braced( [ xs[ i ], b ], [ xs[ i + 1 ], b ], true );
		for ( const a of [ xs[ 0 ], xs[ bays[ 0 ] ] ] ) for ( let j = 0; j < bays[ 1 ]; j ++ ) braced( [ a, zs[ j ] ], [ a, zs[ j + 1 ] ], true );
		// ( ladders take turns, left and right )
		if ( floors ) { const e = l % 2 ? 1 : - 1, q = ironLadder( [ x - 0.38 * wide, low, z + e * 0.3 * deep ], [ 0, 0, e ], y - low + 1, { of: 'ladder' } ); out.bars.push( ...q.bars ); }

	} );
	return out;

}
/** A buggy: a frame on four or six wheels of wire, seats or a cabin, a small dish. It drives along x. */
export function buggy( at: Vec, turn: number, { wheels = 4, cabin = false }: { wheels?: number; cabin?: boolean } = {} ): Outfit {

	const long = cabin ? 5.4 : 3.1, wide = cabin ? 3 : 1.85, r = cabin ? 0.7 : 0.41, n = wheels / 2, out = outfit(), y = cabin ? 1.05 : 0.6;
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < n; k ++ ) { const x = ( k / ( n - 1 ) - 0.5 ) * ( long - 2 * r ), c: Vec = [ x, r, e * ( wide / 2 - 0.12 ) ]; out.things.push( thingAt( 'tyre', c, [ 2 * r, 2 * r, 0.32 * ( cabin ? 1.5 : 0.8 ) ], [ 0, 0, e ] ) ); out.bars.push( strut( 'strut', plus( c, [ 0, 0, 0.1 * e ] ), [ x, y, e * 0.3 * wide ], 0.07 ) ); }
	for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'frame', [ - long / 2, y, e * 0.3 * wide ], [ long / 2, y, e * 0.3 * wide ], 0.1, 0.08 ) );
	for ( const x of [ - 0.45, 0, 0.45 ] ) out.bars.push( strut( 'frame', [ x * long, y, - 0.3 * wide ], [ x * long, y, 0.3 * wide ], 0.08, 0.06 ) );
	if ( cabin ) out.facets.push( ...lying( facets( layered( ( i, j ) => j === 2 && ( i === 0 || i === 1 || i === 7 ) ? 'cabin glass' : 'plate', [ [ cut( 1.5, 1.6, 0.4, 0, 0.1 ), - 0.5 * long ], [ cut( 2.5, 2.3, 0.55, 0, 0.2 ), - 0.5 * long + 0.5 ], [ cut( 2.5, 2.3, 0.55, 0, 0.2 ), 0.24 * long ], [ cut( 1.9, 1.5, 0.5, 0, 0 ), 0.5 * long ] ], { foot: 'plate', head: 'cabin glass' } ) ), [ 0, y + 1.25, 0 ] ).facets ), out.things.push( ...[ - 1, 1 ].flatMap( ( e ) => [ thingAt( 'port', [ 0.7, y + 1.55, 1.255 * e ], [ 0.5, 0.5, 0.12 ], [ 0, 0, e ] ), thingAt( 'port', [ - 0.2, y + 1.55, 1.255 * e ], [ 0.5, 0.5, 0.12 ], [ 0, 0, e ] ), thingAt( 'box', [ - 1.3, y + 1.3, 1.255 * e ], [ 0.9, 0.7, 0.24 ], [ 0, 0, e ], [ 1, 0, 0 ], e > 0 ? 2 : 1 ), thingAt( 'handrail', [ 0.25, y + 2.05, 1.2 * e ], [ 2.2, 0.1, 0.12 ], [ 0, 0.5, e ] ), thingAt( 'stripe', [ - 0.4, y + 0.93, 1.262 * e ], [ 3.2, 0.12, 0 ], [ 0, 0, e ], [ e, 0, 0 ], 0 ), thingAt( 'lamp', [ 0.44 * long, y + 0.75, 0.62 * e ], [ 0.26, 0.26, 0.22 ], [ 1, 0, 0 ] ) ] ), thingAt( 'door cover', [ - long / 2, y + 1.25, 0 ], [ 1.15, 1.15, 0.12 ], [ - 1, 0, 0 ], [ 0, 1, 0 ] ), thingAt( 'tank', [ - 1.3, y + 2.42, 0 ], [ 1.2, 0.8, 0.5 ], [ 0, 1, 0 ] ) );
	else { for ( const e of [ - 1, 1 ] ) out.things.push( thingAt( 'box', [ - 0.1, y + 0.06, 0.24 * e * wide ], [ 0.5, 0.5, 0.42 ], [ 0, 1, 0 ], [ 1, 0, 0 ], 1 ) ); out.things.push( thingAt( 'crate', [ - 1, y + 0.05, 0 ], [ 0.8, 1.2, 0.5 ], [ 0, 1, 0 ] ), thingAt( 'aerial', [ 1.2, y, 0.3 ], [ 0.3, 0.3, 1.7 ], [ 0, 1, 0 ], [ 1, 0, 0 ], 1 ) ); }
	out.things.push( thingAt( 'dish', [ 0.36 * long, y + ( cabin ? 2.4 : 1.1 ), - 0.2 ], [ cabin ? 0.9 : 0.7, cabin ? 0.9 : 0.7, 0.2 ], [ 0.3, 0.9, 0.2 ] ) );
	out.bars.push( strut( 'mast', [ 0.36 * long, y, - 0.2 ], [ 0.36 * long, y + ( cabin ? 2.4 : 1.1 ), - 0.2 ], 0.05 ) );
	return outfitAt( out, standAt( at, [ Math.cos( turn ), 0, - Math.sin( turn ) ] ) );

}
/** A mast with lamps, or with whatever its list hangs on it. */
export const lampMast = ( at: Vec, high: number, toward: Vec, wide = 2.2 ): Outfit => outfit( { bars: latticeBars( at, plus( at, [ 0, high, 0 ] ), { of: 'mast', sides: 3, foot: 0.6, head: 0.35, bay: 1.3, chord: 0.09, brace: 0.045 } ), things: [ thingAt( 'floods', plus( at, [ 0, high, 0 ] ), [ wide, 1.2, 0.35 ], unit( [ toward[ 0 ] - at[ 0 ], 0, toward[ 2 ] - at[ 2 ] ] ), [ - ( toward[ 2 ] - at[ 2 ] ), 0, toward[ 0 ] - at[ 0 ] ] ) ] } );
