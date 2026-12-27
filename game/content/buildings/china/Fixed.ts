// What is fixed to a finished building of old China by a rule that stands in its list of materials: dragons'
// heads that spit the rain off a terrace, a carved slab down the middle of its stair, wings under the ties of a
// porch, drums of stone at a gate, a board with the hall's name, bells under the corners of the eaves, lanterns,
// hoods on the posts of an arch.
//
// No skeleton knows of them: they find their places from the posts, the openings, the rails and the hips that it
// has, so the same hall hangs full of them in a palace and bare in a village.
import { type Carved, type Point, type Structure, type MadeVec as Vec, laid } from '../../../../packages/render/making.ts';
import { type Rail, type Skeleton, type Wall, within } from '../../../../packages/render/building.ts';
import { type CoatedTimber, type Plane, Y, carved, from, jog, spot, timber, way } from '../Laying.ts';
import { type Skin, skinned } from '../Skins.ts';
import { METALS } from './Metals.ts';
import { PAINTINGS } from './Paints.ts';
import { hungLantern } from './Papers.ts';
import { ENDS } from './Patterns.ts';
import type { RailingKit, StoneRail } from './Railings.ts';

/** `brace`: how long and how high it is as it was made; `drum`: how long one is, and how wide a door it was made for. */
export interface Trim {
	/** under each post of a rail along a terrace whose faces swell and draw in */
	spout?: Carved;
	/** the marble a slab is cut from that lies down the middle of a broad stair, dragons on it */
	ramp?: Carved;
	/** at both ends of an opening that nothing closes and in which no lattice hangs, under its tie */
	brace?: { of: CoatedTimber; long: number; high: number };
	/** before the posts of a door of boards, outside */
	drum?: Carved;
	/** before the middle of the front, over its doors */
	board?: boolean;
	/** under the tip of each hip */
	bells?: boolean;
	/** in the middle of each open bay of the front */
	lanterns?: boolean;
	/** over the head of a post that goes on past what it holds, and the board of cloud through it on both sides */
	hood?: { of: Carved; board?: Carved };
}
/** What is set into the face of a wall. `row`: panels side by side with short posts between, as on a memorial arch; `field`: a face of its own in a frame, a carved piece in the middle of it. */
export type Inlay = { as: 'row'; panel: CoatedTimber; long: number; high: number; post: CoatedTimber } | { as: 'field'; face: Skin; frame: Carved; middle: Carved };

const flat = ( a: Vec, b: Vec ) => Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), between = ( low: number, v: number, high: number ) => Math.max( low, Math.min( high, v ) );
const level = ( a: Vec, b: Vec ) => Math.abs( b[ 1 ] - a[ 1 ] ) < 0.02;

/** Under each post on the level runs of a rail, the great ones at its corners looking both ways; not beside a stair, where the stones of that go down. */
function spouted( s: Structure, { line, high }: Rail, { grounds }: Skeleton, kit: StoneRail, spout: Carved ): void {

	const size = high / ( kit.high + kit.under ), n = line.length - 1, ring = flat( line[ 0 ], line[ n ] ) < 0.03, outOf = ( i: number ): Vec | null => { const [ a, b ] = [ line[ i ], line[ i + 1 ] ], l = a && b ? flat( a, b ) : 0; return l > 0.02 && level( a, b ) ? [ - ( b[ 2 ] - a[ 2 ] ) / l, 0, ( b[ 0 ] - a[ 0 ] ) / l ] : null; };
	const ground = grounds.find( ( g ) => g.moulded && line.some( ( p ) => Math.abs( g.foot + g.high - p[ 1 ] ) < 0.02 ) );
	if ( ! ground ) return;
	const put = ( at: Vec, out: Vec, big: number ) => {

		// (it lies in the edge, under the sill of the rail)
		const far = within( { corners: ground.corners, holes: [] }, at[ 0 ], at[ 2 ] );
		s.place( carved( s, 'spout', spout, 2 ), from( [ at[ 0 ], at[ 1 ] - 0.085 * size * big, at[ 2 ] ], out, far * Math.hypot( out[ 0 ], out[ 2 ] ) - 0.05 * size ), out, Y, { size: size * big, older: jog( s, 0.15 ) } );

	};
	for ( let i = 0; i < n; i ++ ) {

		const out = outOf( i ), [ a, b ] = [ line[ i ], line[ i + 1 ] ];
		if ( ! out || Math.abs( a[ 1 ] - ground.foot - ground.high ) > 0.02 ) continue;
		const before = outOf( ring && i === 0 ? n - 1 : i - 1 ), bays = Math.max( 1, Math.round( flat( a, b ) / ( ( kit.long + kit.wide ) * size ) ) );
		if ( before ) { const both: Vec = [ out[ 0 ] + before[ 0 ], 0, out[ 2 ] + before[ 2 ] ], k = 2 / ( both[ 0 ] ** 2 + both[ 2 ] ** 2 ); put( a, [ both[ 0 ] * k, 0, both[ 2 ] * k ], k > 0.55 ? 1.5 : 1 ); }
		for ( let k = 1; k < bays; k ++ ) put( from( a, [ ( b[ 0 ] - a[ 0 ] ) / bays, 0, ( b[ 2 ] - a[ 2 ] ) / bays ], k ), out, 1 );

	}

}

