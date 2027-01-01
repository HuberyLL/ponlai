// A thing people hold and use, grown from its numbers: an axe, a jar, a bag, whatever is made of a few pieces.
//
// An item is pieces, joints and wear, and all three are told in plain numbers. A piece is one material formed in one
// way: cut or cast, sawn from a tree, woven, sewn and filled, drawn over ribs. A joint is a piece too, one that is told
// what it lies on: a cord is wound round what is there and pulled tight, a strap is laid over it. The pieces are grown
// in the order they are listed, as they were made, so a later one can find those before it. Wear is laid on last, over
// all of them at once.
//
// What a hand needs is part of it: where it is held and how thick it is there, what it weighs and where it balances,
// how it lies when it is put down, which pieces turn against the others. The first is told; the rest is measured on
// what has grown.
import { type Vec, cross, dot, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Rgb } from '../ground/Skin.ts';
import { type Band, growBand, outOf } from './Band.ts';
import { type Basket, twistRods, weaveBasket } from './Basket.ts';
import { growAlong } from './Bend.ts';
import { type Bones, type Posture, stood } from './Bones.ts';
import { seedOf } from '../util/noise.ts';
import type { Cane } from './Cane.ts';
import { type Carved, growCarved } from './Carved.ts';
import type { Stroke } from './Drawing.ts';
import { type Felt, feltOf } from './Felt.ts';
import { limp, wayOf } from './Pipe.ts';
import { type LaidRope, evenly, layRope } from './Rope.ts';
import { type Edge, type SeamFinish, type Sewn, type Lain, fillSewn, finishSewn } from './Sewn.ts';
import type { Stitches } from './Stitch.ts';
import { type Stretched, growStretched } from './Stretched.ts';
import { type Bent, type Stave, strung } from './Strung.ts';
import { layLine } from './Tie.ts';
import { type Timber, growTimber } from './Timber.ts';
import { type Lies as Lying, type Traced, growTraced } from './Traced.ts';
import { type Tuft, growTuft } from './Tuft.ts';
import { type Umbrella, growUmbrella } from './Umbrella.ts';
import { type Coloured, type Use, use } from './Use.ts';
import { type Weight, restsOn, together, weighed } from './Weight.ts';
import { type Winding, woundOn } from './Wound.ts';

/** A place: three numbers, or a place on a piece that was grown before, told as that piece tells its own, `off` metres out from its face. */
export type Spot = Readonly<Vec> | { on: string; at: ReadonlyArray<number | string>; off?: number };

/** How a rope or a strap comes to lie between the places it goes through. */
export interface Lies { taut?: number; falls?: number; stiff?: number; grip?: number; rounds?: number }

/** One material, formed one way. */
export type Made =
	/** cut, ground, turned, thrown, cast, forged: a form ( Form.ts ). `along`: it was bent to that line afterward; `faces`: and twisted, so that its upper side looks these ways, all along evenly spread */
	| { by: 'forming'; of: Carved; along?: readonly Vec[]; faces?: readonly Vec[] }
	/** cut out of a tree; with a stave's numbers it is a bow's */
	| { by: 'joinery'; of: Timber; along?: readonly Vec[]; faces?: readonly Vec[]; stave?: Stave }
	| { by: 'weaving'; of: Basket }
	/** rods wound round one another along a line */
	| { by: 'twisting'; of: { rod: Cane; core: number; rods: number; thick: readonly [ number, number ]; turns: number; spread?: number; from?: number; to?: number }; line: readonly Vec[] }
	/** `held`: an edge may be held on places of a piece that was made before, a pocket on its bag; `on`: the pieces it lies on */
	| { by: 'sewing'; of: Omit<Sewn, 'held'> & { held?: ReadonlyArray<{ edge: Edge; line: readonly Spot[] }> }; finish?: readonly SeamFinish[]; rows?: ReadonlyArray<{ piece: string; line: ReadonlyArray<readonly [ number, number ]>; of: Stitches }>; on?: readonly string[] }
	| { by: 'stretching'; of: Stretched }
	/** a rope or a strap wound round what is there and pulled tight; `on`: the pieces it touches */
	| { by: 'winding'; of: LaidRope | Band; round: Omit<Winding, 'from' | 'to'> & { from: Spot; to: Spot }; on: readonly string[] }
	/** a rope or a strap that goes through some places; `on`: the pieces it lies on, and else `out`: the way its face looks, all along or at places evenly spread over its length */
	| { by: 'laying'; of: LaidRope | Band; line: readonly Spot[]; out?: Vec | readonly Vec[]; closed?: boolean; smooth?: boolean; on?: readonly string[]; lies?: Lies }
	/** the same small thing again and again along a line on something, its y along the line and its z out of the face: teeth of a zip, nails, studs. `flips`: every other one is turned about */
	| { by: 'setting'; of: Carved; line: readonly Spot[]; every: number; flips?: boolean }
	/** a bow's string, looped on the nocks of the stave that is named */
	| { by: 'stringing'; of: LaidRope; on: string; loop: number }
	/** many threads from one root along a line: a tassel, the hair of a brush. `up`: the way it is flat */
	| { by: 'tufting'; of: Tuft; line: readonly Spot[]; up?: Vec }
	/** ribs and a cover that open and shut: how far it is open, 0 to 1, if its pose does not say so by the name `open` */
	| { by: 'unfolding'; of: Umbrella; open: number }
	/** a drawing written, stitched or inlaid on what is there. Alone it lies in the plane of its own x and y; `on`: on a piece that was sewn ( `part` says which of its cuts, or several, and the drawing is placed as that was cut ), on a strap or a sheet of paper that was laid ( from its middle, y along it ), on a field of an umbrella; `onto`: thrown on whatever these pieces have there, from its own plane backward. `behind`: on the other side of a cloth, seen from there as it is from here */
	| { by: 'tracing'; of: Traced; strokes: readonly Stroke[]; on?: string; part?: string | readonly string[]; behind?: boolean; onto?: readonly string[] };

