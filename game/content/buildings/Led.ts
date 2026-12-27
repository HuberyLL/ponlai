// Lays what plan/Leads.ts has led: pipes in lengths with their sockets and bends, cables that hang a little between
// two clips, and what holds a bundle at each place, a rail across it with a strap over every pipe, or a tray it
// lies in. Which strand is what stands in a list; nothing here knows what kind of building, ship or works it is.
//
// Straight lengths and bends are parts like any other and stand many times over; a cable is grown in one piece,
// since no two hang alike.
import { type Structure, type MadeVec as Vec, bentAt, growPipe, limp, touched, wayOf } from '../../../packages/render/making.ts';
import type { LeadHold as Hold, Led, LedStrand } from '../../../packages/render/building.ts';
import { type Look, type Member, coarseOf, drawn, keyOf, strip, tube } from './Drawn.ts';
import { X, Y } from './Laying.ts';
import { type Wear, weathered } from './Wear.ts';

/** A pipe comes in lengths no longer than `most`, each pushed into a socket so much wider than itself; its bends end in sockets too. `wound`: cloth or foil is wound round it, a ridge at every turn, metres. A cable has none of these and is limp. `size`: how thick it is drawn against its strand. */
export interface StrandKit { look: Look; wear?: Wear; limp?: boolean; most?: number; socket?: { wider: number; long: number }; wound?: number; size?: number }
/** `rail`: lies across the bundle on the face and holds it off; `strap`: over each strand, so thick and so broad; `tray`: runs along under it. */
export interface HoldKit { rail?: Member; past?: number; strap?: { look: Look; wear?: Wear; thick: number; broad: number }; tray?: { member: ( wide: number ) => Member } }
export interface LedKit { strands: Readonly<Record<string, StrandKit>>; holds: Readonly<Record<string, HoldKit | null>> }

const plus = ( a: Readonly<Vec>, b: Readonly<Vec>, k: number ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ], dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const MEMBERS = new Map<string, Member>(), kept = ( key: string, of: () => Member ): Member => { let m = MEMBERS.get( key ); if ( ! m ) MEMBERS.set( key, m = of() ); return m; };
const sidesOf = ( r: number ) => r > 0.12 ? 26 : r > 0.04 ? 16 : r > 0.015 ? 10 : 6;
/** The numbers of a pipe's mesh: as long cells as it is straight, as many round it as it is thick. */
const roundOf = ( { look, wear }: StrandKit, r: number, along: number ) => strip( look, tube( r, 0, 0, sidesOf( r ) ), wear, 0, { fine: 2 * Math.PI * r / sidesOf( r ), along } );

