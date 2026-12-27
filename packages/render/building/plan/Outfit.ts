// A skeleton with what machines have more of than houses: things that are made by themselves and only set in their
// place, bodies with flat sides that lean every way, pipes that were led along them, earth heaped over them. And how
// such a skeleton is stood anywhere in space, on its head too, which a house never is.
//
// Nothing here says what anything is made of. A thing is a name and how large it is, a facet a name and four corners:
// a list of materials says what a "hatch" is and whether a side is plate, foil or cloth.
import { type Vec, along, cross, dot, squareTo, unit } from '../../vegetation/grown/Axis.ts';
import type { Led } from './Leads.ts';
import { moved } from './Moved.ts';
import { type Skeleton, bones } from './Skeleton.ts';

/** Where something stands and how it is turned: a place and its own three axes there. */
export interface Stand { at: Vec; x: Vec; y: Vec; z: Vec }
export const standAt = ( at: Vec, x: Vec = [ 1, 0, 0 ], y: Vec = [ 0, 1, 0 ] ): Stand => { const u = unit( x ), v = squareTo( y, u ); return { at, x: u, y: v, z: cross( u, v ) }; };
/** A way as it goes once it stands so, and a place. */
export const wayIn = ( { x, y, z }: Stand, v: Readonly<Vec> ): Vec => [ 0, 1, 2 ].map( ( e ) => x[ e ] * v[ 0 ] + y[ e ] * v[ 1 ] + z[ e ] * v[ 2 ] ) as Vec;
export const placeIn = ( s: Stand, v: Readonly<Vec> ): Vec => along( s.at, wayIn( s, v ), 1 );

/** Something made by itself. `at`: the middle of the side by which it is fixed; it goes `size[ 0 ]` metres along, `size[ 1 ]` across, and stands out by `size[ 2 ]`. `which`: one of several that differ. */
export interface Thing { of: string; at: Vec; along: Vec; out: Vec; size: Vec; which?: number }
/** A flat side: its four corners as who stands before it sees them, from the lower left one round to the right. */
export interface Facet { of: string; corners: readonly [ Vec, Vec, Vec, Vec ] }
/** Something long and round that earth lies on. */
export interface Hull { from: Vec; to: Vec; radius: number }
/** Loose earth or sand heaped over things until it lies as steep as it can: over an oblong of the ground, from which it rises. With nothing to lie over it is the ground itself. `thick`: how much lies over their crowns; `slope`: how steep it comes down, a rise to a metre; `layer`: it was laid by a machine in bands so high. */
export interface Mound { of: string; size: readonly [ number, number, number, number ]; ground: number; over: readonly Hull[]; thick: number; slope: number; layer?: number; /** what is left open in it: whatever lies in one of these stays free */ open?: readonly Hull[]; /** what went over it: wheels along a line, two so far apart or, with 0, one, each so wide and pressed in so deep; and where people walk, by how far about */ ruts?: ReadonlyArray<{ line: readonly Vec[]; apart: number; wide: number; deep?: number }>; trodden?: readonly Hull[]; /** where one stands who looks at it: further off it may be coarser */ near?: Vec }

export interface Outfit extends Skeleton { things: Thing[]; facets: Facet[]; leads: Led[]; mounds: Mound[] }
export const outfit = ( some: Partial<Outfit> = {} ): Outfit => ( { ...bones(), things: [], facets: [], leads: [], mounds: [], ...some } );
/** Several as one. */
export function gatheredOutfits( ...all: ReadonlyArray<Skeleton | Outfit> ): Outfit {

	const out = outfit();
	for ( const s of all ) for ( const k of Object.keys( out ) as Array<keyof Outfit> ) { const more = ( s as Partial<Outfit> )[ k ] as unknown[] | undefined; if ( more ) for ( const one of more ) ( out[ k ] as unknown[] ).push( one ); }
	return out;

}

