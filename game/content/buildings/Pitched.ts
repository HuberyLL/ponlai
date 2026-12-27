// Roofs of straight sides: shingles, slates, sheets with seams or waves, tiles that lie flat on one another. The
// sides come from the skeleton ( render/building/plan/Roof.ts ), whatever way they close and wherever they meet
// those of another roof; a cover is a skin like that of a wall, laid on each side up to its edges.
//
// A side whose slope breaks is laid in as many faces. What stands along the edges, ridge, hip, verge, eave,
// valley, is a member that is drawn along them.
import { type Member, drawn, drawnAlong } from './Drawn.ts';
import { type CoatedTimber, carved, jog, timber } from './Laying.ts';
import { type Skin, skinned } from './Skins.ts';
import type { Carved, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Area, type Corner, type Roof, type Side, acrossOf, crossingsAt, levelsOn, onSide, outOf, reachAt, risesOf, seenRuns, tipOf, valleysOf } from '../../../packages/render/building.ts';

export interface PitchedKit {
	cover: Skin;
	/** what the cover lies on, seen from below at the eave and in an open hall */
	under?: Skin;
	/** rafters no further apart than this, that show under the eave */
	rafters?: { timber?: CoatedTimber; member?: Member; apart: number };
	/** over the ridge and the hips: a section whose first number goes to the side and whose second goes up from the line where the covers meet. Along a verge, an eave: the first number goes out, the second up from the cover's upper side */
	ridge?: Member;
	hip?: Member;
	verge?: Member;
	eave?: Member;
	gutter?: Member;
	/** what stands at the eave before each line of the cover: a tile's upright end. It looks toward z, its 0 is where the line's edge meets the cover's outer side; `apart`: how much of a line shows ( Lines.shows ) */
	heads?: { of: Carved; apart: number };
	/** in the valleys, under the cover's edges */
	valley?: Member;
	/** the longest piece of any of these */
	most?: number;
}
const unit = ( v: Vec ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; };

