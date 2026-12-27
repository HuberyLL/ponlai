// Modules with doors: rooms that are made in a works, carried to where they are needed and joined there, door to door.
// A station in orbit, a base under the earth of the moon, a house on skis on the ice, the crew's part of a ship.
//
// Every door is round and of one size, so any module joins any other. A module is its body, its doors, each with a
// place, a way out and a way up, and what it uses. What stands between two of them is a module as well: a node with
// six doors, a tunnel, a lock. `dockedModules` is told which door meets which and reckons from that where each one stands and
// how it is turned; nobody ever types a place. It refuses a door used twice, two modules in one place, and a ring of
// them that does not close.
//
// `servedModules` then looks at what all of them use and puts it on: wings by the power, white plates by the heat, tanks by
// the people, a dish by the talk with home, rails for the hands of who works outside, pipes and cables from each of
// these to the next door and over the joint. So a station that grows grows its wings with it, and what stands on a
// hull has a reason one can name.
import { type Vec, along, cross, dot, squareTo, turn, unit } from '../../vegetation/grown/Axis.ts';
import type { Point } from '../../making/Drawing.ts';
import { type LedFace, Leads } from './Leads.ts';
import { type Hull, type Outfit, type Stand, type Thing, apart, gatheredOutfits, outfit, placeIn, standAt, outfitAt, thingAt, wayIn } from './Outfit.ts';
import type { Vessel } from './Vessels.ts';
import { type Wing, cellWing, dishOnArm, radiatorWing } from './Wings.ts';

/** The one size of all doors, metres: half the opening one goes through, half the ring round it, and how far that ring stands before the module. */
export const MODULE_DOOR = { clear: 0.62, ring: 0.96, deep: 0.22 } as const;

/** `at`: the middle of the ring's face; `out`: away from the module; `up`: the way that is up for who goes through. `free`: what closes it while nothing is joined to it. */
export interface Door { at: Vec; out: Vec; up: Vec; free?: 'hatch' | 'cover' | 'lock' | 'none' }
/** What a module uses: power and heat to be rid of in kilowatts, how many breathe in it, how many talk with home at a time, whether hands work on its outside. */
export interface Uses { power?: number; heat?: number; people?: number; talk?: number; hands?: boolean }
export interface Module { of: string; body: Outfit; hulls: readonly Hull[]; doors: Readonly<Record<string, Door>>; uses?: Uses }

/** Away from an axis along x: 0 is up, a quarter of a turn toward the front. */
const round = ( a: number, r = 1 ): Vec => [ 0, r * Math.cos( a ), r * Math.sin( a ) ];
/** The ring of a door: its short neck. */
const neck = ( { at, out }: Door, long: number = MODULE_DOOR.deep ): Vessel => ( { as: 'shell', of: 'neck', at: along( at, out, - long ), axis: out, line: [ [ 0, MODULE_DOOR.ring ], [ long, MODULE_DOOR.ring ] ], course: 2, plate: 7 } );

