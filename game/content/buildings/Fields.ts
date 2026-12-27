// How a face is covered with repeats of an inlay ( render/making/Inlay.ts ): a wall round its windows, a band, a
// floor, a round tower, a dome, the face of a vault; and with a honeycomb.
//
// Whole repeats are one part laid many times. What is left along the edges, where an arch or a corner cuts it, is
// cut to that and grown as one part for the whole field, so an arcade of ten equal arches needs it once.
import { type Inlay, type Point, type Structure, type ThinSheet, type MadeVec as Vec, growInlay, growSheet } from '../../../packages/render/making.ts';
import { type Area, type Comb, type Honeycomb, type Spot, type Vault, boundsOf, cellsOf, growCell, halfAt, vaultOf, within } from '../../../packages/render/building.ts';
import { X, Y, from, jog, seenBy } from './Laying.ts';

/** A face: the place its area is measured from, to the right along it, up it and out of it. */
export interface Frame { at: Vec; along: Vec; up: Vec; out: Vec }
/** `across`: so many repeats that they fill the field from side to side, each drawn a little larger or smaller for it; `turned`: the pattern lies on its side; `proud`: how far its face stands out of the wall's. */
export interface Lay { of: Inlay; across?: boolean; turned?: boolean; proud?: number; variants?: number }

const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], minus = ( a: Vec ): Vec => [ - a[ 0 ], - a[ 1 ], - a[ 2 ] ], tidy = ( v: number, by = 1000 ) => Math.round( v * by ) / by;
/** From how far away it is seen that a joint is no longer told. */
export const isFar = ( s: Structure ) => ( s.bearing.coarse ?? 1 ) >= 3;
/** The same with every number in it to a millimetre, as `keyed` reads them: what is made for such a number is made of these. */
export const evened = <T>( of: T ): T => JSON.parse( JSON.stringify( of, ( _, v ) => typeof v === 'number' ? tidy( v ) : v ) );
/** A number for a list of numbers: fields that are alike share what is cut for them. */
export function keyed( of: unknown ): number { let h = 2166136261; for ( const c of JSON.stringify( of, ( _, v ) => typeof v === 'number' ? tidy( v ) : v ) ) h = Math.imul( h ^ c.charCodeAt( 0 ), 16777619 ) >>> 0; return h; }