/** Whether a side is a curve laid in flat strips. */
const bows = ( side: Side ) => side.rise.length > 4;
/** Up a side's edge: with a bend wherever its strips have one. */
const edgesUp = ( side: Side, which: 0 | 1, as: 'hip' | 'verge', thick: number ): Vec[][] => bows( side ) ? seenRuns( side, which, as ).map( ( [ from, to ] ) => [ from, ...side.rise.map( ( r ) => r[ 0 ] ).filter( ( d ) => d > from + 0.01 && d < to - 0.01 ), to ].map( ( d ) => onSide( side, ( which ? 1 : - 1 ) * reachAt( side, which, d ), d, thick ) ) ) : risesOf( side, which, as, thick, 1 );
/** The faces of a side: the plane of each and its outline there. */
function facesOf( side: Side, thick: number ): Array<{ at: Vec; along: Vec; up: Vec; out: Vec; area: Area; bends?: readonly [ number, number ] }> {

	const away = outOf( side ), levels = [ ...new Set( [ tipOf( side ), ...side.rise.map( ( r ) => r[ 0 ] ), side.top, ...side.ends.flatMap( ( e ) => 'hip' in e ? [ e.upto ] : [ e.from ] ) ].filter( ( d ): d is number => d !== undefined && d >= tipOf( side ) - 1e-6 && d <= side.top + 1e-6 ) ) ].sort( ( a, b ) => a - b ), out: ReturnType<typeof facesOf> = [];
	const height = ( d: number ) => onSide( side, 0, d )[ 1 ], slope = ( a: number, b: number ) => ( height( b ) - height( a ) ) / ( b - a );
	let from = 0;
	for ( let k = 1; k < levels.length; k ++ ) {

		// ( as long as it goes on at one slope it is one face )
		if ( k + 1 < levels.length && Math.abs( slope( levels[ k - 1 ], levels[ k ] ) - slope( levels[ k ], levels[ k + 1 ] ) ) < 1e-3 ) continue;
		const d0 = levels[ from ], d1 = levels[ k ], p = slope( d0, d1 ), l = Math.hypot( 1, p ), up: Vec = [ - away[ 0 ] / l, p / l, - away[ 2 ] / l ], normal: Vec = [ away[ 0 ] * p / l, 1 / l, away[ 2 ] * p / l ], foot = onSide( side, 0, d0 ), at: Vec = [ foot[ 0 ] + normal[ 0 ] * thick, foot[ 1 ] + normal[ 1 ] * thick, foot[ 2 ] + normal[ 2 ] * thick ], b = ( d: number ) => ( d - d0 ) * l;
		// ( a roof that bows: each strip leans away from the one below it and from the one above )
		const to = ( n: number, m: number ) => Math.tan( ( Math.atan( slope( levels[ n - 1 ], levels[ n ] ) ) - Math.atan( slope( levels[ m - 1 ], levels[ m ] ) ) ) / 2 ), bent = bows( side ) ? [ from ? to( from, k ) : 0, k + 1 < levels.length ? to( k, k + 1 ) : 0 ] as const : undefined;
		const put = ( corners: Corner[] ) => { if ( corners.length > 2 ) out.push( { at, along: side.along, up, out: normal, area: { corners, holes: [] }, ...( bent ? { bends: bent } : {} ) } ); };
		if ( ! side.meets ) {

			const own = levels.slice( from, k + 1 ), left = own.map( ( d ): Corner => [ - reachAt( side, 0, d ), b( d ) ] ), right = own.map( ( d ): Corner => [ reachAt( side, 1, d ), b( d ) ] ), all = [ ...right, ...left.reverse() ];
			put( all.filter( ( c, i ) => { const q = all[ ( i + 1 ) % all.length ]; return Math.hypot( c[ 0 ] - q[ 0 ], c[ 1 ] - q[ 1 ] ) > 1e-3; } ) );

		} else {

			// ( where other roofs cover some of it: what is seen, followed from level to level )
			const n = Math.max( 2, Math.ceil( ( d1 - d0 ) / 0.05 ) ), open: Array<{ left: Corner[]; right: Corner[] }> = [];
			for ( let j = 0; j <= n; j ++ ) {

				const d = Math.min( d1 - 1e-4, Math.max( d0 + 1e-4, d0 + ( d1 - d0 ) * j / n ) ), spans = acrossOf( side, d ), going = [ ...open ];
				open.length = 0;
				for ( const [ p0, p1 ] of spans ) { const before = going.findIndex( ( g ) => { const a = g.left[ g.left.length - 1 ][ 0 ], c = g.right[ g.right.length - 1 ][ 0 ]; return Math.min( c, p1 ) - Math.max( a, p0 ) > 0 && spans.filter( ( [ u, v ] ) => Math.min( c, v ) - Math.max( a, u ) > 0 ).length === 1; } ), g = before >= 0 ? going.splice( before, 1 )[ 0 ] : { left: [], right: [] }; g.left.push( [ p0, b( d ) ] ); g.right.push( [ p1, b( d ) ] ); open.push( g ); }
				going.forEach( ( { left, right } ) => put( [ ...right, ...left.reverse() ] ) );

			}
			open.forEach( ( { left, right } ) => put( [ ...right, ...left.reverse() ] ) );

		}
		from = k;

	}
	return out;

}