export type Piece = Made & {
	/** where it is put and how it is turned, about x, then y, then z, radians; the same piece may be put several times. On a place of another piece its z looks out of the face there, and its y goes on up it */
	at?: Spot;
	turn?: Readonly<Vec>;
	times?: ReadonlyArray<{ at: Spot; turn?: Readonly<Vec> }>;
	/** which move it takes part in */
	moves?: string;
	/** the bone it goes with, in a thing with joints; it is told as it lies when all of them are at rest */
	bone?: string;
	/** how long ago it was made, 0 new to 1, for the materials that go darker with the years; a little without it */
	old?: number;
	/** the material that says how heavy it is, where its surface is only a coat */
	weighs?: string;
	/** it is hollow, and nobody sees that: how thick its wall is, metres */
	wall?: number;
};

/** A place it is held at: the line in the middle of the hand, the way the palm looks, and how much it has been held there, 0 to 1. `between`: it is too thick for a fist, and held between two hands that lie on it from both sides; `pinched`: a sheet between finger and thumb, with no thickness to speak of; `part`: the piece with which it moves, a lid's, a bail's */
export interface Grip { from: Spot; to: Spot; palm: Vec; worn?: number; between?: boolean; pinched?: boolean; part?: string }

/** Pieces that turn about a line, or slide along one: from 0 to 1 by so many radians or metres. */
export interface Move { about: Vec; way: Vec; by: number; slides?: boolean }

export interface Item {
	pieces: Readonly<Record<string, Piece>>;
	grips: Readonly<Record<string, Grip>>;
	uses?: readonly Use[];
	moves?: Readonly<Record<string, Move>>;
	/** what its stiff parts hang on and turn about ( Bones.ts ), and how it stands when it is told nothing else */
	bones?: Bones;
	stands?: Posture;
	/** what of it shines: where, its colour, how strong, watts, and how large, metres */
	lights?: ReadonlyArray<{ at: Vec; colour: Rgb; power: number; size: number }>;
	/** what it holds when it is full: the material, cubic metres */
	holds?: { of: string; room: number };
	/** which way is down when it is put down; it settles from there by itself */
	down?: Vec;
}

type Held = Omit<Grip, 'from' | 'to'> & { from: Vec; to: Vec; thick: readonly [ number, number ] };

export interface GrownItem {
	pieces: Array<{ name: string; mesh: GrownMesh; at: Vec; x: Vec; y: Vec; weight: Weight; old: number }>;
	weight: Weight;
	/** the grips where they are in this pose, with how thick it is there, metres across: the least and the most */
	grips: Record<string, Held>;
	/** the way that is down when it lies, and how high its middle is then */
	rests: { down: Vec; high: number };
	/** what a bow asks of the arm that draws it, newtons */
	draw?: number;
}

/** What an item is grown with: how heavy a cubic metre of a material is, kilograms, and how a surface holds its colour. */
export interface Stuffs { heavy: ( surface: string ) => number; coloured: ( surface: string ) => Coloured }

const turnedBy = ( [ x, y, z ]: Readonly<Vec>, turn: Readonly<Vec> | undefined ): Vec => {

	if ( ! turn ) return [ x, y, z ];
	const [ a, b, c ] = turn, y1 = y * Math.cos( a ) - z * Math.sin( a ), z1 = y * Math.sin( a ) + z * Math.cos( a ), x2 = x * Math.cos( b ) + z1 * Math.sin( b ), z2 = z1 * Math.cos( b ) - x * Math.sin( b );
	return [ x2 * Math.cos( c ) - y1 * Math.sin( c ), x2 * Math.sin( c ) + y1 * Math.cos( c ), z2 ];

};