function piped( s: Structure, { of, radius, pieces }: LedStrand, kit: StrandKit ): void {

	const { most = 3, socket, wound, size = 1 } = kit, r = Math.round( radius * size * 2000 ) / 2000, key = keyOf( kit ), member = kept( `${ key } ${ r }`, () => [ roundOf( kit, r, 0.4 ) ] ), sleeve = socket && kept( `${ key } ${ r } socket`, () => [ roundOf( kit, r + socket.wider, 0.4 ) ] );
	for ( const p of pieces ) {

		if ( p.as === 'straight' ) {

			const long = Math.hypot( ...plus( p.to, p.from, - 1 ) ), n = Math.max( 1, Math.ceil( long / most - 1e-6 ) ), d = plus( [ 0, 0, 0 ], plus( p.to, p.from, - 1 ), 1 / long );
			if ( wound ) s.place( s.kind( `${ of } wound`, [ r, Math.round( long * 50 ) / 50, key, coarseOf( s ) ], 2, ( mesh, own ) => { const { look, wear } = roundOf( kit, r, wound / 3 ), first = mesh.surface( look.surface ).count, l = Math.round( long * 50 ) / 50; growPipe( mesh, { ...look, along: Math.max( wound / 3, 0.02 * coarseOf( s ) ) }, wayOf( [ [ - l / 2, 0, 0 ], [ 0, 0, 0 ], [ l / 2, 0, 0 ] ] ), r, own, ( at, a ) => r * ( 1 + 0.06 * Math.abs( Math.sin( Math.PI * at / wound + a / 2 ) ) ) ); if ( wear ) touched( mesh, look.surface, ( q ) => weathered( q, wear, own % 97, q.ny ), first ); } ), plus( p.from, d, long / 2 ), d, p.out );
			else drawn( s, of, member, p.from, p.to, p.out, { most, joint: 0.001, variants: 2 } );
			if ( sleeve ) for ( let k = 1; k < n; k ++ ) { const at = plus( p.from, d, k * long / n ); drawn( s, `${ of } socket`, sleeve, plus( at, d, - socket.long / 2 ), plus( at, d, socket.long / 2 ), p.out, { variants: 2 } ); }

		} else {

			const c = Math.max( - 1, Math.min( 1, dot( p.into, p.onto ) ) ), turn = Math.round( Math.acos( c ) * 100 ) / 100, R = Math.round( p.radius * 200 ) / 200, side = plus( p.onto, p.into, - c );
			if ( turn < 0.02 || R < 0.004 ) continue;
			s.place( s.kind( `${ of } bend`, [ r, R, turn, key, coarseOf( s ) ], 2, ( mesh, own ) => {

				const t = R * Math.tan( turn / 2 ), more = socket ? socket.long : 0, on: Vec = [ Math.cos( turn ), Math.sin( turn ), 0 ], steps = Math.max( 3, Math.round( ( r > 0.02 ? 8 : 5 ) * turn / 1.57 / Math.sqrt( coarseOf( s ) ) ) + 1 ), way = wayOf( bentAt( [ [ - t - more, 0, 0 ], [ 0, 0, 0 ], plus( [ 0, 0, 0 ], on, t + more ) ], R, steps ), [ 0, 0, 1 ] ), { look, wear } = roundOf( kit, r, socket ? socket.long * 0.8 : way.long / ( steps + 2 ) );
				growPipe( mesh, look, way, r, own, socket ? ( at ) => r + ( at < socket.long || at > way.long - socket.long ? socket.wider : 0.0005 ) : undefined );
				if ( wear ) touched( mesh, look.surface, ( q ) => weathered( q, wear, own % 97, q.nz ) );

			} ), p.at, p.into, side );

		}

	}

}
/** A cable hangs a little lower between two clips, and lies a little askew where it runs up. */
function cabled( s: Structure, { of, radius, line, bends, out }: LedStrand, kit: StrandKit, every: number ): void {

	const r = radius * ( kit.size ?? 1 ), all: Vec[] = [];
	line.forEach( ( p, k ) => {

		if ( k === 0 ) { all.push( p ); return; }
		const q = line[ k - 1 ], l = Math.hypot( ...plus( p, q, - 1 ) ), d = plus( [ 0, 0, 0 ], plus( p, q, - 1 ), 1 / Math.max( 1e-6, l ) ), n = Math.max( 1, Math.round( l / every ) ), level = 1 - Math.abs( d[ 1 ] ), aside: Vec = [ d[ 1 ] * out[ 2 ], d[ 2 ] * out[ 0 ] - d[ 0 ] * out[ 2 ], - d[ 1 ] * out[ 0 ] ];
		// ( a turn is cut short )
		const short = Math.min( bends[ k - 1 ] ?? 0, 0.3 * l ), end = Math.min( bends[ k ] ?? 0, 0.3 * l );
		if ( short ) all.push( plus( q, d, short ) );
		for ( let i = 0; i < n; i ++ ) { const mid = ( i + 0.5 ) * l / n; if ( mid > short + 0.1 && mid < l - end - 0.1 && l > 0.3 ) { const at = plus( plus( q, d, mid ), aside, ( 1 - level ) * 0.012 * ( s.rng() - 0.5 ) * 2 ); at[ 1 ] -= level * ( 0.01 + 0.03 * s.rng() ) * Math.min( 1.5, l / n ); all.push( at ); } }
		all.push( k === line.length - 1 ? p : plus( p, d, - end ) );

	} );
	const middle: Vec = [ 0, 1, 2 ].map( ( e ) => ( line[ 0 ][ e ] + line[ line.length - 1 ][ e ] ) / 2 ) as Vec, points = limp( all.map( ( p ) => plus( p, middle, - 1 ) ), 4 );
	s.place( s.kind( of, [ ...line.flat().map( ( v ) => Math.round( v * 100 ) / 100 ), r, keyOf( kit ) ], 1, ( mesh, own ) => { const { look, wear } = roundOf( kit, r, 0.09 * Math.sqrt( coarseOf( s ) ) ); growPipe( mesh, look, wayOf( points ), r, own ); if ( wear ) touched( mesh, look.surface, ( q ) => weathered( q, wear, own % 97 ) ); } ), middle, X, Y );

}