/** How a drum ends: a cone or a bulge that narrows to a door, or a closed bulge, so deep. */
export type ModuleEnd = { as: 'door'; deep: number; free?: Door[ 'free' ]; round?: boolean } | { as: 'closed'; deep: number };
export interface DrumModule {
	of?: string;
	long: number;
	radius: number;
	/** its end toward + x and the one toward - x; doors `fore` and `aft` */
	fore?: ModuleEnd;
	aft?: ModuleEnd;
	/** more doors on its side: the share of its length from the aft end, and how far round from up */
	sides?: Readonly<Record<string, readonly [ share: number, angle: number ]>>;
	/** round windows, told the same way, and how wide one is */
	windows?: ReadonlyArray<readonly [ share: number, angle: number, wide?: number ]>;
	/** hoops round it, by their share */
	hoops?: readonly number[];
	/** put before the names of its shells: another maker's cover */
	skin?: string;
	/** how large a sheet of its cover is, along it and round it */
	sheet?: readonly [ number, number ];
	uses?: Uses;
}
const DOORED: ModuleEnd = { as: 'door', deep: 0.8 };
/** Where a drum narrows to its end, from the barrel's edge outward: how far on, how wide. */
const ending = ( e: ModuleEnd, radius: number ): Point[] => {

	const to = e.as === 'door' ? MODULE_DOOR.ring : 0.02;
	if ( e.as === 'door' && ! e.round ) return [ [ 0, radius ], [ e.deep, to ] ];
	return Array.from( { length: 8 }, ( _, i ): Point => { const a = Math.PI / 2 * i / 7; return [ e.deep * Math.sin( a ), to + ( radius - to ) * Math.cos( a ) ]; } );

};
export function drumModule( { of = 'drum', long, radius, fore = DOORED, aft = DOORED, sides = {}, windows = [], hoops = [ 0.06, 0.94 ], skin, sheet = [ 1.5, 1.7 ], uses }: DrumModule ): Module {

	const as = ( of: string ) => skin ? `${ skin } ${ of }` : of, out = outfit(), doors: Record<string, Door> = {}, room = ( e: ModuleEnd ) => e.deep + ( e.as === 'door' ? MODULE_DOOR.deep : 0 ), x0 = - long / 2 + room( aft ), x1 = long / 2 - room( fore ), on = ( t: number ) => x0 + ( x1 - x0 ) * t;
	out.vessels.push( { as: 'shell', of: as( 'barrel' ), at: [ x0, 0, 0 ], axis: [ 1, 0, 0 ], line: [ [ 0, radius ], [ x1 - x0, radius ] ], course: sheet[ 0 ], plate: sheet[ 1 ] } );
	for ( const [ name, e, x, d ] of [ [ 'fore', fore, x1, 1 ], [ 'aft', aft, x0, - 1 ] ] as const ) {

		// ( an end is told from the barrel outward, so its axis goes that way )
		out.vessels.push( { as: 'shell', of: as( 'end' ), at: [ x, 0, 0 ], axis: [ d, 0, 0 ], line: ending( e, radius ), course: 1.4, plate: sheet[ 1 ], soft: 0.5 } );
		if ( e.as === 'closed' ) continue;
		doors[ name ] = { at: [ d * long / 2, 0, 0 ], out: [ d, 0, 0 ], up: [ 0, 1, 0 ], free: e.free };
		out.vessels.push( neck( doors[ name ] ) );

	}
	for ( const [ name, [ t, a ] ] of Object.entries( sides ) ) { const o = round( a ), d: Door = { at: along( [ on( t ), 0, 0 ], o, radius + 0.42 ), out: o, up: Math.abs( o[ 1 ] ) > 0.7 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] }; doors[ name ] = d; out.vessels.push( neck( d, 0.42 + 0.3 * radius ) ); }
	for ( const [ t, a, wide = 0.5 ] of windows ) out.things.push( thingAt( 'port', along( [ on( t ), 0, 0 ], round( a ), radius ), [ wide, wide, 0.12 ], round( a ) ) );
	for ( const t of hoops ) out.things.push( thingAt( 'hoop', [ on( t ), 0, 0 ], [ 2 * radius, 2 * radius, 0.09 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ) );
	return { of, body: out, hulls: [ { from: [ x0, 0, 0 ], to: [ x1, 0, 0 ], radius } ], doors, uses };

}
/** A node: six doors, before and behind, to both sides, above and below. `radius` of its drum; it is no longer than its doors need. */
export const nodeModule = ( { radius = 2.1, long = 2 * radius + 1.2, skin, uses = { power: 1, hands: true } }: { radius?: number; long?: number; skin?: string; uses?: Uses } = {} ): Module => ( { ...drumModule( { of: 'node', long, radius, skin, sides: { up: [ 0.5, 0 ], front: [ 0.5, Math.PI / 2 ], down: [ 0.5, Math.PI ], back: [ 0.5, - Math.PI / 2 ] }, hoops: [ 0.02, 0.98 ], uses } ) } );
/** A ball with doors where one wants them. */
export function ballModule( { of = 'ball', radius, doors: ways, uses }: { of?: string; radius: number; doors: Readonly<Record<string, readonly [ out: Vec, up: Vec ]>>; uses?: Uses } ): Module {

	const doors: Record<string, Door> = {}, off = radius + MODULE_DOOR.deep;
	for ( const [ name, [ o, up ] ] of Object.entries( ways ) ) doors[ name ] = { at: along( [ 0, 0, 0 ], unit( o ), off ), out: unit( o ), up: squareTo( up, unit( o ) ) };
	const line = Array.from( { length: 19 }, ( _, i ): Point => { const a = Math.PI * i / 18; return [ radius * ( 1 - Math.cos( a ) ), Math.max( 0.01, radius * Math.sin( a ) ) ]; } );
	return { of, body: outfit( { vessels: [ { as: 'shell', of: 'ball', at: [ - radius, 0, 0 ], axis: [ 1, 0, 0 ], line, course: 1.1, plate: 1.3, soft: 0.4 }, ...Object.values( doors ).map( ( d ) => neck( d, MODULE_DOOR.deep + radius - Math.sqrt( Math.max( 0, radius ** 2 - MODULE_DOOR.ring ** 2 ) ) ) ) ] } ), hulls: [ { from: [ 0, 0, 0 ], to: [ 0, 0, 0 ], radius } ], doors, uses };

}
/** A way from one door to another: no wider than its doors, with a hoop every so often. */
export const tunnelModule = ( long: number, { radius = MODULE_DOOR.ring + 0.1, of = 'tunnel', hoops = Math.max( 2, Math.round( long / 1.4 ) + 1 ) }: { radius?: number; of?: string; hoops?: number } = {} ): Module => drumModule( { of, long, radius, fore: { as: 'door', deep: 0.12 }, aft: { as: 'door', deep: 0.12 }, hoops: Array.from( { length: hoops }, ( _, k ) => k / ( hoops - 1 ) ), sheet: [ 1.4, 7 ], uses: { hands: true } } );
/** A lock: a small drum with one door to its house and one, larger in its frame, to the outside. */
export const lockModule = ( { long = 4.4, radius = 1.7, windows = [ [ 0.6, 0.9, 0.34 ] ], skin }: Partial<Pick<DrumModule, 'long' | 'radius' | 'windows' | 'skin'>> = {} ): Module => drumModule( { of: 'lock', long, radius, skin, aft: { as: 'door', deep: 0.5 }, fore: { as: 'door', deep: 0.45, free: 'lock' }, windows, hoops: [ 0.05, 0.5, 0.95 ], uses: { hands: true, power: 0.5 } } );
/** A room of cloth, blown up once it is there: far wider than what it was carried in, stiff at both ends, held by a net of straps. */
export function blownModule( { of = 'blown', long, radius, windows = [], uses }: Pick<DrumModule, 'of' | 'long' | 'radius' | 'windows' | 'uses'> ): Module {

	const doors: Record<string, Door> = {}, stiff = 0.5, half = long / 2 - MODULE_DOOR.deep - stiff, waist = MODULE_DOOR.ring + 0.35, bulge = Math.min( half, 0.62 * ( radius - waist ) + 0.4 ), out = outfit();
	const quarter = Array.from( { length: 10 }, ( _, i ): Point => { const a = Math.PI / 2 * i / 9; return [ - half + bulge * ( 1 - Math.cos( a ) ), waist + ( radius - waist ) * Math.sin( a ) ]; } ), line = [ ...quarter, ...[ ...quarter ].reverse().map( ( [ x, r ] ): Point => [ - x, r ] ) ];
	out.vessels.push( { as: 'shell', of: 'cloth hull', at: [ 0, 0, 0 ], axis: [ 1, 0, 0 ], line, course: 1.15, plate: 1.5, soft: 0.6 } );
	for ( const d of [ 1, - 1 ] ) { const door: Door = { at: [ d * long / 2, 0, 0 ], out: [ d, 0, 0 ], up: [ 0, 1, 0 ] }; doors[ d > 0 ? 'fore' : 'aft' ] = door; out.vessels.push( neck( door ), { as: 'shell', of: 'end', at: [ d * half, 0, 0 ], axis: [ d, 0, 0 ], line: [ [ - 0.05, waist + 0.06 ], [ 0.12, waist + 0.06 ], [ stiff, MODULE_DOOR.ring ] ], course: 1.4, plate: 1.6, soft: 0.1 } ); out.things.push( thingAt( 'hoop', [ d * ( half + 0.02 ), 0, 0 ], [ 2 * waist + 0.14, 2 * waist + 0.14, 0.12 ], [ d, 0, 0 ], [ 0, 1, 0 ] ) ); }
	for ( const [ t, a, wide = 0.45 ] of windows ) out.things.push( thingAt( 'port', along( [ ( t - 0.5 ) * 2 * ( half - bulge ), 0, 0 ], round( a ), radius + 0.07 ), [ wide, wide, 0.2 ], round( a ) ) );
	return { of, body: out, hulls: [ { from: [ - half + bulge, 0, 0 ], to: [ half - bulge, 0, 0 ], radius } ], doors, uses };

}