/** Down the middle of a broad stair, where no one but the emperor's chair goes: a slab with dragons coiled one over the other, in a frame. */
function ramped( s: Structure, { grounds, steps }: Skeleton, { form: _form, carved: _carved, ...marble }: Carved ): void {

	for ( const { at, out, wide, high, count, tread } of steps ) {

		if ( wide < 2.4 || ! grounds.some( ( g ) => g.moulded && Math.abs( g.foot + g.high - at[ 1 ] ) < 0.02 ) ) continue;
		const run = ( count - 1 ) * tread + 0.1, long = Math.round( Math.hypot( run, high ) * 50 ) / 50, W = Math.round( Math.min( 0.42 * wide, 2.6 ) * 50 ) / 50, deep = 0.2, n = Math.max( 1, Math.round( long / W ) ), each = ( long - 0.12 ) / n, rim = W / 2 - 0.05;
		const line = ( d: number ) => ( { line: [ [ - rim + d, - long / 2 + 0.05 + d ], [ rim - d, - long / 2 + 0.05 + d ], [ rim - d, long / 2 - 0.05 - d ], [ - rim + d, long / 2 - 0.05 - d ], [ - rim + d, - long / 2 + 0.05 + d ] ] as Point[], straight: true, wide: 0.012, high: 0.016 } );
		const slab: Carved = { ...marble, fine: 0.003, form: { kind: 'box', size: [ W, long, deep ] }, carved: [ { on: 'front', of: [ line( 0 ), line( 0.05 ), ...Array.from( { length: n }, ( _, k ) => laid( ENDS.coiled, { at: [ 0, ( k + 0.5 - n / 2 ) * each ], size: 0.47 * Math.min( W - 0.2, each ) } ) ).flat() ] } ] };
		// (it lies on the noses of the steps, which it hides)
		const up: Vec = [ - out[ 0 ] * run / long, high / long, - out[ 2 ] * run / long ], face: Vec = [ out[ 0 ] * high / long, run / long, out[ 2 ] * high / long ];
		s.place( carved( s, 'ramp', slab, 1 ), from( from( [ at[ 0 ], at[ 1 ] - high / 2, at[ 2 ] ], out, run / 2 + 0.03 ), face, 0.075 - deep / 2 ), [ out[ 2 ], 0, - out[ 0 ] ], up );

	}

}

/** A board with a name on it: over the middle of the front, its foot on the tie, its head leaning out over the brackets. */
function named( s: Structure, { walls, brackets, bars }: Skeleton ): void {

	const over = walls.filter( ( { as, of, from: a, to: b, out } ) => as === 'frieze' && ! of && out[ 2 ] > 0.9 && Math.min( a[ 0 ], b[ 0 ] ) < 0.05 && Math.max( a[ 0 ], b[ 0 ] ) > - 0.05 ).sort( ( p, q ) => q.from[ 1 ] - p.from[ 1 ] )[ 0 ] as Wall | undefined;
	if ( ! over ) return;
	const { from: a, to: b, out, head } = over, l = flat( a, b ), near = brackets.filter( ( { at } ) => Math.abs( at[ 1 ] - a[ 1 ] ) < 0.4 ), reach = Math.max( 0, ...near.map( ( n ) => n.reach ) ), tie = bars.find( ( { as, from: p } ) => as === 'tie' && Math.abs( p[ 1 ] - a[ 1 ] ) < 0.5 )?.wide ?? 0.2;
	const { board, across, upright, wide, high, rim } = PAINTINGS.plaque, size = between( 0.8, 0.36 * l / ( wide + 2 * rim ), 2.6 ), tall = ( high + 2 * rim ) * size, lean = Math.min( 0.5, Math.atan2( reach + 0.1, Math.max( tall, head[ 0 ][ 1 ] ) ) );
	const along: Vec = [ out[ 2 ], 0, - out[ 0 ] ], up: Vec = [ out[ 0 ] * Math.sin( lean ), Math.cos( lean ), out[ 2 ] * Math.sin( lean ) ], p: Plane = { at: from( [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ] - 0.1 * size, ( a[ 2 ] + b[ 2 ] ) / 2 ], out, tie / 2 + 0.05 * size + Math.max( 0, reach + 0.1 - tall * Math.sin( lean ) ) ), along, up, out: [ out[ 0 ] * Math.cos( lean ), - Math.sin( lean ), out[ 2 ] * Math.cos( lean ) ] }, y = tall / size / 2;
	const put = ( name: string, part: Carved, u: number, v: number, w: number, x: Vec, top: Vec ) => s.place( carved( s, name, part, 2 ), spot( p, u * size, ( y + v ) * size, w * size ), x, top, { size } );
	put( 'name board', board, 0, 0, - 0.012, along, up );
	for ( const e of [ - 1, 1 ] ) {

		put( 'rail of the board', across, 0, e * ( high + rim ) / 2, 0, along, up );
		put( 'upright of the board', upright, e * ( wide + rim ) / 2, 0, - 0.0006, up, way( p, - 1, 0 ) );

	}

}

