// What covers a face, whatever the face: the side of a wall round its windows, a reveal, a floor, a ceiling, a
// flat roof. It is told in one of four ways, by how it is made.
//
// As one sheet from edge to edge: paint, render, felt, screed, what is poured or spread. As pieces set out with
// joints between them: tiles, slabs, bricks, cut where they meet an edge; or as larger ones, cast or sawn, each of
// which has marks of its own all over. As lines side by side: boards,
// weatherboards, corrugated sheets, decks; each is a length of one section ( Drawn.ts ).
//
// A skin has a thickness, and its outer side lies in the face. What it is laid on begins behind it.
import { type MasonryBlock as Block, type Carved, type Point, type Run, type Structure, type ThinSheet, type MadeVec as Vec, growSheet, runsAt, touched } from '../../../packages/render/making.ts';
import { type Area, type WallSide, boundsOf, crossingsAt, lessBy, oblongsOf, setOut, turnedTo, within } from '../../../packages/render/building.ts';
import { smoothstep } from '../../../packages/render/data.ts';
import { type Member, type Strip, coarseOf, drawn, keyOf } from './Drawn.ts';
import { type Fitted, type Hewn, type Quoin, fittedOn, hewnOn } from './Fitted.ts';
import { type CoatedTimber, type Plane, aslant, block, carved, cutBlock, jog, spot, timber, way } from './Laying.ts';
import { type Wear, bell, tinted, weathered } from './Wear.ts';

/** From edge to edge. `cell`: metres between two of its points; `drips`: how dark the marks are that the rain draws from the two ends of a sill, `foot`: how dark what it splashes up. */
export interface Spread { as: 'spread'; name: string; look: ThinSheet; thick: number; cell: number; wear?: Wear; drips?: number; foot?: number }
/** Pieces with joints. `size` of the block: along the face, up it, how thick. `back`: how far behind their faces the joint lies. */
export interface Set { as: 'set'; name: string; block: Block; thick: number; back: number; joint: readonly [ number, number ]; from?: 'side' | 'middle'; shift?: number; fits?: boolean; variants?: number; loose?: readonly [ along: number, out: number, askew: number ]; older?: number; /** each stands on its end */ upright?: boolean; /** each stands on a corner; only squares */ askew?: boolean }
/** Lines side by side, along the face ( `level` ) or up it. `shows`: how much of one the next leaves bare; `most`: how long one is at most; `lap`: how far it goes over the end of the one before; `lean`: how far its lower edge stands out over the one below; `step`: how far the beginning of a length does, for pieces that lie on one another along the line; `bond`: every other line begins so much of a length further on. */
export interface Lines { as: 'lines'; name: string; member?: Member; timber?: CoatedTimber; thick: number; shows: number; level?: boolean; most?: number; lap?: number; lean?: number; step?: number; bond?: number; older?: number; variants?: number }
/** Pieces whose faces have a rule of their own, by the name a trade gave it: what the mould left in concrete, stones washed bare, a cut rock's crystals. `more`: what the rule is told besides. */
export interface Cast { as: 'cast'; name: string; rule: string; size: readonly [ number, number ]; thick: number; joint: readonly [ number, number ]; from?: 'side' | 'middle'; shift?: number; fits?: boolean; variants?: number; older?: number; more?: Readonly<Record<string, unknown>> }
/** Pebbles lying loose on what is under them, `apart` metres from one to the next. From so far away that none is seen by itself ( `coarse` over 2 ) there is only what is under them. */
export interface Strewn { as: 'strewn'; name: string; of: Carved; apart: number; size: readonly [ number, number ]; thick: number; under: Spread; variants?: number }
/** A spread made in pieces with joints between: panels cast a storey high, sheets of board, a render that is parted. An opening lies within a piece, or takes a side of it. `size` along and up; `fits`: whole ones only; `between`: the joints stand midway between the openings, as where each piece was cast round a window of its own, and run along the head and the foot of the wall. */
export interface Panels { as: 'panels'; of: Spread; size: readonly [ number, number ]; joint: readonly [ number, number ]; thick: number; from?: 'side' | 'middle'; shift?: number; fits?: boolean; between?: boolean }
/** Stones of any shape cut to one another, squared ones in courses ( Fitted.ts ). */
export type Skin = Spread | Set | Lines | Cast | Strewn | Panels | Fitted | Hewn;
/** Puts one such piece up, its middle at a place. `cut`: it is not of the size the others have. */
export type Caster = ( s: Structure, skin: Cast, size: readonly [ number, number ], at: Vec, p: Plane, cut: boolean ) => void;
const CASTERS = new Map<string, Caster>();
/** A trade says here how pieces by its rule are grown ( city/Cast.ts ). */
export const castBy = ( rules: Readonly<Record<string, Caster>> ): void => { for ( const [ name, put ] of Object.entries( rules ) ) CASTERS.set( name, put ); };