/** Whether an edge goes through an oblong. */
function passes( [ x0, y0 ]: Spot, [ x1, y1 ]: Spot, [ a0, a1, b0, b1 ]: readonly [ number, number, number, number ] ): boolean {

	let low = 0, high = 1;
	for ( const [ p, q ] of [ [ x0 - x1, x0 - a0 ], [ x1 - x0, a1 - x0 ], [ y0 - y1, y0 - b0 ], [ y1 - y0, b1 - y0 ] ] ) { if ( Math.abs( p ) < 1e-12 ) { if ( q < 0 ) return false; continue; } const t = q / p; if ( p < 0 ) low = Math.max( low, t ); else high = Math.min( high, t ); if ( low > high - 1e-9 ) return false; }
	return true;

}
/** How far the pieces of a repeat reach over its own edge: to the left, to the right, down and up. */
type Over = readonly [ number, number, number, number ];
const OVER = new WeakMap<Inlay, Over>();
const overOf = ( n: Inlay ): Over => { let v = OVER.get( n ); if ( ! v ) { const most = ( k: 0 | 1, side: number ) => Math.max( 0, ...n.pieces.flatMap( ( p ) => p.line.map( ( q ) => side * q[ k ] - n.size[ k ] / 2 ) ) ); OVER.set( n, v = [ most( 0, - 1 ), most( 0, 1 ), most( 1, - 1 ), most( 1, 1 ) ] ); } return v; };
/** How far within a field a place lies, less than 0 outside it or in a hole. A hole may reach past the field's edge ( a door through a dado and the field over it ), so each is asked by itself. */
const deepIn = ( { corners, holes }: Area, x: number, y: number ): number => Math.min( within( { corners, holes: [] }, x, y ), ...holes.map( ( h ) => - within( { corners: h, holes: [] }, x, y ) ) );
/** Which repeats of a grid, its first one's corner at `from`, lie in an area, and which are cut by its edge. */
function repeatsIn( n: Inlay, area: Area, [ x0, y0 ]: Point ): { whole: Point[]; cut: Point[] } {

	const [ W, H ] = n.size, [ left, right, down, up ] = overOf( n ).map( ( v ) => v + 1e-4 ), [ a0, a1, b0, b1 ] = boundsOf( area ), rings = [ area.corners, ...area.holes ], whole: Point[] = [], cut: Point[] = [];
	for ( let j = Math.floor( ( b0 - up - y0 ) / H + 1e-4 ); y0 + j * H - down < b1 - 2e-4; j ++ ) for ( let i = Math.floor( ( a0 - right - x0 ) / W + 1e-4 ); x0 + i * W - left < a1 - 2e-4; i ++ ) {

		const x = x0 + ( i + 0.5 ) * W, y = y0 + ( j + 0.5 ) * H, box = [ x - W / 2 - left + 2e-4, x + W / 2 + right - 2e-4, y - H / 2 - down + 2e-4, y + H / 2 + up - 2e-4 ] as const;
		if ( rings.some( ( r ) => r.some( ( p, k ) => passes( p, r[ ( k + 1 ) % r.length ], box ) ) ) ) cut.push( [ x, y ] );
		else if ( deepIn( area, x, y ) > 0 ) whole.push( [ x, y ] );

	}
	return { whole, cut };

}

/** Covers a field. `phase`: where the pattern begins, from the field's own lower left corner; in its middle if not said. */
export function fieldLaid( s: Structure, name: string, { of: n, across, turned, proud = 0, variants = 3 }: Lay, frame: Frame, whole: Area, phase?: Point ): void {

	const { out } = frame;
	let { along, up } = frame, area = whole;
	if ( turned ) { area = { corners: whole.corners.map( ( [ a, b ] ): Spot => [ b, - a ] ), holes: whole.holes.map( ( h ) => h.map( ( [ a, b ] ): Spot => [ b, - a ] ) ) }; [ along, up ] = [ up, minus( along ) ]; }
	const [ a0, a1, b0, b1 ] = boundsOf( area ), [ W, H ] = n.size, wide = a1 - a0, high = b1 - b0;
	if ( wide < 0.01 || high < 0.01 ) return;
	const size = across ? wide / W / Math.max( 1, Math.round( wide / W ) ) : 1, own: Area = { corners: area.corners.map( ( [ a, b ] ): Spot => [ ( a - a0 ) / size, ( b - b0 ) / size ] ), holes: area.holes.map( ( h ) => h.map( ( [ a, b ] ): Spot => [ ( a - a0 ) / size, ( b - b0 ) / size ] ) ) };
	const middle = ( l: number, of: number ) => { const k = Math.max( 1, Math.ceil( l / of - 0.02 ) ); return ( l - k * of ) / 2; }, at: Point = phase ? [ phase[ 0 ] / size, phase[ 1 ] / size ] : [ across ? 0 : middle( wide / size, W ), middle( high / size, H ) ];
	const { whole: all, cut } = repeatsIn( n, own, at ), flat = isFar( s ), base = from( from( from( frame.at, along, a0, up, b0 ), out, proud ), X, 0 );
	for ( const [ x, y ] of all ) s.place( s.kind( name, [ flat ? 1 : 0 ], variants, ( mesh, seed ) => growInlay( mesh, n, seed, { flat } ), n ), from( base, along, x * size, up, y * size ), along, up, { size, older: jog( s, 0.06 ) } );
	if ( cut.length ) s.place( s.kind( `${ name } cut`, [ flat ? 1 : 0, keyed( [ own, at ] ) ], 1, ( mesh, seed ) => cut.forEach( ( [ x, y ], k ) => growInlay( mesh, n, seed + k, { flat, fine: 0.25, laid: ( u, v, z ) => [ u + x, v + y, z ], within: ( u, v ) => deepIn( own, u + x, v + y ) } ) ), n ), base, along, up, { size } );

}