/** what may lie in any way in space; the rest of a skeleton knows only its plan and its heights */
const FREE = new Set<string>( [ 'bars', 'fronts', 'corbels', 'cloths', 'vessels', 'posts', 'things', 'facets', 'leads' ] );
/** The same outfit standing elsewhere, turned any way. What only knows how high it lies, a floor, a wall, a stair, may be turned about the upright and no other way. */
export function outfitAt( o: Skeleton | Outfit, s: Stand ): Outfit {

	const at = ( v: Readonly<Vec> ) => placeIn( s, v ), way = ( v: Readonly<Vec> ) => wayIn( s, v ), { things = [], facets = [], leads = [], mounds = [], ...house } = o as Outfit, upright = s.y[ 1 ] > 0.9999;
	if ( ! upright ) for ( const [ k, v ] of Object.entries( o ) ) if ( ! FREE.has( k ) && ( v as unknown[] ).length ) throw new Error( `${ k } cannot be laid on their side` );
	const own: Skeleton = upright ? moved( house, s.at, Math.atan2( - s.x[ 2 ], s.x[ 0 ] ) ) : bones( {
		bars: house.bars.map( ( b ) => ( { ...b, from: at( b.from ), to: at( b.to ), ...b.off ? { off: way( b.off ) } : {} } ) ), posts: house.posts.map( ( p ) => ( { ...p, foot: at( p.foot ), head: at( p.head ), way: p.way && way( p.way ) } ) ), fronts: house.fronts.map( ( f ) => ( { ...f, from: at( f.from ), to: at( f.to ), out: way( f.out ) } ) ),
		corbels: house.corbels.map( ( c ) => ( { ...c, places: c.places.map( ( p ) => ( { ...p, at: at( p.at ), along: way( p.along ), out: way( p.out ) } ) ) } ) ), cloths: house.cloths.map( ( c ) => ( { ...c, held: c.held.map( ( h ) => ( { ...h, at: at( h.at ), ...h.to ? { to: { ...h.to, at: at( h.to.at ) } } : {} } ) ), ...c.blown ? { blown: way( c.blown ) } : {}, ...c.ropes ? { ropes: c.ropes.map( ( r ) => ( { ...r, from: at( r.from ), to: at( r.to ), ...r.by ? { by: r.by.map( at ) } : {} } ) ) } : {} } ) ),
		vessels: house.vessels.map( ( v ) => v.as === 'shell' ? { ...v, at: at( v.at ), axis: way( v.axis ) } : { ...v, line: v.line.map( at ) } ),
	} );
	return {
		...own,
		things: things.map( ( t ) => ( { ...t, at: at( t.at ), along: way( t.along ), out: way( t.out ) } ) ),
		facets: facets.map( ( f ) => ( { ...f, corners: f.corners.map( at ) as unknown as Facet[ 'corners' ] } ) ),
		leads: leads.map( ( l ) => ( { ...l, line: l.line.map( at ), holds: l.holds.map( ( h ) => ( { ...h, at: at( h.at ), along: way( h.along ), side: way( h.side ), out: way( h.out ) } ) ), strands: l.strands.map( ( q ) => ( { ...q, line: q.line.map( at ), out: way( q.out ), pieces: q.pieces.map( ( p ) => p.as === 'straight' ? { ...p, from: at( p.from ), to: at( p.to ), out: way( p.out ) } : { ...p, at: at( p.at ), into: way( p.into ), onto: way( p.onto ) } ) } ) ) } ) ),
		mounds: mounds.map( ( m ) => { if ( ! upright || Math.abs( s.x[ 0 ] ) < 0.9999 ) throw new Error( 'a mound lies as the ground does' ); const over = ( h: Hull ): Hull => ( { ...h, from: at( h.from ), to: at( h.to ) } ); return { ...m, size: [ m.size[ 0 ] + s.at[ 0 ], m.size[ 1 ] + s.at[ 0 ], m.size[ 2 ] + s.at[ 2 ], m.size[ 3 ] + s.at[ 2 ] ], ground: m.ground + s.at[ 1 ], over: m.over.map( over ), ...m.open ? { open: m.open.map( over ) } : {}, ...m.ruts ? { ruts: m.ruts.map( ( r ) => ( { ...r, line: r.line.map( at ) } ) ) } : {}, ...m.trodden ? { trodden: m.trodden.map( over ) } : {}, ...m.near ? { near: at( m.near ) } : {} }; } ),
	};

}
export const thingAt = ( of: string, at: Vec, size: Vec, out: Vec = [ 0, 0, 1 ], way: Vec = [ 1, 0, 0 ], which?: number ): Thing => ( { of, at, along: squareTo( way, unit( out ) ), out: unit( out ), size, ...which === undefined ? {} : { which } } );