/** A bell of bronze under the tip of a hip, a leaf under its tongue for the wind. */
function belled( s: Structure, { bars, roofs }: Skeleton ): void {

	const { bell, ironwork } = METALS, D = roofs[ 0 ]?.rafter ?? 0.1, size = between( 1, D / 0.085, 2.4 ), hips = bars.filter( ( { as } ) => as === 'hip' );
	for ( const { from: a, to: b } of hips ) {

		// (only a hip's lowest piece ends in the air)
		if ( hips.some( ( { to } ) => Math.hypot( to[ 0 ] - a[ 0 ], to[ 1 ] - a[ 1 ], to[ 2 ] - a[ 2 ] ) < 0.02 ) ) continue;
		const l = flat( a, b ), out: Vec = [ ( a[ 0 ] - b[ 0 ] ) / l, 0, ( a[ 2 ] - b[ 2 ] ) / l ], side: Vec = [ - out[ 2 ], 0, out[ 0 ] ], at = from( [ a[ 0 ], a[ 1 ] + 1.2 * D, a[ 2 ] ], out, 0.55 * D ), put = ( name: string, part: Carved, down: number, x: Vec, y: Vec ) => s.place( carved( s, name, part, 1 ), [ at[ 0 ], at[ 1 ] - down * size, at[ 2 ] ], x, y, { size, older: jog( s, 0.1 ) } );
		put( 'hook', ironwork.hook, 0.055, out, Y );
		put( 'bell', bell.cup, 0.249, [ jog( s, 0.04 ), 1, jog( s, 0.04 ) ], side );
		put( 'tongue', bell.tongue, 0.249, [ jog( s, 0.1 ), 1, jog( s, 0.1 ) ], side );
		put( 'sail', bell.sail, 0.302, [ jog( s, 0.12 ), 1, jog( s, 0.12 ) ], out );

	}

}

export function trimmed( s: Structure, house: Skeleton, { spout, ramp, brace, drum, board, bells, lanterns, hood }: Trim, { rail, lattice }: { rail: RailingKit; /** one hangs in the open bays */ lattice: boolean } ): void {

	if ( spout && rail.as === 'stone' ) for ( const one of house.rails ) if ( one.of === 'terrace' ) spouted( s, one, house, rail, spout );
	if ( ramp ) ramped( s, house, ramp );
	for ( const { fill, from: a, to: b, out, high, post } of house.bays ) {

		const l = flat( a, b ), along: Vec = [ out[ 2 ], 0, - out[ 0 ] ], middle: Vec = [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ], half = l / 2 - post, bare = fill === 'open' || fill === 'seat';
		if ( brace && bare && ! lattice ) { const size = between( 0.5, 0.52 * half / brace.long, 2 ); for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'brace', brace.of, 2 ), from( [ middle[ 0 ], a[ 1 ] + high, middle[ 2 ] ], along, - e * ( half + 0.02 * post ) ), from( [ 0, 0, 0 ], along, e ), Y, { size, older: jog( s, 0.1 ) } ); }
		if ( drum && fill === 'boards' ) { const size = between( 0.8, high / 2.7, 1.8 ); for ( const e of [ - 1, 1 ] ) s.place( carved( s, 'drum stone', drum, 1 ), from( middle, along, e * ( half - 0.1 ), out, 0.1 + 0.235 * size ), out, Y, { size, older: jog( s, 0.1 ) } ); }
		if ( lanterns && bare && out[ 2 ] > 0.9 ) hungLantern( s, [ middle[ 0 ], a[ 1 ] + high - ( lattice ? 0.46 : 0.02 ), middle[ 2 ] ] );

	}
	if ( hood ) hooded( s, house, hood );
	if ( board ) named( s, house );
	if ( bells ) belled( s, house );

}