// ---- joining

export interface Placed { is: Module; stand: Stand }
export interface Docked { modules: Readonly<Record<string, Placed>>; /** the doors nothing is joined to, as they stand, by `module.door` */ free: Readonly<Record<string, Door>>; /** where two doors met: the one's place and way, and whose they are */ joints: ReadonlyArray<{ door: Door; of: readonly [ string, string ] }> }
/** `two`: `[ 'hub.fore', 'lab.aft' ]`; the third turns the second module about the way through, a quarter turn is one. */
export type Link = readonly [ string, string, number? ];
const doorIn = ( { is, stand }: Placed, name: string, whole: string ): Door => { const d = is.doors[ name ]; if ( ! d ) throw new Error( `${ whole }: a ${ is.of } has no such door` ); return { ...d, at: placeIn( stand, d.at ), out: wayIn( stand, d.out ), up: wayIn( stand, d.up ) }; };

/** Joins modules door to door. The first of them stands where it is told, every other where its door comes to lie on the one it meets. */
export function dockedModules( modules: Readonly<Record<string, Module>>, links: readonly Link[], first: Stand = standAt( [ 0, 0, 0 ] ) ): Docked {

	const names = Object.keys( modules ), placed: Record<string, Placed> = { [ names[ 0 ] ]: { is: modules[ names[ 0 ] ], stand: first } }, used = new Map<string, string>(), joints: Array<{ door: Door; of: readonly [ string, string ] }> = [], left = [ ...links ];
	const taken = ( door: string, by: string ) => { const other = used.get( door ); if ( other ) throw new Error( `${ door } meets ${ other } already, and not ${ by }` ); used.set( door, by ); };
	while ( left.length ) {

		const i = left.findIndex( ( [ a, b ] ) => a.split( '.' )[ 0 ] in placed || b.split( '.' )[ 0 ] in placed );
		if ( i < 0 ) throw new Error( `nothing holds ${ left.map( ( l ) => l.slice( 0, 2 ).join( ' – ' ) ).join( ', ' ) }` );
		const [ [ p, q, quarters = 0 ] ] = left.splice( i, 1 ), [ a, b ] = p.split( '.' )[ 0 ] in placed ? [ p, q ] : [ q, p ], [ one, door ] = a.split( '.' ), [ other, onto ] = b.split( '.' ), d = doorIn( placed[ one ], door, a );
		taken( a, b );
		taken( b, a );
		joints.push( { door: d, of: [ a, b ] } );
		if ( other in placed ) { const e = doorIn( placed[ other ], onto, b ), off = Math.hypot( ...along( e.at, d.at, - 1 ) ); if ( off > 0.05 || dot( d.out, e.out ) > - 0.999 ) throw new Error( `${ a } and ${ b } do not meet: they are ${ off.toFixed( 2 ) } m apart` ); continue; }
		const is = modules[ other ];
		if ( ! is?.doors[ onto ] ) throw new Error( `${ b }: no such door` );
		// ( its own door looks back at the one it meets, and up is up for both unless it is turned )
		const own = is.doors[ onto ], to = [ along( [ 0, 0, 0 ], d.out, - 1 ), turn( squareTo( d.up, d.out ), d.out, quarters * Math.PI / 2 ) ] as const, from = [ own.out, squareTo( own.up, own.out ) ] as const, third = [ cross( ...from ), cross( ...to ) ] as const;
		const way = ( e: Vec ): Vec => [ 0, 1, 2 ].map( ( k ) => to[ 0 ][ k ] * dot( from[ 0 ], e ) + to[ 1 ][ k ] * dot( from[ 1 ], e ) + third[ 1 ][ k ] * dot( third[ 0 ], e ) ) as Vec, x = way( [ 1, 0, 0 ] ), y = way( [ 0, 1, 0 ] ), stand: Stand = { at: [ 0, 0, 0 ], x, y, z: cross( x, y ) };
		stand.at = along( d.at, wayIn( stand, own.at ), - 1 );
		placed[ other ] = { is, stand };

	}
	for ( const n of names ) if ( ! ( n in placed ) ) throw new Error( `${ n } is joined to nothing` );
	names.forEach( ( n, i ) => { for ( const m of names.slice( i + 1 ) ) for ( const a of hullsOf( placed[ n ] ).map( kernel ) ) for ( const b of hullsOf( placed[ m ] ).map( kernel ) ) if ( apart( a, b ) < a.radius + b.radius - 0.1 ) throw new Error( `${ n } and ${ m } stand in one another` ); } );
	const free: Record<string, Door> = {};
	for ( const n of names ) for ( const d of Object.keys( placed[ n ].is.doors ) ) if ( ! used.has( `${ n }.${ d }` ) ) free[ `${ n }.${ d }` ] = doorIn( placed[ n ], d, n );
	return { modules: placed, free, joints };

}
/** what a hull surely fills: a drum's corners are left out, since two drums end to end touch with their flat ends */
const kernel = ( h: Hull ): Hull => { const v = along( h.to, h.from, - 1 ), long = Math.hypot( ...v ), r = long ? Math.min( h.radius, long / 2 ) : h.radius; return long ? { ...h, from: along( h.from, v, r / long ), to: along( h.to, v, - r / long ), radius: r } : h; };
const hullsOf = ( { is, stand }: Placed ): Hull[] => is.hulls.map( ( h ) => ( { ...h, from: placeIn( stand, h.from ), to: placeIn( stand, h.to ) } ) );
/** All that earth is heaped over, or that something else must not run into. */
export const hullsOfModules = ( d: Docked ): Hull[] => Object.values( d.modules ).flatMap( hullsOf );
/** The bodies where they stand, a ring at every joint, and what closes the doors that are free. */
export function bodiesOfModules( { modules, free, joints }: Docked ): Outfit {

	const size: Vec = [ 2 * MODULE_DOOR.ring, 2 * MODULE_DOOR.ring, MODULE_DOOR.deep ];
	return gatheredOutfits( ...Object.values( modules ).map( ( { is, stand } ) => outfitAt( is.body, stand ) ), outfit( { things: [ ...joints.map( ( { door } ) => thingAt( 'door ring', door.at, size, door.out, squareTo( door.up, door.out ) ) ), ...Object.values( free ).filter( ( d ) => d.free !== 'none' ).map( ( d ) => thingAt( `door ${ d.free ?? 'cover' }`, d.at, size, d.out, squareTo( cross( d.up, d.out ), d.out ) ) ) ] } ) );

}