/** A place on something: where, the way out of its face, and the way on up it. */
interface Place { p: Vec; out: Vec; up?: Vec }

/** The three ways of what is put on a place: across it, up it and out of it. */
function standing( { out, up = [ 0, 1, 0 ] }: Place ): readonly [ Vec, Vec, Vec ] {

	const z = unit( out ), x = unit( cross( up, z ) );
	return [ x, cross( z, x ), z ];

}

const isRope = ( of: LaidRope | Band ): of is LaidRope => 'strands' in of;

/** Grows it. `pose`: how far each of its moves has gone, 0 to 1, and how far a bow is `drawn`, metres; `posture`: how its joints are turned. */
export function growItem( item: Item, stuffs: Stuffs, seed: number, pose: Readonly<Record<string, number>> = {}, posture: Posture = item.stands ?? {} ): GrownItem {

	const grown = new Map<string, GrownMesh>(), places = new Map<string, ( at: ReadonlyArray<number | string> ) => Place>(), felts = new Map<string, Felt>(), bows = new Map<string, Bent>();
	const canvases = new Map<string, ( part: string | undefined, side: 1 | - 1 ) => Lying>();
	/** a hair more than what the thinning of a mesh may move its face ( Thin.ts ), so that what is drawn on it is never under it */
	const OVER = 0.08;
	// (what has a colour of its own is a cord of silk, all of one stuff: that is felt, and a tuft's threads are not)
	const loose = new Set( Object.values( item.pieces ).flatMap( ( p ) => ( p.by === 'winding' || p.by === 'laying' || p.by === 'stringing' ) && isRope( p.of ) && ! p.of.dyed ? [ p.of.fibre ] : p.by === 'tufting' ? [ p.of.surface ] : [] ) );
	const feel = ( names: readonly string[], thick = 1, cell = Math.min( 0.0012, 0.5 * thick ) ): Felt => {

		const key = `${ names.join() } ${ cell }`, had = felts.get( key );
		if ( had ) return had;
		const felt = feltOf( names.map( ( name ) => { const mesh = grown.get( name ); if ( ! mesh ) throw new Error( `nothing called '${ name }' has been made before` ); return mesh; } ), cell, loose );
		felts.set( key, felt );
		return felt;

	};
	const found = ( s: Spot ): Place => {

		if ( ! ( 'on' in s ) ) return { p: [ s[ 0 ], s[ 1 ], s[ 2 ] ], out: [ 0, 0, 1 ] };
		const of = places.get( s.on );
		if ( ! of ) throw new Error( `'${ s.on }' has no places of its own` );
		const { p, out, up } = of( s.at ), off = s.off ?? 0;
		return { p: [ p[ 0 ] + out[ 0 ] * off, p[ 1 ] + out[ 1 ] * off, p[ 2 ] + out[ 2 ] * off ], out, up };

	}, spot = ( s: Spot ): Vec => found( s ).p;
	for ( const [ name, piece ] of Object.entries( item.pieces ) ) {

		const mesh = new GrownMesh();
		( piece.times ?? [ { at: piece.at ?? [ 0, 0, 0 ], turn: piece.turn } ] ).forEach( ( { at, turn }, k ) => {

			const own = seedOf( `${ name } ${ k } ${ seed }` ), one = new GrownMesh(), place = grow( piece, one, own, at, turn ), sits = found( at ), frame = 'on' in at ? standing( sits ) : null;
			const way = ( v: Readonly<Vec> ): Vec => { const q = turnedBy( v, turn ); return frame ? [ 0, 1, 2 ].map( ( a ) => frame[ 0 ][ a ] * q[ 0 ] + frame[ 1 ][ a ] * q[ 1 ] + frame[ 2 ][ a ] * q[ 2 ] ) as Vec : q; }, put = ( p: Readonly<Vec> ): Vec => { const q = way( p ); return [ q[ 0 ] + sits.p[ 0 ], q[ 1 ] + sits.p[ 1 ], q[ 2 ] + sits.p[ 2 ] ]; };
			mesh.take( one, put, way );
			const canvas = canvases.get( name );
			if ( canvas ) canvases.set( name, ( part, side ) => { const lies = canvas( part, side ); return ( x, y ) => { const q = lies( x, y ); return q && { p: put( q.p ), out: way( q.out ) }; }; } );
			if ( place ) places.set( name, ( w ) => { const { p, out, up } = place( w ); return { p: put( p ), out: way( out ), up: up && way( up ) }; } );

		} );
		grown.set( name, mesh );

		/** Grows one and tells how it names its own places. */
		function grow( piece: Piece, to: GrownMesh, own: number, at: Spot, turn: Readonly<Vec> | undefined ): ( ( at: ReadonlyArray<number | string> ) => Place ) | void {

			switch ( piece.by ) {

				case 'forming': case 'joinery': {

					const straight = ( m: GrownMesh ) => piece.by === 'forming' ? growCarved( m, piece.of, own ) : growTimber( m, piece.of, own );
					if ( piece.by === 'joinery' && piece.stave ) {

						// (it is as thick as its numbers say at each place, whatever the straight piece was)
						const { stave } = piece, bent = strung( pose.drawn && stave.braced !== undefined ? { ...stave, drawn: pose.drawn } : stave ), form = piece.of.form, whole = form?.kind === 'sawn' ? form.thick : piece.of.size[ 1 ];
						bows.set( name, bent );
						growAlong( to, bent.at, straight, ( x ) => [ bent.size( x )[ 1 ] / whole, 1 ] );
						return ( [ x, up = 0 ] ) => { const q = bent.at( x as number ), t = bent.size( x as number )[ 1 ] / 2 * ( up as number ); return { p: [ 0, 1, 2 ].map( ( a ) => q.p[ a ] + q.up[ a ] * t ) as Vec, out: q.up }; };

					}
					if ( ! piece.along ) { straight( to ); return; }
					const way = wayOf( limp( piece.along ) ), looks = piece.faces && limp( piece.faces );
					growAlong( to, ( x ) => { const s = x + way.long / 2, { p, side, up } = way.at( Math.max( 0, Math.min( way.long, s ) ) ), t = unit( cross( side, up ) ), over = s < 0 ? s : Math.max( 0, s - way.long ), f = Math.max( 0, Math.min( 1, s / way.long ) ) * ( ( looks?.length ?? 1 ) - 1 ), i = Math.min( ( looks?.length ?? 2 ) - 2, Math.floor( f ) ); return { p: [ p[ 0 ] + t[ 0 ] * over, p[ 1 ] + t[ 1 ] * over, p[ 2 ] + t[ 2 ] * over ], along: t, up: looks ? squareTo( [ 0, 1, 2 ].map( ( a ) => mix( looks[ i ][ a ], looks[ i + 1 ][ a ], f - i ) ) as Vec, t ) : up }; }, straight );
					return;

				}
				case 'weaving': { const wall = weaveBasket( to, piece.of, own ); return ( [ s, angle ] ) => wall.at( s as number, angle as number ); }
				case 'twisting': { const line = limp( piece.line ), way = wayOf( line ); twistRods( to, piece.of, line, ( f ) => way.at( f * way.long ), own ); return; }
				case 'stretching': growStretched( to, piece.of, own ); return;
				case 'sewing': {

					const sewn: Sewn = { ...piece.of, held: piece.of.held?.map( ( { edge, line } ) => ( { edge, line: line.map( spot ) } ) ) }, lain: Lain = fillSewn( sewn, own, piece.on && feel( piece.on ).solid );
					finishSewn( to, sewn, lain, piece.finish ?? [], piece.rows ?? [], own );
					canvases.set( name, ( part, side ) => {

						const cut = part ?? Object.keys( sewn.pieces )[ 0 ], of = sewn.pieces[ cut ].of ?? sewn.of, off = of.thick / 2 + OVER * of.fine;
						return ( x, y ) => { const { p, out } = lain.at( cut, ...lain.shares( cut, side * x, y ) ), o = out.map( ( v ) => side * v ) as Vec; return { p: [ 0, 1, 2 ].map( ( a ) => p[ a ] + off * o[ a ] ) as Vec, out: o }; };

					} );
					return ( [ of, s, t ] ) => lain.at( of as string, s as number, t as number );

				}
				case 'winding': {

					const thick = piece.of.thick, felt = feel( piece.on, thick ), { at } = woundOn( felt, { ...piece.round, from: spot( piece.round.from ), to: spot( piece.round.to ) }, thick );
					if ( isRope( piece.of ) ) { layRope( to, piece.of, layLine( at, { solids: [ felt.solid ], thick, taut: 0.35, stiff: 0.2, rounds: 260 } ), own ); return; }
					// (a strap that is wound lies on its last turn by one edge, so it leans)
					const pass = piece.round.passes[ 0 ], line = layLine( at, { solids: [ felt.solid ], thick: 1.1 * thick, taut: 0.1, stiff: 0.2, rounds: 60 } ), looks = outOf( felt.solid, line );
					growBand( to, piece.of, line, looks, own, { lean: Math.abs( pass.step ) < piece.of.wide ? Math.sign( pass.step || 1 ) * Math.atan2( thick, Math.abs( pass.step ) || piece.of.wide ) : 0 } );
					return;

				}
				case 'laying': {

					let line = piece.line.map( spot );
					if ( piece.smooth !== false && line.length > 2 ) line = limp( piece.closed ? [ ...line, line[ 0 ] ] : line );
					const { lies } = piece, thick = piece.of.thick, felt = piece.on && feel( piece.on, thick );
					if ( lies || felt ) line = layLine( line, { solids: felt ? [ felt.solid ] : [], thick, taut: 0.2, ...lies } );
					if ( isRope( piece.of ) ) layRope( to, piece.of, line, own );
					else {

						const flat = evenly( line, 0.004 ), out = felt ? outOf( felt.solid, flat, 3 ) : piece.out ?? [ 0, 1, 0 ], looks = ( Array.isArray( out[ 0 ] ) ? out : [ out, out ] ) as readonly Vec[], way = wayOf( flat ), off = thick / 2 + OVER * piece.of.fine;
						growBand( to, piece.of, flat, out, own, { closed: piece.closed } );
						canvases.set( name, ( _, face ) => ( x, y ) => {

							const s = Math.max( 0, Math.min( way.long, y + way.long / 2 ) ), { p, side, up } = way.at( s ), t = unit( cross( side, up ) ), f = s / way.long * ( looks.length - 1 ), i = Math.min( looks.length - 2, Math.floor( f ) ), o = squareTo( [ 0, 1, 2 ].map( ( a ) => mix( looks[ i ][ a ], looks[ i + 1 ][ a ], f - i ) ) as Vec, t ), right = cross( t, o );
							return { p: [ 0, 1, 2 ].map( ( a ) => p[ a ] + face * ( right[ a ] * x + o[ a ] * off ) ) as Vec, out: o.map( ( v ) => face * v ) as Vec };

						} );

					}
					// (a place of it: at which share of its length)
					return ( [ f ] ) => { const u = ( f as number ) * ( line.length - 1 ), i = Math.min( line.length - 2, Math.floor( u ) ); return { p: [ 0, 1, 2 ].map( ( a ) => mix( line[ i ][ a ], line[ i + 1 ][ a ], u - i ) ) as Vec, out: [ 0, 1, 0 ] }; };

				}
				case 'setting': {

					const small = new GrownMesh(), spots = piece.line.map( found ), line = evenly( limp( spots.map( ( s ) => s.p ) ), piece.every ), last = line.length - 1;
					growCarved( small, piece.of, own );
					line.forEach( ( p, i ) => {

						const f = i / last * ( spots.length - 1 ), j = Math.min( spots.length - 2, Math.floor( f ) ), a = line[ Math.max( 0, i - 1 ) ], b = line[ Math.min( last, i + 1 ) ], [ x, y, z ] = standing( { p, out: [ 0, 1, 2 ].map( ( e ) => mix( spots[ j ].out[ e ], spots[ j + 1 ].out[ e ], f - j ) ) as Vec, up: [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] } ), s = piece.flips && i % 2 ? - 1 : 1;
						to.take( small, ( v ) => [ 0, 1, 2 ].map( ( e ) => p[ e ] + s * x[ e ] * v[ 0 ] + s * y[ e ] * v[ 1 ] + z[ e ] * v[ 2 ] ) as Vec, ( v ) => [ 0, 1, 2 ].map( ( e ) => s * x[ e ] * v[ 0 ] + s * y[ e ] * v[ 1 ] + z[ e ] * v[ 2 ] ) as Vec );

					} );
					return;

				}
				case 'tufting': growTuft( to, piece.of, limp( piece.line.map( spot ) ), own, piece.up ); return;
				case 'unfolding': { const field = growUmbrella( to, piece.of, pose.open ?? piece.open, own ); canvases.set( name, ( part, side ) => ( x, y ) => { const { p, out } = field( Number( part ?? 0 ), side * x, y ), off = OVER * piece.of.cover.fine; return { p: [ 0, 1, 2 ].map( ( a ) => p[ a ] + side * off * out[ a ] ) as Vec, out: out.map( ( v ) => side * v ) as Vec }; } ); return; }
				case 'tracing': {

					if ( piece.on ) {

						const canvas = canvases.get( piece.on );
						if ( ! canvas ) throw new Error( `nothing can be drawn on '${ piece.on }' by its own places` );
						for ( const part of typeof piece.part === 'object' ? piece.part : [ piece.part ] ) growTraced( to, piece.of, piece.strokes, canvas( part, piece.behind ? - 1 : 1 ), own );

					} else if ( piece.onto ) {

						// (thrown from its plane, as it stands there, and brought back into that to be put where the piece is)
						const fine = Math.max( ...piece.onto.map( ( o ) => { const { of } = item.pieces[ o ] as { of: { fine?: number } }; return typeof of.fine === 'number' ? of.fine : 0.0012; } ) ), cell = Math.max( 0.0007, 0.8 * fine ), felt = feel( piece.onto, 1, cell ), FAR = 0.2, base = found( at ), three = 'on' in at ? standing( base ) : null, turned = ( v: Vec ): Vec => { const q = turnedBy( v, turn ); return three ? [ 0, 1, 2 ].map( ( a ) => three[ 0 ][ a ] * q[ 0 ] + three[ 1 ][ a ] * q[ 1 ] + three[ 2 ][ a ] * q[ 2 ] ) as Vec : q; }, axes = [ turned( [ 1, 0, 0 ] ), turned( [ 0, 1, 0 ] ), turned( [ 0, 0, 1 ] ) ], back = axes[ 2 ].map( ( v ) => - v ) as Vec, home = ( v: Readonly<Vec> ) => axes.map( ( e ) => dot( e, v ) ) as Vec, out: Vec = [ 0, 0, 0 ];
						growTraced( to, piece.of, piece.strokes, ( x, y ) => {

							const from = [ 0, 1, 2 ].map( ( a ) => base.p[ a ] + axes[ 0 ][ a ] * x + axes[ 1 ][ a ] * y ) as Vec, s = felt.met( from, back, FAR );
							if ( s === null ) return null;
							const q = [ 0, 1, 2 ].map( ( a ) => from[ a ] + back[ a ] * s ) as Vec, off = felt.solid( q[ 0 ], q[ 1 ], q[ 2 ], out );
							// (it stops a hair before it touches)
							const lies = [ 0, 1, 2 ].map( ( a ) => q[ a ] - out[ a ] * ( ( Math.abs( off ) < cell ? off : 0 ) - OVER * fine ) - base.p[ a ] ) as Vec;
							return { p: home( lies ), out: home( out ) };

						}, own );

					} else growTraced( to, piece.of, piece.strokes, ( x, y ) => ( { p: [ x, y, 0 ], out: [ 0, 0, 1 ] } ), own );
					return;

				}
				case 'stringing': {

					const bent = bows.get( piece.on ), felt = feel( [ piece.on ], piece.of.thick );
					if ( ! bent?.string.length ) throw new Error( `'${ piece.on }' is no bow that is strung` );
					const ends = [ bent.string[ 0 ], bent.string[ bent.string.length - 1 ] ], r = piece.of.thick / 2, loops = ends.map( ( nock, e ) => {

						// an eye that has slipped over the tip and sits in the nocks: out along one side, over the back, and home along the other
						const q = nearest( bent, nock, e ? 1 : - 1 ), [ w, t ] = bent.size( q.x ), next = bent.string[ e ? bent.string.length - 2 : 1 ], home = unit( [ next[ 0 ] - nock[ 0 ], next[ 1 ] - nock[ 1 ], next[ 2 ] - nock[ 2 ] ] );
						const place = ( s: number, up: number, z: number ): Vec => [ 0, 1, 2 ].map( ( a ) => q.p[ a ] + home[ a ] * s + q.up[ a ] * up + ( a === 2 ? z : 0 ) ) as Vec, side = w / 2 + 0.6 * r;
						return [ place( piece.loop, - t / 2, r ), place( 0.4 * piece.loop, - t / 2, 0.6 * side ), place( 0, - 0.2 * t, side ), place( - 0.12 * piece.loop, t / 2 + r, 0.4 * side ), place( - 0.12 * piece.loop, t / 2 + r, - 0.4 * side ), place( 0, - 0.2 * t, - side ), place( 0.4 * piece.loop, - t / 2, - 0.6 * side ), place( piece.loop, - t / 2, - r ) ];

					} ), middle = bent.string.slice( 1, - 1 );
					const eye = ( points: Vec[] ) => layLine( limp( points ), { solids: [ felt.solid ], thick: piece.of.thick, taut: 0.12, stiff: 0.3, rounds: 120 } );
					layRope( to, piece.of, [ ...eye( loops[ 0 ] ), ...evenly( [ loops[ 0 ][ 7 ], ...middle, loops[ 1 ][ 0 ] ], 0.01 ).slice( 1, - 1 ), ...eye( loops[ 1 ] ) ], own );
					// (a place of it: so far from its middle, metres, on the line between its two eyes)
					const from = [ loops[ 0 ][ 7 ], loops[ 1 ][ 0 ] ];
					return ( [ s ] ) => { const m = middle[ 0 ] ?? from[ 0 ].map( ( v, a ) => ( v + from[ 1 ][ a ] ) / 2 ) as Vec, e = from[ ( s as number ) < 0 ? 0 : 1 ], t = unit( [ e[ 0 ] - m[ 0 ], e[ 1 ] - m[ 1 ], e[ 2 ] - m[ 2 ] ] ), l = Math.abs( s as number ); return { p: [ m[ 0 ] + t[ 0 ] * l, m[ 1 ] + t[ 1 ] * l, m[ 2 ] + t[ 2 ] * l ], out: [ 0, 1, 0 ] }; };

				}

			}

		}

	}
	// ---- wear, over all of it
	let foot = Infinity;
	for ( const mesh of grown.values() ) for ( const s of mesh.surfaces.values() ) for ( let i = 1; i < s.position.length; i += 3 ) foot = Math.min( foot, s.position.get( i ) );
	const grips = Object.fromEntries( Object.entries( item.grips ).map( ( [ name, g ] ): [ string, Held ] => { const from = spot( g.from ), to = spot( g.to ); return [ name, { ...g, from, to, thick: thickAt( [ ...grown.values() ], loose, from, to ) } ]; } ) );
	const uses: Use[] = [ ...Object.values( grips ).filter( ( g ) => g.worn ).map( ( g ): Use => ( { as: 'held', from: g.from, to: g.to, reach: 0.62 * g.thick[ 1 ] + 0.006, much: g.worn! } ) ), ...item.uses ?? [] ];
	for ( const mesh of grown.values() ) use( mesh, uses, foot, stuffs.coloured, seed );
	// ---- what it weighs, how it moves, how it lies
	const stands = stood( item.bones ?? {}, posture ), pieces = [ ...grown ].map( ( [ name, mesh ] ) => {

		const piece = item.pieces[ name ], weight = weighed( mesh, ( surface ) => stuffs.heavy( piece.weighs ?? surface ), piece.by === 'stretching' ? { [ piece.of.of.surface ]: piece.of.real } : piece.by === 'unfolding' ? { [ piece.of.cover.surface ]: piece.of.real } : piece.by === 'tracing' ? { [ piece.of.surface ]: piece.of.high } : piece.wall ? Object.fromEntries( [ ...mesh.surfaces.keys() ].map( ( s ) => [ s, piece.wall! ] ) ) : {} ), { middle } = weight, move = piece.moves ? item.moves?.[ piece.moves ] : undefined, gone = piece.moves ? pose[ piece.moves ] ?? 0 : 0, { old = 0.12 } = piece;
		if ( piece.bone ) {

			const on = stands.get( piece.bone );
			if ( ! on ) throw new Error( `'${ name }' goes with '${ piece.bone }', which is no bone of it` );
			const { at, x, y } = on, z = cross( x, y );
			return { name, mesh, at, x, y, old, weight: { ...weight, middle: [ 0, 1, 2 ].map( ( a ) => at[ a ] + x[ a ] * middle[ 0 ] + y[ a ] * middle[ 1 ] + z[ a ] * middle[ 2 ] ) as Vec } };

		}
		if ( piece.moves && ! move ) throw new Error( `'${ name }' takes part in a move '${ piece.moves }' that is not told` );
		if ( ! move || ! gone ) return { name, mesh, at: [ 0, 0, 0 ] as Vec, x: [ 1, 0, 0 ] as Vec, y: [ 0, 1, 0 ] as Vec, weight, old };
		const t = unit( move.way ), a = move.by * gone;
		if ( move.slides ) return { name, mesh, at: [ t[ 0 ] * a, t[ 1 ] * a, t[ 2 ] * a ] as Vec, x: [ 1, 0, 0 ] as Vec, y: [ 0, 1, 0 ] as Vec, old, weight: { ...weight, middle: middle.map( ( v, c ) => v + t[ c ] * a ) as Vec } };
		const about = ( v: Readonly<Vec> ): Vec => { const c = Math.cos( a ), s = Math.sin( a ), k = ( t[ 0 ] * v[ 0 ] + t[ 1 ] * v[ 1 ] + t[ 2 ] * v[ 2 ] ) * ( 1 - c ), w = cross( t, v ); return [ v[ 0 ] * c + w[ 0 ] * s + t[ 0 ] * k, v[ 1 ] * c + w[ 1 ] * s + t[ 1 ] * k, v[ 2 ] * c + w[ 2 ] * s + t[ 2 ] * k ]; }, foot = about( move.about ), at = move.about.map( ( v, c ) => v - foot[ c ] ) as Vec, m = about( middle );
		return { name, mesh, at, x: about( [ 1, 0, 0 ] ), y: about( [ 0, 1, 0 ] ), old, weight: { ...weight, middle: [ m[ 0 ] + at[ 0 ], m[ 1 ] + at[ 1 ], m[ 2 ] + at[ 2 ] ] as Vec } };

	} ), weight = together( pieces.map( ( p ) => p.weight ) ), points: number[] = [];
	for ( const { mesh, at, x, y } of pieces ) for ( const s of mesh.surfaces.values() ) {

		const z = cross( x, y ), step = 3 * Math.max( 1, Math.floor( s.count / 20000 ) );
		for ( let i = 0; i < s.position.length; i += step ) { const p = [ s.position.get( i ), s.position.get( i + 1 ), s.position.get( i + 2 ) ]; for ( let a = 0; a < 3; a ++ ) points.push( at[ a ] + p[ 0 ] * x[ a ] + p[ 1 ] * y[ a ] + p[ 2 ] * z[ a ] ); }

	}
	// (a grip goes where its piece has gone)
	const moved = Object.fromEntries( Object.entries( grips ).map( ( [ name, g ] ): [ string, Held ] => {

		const piece = pieces.find( ( p ) => p.name === g.part );
		if ( ! piece && g.part ) throw new Error( `the grip '${ name }' is on '${ g.part }', which is no piece of it` );
		if ( ! piece ) return [ name, g ];
		const { at, x, y } = piece, z = cross( x, y ), way = ( v: Readonly<Vec> ): Vec => [ 0, 1, 2 ].map( ( a ) => v[ 0 ] * x[ a ] + v[ 1 ] * y[ a ] + v[ 2 ] * z[ a ] ) as Vec, put = ( v: Readonly<Vec> ): Vec => way( v ).map( ( c, a ) => c + at[ a ] ) as Vec;
		return [ name, { ...g, from: put( g.from ), to: put( g.to ), palm: way( g.palm ) } ];

	} ) );
	return { pieces, weight, grips: moved, rests: restsOn( points, weight.middle, item.down ?? [ 0, - 1, 0 ] ), draw: [ ...bows.values() ][ 0 ]?.draw };

}