/** How long a piece may be on what is bent so: its middle lies less than three millimetres off. */
const followed = ( radius: number ): number => Math.max( 0.06, Math.min( 0.5, Math.sqrt( 0.024 * radius ) ) );

/** Covers what goes round: a tower's shaft, a drum. The area lies on it unrolled, 0 being its front and to the right so many metres of its round. */
export function roundLaid( s: Structure, name: string, { of: n, proud = 0 }: Lay, [ x, z ]: readonly [ number, number ], radius: number, foot: number, area: Area, phase = 0 ): void {

	const R = radius + proud, W = n.size[ 0 ], count = Math.max( 3, Math.round( 2 * Math.PI * R / W ) ), k = 2 * Math.PI * R / count / W, one: Inlay = { ...n }, flat = isFar( s ), fine = followed( R ), own: Area = { corners: area.corners.map( ( [ a, b ] ): Spot => [ a / k, b / k ] ), holes: area.holes.map( ( h ) => h.map( ( [ a, b ] ): Spot => [ a / k, b / k ] ) ) }, { whole, cut } = repeatsIn( one, own, [ - count * W / 2, phase / k ] );
	const bent = ( a: number, b: number, out: number, turn = 0 ): Vec => { const t = a * k / R - turn; return [ ( R + out ) * Math.sin( t ), b * k, ( R + out ) * Math.cos( t ) ]; }, facing = ( t: number ): Vec => [ Math.cos( t ), 0, - Math.sin( t ) ];
	for ( const [ a, b ] of whole ) s.place( s.kind( name, [ flat ? 1 : 0, R, count ], 2, ( mesh, seed ) => growInlay( mesh, n, seed, { flat, fine, laid: ( u, v, o ) => bent( u, v, o ) } ), n ), [ x, foot + b * k, z ], facing( a * k / R ), Y, { older: jog( s, 0.06 ) } );
	// (the ends of the unrolled area meet at the back: nothing is cut there)
	const [ , , b0, b1 ] = boundsOf( own ), open = own.holes.length > 0, inside = ( u: number, v: number ) => open ? Math.min( v - b0, b1 - v, ...own.holes.map( ( h ) => - within( { corners: h, holes: [] }, u, v ) ) ) : Math.min( v - b0, b1 - v );
	// (nor is a row laid that the field only touches)
	const [ , , down, up ] = overOf( n ).map( ( v ) => v + n.size[ 1 ] / 2 - 1e-3 );
	if ( ! open ) for ( const b of [ ...new Set( cut.map( ( c ) => c[ 1 ] ) ) ].filter( ( v ) => b0 - v < up && b1 - v > - down ) ) { const kind = ( ) => s.kind( `${ name } cut`, [ flat ? 1 : 0, R, count, b0 - b, b1 - b ], 1, ( mesh, seed ) => growInlay( mesh, n, seed, { flat, fine, laid: ( u, v, o ) => bent( u, v, o ), within: ( _, v ) => inside( 0, v + b ) } ), n ); for ( let i = 0; i < count; i ++ ) s.place( kind(), [ x, foot + b * k, z ], facing( 2 * Math.PI * ( i + 0.5 ) / count - Math.PI ), Y ); }
	else if ( cut.length ) s.place( s.kind( `${ name } cut`, [ flat ? 1 : 0, R, count, keyed( own ) ], 1, ( mesh, seed ) => cut.forEach( ( [ a, b ], i ) => growInlay( mesh, n, seed + i, { flat, fine: Math.min( fine, 0.15 ), laid: ( u, v, o ) => bent( u + a, v + b, o ), within: ( u, v ) => inside( u + a, v + b ) } ) ), n ), [ x, foot, z ], X, Y );

}