/** The hoods of posts whose heads are free, and boards of cloud toward each side a tie comes from. */
function hooded( s: Structure, { posts, bars }: Skeleton, { of, board }: NonNullable<Trim[ 'hood' ]> ): void {

	for ( const { free, head, radius } of posts ) if ( free ) {

		s.place( carved( s, 'hood', of, 2 ), [ head[ 0 ], head[ 1 ] - 0.01, head[ 2 ] ], Y, [ 0, 0, 1 ], { size: radius / 0.086, older: jog( s, 0.1 ) } );
		const ties = bars.filter( ( b ) => b.as === 'tie' && [ b.from, b.to ].some( ( p ) => flat( p, head ) < 0.05 ) ), tie = ties.reduce<Skeleton[ 'bars' ][ number ] | undefined>( ( a, b ) => a && a.from[ 1 ] > b.from[ 1 ] ? a : b, undefined );
		if ( ! tie || ! board ) continue;
		const l = flat( tie.from, tie.to ), d: Vec = [ ( tie.to[ 0 ] - tie.from[ 0 ] ) / l, 0, ( tie.to[ 2 ] - tie.from[ 2 ] ) / l ], y = ( head[ 1 ] + tie.from[ 1 ] + tie.high / 2 ) / 2 + 0.1 * radius;
		for ( const e of [ - 1, 1 ] ) s.place( carved( s, 'cloud board', board, 2 ), [ head[ 0 ], y, head[ 2 ] ], [ e * d[ 0 ], 0, e * d[ 2 ] ], Y, { size: 4.4 * radius, older: jog( s, 0.1 ) } );

	}

}

/** Sets into a wall what its list has for it. */
export function inlaid( s: Structure, { from: a, to: b, out, head, thick }: Wall, inlay: Inlay ): void {

	const l = flat( a, b ), h = head[ 0 ][ 1 ], along: Vec = [ out[ 2 ], 0, - out[ 0 ] ], middle: Vec = [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ];
	if ( inlay.as === 'row' ) {

		// (whole panels, as many as go in; what is left is shared among the posts between them)
		const size = h / inlay.high, w = inlay.long * size, n = Math.max( 1, Math.floor( ( l - 0.06 ) / ( w + 0.06 ) ) ), gap = ( l - n * w ) / ( n + 1 ), broad = Math.round( gap * 200 ) / 200;
		for ( let k = 0; k < n; k ++ ) s.place( timber( s, 'panel', inlay.panel, 3 ), from( middle, along, - l / 2 + gap + w / 2 + k * ( w + gap ), Y, h / 2 ), along, Y, { size, older: jog( s, 0.1 ) } );
		for ( let k = 0; k <= n; k ++ ) s.place( timber( s, 'short post', { ...inlay.post, size: [ 1, broad, Math.max( thick, 0.08 ) ] }, 3, Math.round( h * 100 ) / 100 ), from( middle, along, - l / 2 + gap / 2 + k * ( w + gap ), Y, h / 2 ), Y, along, { older: jog( s, 0.1 ) } );
		return;

	}
	const { face, frame, middle: piece } = inlay, side = 0.072, W = l / 2 - side, H = h / 2 - side, form = frame.form as Extract<Carved[ 'form' ], { kind: 'run' }>, long = ( v: number ): Carved => ( { ...frame, form: { ...form, long: Math.round( v * 100 ) / 100 } } );
	for ( const o of [ out, [ - out[ 0 ], 0, - out[ 2 ] ] as Vec ] ) {

		const p: Plane = { at: from( from( middle, Y, h / 2 ), o, thick / 2 ), along: [ o[ 2 ], 0, - o[ 0 ] ], up: Y, out: o };
		skinned( s, { ...p, area: { corners: [ [ - W, - H ], [ W, - H ], [ W, H ], [ - W, H ] ], holes: [] } }, face );
		for ( const e of [ 1, - 1 ] ) {

			// (its mouldings toward the field)
			s.place( carved( s, 'rail of the field', long( 2 * W + 2 * side ), 1 ), spot( p, 0, e * H, - 0.01 ), way( p, e, 0 ), way( p, 0, e ) );
			s.place( carved( s, 'post of the field', long( 2 * H ), 1 ), spot( p, e * W, 0, - 0.01 ), way( p, 0, - e ), way( p, e, 0 ) );

		}
		s.place( carved( s, 'flower', piece, 1 ), spot( p, 0, 0, 0 ), p.along, Y, { size: between( 1, 0.3 * Math.min( W / 0.31, H / 0.23 ) + 0.6, 2.4 ) } );

	}

}