// ---- what they use

export interface Serving {
	/** where the sun stands, where home does */
	sun: Vec;
	home?: Vec;
	/** kilowatts a square metre of cells gives, and one of white plate takes away */
	cells?: number;
	cold?: number;
	/** the wings and plates that can be had, one after another until there are enough */
	wing?: Omit<Wing, 'of'>;
	plates?: Pick<Wing, 'long' | 'wide' | 'plate' | 'boom'>;
	/** nothing is put lower than this: there is ground */
	over?: number;
	/** which of these it sees to; all if not said */
	only?: ReadonlyArray<'wings' | 'plates' | 'tanks' | 'dishes' | 'boxes' | 'rails' | 'leads'>;
	/** what else stands about and must be left free */
	about?: readonly Hull[];
}
interface Spot { module: string; at: Vec; out: Vec; along: Vec; hull: number; end: number }
const SIDES = 16;

/** Puts on what the modules use. */
export function servedModules( d: Docked, { sun, home = [ 0, - 1, 0 ], cells = 0.11, cold = 0.15, wing = { long: 9, wide: 3, plate: 1.5, sheets: 1, mast: 'beam', boxes: false, boom: 1.2 }, plates = { long: 5.4, wide: 2.2, plate: 1.8, boom: 0.7 }, over = - Infinity, only, about = [] }: Serving ): Outfit {

	const out = outfit(), s = unit( sun ), h = unit( home ), does = ( what: NonNullable<Serving[ 'only' ]>[ number ] ) => ! only || only.includes( what ), all = Object.entries( d.modules ), sum = ( k: 'power' | 'heat' | 'people' | 'talk' ) => all.reduce( ( t, [ , { is } ] ) => t + ( is.uses?.[ k ] ?? ( k === 'heat' ? is.uses?.power ?? 0 : 0 ) ), 0 ), hulls = hullsOfModules( d );
	// ( before a free door somebody comes in or a ship ties up: that room is kept )
	const kept: Hull[] = [ ...about, ...Object.values( d.free ).map( ( { at, out: o } ): Hull => ( { from: at, to: along( at, o, 5 ), radius: MODULE_DOOR.ring + 0.3 } ) ), ...d.joints.map( ( { door: { at, out: o } } ): Hull => ( { from: along( at, o, - 0.3 ), to: along( at, o, 0.3 ), radius: MODULE_DOOR.ring + 0.2 } ) ) ], put: Hull[] = [];
	const spots: Spot[] = all.flatMap( ( [ module, { is, stand } ] ) => is.hulls.flatMap( ( { from, to, radius }, hull ) => {

		const a = placeIn( stand, from ), b = placeIn( stand, to ), long = Math.hypot( ...along( b, a, - 1 ) ), n = Math.floor( long / 0.5 );
		if ( long < 1 ) return [];
		const axis = unit( along( b, a, - 1 ) );
		return Array.from( { length: Math.max( 1, n ) }, ( _, i ) => ( i + 0.5 ) / Math.max( 1, n ) ).flatMap( ( t ) => Array.from( { length: SIDES }, ( _, k ): Spot => { const o = wayIn( stand, round( 2 * Math.PI * ( k + 0.5 ) / SIDES ) ); return { module, at: along( along( a, axis, t * long ), o, radius ), out: o, along: axis, hull, end: Math.min( t, 1 - t ) * long }; } ) );

	} ) );
	const clear = ( h2: Hull, but?: string ) => h2.from[ 1 ] - h2.radius > over && h2.to[ 1 ] - h2.radius > over && [ ...kept, ...put ].every( ( k ) => apart( h2, k ) > h2.radius + k.radius ) && all.every( ( [ m, p ] ) => m === but || hullsOf( p ).every( ( k ) => apart( h2, k ) > h2.radius + k.radius ) );
	/** the best free place for something that reaches out so far and is so wide */
	const best = ( reach: number, wide: number, score: ( p: Spot ) => number, foot = 0.5 ): Spot | null => {

		let found: Spot | null = null, top = - Infinity;
		for ( const p of spots ) {

			const v = score( p );
			if ( v <= top || p.end < foot ) continue;
			if ( ! clear( { from: along( p.at, p.out, wide + 0.15 ), to: along( p.at, p.out, Math.max( wide + 0.16, reach ) ), radius: wide } ) || ! clear( { from: along( p.at, p.out, 0.02 ), to: along( p.at, p.out, 0.1 ), radius: foot }, p.module ) ) continue;
			[ found, top ] = [ p, v ];

		}
		if ( found ) put.push( { from: found.at, to: along( found.at, found.out, reach ), radius: wide }, { from: found.at, to: found.at, radius: foot + 0.2 } );
		return found;

	};
	const roots: Array<{ spot: Spot; of: string }> = [], middle = hulls.reduce( ( t, k ): Vec => along( t, along( k.from, k.to, 1 ), 0.5 / hulls.length ), [ 0, 0, 0 ] as Vec );
	if ( does( 'wings' ) && sum( 'power' ) ) {

		const n = Math.ceil( sum( 'power' ) / cells / ( wing.long * wing.wide ) ), reach = ( wing.boom ?? 1 ) + wing.long, ways: Vec[] = [];
		for ( let k = 0; k < n; k ++ ) {

			// ( square to the sun, and each opposite the one before it, so that the whole does not turn over )
			const p = best( reach, wing.wide / 2, ( q ) => - 4 * Math.abs( dot( q.out, s ) ) - ( k % 2 ? 3 * Math.hypot( ...along( q.out, ways[ k - 1 ], 1 ) ) : 0 ) + 0.02 * Math.hypot( ...along( q.at, middle, - 1 ) ), 0.45 );
			if ( ! p ) break;
			ways.push( p.out );
			roots.push( { spot: p, of: 'power' } );
			add( out, outfitAt( cellWing( wing ), { at: p.at, x: p.out, z: squareTo( s, p.out ), y: cross( squareTo( s, p.out ), p.out ) } ) );

		}

	}
	if ( does( 'plates' ) && sum( 'heat' ) ) {

		const n = Math.ceil( sum( 'heat' ) / cold / ( 2 * plates.long * plates.wide ) );
		for ( let k = 0; k < n; k ++ ) {

			// ( away from the sun, their edge to it )
			const p = best( ( plates.boom ?? 0.8 ) + plates.long, plates.wide / 2, ( q ) => - 2 * dot( q.out, s ) - Math.abs( dot( q.along, s ) ), 0.4 );
			if ( ! p ) break;
			roots.push( { spot: p, of: 'heat' } );
			const face = unit( cross( p.out, squareTo( s, p.out ) ) );
			add( out, outfitAt( radiatorWing( plates ), { at: p.at, x: p.out, z: face, y: cross( face, p.out ) } ) );

		}

	}
	if ( does( 'dishes' ) ) for ( let k = 0; k < sum( 'talk' ); k ++ ) {

		const r = k ? 0.6 : 0.9, p = best( 2 + r, r, ( q ) => 3 * dot( q.out, h ), 0.3 );
		if ( ! p ) break;
		roots.push( { spot: p, of: 'signal' } );
		add( out, outfitAt( dishOnArm( r, 1.4 ), standAt( p.at, p.along, cross( p.out, p.along ) ) ) );

	}
	if ( does( 'tanks' ) ) for ( let k = 0, n = Math.ceil( sum( 'people' ) * 0.7 ); k < n; k ++ ) { const p = best( 0.95, 0.46, ( q ) => ( roots.length ? - Math.min( ...roots.filter( ( r ) => r.of === 'air' ).map( ( r ) => Math.hypot( ...along( r.spot.at, q.at, - 1 ) ) ), 4 ) : 0 ) - Math.abs( dot( q.out, s ) ), 0.5 ); if ( ! p ) break; roots.push( { spot: p, of: 'air' } ); out.things.push( thingAt( 'tank', p.at, [ 1.5, 0.8, 0.85 ], p.out, p.along ) ); }
	if ( does( 'boxes' ) ) for ( const [ module, { is } ] of all ) for ( let k = 0, n = Math.min( 5, Math.round( ( is.uses?.power ?? 0 ) / 1.5 ) ); k < n; k ++ ) { const p = best( 0.5, 0.4, ( q ) => q.module === module ? 1 + 0.5 * Math.sin( 7 * k + 3 * dot( q.at, [ 1, 2, 3 ] ) ) : - 1e3, 0.5 ); if ( ! p || p.module !== module ) break; roots.push( { spot: p, of: 'signal' } ); out.things.push( thingAt( 'box', p.at, [ [ 0.9, 0.7, 1.1 ][ k % 3 ], [ 0.6, 0.7, 0.45 ][ k % 3 ], [ 0.32, 0.45, 0.25 ][ k % 3 ] ], p.out, p.along, k % 4 ) ); }
	if ( does( 'leads' ) ) add( out, ledOver( d, roots ) );
	if ( does( 'rails' ) ) out.things.push( ...railsOn( d, s, [ ...put, ...kept.slice( about.length + Object.keys( d.free ).length ) ], over ) );
	return out;

}
const add = ( to: Outfit, more: Outfit ): void => { for ( const k of Object.keys( to ) as Array<keyof Outfit> ) for ( const one of more[ k ] as unknown[] ) ( to[ k ] as unknown[] ).push( one ); };