/** A flat face with its own axes and what it covers. `bends`: another goes on from its foot and from its head and leans away from it: the tangent of half the angle, 0 where none does. */
export type Flat = Pick<WallSide, 'at' | 'along' | 'up' | 'out' | 'area'> & Partial<Pick<WallSide, 'ends' | 'holes'>> & { bends?: readonly [ number, number ]; /** what its stones share with those of the faces round its left and its right corner */ quoins?: readonly [ Quoin | undefined, Quoin | undefined ]; /** it runs in a curve along its foot: the radius, less than 0 if it is hollow, its places told along the curve from `at`. Only stones are laid on such a one */ round?: number };
const tidy = ( v: number, by = 1000 ) => Math.round( v * by ) / by;
export const planeOf = ( { at, along, up, out }: Flat ): Plane => ( { at, along, up, out } );

/** A face drawn in at those of its edges where it stops behind another one, by so much, and at the others not. */
function stopped( { area, ends = [ 0, 0, 0, 0 ] }: Flat, by: number ): Area {

	const [ a0, a1, b0, b1 ] = boundsOf( area ), [ l, r, f, h ] = ends.map( ( e ) => e < 0 ? by : 0 );
	if ( ! ( l || r || f || h ) ) return area;
	return { corners: area.corners.map( ( [ a, b ] ) => [ Math.max( a0 + l, Math.min( a1 - r, a ) ), Math.max( b0 + f, Math.min( b1 - h, b ) ) ] as const ), holes: area.holes };

}

/** Places from 0 to `all`: every one of these, and between two of them as many more as it takes for none to be further from the next than `most`. */
function linesThrough( edges: readonly number[], all: number, most: number ): number[] {

	const at = [ 0, ...edges, all ].map( ( v ) => tidy( v, 1e4 ) ).sort( ( p, q ) => p - q ).filter( ( v, k, a ) => v >= 0 && v <= all + 1e-4 && ( ! k || v - a[ k - 1 ] > 1e-3 ) );
	return at.flatMap( ( v, k ) => { if ( ! k ) return [ v ]; const n = Math.max( 2, Math.ceil( ( v - at[ k - 1 ] ) / most ) ); return Array.from( { length: n }, ( _, j ) => at[ k - 1 ] + ( v - at[ k - 1 ] ) * ( j + 1 ) / n ); } );

}