/** Corners of a flat ring about an axis that goes up from its middle, so far from it, the first toward the front half a side to the left, and on to the right. `squash`: how deep against how broad. */
export const cornersAbout = ( at: Vec, radius: number, n: number, { turn = 0, squash = 1 }: { turn?: number; squash?: number } = {} ): Vec[] => Array.from( { length: n }, ( _, k ): Vec => { const a = 2 * Math.PI * ( k - 0.5 ) / n + turn; return [ at[ 0 ] + radius * Math.sin( a ), at[ 1 ], at[ 2 ] + squash * radius * Math.cos( a ) ]; } );
/** The flat sides of a body that goes from ring to ring, each with as many corners as the next, all told to the right as one sees them from outside. `of`: what a side is called, by its number and by which ring it stands on; '' for none. `foot`, `head`: what closes it below and above; such a ring has an even number of corners. */
export function loftedFacets( rings: ReadonlyArray<readonly Vec[]>, of: string | ( ( side: number, level: number ) => string ), { foot, head }: { foot?: string; head?: string } = {} ): Facet[] {

	const out: Facet[] = [], n = rings[ 0 ].length, name = typeof of === 'string' ? () => of : of;
	for ( let j = 0; j + 1 < rings.length; j ++ ) for ( let i = 0; i < n; i ++ ) { const as = name( i, j ), k = ( i + 1 ) % n; if ( as ) out.push( { of: as, corners: [ rings[ j ][ i ], rings[ j ][ k ], rings[ j + 1 ][ k ], rings[ j + 1 ][ i ] ] } ); }
	const closed = ( r: readonly Vec[], as: string, up: boolean ) => { for ( let i = 0; 2 * i + 2 < n; i ++ ) { const q = [ r[ i ], r[ i + 1 ], r[ n - 2 - i ], r[ n - 1 - i ] ] as const; out.push( { of: as, corners: up ? q : [ q[ 3 ], q[ 2 ], q[ 1 ], q[ 0 ] ] } ); } };
	if ( foot ) closed( rings[ 0 ], foot, false );
	if ( head ) closed( rings[ rings.length - 1 ], head, true );
	return out;

}
/** The six sides of a box, its foot's middle at a place. */
export const boxFacets = ( of: string, at: Vec, [ long, high, deep ]: Vec, turn = 0 ): Facet[] => { const c = Math.cos( turn ), s = Math.sin( turn ), ring = ( y: number ): Vec[] => ( [ [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] as const ).map( ( [ a, b ] ): Vec => { const x = a * long / 2, z = b * deep / 2; return [ at[ 0 ] + x * c + z * s, at[ 1 ] + y, at[ 2 ] + z * c - x * s ]; } ); return loftedFacets( [ ring( 0 ), ring( high ) ], of, { foot: of, head: of } ); };

/** How far two straight lengths pass one another. */
export function apart( { from: a, to: b }: Pick<Hull, 'from' | 'to'>, { from: c, to: d }: Pick<Hull, 'from' | 'to'> ): number {

	const u = along( b, a, - 1 ), v = along( d, c, - 1 ), w = along( a, c, - 1 ), uu = dot( u, u ), uv = dot( u, v ), vv = dot( v, v ), uw = dot( u, w ), vw = dot( v, w ), den = uu * vv - uv * uv, kept = ( t: number ) => Math.max( 0, Math.min( 1, t ) );
	let s = den > 1e-9 ? kept( ( uv * vw - vv * uw ) / den ) : 0;
	const t = vv > 1e-9 ? kept( ( uv * s + vw ) / vv ) : 0;
	s = uu > 1e-9 ? kept( ( uv * t - uw ) / uu ) : 0;
	return Math.hypot( ...along( along( a, u, s ), along( c, v, t ), - 1 ) );

}