/** The place of a stave that is nearest to where its string is hooked on. */
function nearest( bent: Bent, nock: Readonly<Vec>, side: 1 | - 1 ): { x: number; p: Vec; up: Vec } {

	let best = Infinity, x = 0;
	for ( let i = 0; i <= 4000; i ++ ) { const p = bent.at( side * i * 0.0005 ).p, d = Math.hypot( p[ 0 ] - nock[ 0 ], p[ 1 ] - nock[ 1 ] ); if ( d < best ) { best = d; x = side * i * 0.0005; } }
	const q = bent.at( x );
	return { x, p: q.p, up: q.up };

}

/** How thick what is held is along a grip: felt from the line in the middle of the hand outward, both ways, so that nothing beside it counts. 0 where that line runs outside of it. */
function thickAt( meshes: readonly GrownMesh[], loose: ReadonlySet<string>, from: Readonly<Vec>, to: Readonly<Vec> ): readonly [ number, number ] {

	const FAR = 0.13;
	// (nothing of it is anywhere near)
	if ( ! meshes.some( ( mesh ) => [ ...mesh.surfaces ].some( ( [ surface, { position, count } ] ) => { if ( loose.has( surface ) ) return false; for ( let i = 0; i < 3 * count; i += 3 ) if ( [ 0, 1, 2 ].every( ( a ) => { const v = position.get( i + a ); return v >= Math.min( from[ a ], to[ a ] ) - FAR && v <= Math.max( from[ a ], to[ a ] ) + FAR; } ) ) return true; return false; } ) ) ) return [ 0, 0 ];
	const felt = feltOf( meshes, 0.0008, loose, { low: [ 0, 1, 2 ].map( ( a ) => Math.min( from[ a ], to[ a ] ) - FAR ) as Vec, high: [ 0, 1, 2 ].map( ( a ) => Math.max( from[ a ], to[ a ] ) + FAR ) as Vec } );
	const t = unit( [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ] ), a = unit( cross( t, Math.abs( t[ 1 ] ) < 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ] ) ), b = cross( t, a ), way: Vec = [ 0, 0, 0 ];
	let low = Infinity, high = 0;
	for ( let i = 1; i < 6; i ++ ) for ( let k = 0; k < 12; k ++ ) {

		const w = k / 12 * Math.PI, m = [ 0, 1, 2 ].map( ( e ) => mix( from[ e ], to[ e ], i / 6 ) ), out = ( s: 1 | - 1 ): number => {

			const o = [ 0, 1, 2 ].map( ( e ) => s * ( a[ e ] * Math.cos( w ) + b[ e ] * Math.sin( w ) ) );
			// (there it has come out of something, and does not go into the next within a finger's breadth: a rivet, a wire in a wooden grip or a wall round water is no end of it)
			let edge = 0, within = false;
			for ( let r = 0; r < FAR; r += 0.0005 ) {

				if ( felt.solid( m[ 0 ] + o[ 0 ] * r, m[ 1 ] + o[ 1 ] * r, m[ 2 ] + o[ 2 ] * r, way ) <= 0 ) { within = true; edge = r; } else if ( within && r - edge > 0.008 ) break;

			}
			return edge;

		}, d = out( 1 ) + out( - 1 );
		low = Math.min( low, d );
		high = Math.max( high, d );

	}
	return [ low, high ];

}