export function skinned( s: Structure, face: Flat, skin: Skin ): void {

	const p = planeOf( face ), coarse = coarseOf( s );
	if ( skin.as === 'fitted' ) { fittedOn( s, face, skin ); return; }
	if ( skin.as === 'hewn' ) { hewnOn( s, face, skin ); return; }
	if ( skin.as === 'spread' ) {

		// ( where it meets another face at a corner it goes under that one's edge )
		const area = face.area, [ a0, a1, b0, b1 ] = boundsOf( area ), long = a1 - a0, high = b1 - b0, { look, cell, wear, drips = 0, foot = 0, thick } = skin;
		if ( long < 0.006 || high < 0.006 ) return;
		const plain = area.holes.length === 0 && area.corners.length === 4 && area.corners.every( ( [ a, b ] ) => ( a < a0 + 1e-3 || a > a1 - 1e-3 ) && ( b < b0 + 1e-3 || b > b1 - 1e-3 ) ), fine = Math.min( cell * coarse, 0.5 * Math.min( long, high ) ), n: ThinSheet = { ...look, fine, along: fine, back: thick, unshut: ! plain, thick: 0 }, form = [ tidy( long ), tidy( high ), keyOf( skin ), coarse, plain ? '' : JSON.stringify( [ area.corners, ...area.holes ].map( ( ring ) => ring.map( ( q ) => [ tidy( q[ 0 ] - a0 ), tidy( q[ 1 ] - b0 ) ] ) ) ) ];
		const upright = Math.abs( face.out[ 1 ] ) < 0.5, runs: Run[] = drips && upright ? area.holes.flatMap( ( ring, k ): Run[] => { const [ p0, p1, q0 ] = boundsOf( { corners: ring } ); if ( q0 < b0 + 0.05 ) return []; return [ p0 + 0.03, p1 - 0.03, p0 + ( p1 - p0 ) * ( 0.25 + 0.5 * ( k * 0.618 % 1 ) ) ].map( ( a, j ) => ( { at: [ a, q0 ], long: ( j < 2 ? 0.35 : 0.2 ) * ( 0.7 + 0.6 * ( ( k * 3 + j ) * 0.618 % 1 ) ), wide: j < 2 ? 0.05 : 0.09, much: j < 2 ? 1 : 0.6 } ) ); } ) : [];
		s.place( s.kind( skin.name, form, plain ? 3 : 1, ( mesh, own ) => {

			if ( plain ) growSheet( mesh, n, [ long, high ], ( u, v ) => [ u, - v, 0 ], own );
			else {

				// ( lines of points run along every edge of an opening, so that its corners are sharp )
				const rings = [ area.corners, ...area.holes ].flat(), across = linesThrough( rings.map( ( q ) => q[ 0 ] - a0 ), long, fine ), up = linesThrough( rings.map( ( q ) => b1 - q[ 1 ] ), high, fine ), square = oblongsOf( area ) !== null;
				const read = ( at: number[], t: number, all: number ) => { const k = Math.max( 0, Math.min( at.length - 1, ( t / all + 0.5 ) * ( at.length - 1 ) ) ), i = Math.min( at.length - 2, Math.floor( k + 1e-6 ) ); return at[ i ] + ( at[ i + 1 ] - at[ i ] ) * ( k - i ); };
				growSheet( mesh, { ...n, along: long / ( across.length - 1 ), fine: high / ( up.length - 1 ) }, [ long, high ], ( u, v ) => [ read( across, u, long ) - long / 2, high / 2 - read( up, v, high ), 0 ], own, ( u, v ) => { const h = - within( area, a0 + read( across, u, long ), b1 - read( up, v, high ) ); return square ? Math.abs( h ) < 1e-4 ? 0 : Math.sign( h ) : h; } );

			}
			if ( wear || runs.length || foot ) touched( mesh, look.surface, ( q ) => {

				if ( q.nz < 0.3 ) return;
				const a = a0 + long / 2 + q.x, b = b0 + high / 2 + q.y;
				if ( wear ) weathered( q, wear, own % 97, Math.max( 0, face.out[ 1 ] ) );
				if ( runs.length ) tinted( q, [ 0.12, 0.11, 0.09 ], 0.75 * drips * runsAt( runs, a, b, own % 60 ), 0.92 );
				if ( foot && upright ) tinted( q, [ 0.13, 0.115, 0.085 ], foot * smoothstep( 0.55, 0.02, b - b0 + 0.12 * Math.sin( 5 * a ) * bell( ( b - b0 ) / 0.4 ) ), 0.93 );

			} );

		}, n ), spot( p, a0 + long / 2, b0 + high / 2 ), p.along, p.up );
		return;

	}
	if ( skin.as === 'set' ) {

		const { block: n, joint, from, shift, fits, variants = 8, loose = [ 0.0006, 0.0004, 0.002 ], older = 0.12, upright = false, askew = false } = skin, [ w, h, thick ] = n.size, area = stopped( face, thick + joint[ 0 ] );
		if ( askew ) {

			// (from the middle out; what the edge takes of one is cut off it)
			const [ a0, a1, b0, b1 ] = boundsOf( area ), step = ( w + joint[ 0 ] ) * Math.SQRT1_2, r = w * Math.SQRT1_2, [ u, v ] = [ ( a0 + a1 ) / 2, ( b0 + b1 ) / 2 ], across = Math.ceil( ( a1 - a0 ) / 2 / step ) + 1, up = Math.ceil( ( b1 - b0 ) / 2 / step ) + 1;
			for ( let j = - up; j <= up; j ++ ) for ( let i = - across; i <= across; i ++ ) {

				if ( ( i + j ) % 2 ) continue;
				const x = u + i * step, y = v + j * step, ring = clippedIn( [ [ x - r, y ], [ x, y - r ], [ x + r, y ], [ x, y + r ] ], [ a0, a1, b0, b1 ] ), whole = x - r >= a0 && x + r <= a1 && y - r >= b0 && y + r <= b1;
				if ( ring.length < 3 || Math.abs( ring.reduce( ( t, p, k ) => { const q = ring[ ( k + 1 ) % ring.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ) ) < 0.0008 || within( area, x, y ) < 0 && area.holes.length ) continue;
				const at = spot( p, x, y, - thick / 2 + jog( s, loose[ 1 ] ) );
				if ( whole ) s.place( block( s, skin.name, n, variants ), at, way( p, 1, 1 + jog( s, loose[ 2 ] ) ), way( p, - 1, 1 ), { older: jog( s, older ) } );
				else s.place( cutBlock( s, `${ skin.name } cut`, n, ring.map( ( [ a, b ] ): Point => [ a - x, b - y ] ), thick, 2 ), at, p.along, p.up, { older: jog( s, older ) } );

			}
			return;

		}
		for ( const { at: [ a0, a1, b0, b1 ], whole } of setOut( area, { size: upright ? [ h, w ] : [ w, h ], joint, from, shift, fits } ) ) {

			const l = tidy( a1 - a0, whole ? 1000 : 200 ), t = tidy( b1 - b0, whole ? 1000 : 200 ), one = whole && ! fits ? n : { ...n, size: ( upright ? [ t, l, thick ] : [ l, t, thick ] ) as Vec }, q = jog( s, loose[ 2 ] );
			if ( Math.min( l, t ) < 0.008 ) continue;
			s.place( block( s, whole ? skin.name : `${ skin.name } cut`, one, whole ? variants : 2 ), spot( p, ( a0 + a1 ) / 2 + jog( s, loose[ 0 ] ), ( b0 + b1 ) / 2 + jog( s, loose[ 0 ] ), - thick / 2 + jog( s, loose[ 1 ] ) ), upright ? way( p, - q, 1, jog( s, loose[ 2 ] ) ) : way( p, 1, q, jog( s, loose[ 2 ] ) ), upright ? way( p, - 1, 0 ) : way( p, 0, 1, jog( s, loose[ 2 ] ) ), { older: jog( s, older ) } );

		}
		return;

	}
	if ( skin.as === 'panels' ) {

		const { of, size: [ w, h ], joint: [ jw, jh ], from = 'side', shift = 0, fits = false, between = false } = skin, [ a0, a1, b0, b1 ] = boundsOf( face.area ), pitch = ( all: number, one: number ) => fits ? all / Math.max( 1, Math.round( all / one ) ) : one, pw = pitch( a1 - a0, w ), ph = pitch( b1 - b0, h ), sa = from === 'middle' ? ( ( a1 - a0 ) % pw ) / 2 - pw : 0, square = oblongsOf( { corners: face.area.corners, holes: [] } );
		// ( from joint to joint )
		const boxes: Array<readonly [ number, number, number, number ]> = [];
		if ( between ) {

			const open = face.area.holes.map( ( corners ) => boundsOf( { corners } ) ).sort( ( p, q ) => p[ 0 ] - q[ 0 ] ), lines = [ a0 ], n = Math.max( 1, Math.round( ( b1 - b0 ) / h ) );
			let right = - 1e9;
			for ( const [ p, q ] of open ) { if ( right > a0 && p > right + 0.1 ) lines.push( ( right + p ) / 2 ); right = Math.max( right, q ); }
			lines.push( a1 );
			for ( let k = 1; k < lines.length; k ++ ) { const l = lines[ k ] - lines[ k - 1 ], m = open.length ? 1 : Math.max( 1, Math.round( l / w ) ); for ( let i = 0; i < m; i ++ ) for ( let j = 0; j < n; j ++ ) boxes.push( [ lines[ k - 1 ] + l * i / m + ( k > 1 || i ? jw / 2 : 0 ), lines[ k - 1 ] + l * ( i + 1 ) / m - ( k < lines.length - 1 || i < m - 1 ? jw / 2 : 0 ), b0 + ( b1 - b0 ) * j / n + jh / 2, b0 + ( b1 - b0 ) * ( j + 1 ) / n - jh / 2 ] ); }

		} else for ( let row = 0, b = b0; b < b1 - 0.02; row ++, b += ph ) for ( let a = a0 + sa - ( shift * row % 1 ) * pw; a < a1 - 0.02; a += pw ) boxes.push( [ Math.max( a0, a + jw / 2 * + ( a > a0 + 1e-3 ) ), Math.min( a1, a + pw - jw / 2 * + ( a + pw < a1 - 1e-3 ) ), Math.max( b0, b + jh / 2 * + ( b > b0 + 1e-3 ) ), Math.min( b1, b + ph - jh / 2 * + ( b + ph < b1 - 1e-3 ) ) ] );
		for ( const box of boxes ) {

			if ( box[ 1 ] - box[ 0 ] < 0.02 ) continue;
			// ( under a gable a piece is cut to its slope )
			const own = ( square ?? [ null ] ).flatMap( ( o ): Area[] => { const c = o ? [ Math.max( box[ 0 ], o[ 0 ] ), Math.min( box[ 1 ], o[ 1 ] ), Math.max( box[ 2 ], o[ 2 ] ), Math.min( box[ 3 ], o[ 3 ] ) ] as const : box; if ( c[ 1 ] - c[ 0 ] < 0.02 || c[ 3 ] - c[ 2 ] < 0.02 ) return []; const met = face.area.holes.map( ( corners ) => boundsOf( { corners } ) ).filter( ( [ p, q, r, t ] ) => p < c[ 1 ] - 1e-3 && q > c[ 0 ] + 1e-3 && r < c[ 3 ] - 1e-3 && t > c[ 2 ] + 1e-3 ), inside = met.filter( ( [ p, q, r, t ] ) => p > c[ 0 ] + 0.02 && q < c[ 1 ] - 0.02 && r > c[ 2 ] + 0.02 && t < c[ 3 ] - 0.02 ), across = met.filter( ( m ) => ! inside.includes( m ) ), ring = ( [ p, q, r, t ]: readonly [ number, number, number, number ] ) => [ [ p, r ], [ q, r ], [ q, t ], [ p, t ] ] as const; return ( across.length ? lessBy( c, across ) : [ c ] ).map( ( part ): Area => ( { corners: o ? ring( part ) : clippedIn( face.area.corners, part ), holes: across.length ? [] : inside.map( ring ) } ) ); } );
			for ( const area of own ) if ( area.corners.length > 2 ) skinned( s, { ...face, area }, of );

		}
		return;

	}
	if ( skin.as === 'cast' ) {

		const { rule, size, thick, joint, from, shift, fits } = skin, put = CASTERS.get( rule );
		if ( ! put ) throw new Error( `nobody has said how ${ rule } is cast` );
		for ( const { at: [ a0, a1, b0, b1 ], whole } of setOut( stopped( face, thick + joint[ 0 ] ), { size, joint, from, shift, fits } ) ) {

			const l = tidy( a1 - a0, whole ? 1000 : 200 ), t = tidy( b1 - b0, whole ? 1000 : 200 );
			if ( Math.min( l, t ) > 0.015 ) put( s, skin, [ l, t ], spot( p, ( a0 + a1 ) / 2, ( b0 + b1 ) / 2, jog( s, 0.0004 ) ), p, ! whole || Boolean( fits ) );

		}
		return;

	}
	if ( skin.as === 'strewn' ) {

		const { of, apart, size, thick, under, variants = 9 } = skin, [ a0, a1, b0, b1 ] = boundsOf( face.area ), one = coarse > 2 ? - 1 : carved( s, skin.name, of, variants );
		skinned( s, { ...face, at: spot( p, 0, 0, coarse > 2 ? 0 : - thick ) }, under );
		if ( one < 0 ) return;
		for ( let b = b0 + apart / 2; b < b1; b += apart ) for ( let a = a0 + apart / 2; a < a1; a += apart ) {

			const u = a + jog( s, 0.6 * apart ), v = b + jog( s, 0.6 * apart ), k = size[ 0 ] + ( size[ 1 ] - size[ 0 ] ) * s.rng() ** 2;
			if ( within( face.area, u, v ) > 0.3 * apart ) s.place( one, spot( p, u, v, - thick + 0.006 * k + 0.5 * thick * s.rng() ), [ jog( s, 1 ), jog( s, 0.35 ), jog( s, 1 ) ], [ jog( s, 0.4 ), 1, jog( s, 0.4 ) ], { size: k, older: jog( s, 0.2 ) } );

		}
		return;

	}
	const { member, timber: wood, thick, shows, level = false, most = 1e9, lap = 0, lean = 0, step = 0, bond, older = 0.12, variants = 4 } = skin, area = stopped( face, thick ), turned = level ? area : turnedTo( area, [ 0, 1 ] );
	// ( up the face its second axis runs from right to left, as a member's section does )
	const put = ( a: number, b: number, c: number ): Vec => level ? spot( p, a, b, c ) : spot( p, - b, a, c ), across = level ? p.up : way( p, - 1, 0 );
	for ( const { b, low, high, from, to, skew } of linesFrom( turned, shows ) ) {

		const l = to - from, n = Math.max( 1, Math.ceil( ( l - lap ) / ( most - lap ) - 1e-6 ) ), each = ( l - lap ) / n, first = bond ? ( Math.round( ( b - boundsOf( turned )[ 2 ] ) / shows ) % 2 ) * bond * each : n > 1 && lap === 0 ? s.rng() * 0.8 * each : 0, whole = high - low > shows - 1e-4;
		for ( let k = 0; k < n + ( first ? 1 : 0 ); k ++ ) {

			const u = Math.max( from, from + k * each - first ), v = Math.min( to, from + ( k + 1 ) * each - first + lap - ( lap || n === 1 ? 0 : 0.002 ) ), over = lap ? 0.0015 * ( k % 2 ) : 0;
			if ( v - u < Math.max( 0.02, wood ? 1.1 * coarse * [ wood.fine ].flat()[ 0 ] : 0 ) ) continue;
			// ( where the edge it ends at runs aslant, so does its end )
			const cuts: [ Point, Point ] | undefined = skew && [ [ 0, u === from ? skew[ 0 ] : 0 ], [ 0, v === to ? skew[ 1 ] : 0 ] ];
			// ( and where the face bends over into another, half way to that one: what lies highest goes furthest )
			const [ k0, k1 ] = face.bends && ! level ? [ u === from ? face.bends[ 0 ] : 0, v === to ? face.bends[ 1 ] : 0 ] : [ 0, 0 ], bent: typeof cuts = k0 || k1 ? [ [ - k0, cuts?.[ 0 ][ 1 ] ?? 0 ], [ k1, cuts?.[ 1 ][ 1 ] ?? 0 ] ] : cuts;
			if ( member ) drawn( s, skin.name, whole ? member : clippedTo( member, low, high ), put( u - k0 * thick, b, over + step ), put( v + k1 * thick, b, over ), p.out, { older, variants, cuts: bent } );
			else if ( wood ) {

				// ( it reaches up behind the next one by what that covers of it )
				const [ , t, broad ] = wood.size, top = Math.min( high + broad - shows, broad ), cut = tidy( top - low ), one = whole ? wood : { ...wood, size: [ 1, t, cut ] as Vec };
				// ( of the uppermost under a head hardly anything may be left: no board is sawn so narrow )
				if ( cut < 0.012 ) continue;
				const [ k0, k1 ] = cuts ? [ cuts[ 0 ][ 1 ], cuts[ 1 ][ 1 ] ] : [ 0, 0 ], u0 = u + Math.min( 0, k0 * top ), v0 = v + Math.max( 0, k1 * top );
				s.place( k0 || k1 ? aslant( s, skin.name, one, v0 - u0, u - u0 + k0 * top / 2, v - u0 + k1 * top / 2, k0, k1 ) : timber( s, whole ? skin.name : `${ skin.name } cut`, one, whole ? 24 : 2, tidy( v - u, 100 ) ), put( ( u0 + v0 ) / 2, b + ( low + top ) / 2, - thick + t / 2 + lean / 2 ), level ? p.along : p.up, [ 0, 1, 2 ].map( ( e ) => p.out[ e ] + ( lean / broad ) * across[ e ] ) as Vec, { older: jog( s, older ) } );

			}

		}

	}

}

/** What of an outline lies in an oblong. */
function clippedIn( ring: Area[ 'corners' ], [ a0, a1, b0, b1 ]: readonly [ number, number, number, number ] ): Area[ 'corners' ] {

	const cut = ( line: Area[ 'corners' ], k: 0 | 1, at: number, side: 1 | - 1 ) => line.flatMap( ( p, i ) => { const q = line[ ( i + 1 ) % line.length ], a = side * ( p[ k ] - at ), b = side * ( q[ k ] - at ), t = a / ( a - b ), x = ( a < 0 ) !== ( b < 0 ) ? [ [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] as const ] : []; return a < 0 ? x : [ p, ...x ]; } );
	return cut( cut( cut( cut( ring, 0, a0, 1 ), 0, a1, - 1 ), 1, b0, 1 ), 1, b1, - 1 );

}

/** Lines from the foot of an area up, each `shows` further. Where the edge of an opening runs through the breadth of one, it is whole beside the opening, and what goes on over or under that is a strip of it: from `low` to `high` over its foot. */
function linesFrom( area: Area, shows: number ): Array<{ b: number; low: number; high: number; from: number; to: number; skew?: readonly [ number, number ] }> {

	const [ , , foot, head ] = boundsOf( area ), out: ReturnType<typeof linesFrom> = [], edges = area.holes.flat().map( ( q ) => q[ 1 ] );
	for ( let b = foot; b < head - 0.01; b += shows ) {

		const top = Math.min( shows, head - b ), levels = [ 0, ...edges.map( ( e ) => e - b ).filter( ( e ) => e > 0.008 && e < top - 0.008 ).sort( ( p, q ) => p - q ), top ], bands = levels.slice( 1 ).map( ( high, k ) => ( { low: levels[ k ], high, spans: both( crossingsAt( area, b + levels[ k ] + 0.002 ), crossingsAt( area, b + high - 0.002 ) ) } ) );
		if ( bands.length === 1 ) {

			// ( an edge that runs aslant: so far on for each metre up )
			const e = Math.min( 0.002, top / 4 ), p = crossingsAt( area, b + e ), q = crossingsAt( area, b + top - e ), slope = ( u: number, v: number ) => { const k = ( v - u ) / ( top - 2 * e ); return Math.abs( k ) < 1e-3 ? 0 : k; };
			if ( p.length === q.length && p.every( ( [ f, t ], i ) => Math.max( Math.abs( q[ i ][ 0 ] - f ), Math.abs( q[ i ][ 1 ] - t ) ) < 4 * shows && Math.min( q[ i ][ 1 ], t ) - Math.max( q[ i ][ 0 ], f ) > 0.02 ) && p.some( ( [ f, t ], i ) => slope( f, q[ i ][ 0 ] ) || slope( t, q[ i ][ 1 ] ) ) ) {

				p.forEach( ( [ f, t ], i ) => { const k = [ slope( f, q[ i ][ 0 ] ), slope( t, q[ i ][ 1 ] ) ] as const; out.push( { b, low: 0, high: top, from: f - k[ 0 ] * e, to: t - k[ 1 ] * e, skew: k } ); } );
				continue;

			}

		}
		const whole = bands.map( ( q ) => q.spans ).reduce( both );
		for ( const [ from, to ] of whole ) out.push( { b, low: 0, high: top, from, to } );
		if ( bands.length > 1 ) for ( const { low, high, spans } of bands ) for ( const [ from, to ] of spans ) {

			let at = from;
			for ( const [ p, q ] of whole.filter( ( w ) => w[ 0 ] < to && w[ 1 ] > from ) ) { if ( p - at > 0.01 ) out.push( { b, low, high, from: at, to: p } ); at = q; }
			if ( to - at > 0.01 ) out.push( { b, low, high, from: at, to } );

		}

	}
	return out;

}
const both = ( one: Array<[ number, number ]>, two: Array<[ number, number ]> ): Array<[ number, number ]> => one.flatMap( ( [ p, q ] ) => two.map( ( [ r, t ] ): [ number, number ] => [ Math.max( p, r ), Math.min( q, t ) ] ).filter( ( [ p, q ] ) => q - p > 0.01 ) );
/** What is left of a member that is cut along, between two heights of its section. */
const CLIPPED = new WeakMap<Member, Map<string, Member>>();
function clippedTo( m: Member, low: number, high: number ): Member {

	const key = `${ tidy( low, 200 ) } ${ tidy( high, 200 ) }`;
	let all = CLIPPED.get( m );
	if ( ! all ) CLIPPED.set( m, all = new Map() );
	let out = all.get( key );
	if ( ! out ) all.set( key, out = m.map( ( one ) => ( { ...one, line: halved( halved( one.line, low, 1 ), high, - 1 ) } ) ).filter( ( { line } ) => line.length > 2 && Math.max( ...line.map( ( q ) => q[ 1 ] ) ) - Math.min( ...line.map( ( q ) => q[ 1 ] ) ) > 0.002 ) );
	return out;

}
const halved = ( line: Strip[ 'line' ], at: number, side: 1 | - 1 ): Strip[ 'line' ] => line.flatMap( ( p, i ) => { const q = line[ ( i + 1 ) % line.length ], a = side * ( p[ 1 ] - at ), b = side * ( q[ 1 ] - at ), cut = ( ( a < 0 ) !== ( b < 0 ) ) ? [ [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * a / ( a - b ), at ] as const ] : []; return a < 0 ? cut : [ p, ...cut ]; } );