/** The barrel of a module cut into flat strips, which pipes are led on. */
const stripsOf = ( { is, stand }: Placed, but: readonly Hull[] ): LedFace[] => is.hulls.flatMap( ( { from, to, radius } ) => {

	const a = placeIn( stand, from ), b = placeIn( stand, to ), long = Math.hypot( ...along( b, a, - 1 ) );
	if ( long < 0.8 ) return [];
	const axis = unit( along( b, a, - 1 ) ), half = radius * Math.tan( Math.PI / SIDES );
	return Array.from( { length: SIDES }, ( _, k ): LedFace => {

		const o = wayIn( stand, round( 2 * Math.PI * ( k + 0.5 ) / SIDES ) ), side = cross( axis, o ), at = along( along( a, o, radius ), side, - half );
		return { at, along: side, up: axis, long: 2 * half, high: long, but: but.filter( ( h ) => Math.abs( dot( along( h.from, at, - 1 ), o ) ) < h.radius + 0.2 ).map( ( h ) => { const w = along( h.from, at, - 1 ), u = dot( w, side ), v = dot( w, axis ); return [ u - h.radius, u + h.radius, v - h.radius, v + h.radius ] as const; } ).filter( ( [ u0, u1, v0, v1 ] ) => u1 > 0 && u0 < 2 * half && v1 > 0 && v0 < long ), of: 'hull' };

	} );

} );
const BUNDLES: Readonly<Record<string, ReadonlyArray<{ of: string; radius: number }>>> = { power: [ { of: 'power', radius: 0.022 }, { of: 'power', radius: 0.022 }, { of: 'signal', radius: 0.012 } ], heat: [ { of: 'warm', radius: 0.03 }, { of: 'cool', radius: 0.03 } ], air: [ { of: 'air', radius: 0.018 } ], signal: [ { of: 'signal', radius: 0.012 }, { of: 'signal', radius: 0.012 } ] };
/** Pipes and cables from what was put on to the end of its module, and over every joint to the next. */
function ledOver( d: Docked, roots: ReadonlyArray<{ spot: Spot; of: string }> ): Outfit {

	const out = outfit();
	for ( const [ name, p ] of Object.entries( d.modules ) ) {

		const mine = roots.filter( ( r ) => r.spot.module === name ), long = Math.hypot( ...p.is.hulls.length ? along( p.is.hulls[ 0 ].to, p.is.hulls[ 0 ].from, - 1 ) : [ 0, 0, 0 ] );
		if ( ! mine.length || long < 1 ) continue;
		const doors = [ ...Object.values( d.free ), ...d.joints.map( ( j ) => j.door ) ].map( ( { at, out: o } ): Hull => ( { from: at, to: along( at, o, 0.1 ), radius: MODULE_DOOR.ring + 0.12 } ) ), leads = new Leads( stripsOf( p, doors ), 0.1 ), fore = d.joints.some( ( j ) => j.of.includes( `${ name }.fore` ) ) || ! d.joints.some( ( j ) => j.of.includes( `${ name }.aft` ) );
		for ( const { spot, of } of mine ) leads.lead( { of, strands: BUNDLES[ of ], gap: 0.03, off: 0.05, bend: 0.12, every: 0.7, turn: 0.4 }, along( spot.at, spot.along, ( fore ? 1 : - 1 ) * ( of === 'air' ? 0.8 : 0.45 ) ), { as: 'edge', edge: fore ? 'up' : 'down' } );
		out.leads.push( ...leads.led );

	}
	for ( const { door: { at, out: o, up }, of } of d.joints ) {

		const reach = of.map( ( n ) => { const [ m, side ] = n.split( '.' ), { is } = d.modules[ m ], r = is.hulls[ 0 ]?.radius ?? 1; return side === 'fore' || side === 'aft' ? [ MODULE_DOOR.deep + 0.75, Math.min( r, MODULE_DOOR.ring + 0.75 ) ] : [ 0.36, MODULE_DOOR.ring + 0.02 ]; } );
		for ( const [ k, a ] of [ 0.35, 0.62, 2.7, 3.4, 5.2 ].entries() ) { const w = turn( squareTo( up, o ), o, a ), high = MODULE_DOOR.ring + 0.34 + 0.06 * ( k % 3 ); out.vessels.push( { as: 'main', of: 'umbilical', line: [ along( along( at, o, - reach[ 0 ][ 0 ] ), w, reach[ 0 ][ 1 ] - 0.02 ), along( along( at, o, - 0.3 ), w, high ), along( along( at, o, 0.3 ), w, high ), along( along( at, o, reach[ 1 ][ 0 ] ), w, reach[ 1 ][ 1 ] - 0.02 ) ], radius: k % 2 ? 0.035 : 0.022, bend: 0.2, every: 50 } ); }

	}
	return out;

}
/** A way for the hands along every module on two sides of the whole, from door to door, and round every door that opens. */
function railsOn( d: Docked, sun: Vec, taken: readonly Hull[], over: number ): Thing[] {

	const out: Thing[] = [], free = ( at: Vec, r: number ) => at[ 1 ] > over && taken.every( ( k ) => apart( { from: at, to: at }, k ) > k.radius + r );
	for ( const p of Object.values( d.modules ) ) {

		if ( ! p.is.uses?.hands ) continue;
		for ( const { from, to, radius } of p.is.hulls ) {

			const a = placeIn( p.stand, from ), b = placeIn( p.stand, to ), long = Math.hypot( ...along( b, a, - 1 ) ), n = Math.floor( long / 1.35 );
			if ( long < 1 ) continue;
			// ( on the same sides of all of them, so that one goes on where the last ends )
			const axis = unit( along( b, a, - 1 ) ), up = squareTo( Math.abs( dot( sun, axis ) ) > 0.95 ? [ 0.3, 0.2, 1 ] : sun, axis );
			for ( const angle of [ 0.7, 2.4, - 0.9 ] ) { const o = turn( up, axis, angle ); for ( let i = 0; i < Math.max( 1, n ); i ++ ) { const at = along( along( a, axis, ( i + 0.5 ) * long / Math.max( 1, n ) ), o, radius ); if ( free( at, 0.35 ) ) out.push( thingAt( 'handrail', at, [ 0.95, 0.05, 0.09 ], o, axis ) ); } }

		}

	}
	for ( const { at, out: o, up, free: as } of Object.values( d.free ) ) if ( as !== 'none' ) for ( let k = 0; k < 4; k ++ ) { const w = turn( squareTo( up, o ), o, ( k + 0.5 ) * Math.PI / 2 ); out.push( thingAt( 'handrail', along( along( at, o, - 0.5 * MODULE_DOOR.deep ), w, MODULE_DOOR.ring ), [ 0.6, 0.05, 0.1 ], w, cross( o, w ) ) ); }
	return out;

}