function held( s: Structure, { at, along, side, out, wide, strands }: Hold, { rail, past = 0.03, strap }: HoldKit ): void {

	const half = wide / 2 + past;
	if ( rail ) drawn( s, 'rail across', rail, plus( at, side, - half ), plus( at, side, half ), out );
	if ( strap ) for ( const { radius, across, off } of strands ) {

		const r = Math.round( radius * 500 ) / 500, high = Math.round( off * 100 ) / 100, { look, wear, thick, broad } = strap;
		// ( over the pipe and down to the rail at both its sides, one sheet of iron )
		s.place( s.kind( 'strap', [ r, high, keyOf( strap ), coarseOf( s ) ], 2, ( mesh, own ) => {

			// ( so many corners that it does not cut into the pipe between two of them )
			const n = Math.max( 5, Math.ceil( Math.PI / 2 / Math.acos( 1 - thick / 2 / ( r + thick ) ) ) ), line: Vec[] = [ [ 0, - 1.7 * r, 0.012 - high ], [ 0, - r - thick, 0.012 - high ], ...Array.from( { length: n + 1 }, ( _, k ): Vec => { const a = Math.PI * ( 1 - k / n ); return [ 0, ( r + thick ) * Math.cos( a ), ( r + thick ) * Math.sin( a ) ]; } ), [ 0, r + thick, 0.012 - high ], [ 0, 1.7 * r, 0.012 - high ] ];
			const m = mesh.surface( look.surface ), c = look.skin.beds[ own % look.skin.beds.length ];
			line.forEach( ( p, k ) => { const q = line[ Math.max( 0, k - 1 ) ], w = line[ Math.min( line.length - 1, k + 1 ) ], l = Math.hypot( w[ 1 ] - q[ 1 ], w[ 2 ] - q[ 2 ] ) || 1, normal: Vec = [ 0, - ( w[ 2 ] - q[ 2 ] ) / l, ( w[ 1 ] - q[ 1 ] ) / l ]; for ( const e of [ - 1, 1 ] ) m.vertex( [ e * broad / 2, p[ 1 ], p[ 2 ] ], normal, 0.5, 0, [ c[ 0 ], c[ 1 ], c[ 2 ], 0.5 ], 0, 0, 0 ); } );
			m.grid( 0, line.length - 1, 1 );
			if ( wear ) touched( mesh, look.surface, ( q ) => weathered( q, wear, own % 97 ) );

		} ), plus( plus( at, side, across ), out, off ), along, side );

	}

}

/** Lays one bundle. */
export function ledIn( s: Structure, led: Led, kit: LedKit, every = 1.2 ): void {

	for ( const one of led.strands ) { const k = kit.strands[ one.of ] ?? kit.strands.other; if ( k ) ( k.limp ? cabled( s, one, k, every ) : piped( s, one, k ) ); }
	const holds = kit.holds[ led.of ?? 'other' ] === undefined ? kit.holds.other : kit.holds[ led.of ?? 'other' ];
	if ( ! holds ) return;
	for ( const h of led.holds ) held( s, h, holds );
	if ( holds.tray ) { const m = holds.tray.member( led.wide ); led.line.slice( 1 ).forEach( ( q, k ) => { const p = led.line[ k ], h = led.holds.find( ( o ) => dot( o.along, plus( q, p, - 1 ) ) > 0.9 * Math.hypot( ...plus( q, p, - 1 ) ) ); if ( h ) drawn( s, 'tray', m, p, q, h.out, { most: 3 } ); } ); }

}