export function pitched( s: Structure, { sides, thick, rafter }: Pick<Roof, 'sides' | 'thick' | 'rafter'>, kit: PitchedKit ): void {

	const { cover, under, rafters, ridge, hip = ridge, verge, eave, gutter, heads, valley, most = 3 } = kit, line = ( name: string, m: Member, a: readonly Vec[], closed = false ) => { const l = straightened( a ); if ( l.length > 1 ) drawnAlong( s, name, m, l, { closed, most } ); };
	sides.forEach( ( side, i ) => {

		for ( const f of facesOf( side, thick ) ) {

			skinned( s, f, cover );
			if ( heads && f.at[ 1 ] < onSide( side, 0, tipOf( side ), thick )[ 1 ] + 0.02 ) {

				const foot = f.area.corners.filter( ( c ) => c[ 1 ] < 0.01 ).map( ( c ) => c[ 0 ] ), right = Math.max( ...f.area.corners.map( ( c ) => c[ 0 ] ) ), away = unit( [ f.out[ 0 ], 0, f.out[ 2 ] ] );
				for ( let k = 0; right - k * heads.apart > Math.min( ...foot ) - 1e-6; k ++ ) { const a = right - k * heads.apart; if ( a < Math.max( ...foot ) + 1e-6 ) s.place( carved( s, 'tile end', heads.of, 3 ), [ 0, 1, 2 ].map( ( e ) => f.at[ e ] + f.along[ e ] * a + away[ e ] * 0.01 ) as Vec, side.along, [ 0, 1, 0 ], { older: jog( s, 0.12 ) } ); }

			}
			// ( from below the same outline is seen the other way round )
			if ( under ) skinned( s, { at: [ 0, 1, 2 ].map( ( e ) => f.at[ e ] - f.out[ e ] * ( thick - rafter ) ) as Vec, along: f.along.map( ( v ) => - v ) as Vec, up: f.up, out: f.out.map( ( v ) => - v ) as Vec, area: { corners: f.area.corners.map( ( [ a, b ] ): Corner => [ - a, b ] ).reverse(), holes: [] } }, under );
			if ( rafters ) {

				// ( each hangs from the under side, from the eave to where the face ends over it )
				const [ low, high ] = [ Math.min( ...f.area.corners.map( ( c ) => c[ 0 ] ) ), Math.max( ...f.area.corners.map( ( c ) => c[ 0 ] ) ) ], n = Math.max( 1, Math.round( ( high - low - 0.1 ) / rafters.apart ) ), turned: Area = { corners: f.area.corners.map( ( [ a, b ] ): Corner => [ b, - a ] ), holes: [] }, deep = thick - rafter;
				for ( let k = 0; k <= n; k ++ ) for ( const [ b0, b1 ] of crossingsAt( turned, - ( low + 0.05 + ( high - low - 0.1 ) * k / n ) ) ) {

					const a = low + 0.05 + ( high - low - 0.1 ) * k / n, put = ( b: number, c: number ): Vec => [ 0, 1, 2 ].map( ( e ) => f.at[ e ] + f.along[ e ] * a + f.up[ e ] * b - f.out[ e ] * c ) as Vec;
					if ( rafters.member ) drawn( s, 'rafter', rafters.member, put( b0 + 0.03, deep ), put( b1, deep ), f.out );
					else if ( rafters.timber ) { const h = rafters.timber.size[ 1 ]; s.place( timber( s, 'rafter', rafters.timber, 8, Math.round( ( b1 - b0 - 0.03 ) * 50 ) / 50 ), put( ( b0 + 0.03 + b1 ) / 2, deep + h / 2 ), f.up, f.out, { older: jog( s, 0.1 ) } ); }

				}

			}

		}
		// ( only what no other roof hides; walked so that what lies outside is on the right: along the eave from left to right, up the right verge, down the left one )
		for ( const foot of levelsOn( side, tipOf( side ) + 1e-4, thick, 1 ) ) { if ( eave ) line( 'eave', eave, foot ); if ( gutter ) line( 'gutter', gutter, foot ); }
		if ( hip ) for ( const l of edgesUp( side, 0, 'hip', thick ) ) crest( s, 'hip', hip, l, most );
		if ( verge ) for ( const k of [ 0, 1 ] as const ) for ( const l of edgesUp( side, k, 'verge', thick ) ) line( 'verge', verge, k ? l : [ ...l ].reverse() );
		if ( valley && side.meets ) for ( const v of valleysOf( side ) ) line( 'valley', valley, v.map( ( [ a, d ] ) => onSide( side, a, d, thick ) ) );
		if ( ridge && ( i < sides.length / 2 || sides.length === 1 ) ) for ( const top of levelsOn( side, side.top - 1e-4, thick, 1 ) ) crest( s, 'ridge', ridge, top, most );

	} );

}
/** What lies on a crest, the same on both hands, its middle upright. */
function crest( s: Structure, name: string, m: Member, line: readonly Vec[], most: number ): void {

	const l = straightened( line ), a = l[ 0 ], b = l[ l.length - 1 ];
	if ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ) < 0.05 ) return;
	const d = unit( [ b[ 0 ] - a[ 0 ], 0, b[ 2 ] - a[ 2 ] ] );
	for ( let i = 1; i < l.length; i ++ ) drawn( s, name, m, l[ i - 1 ], l[ i ], [ - d[ 2 ], 0, d[ 0 ] ], { most } );

}
/** A line without those of its places that lie on the way between their neighbours. */
export const straightened = ( line: readonly Vec[] ): Vec[] => line.reduce<Vec[]>( ( out, p, i ) => { const q = out[ out.length - 1 ], n = line[ i + 1 ]; if ( ! q || ! n ) return [ ...out, p ]; const u = unit( [ p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ] ), v = unit( [ n[ 0 ] - p[ 0 ], n[ 1 ] - p[ 1 ], n[ 2 ] - p[ 2 ] ] ); return u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ] > 0.99995 ? out : [ ...out, p ]; }, [] );