/** What a dome is covered with: rows of an inlay, as many side by side as go round its foot, half as many where they have become too narrow, up to a cap; or one coat. `inside`: seen from under it. */
export type DomeSkin = { as: 'domed'; of: Inlay; seen?: 'inside' | 'outside' | 'both'; proud?: number } | { as: 'shell'; look: ThinSheet; seen?: 'inside' | 'outside' | 'both' };
export function domeLaid( s: Structure, name: string, skin: DomeSkin, vault: Vault, inside: boolean ): void {

	const { corners, open = 1, ribs, rise } = vault, c: Point = [ corners.reduce( ( t, p ) => t + p[ 0 ], 0 ) / corners.length, corners.reduce( ( t, p ) => t + p[ 1 ], 0 ) / corners.length ], own: Vault = { ...vault, spring: 0, corners: corners.map( ( [ x, z ] ) => [ x - c[ 0 ], z - c[ 1 ] ] as const ) }, { patch } = vaultOf( own, { outside: ! inside } ).shells[ 0 ], at: Vec = [ c[ 0 ], vault.spring, c[ 1 ] ], e = 1e-4;
	const mean = ribs ? vaultOf( { ...own, ribs: undefined }, { outside: ! inside } ).shells[ 0 ].patch : patch, radius = ( v: number ) => { const p = mean( 0, v ); return Math.hypot( p[ 0 ], p[ 2 ] ); };
	// (the way up it by its length)
	const run = [ 0 ], N = 160;
	for ( let i = 1; i <= N; i ++ ) { const a = mean( 0, ( i - 1 ) / N ), b = mean( 0, i / N ); run.push( run[ i - 1 ] + Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ) ); }
	const long = run[ N ], share = ( l: number ) => { const t = Math.max( 0, Math.min( long, l ) ); let i = 1; while ( i < N && run[ i ] < t ) i ++; return ( i - 1 + ( t - run[ i - 1 ] ) / Math.max( 1e-9, run[ i ] - run[ i - 1 ] ) ) / N; };
	const normal = ( u: number, v: number ): Vec => { const v0 = Math.min( 1 - 2 * e, Math.max( 0, v ) ), p = patch( u, v0 ), q = patch( u + e, v0 ), r = patch( u, v0 + e ), m = cross( [ r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ], r[ 2 ] - p[ 2 ] ], [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ] ), l = Math.hypot( ...m ) || 1; return ( inside ? minus( m ) : m ).map( ( w ) => w / l ) as Vec; };
	if ( skin.as === 'shell' ) { const n = seenBy( s, skin.look ), R = radius( 0 ), sign = inside ? 1 : - 1, way = 2 * Math.PI * R; s.place( s.kind( name, [ R, long, open, rise, inside ? 1 : 0, keyed( vault.line ?? vault.arch ?? '' ) ], 1, ( mesh, seed ) => growSheet( mesh, { ...n, unshut: true }, [ way, long ], ( u, v ) => patch( sign * u / way + 0.5, share( long / 2 - v ) ), seed ), skin.look ), at, X, Y ); return; }
	const { of: n, proud = 0 } = skin, [ W, H ] = n.size, flat = isFar( s ), sign = inside ? 1 : - 1, end = open < 1 ? long : long * 0.995;
	let l = 0, count = ribs ? ribs.count * Math.max( 1, Math.round( 2 * Math.PI * radius( 0 ) / ribs.count / W ) ) : Math.max( 6, Math.round( 2 * Math.PI * radius( 0 ) / W ) );
	for ( let row = 0; l < end - 0.02 && row < 200; row ++ ) {

		let r = radius( share( l ) );
		while ( ! ribs && count % 2 === 0 && count > 6 && 2 * Math.PI * r / count < 0.6 * W ) count /= 2;
		let h = 2 * Math.PI * r / count / W * H;
		r = radius( share( Math.min( long, l + h / 2 ) ) );
		h = 2 * Math.PI * r / count / W * H;
		// (so high that a last row goes to the end; near the crown they would become as small as nothing)
		const least = ribs ? 0.05 * long : 0.03 * long, last = l + Math.max( h, least ) * 1.35 > end, tall = last ? end - l : Math.max( h, least ), l0 = l, m = count;
		const laid = ( u: number, v: number, o: number ): Vec => { const t = share( l0 + tall * ( v / H + 0.5 ) ), a = sign * u / W / m, p = patch( ( a + 2 ) % 1, t ), q = normal( ( a + 2 ) % 1, t ); return [ 0, 1, 2 ].map( ( i ) => p[ i ] + q[ i ] * ( o + proud ) ) as Vec; };
		const kind = () => s.kind( name, [ flat ? 1 : 0, row, m, l0, tall, radius( 0 ), long, inside ? 1 : 0, keyed( [ vault.line ?? vault.arch ?? '', ribs ?? 0 ] ) ], row && m > 40 ? 1 : 2, ( mesh, seed ) => growInlay( mesh, n, seed, { flat, fine: followed( radius( 0 ) ), laid } ), n );
		for ( let i = 0; i < m; i ++ ) { const a = 2 * Math.PI * i / m; s.place( kind(), at, [ Math.cos( a ), 0, Math.sin( a ) ], Y ); }
		l += tall;

	}

}
/** Covers the faces of a vault over a room with rows of an inlay, one part for each face. */
export function vaultLaid( s: Structure, name: string, { of: n, proud = 0 }: Lay, vault: Vault ): void {

	const { corners } = vault, c: Point = [ corners.reduce( ( t, p ) => t + p[ 0 ], 0 ) / corners.length, corners.reduce( ( t, p ) => t + p[ 1 ], 0 ) / corners.length ], own: Vault = { ...vault, spring: 0, corners: corners.map( ( [ x, z ] ) => [ x - c[ 0 ], z - c[ 1 ] ] as const ) }, flat = isFar( s ), e = 1e-4;
	vaultOf( own ).shells.forEach( ( { patch, faces }, k ) => {

		const far = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ), length = ( at: ( t: number ) => Vec ) => Array.from( { length: 12 }, ( _, i ) => far( at( i / 12 ), at( ( i + 1 ) / 12 ) ) ).reduce( ( a, b ) => a + b, 0 ), wide = length( ( t ) => patch( t, 0.1 ) ), high = length( ( t ) => patch( 0.5, t ) ), nu = Math.max( 1, Math.round( wide / n.size[ 0 ] ) ), nv = Math.max( 1, Math.round( high / n.size[ 1 ] ) );
		const normal = ( u: number, v: number ): Vec => { const a = Math.min( 1 - 2 * e, Math.max( 0, u ) ), b = Math.min( 0.97, Math.max( 0, v ) ), p = patch( a, b ), q = patch( a + e, b ), r = patch( a, b + e ), m = cross( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], [ r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ], r[ 2 ] - p[ 2 ] ] ), l = Math.hypot( ...m ) || 1, g = m[ 0 ] * ( faces[ 0 ] - p[ 0 ] ) + m[ 1 ] * ( faces[ 1 ] - p[ 1 ] ) + m[ 2 ] * ( faces[ 2 ] - p[ 2 ] ) < 0 ? - 1 : 1; return m.map( ( w ) => g * w / l ) as Vec; };
		// (told from left to right as one sees it: the patch may run the other way)
		const p = patch( 0.5, 0.3 ), q = patch( 0.5 + e, 0.3 ), r = patch( 0.5, 0.3 + e ), m = cross( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], [ r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ], r[ 2 ] - p[ 2 ] ] ), o = normal( 0.5, 0.3 ), hand = m[ 0 ] * o[ 0 ] + m[ 1 ] * o[ 1 ] + m[ 2 ] * o[ 2 ] > 0 ? 1 : - 1;
		s.place( s.kind( name, [ flat ? 1 : 0, keyed( [ own.corners, own.rise, own.as, own.arch ?? '', k ] ) ], 1, ( mesh, seed ) => { for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) growInlay( mesh, n, seed + 31 * j + i, { flat, fine: 0.25, laid: ( x, y, z ) => { const u = 0.5 + hand * ( ( i + 0.5 + x / n.size[ 0 ] ) / nu - 0.5 ), v = ( j + 0.5 + y / n.size[ 1 ] ) / nv, a = patch( Math.max( 0, Math.min( 1, u ) ), Math.max( 0, Math.min( 1, v ) ) ), b = normal( u, v ); return [ 0, 1, 2 ].map( ( d ) => a[ d ] + b[ d ] * ( z + proud ) ) as Vec; } } ); }, n ), [ c[ 0 ], vault.spring, c[ 1 ] ], X, Y );

	} );

}

/** Lays a comb, niche by niche. */
export function combed( s: Structure, name: string, whole: Honeycomb, comb: Comb ): void {

	const n = seenBy( s, whole ), { at, out } = comb, right: Vec = [ out[ 2 ], 0, - out[ 0 ] ], tiers = comb.tiers, all = cellsOf( comb ), shape = keyed( { ...comb, of: '', at: 0, out: 0 } );
	/** ( in the part's own frame x is to the right, y up, z out ) */
	const turns = comb.as === 'belt' && ! comb.sides;
	const first = new Map<number, number>();
	all.forEach( ( cell, i ) => {

		const { tier, foot, as } = cell;
		if ( ! first.has( tier ) ) first.set( tier, i );
		const model = turns ? first.get( tier )! : i, one = all[ model ], round = ( p: Point ) => Math.atan2( p[ 1 ], p[ 0 ] ), turn = turns ? round( cell.corners[ 0 ] ) - round( one.corners[ 0 ] ) : 0;
		// (what one looks up at from: the middle of the room before a vault, far out from what grows out of a wall)
		const mid = one.corners.reduce( ( [ a, b ], [ x, y ] ): Point => [ a + x / one.corners.length, b + y / one.corners.length ], [ 0, 0 ] as Point ), l = Math.hypot( ...mid ) || 1, inward = comb.as === 'belt' && comb.reach < 0, view: Vec = comb.as === 'hood' ? [ 0, - comb.half, 0.6 * comb.half ] : comb.as === 'row' ? [ mid[ 0 ], - 2, 20 ] : inward ? [ 0, - 2, 0 ] : [ mid[ 0 ] / l * 60, - 6, mid[ 1 ] / l * 60 ];
		const c = Math.cos( turn ), q = Math.sin( turn ), x: Vec = [ right[ 0 ] * c + out[ 0 ] * q, 0, right[ 2 ] * c + out[ 2 ] * q ];
		s.place( s.kind( `${ name } ${ as }`, [ shape, model ], 1, ( mesh, seed ) => growCell( mesh, n, { ...one, tier: comb.as === 'hood' ? tier : tiers - tier }, view, seed ), n ), from( at, Y, foot ), x, Y, { older: jog( s, 0.05 ) } );

	} );

}
/** Half the breadth of an arch's opening, so high over its foot, for what closes it. */
export const clearAt = ( { wide, head, foot, rise = 0, arch }: { wide: number; head: number; foot: number; rise?: number; arch?: Parameters<typeof halfAt>[ 0 ][ 'as' ] }, y: number, less = 0 ) => ( y <= head - foot || ! arch || ! rise ? wide / 2 - less : halfAt( { as: arch, wide, rise }, - less, y - ( head - foot ) ) );
