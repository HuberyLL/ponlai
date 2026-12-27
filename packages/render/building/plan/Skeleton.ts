// What a building is before it is made of anything: where its posts stand and how high, what lies on them,
// which way its roofs fall, where a wall goes and where it opens.
//
// No material stands here, only places and sizes. Which structure takes which of them, and of what, is said
// beside it, in a list of its own: the same skeleton comes out as brick and grey tile or as rubble and
// slate. It is small enough to be drawn as a clay model in a second, which is where its proportions are
// judged.
//
// A frame carries and its walls only fill it. It stands on a ring of straight lines, a rectangle or a ring
// of any number of like sides, with posts along each. All it is told are metres; the rules by which an age
// or a craft finds them stand with the island ( packages/island/building ).
//
// A frame is closed by a roof, by a skirt of a roof or by a floor, and on what closes it the next one may
// stand: so many frames one on the other are a house of storeys ( stacked ), with a gallery round it where a
// floor reaches out, or a jetty where the next frame does. Frames that stand in one another, the inner one
// higher, are a hall with two eaves ( together ).
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';
import type { Weathering } from './Buttress.ts';
import type { Banding, Corbelled, Opened } from './Carried.ts';
import type { Ceiling } from './Ceilings.ts';
import { type Hole } from './Courses.ts';
import { type Front } from './Front.ts';
import { type Ascent, terraced, widened } from './Terraces.ts';
import { type Closing, type Corner, type Rise, type Side, type Sweep, heightOf, meeting, onSide, outOf, reachAt, roofOver } from './Roof.ts';
import type { Comb } from './Combs.ts';
import type { Hung } from './Hung.ts';
import type { Recess } from './Masses.ts';
import type { Panel } from './Panels.ts';
import type { Lattice } from './Nets.ts';
import type { Curved } from './Surfaces.ts';
import type { Vault } from './Vaults.ts';
import type { Vessel } from './Vessels.ts';
import type { Winding } from './Winding.ts';

/** What stands between two posts: a wall, leaves of a door, a window over a low wall, a door of boards, a seat with a rail, a lattice with a round way through it, nothing. */
export type Fill = 'wall' | 'leaves' | 'window' | 'boards' | 'seat' | 'moon' | 'open';

/** What anything in a skeleton may be called besides, so that a list of materials can tell two of one sort apart: the wall to the street and the one to the yard, a shop's front and the windows over it. It says where something is, never what it is made of. */
export interface Named { of?: string }
/** `hangs`: nothing is under its foot; `free`: nothing lies on its head, it goes on past what it holds. `wide`: a post that is not as broad as it is deep, half its size along `way` and across it; `radius` is then its larger half. */
export interface Post extends Named { foot: Vec; head: Vec; radius: number; corner: boolean; hangs?: boolean; free?: boolean; wide?: readonly [ number, number ]; way?: Vec }
/** Something long that lies or leans: a tie between two posts, a beam across the house, a post that stands on a beam, a purlin, the rafter of a hip. */
export interface Bar extends Named { as: 'tie' | 'beam' | 'strut' | 'purlin' | 'hip'; from: Vec; to: Vec; high: number; wide: number; round?: boolean; /** it is grown or cut in a curve: so far its middle lies off the straight line, upward, or away from `off` */ bow?: number; off?: Vec }
/** A set of brackets on a post's head, on a corner's or on the tie between two: where its foot stands, the ways it reaches out, how high it is, how far it reaches in how many steps, and how thick the purlin on it is. `against`: a wall or a board is behind it, and nothing reaches out there. */
export interface Brackets { on: 'post' | 'corner' | 'tie'; at: Vec; out: Vec[]; high: number; reach: number; steps: number; purlin: number; against?: boolean }
/** The opening between two posts: from the one axis to the other at the floor, how high it is under the tie, the way out. */
export interface Bay extends Named { fill: Exclude<Fill, 'wall'>; from: Vec; to: Vec; high: number; out: Vec; post: number; sill: number }
/** A wall in one piece, with what it leaves open besides the bays ( `pediment`: over a short side of a roof with both hips and gables; `frieze`: the thin one between two sets of brackets; `parapet`: a gable that goes up past the roof and shuts it in; `free`: one that stands by itself, its head open to the rain ), along the line of its middle, from its foot to its head: how high that is so far along. */
export interface Wall extends Named { as: 'wall' | 'gable' | 'pediment' | 'frieze' | 'parapet' | 'free'; from: Vec; to: Vec; thick: number; head: ReadonlyArray<readonly [ number, number ]>; out: Vec; holes?: readonly Hole[]; /** it runs in a curve ( Courses.ts ) */ about?: { at: readonly [ number, number ]; turn: number }; /** where along it posts stand that carry, if it is a frame */ posts?: readonly number[]; /** niches in it ( Masses.ts ): `side` 0 is its front, 1 its back, `at` metres along it */ recesses?: readonly Recess[] }
/** A floor over a storey, a landing of a stair or a flat roof: its outline, what is left out of it for a stair or a court, how high its upper side lies, how thick all of it is, and the way the joists or the ribs under it run. */
export interface Floor extends Named { as: 'floor' | 'landing' | 'roof'; corners: Corner[]; holes: Corner[][]; top: number; thick: number; way: Vec; /** the ring of the walls it lies on, where it goes out over them */ over?: Corner[] }
/** A straight run of steps: from the middle of the lowest one's foot to the middle of the edge it comes up to, how wide it is, how many times one steps up. `open`: there is air under it. Several with landings between them are a stair. `ramp`: it has no steps. `turn`: a ramp that is one of a ring: the next goes on so much further to the right, and the ends of both are cut to meet. */
export interface Flight extends Named { from: Vec; to: Vec; wide: number; count: number; open: boolean; ramp?: boolean; turn?: number; /** a ramp that is the head of a wall beside a stair: it climbs so high over that line */ over?: number }
/** What keeps one from falling, along a line and so high over it: something one sees through, a wall breast-high, or one with gaps to shoot from. */
export interface Rail extends Named { as: 'rail' | 'parapet' | 'battlement'; line: Vec[]; high: number }
/** The raised ground a house stands on, and the steps up to it: where they begin at its edge, how wide they are, how many. */
export interface Ground extends Named { corners: Corner[]; foot: number; high: number; /** its faces swell and draw in */ moulded?: boolean; /** how far its sides stand in at its head, all alike or one by one: a mass ( Masses.ts ) */ in?: number | readonly number[]; /** what is sunk into its sides */ recesses?: readonly Recess[]; /** the sides that are seen, where the others lie in the earth */ seen?: readonly number[]; /** nothing is laid on its top */ bare?: boolean }
export interface Steps { at: Vec; out: Vec; wide: number; high: number; count: number; tread: number }
/** What stands on the point of a roof, or on the middle of its ridge, where that is more than its list gives every point: a knob, the spire of a tower. */
export interface Crest { as: 'knob' | 'spire'; high: number }
export interface Roof extends Named { sides: Side[]; closing: Closing[ 'as' ]; crest?: Crest; /** how far in each purlin lies, the outermost first */ purlins: number[]; /** how thick a rafter is, and all that lies on the purlins, metres */ rafter: number; thick: number }
export interface Skeleton { grounds: Ground[]; steps: Steps[]; posts: Post[]; bars: Bar[]; brackets: Brackets[]; bays: Bay[]; walls: Wall[]; roofs: Roof[]; floors: Floor[]; flights: Flight[]; rails: Rail[]; vaults: Vault[]; fronts: Front[]; openings: Opened[]; windings: Winding[]; slopes: Weathering[]; corbels: Corbelled[]; bands: Banding[]; ceilings: Ceiling[]; combs: Comb[]; panels: Panel[]; cloths: Hung[]; vessels: Vessel[]; surfaces: Curved[]; /** nets of bars by themselves, on no surface ( Nets.ts ) */ nets: Array<Named & Lattice> }
/** A skeleton of some of these: whoever plans a house in another way than a frame's begins here. */
export const bones = ( some: Partial<Skeleton> = {} ): Skeleton => ( { grounds: [], steps: [], posts: [], bars: [], brackets: [], bays: [], walls: [], roofs: [], floors: [], flights: [], rails: [], vaults: [], fronts: [], openings: [], windings: [], slopes: [], corbels: [], bands: [], ceilings: [], combs: [], panels: [], cloths: [], vessels: [], surfaces: [], nets: [], ...some } );

/** A frame that is closed by a floor: how far it reaches out over the posts, how thick it is, how high the rail round it. */
export interface Decked { as: 'floor'; out: number; thick: number; rail?: number }
/** Posts in a line inside a frame, with whatever stands between them: a wall, a screen, the doors of a gate that lie behind its porch. */
export interface Inside { from: Corner; to: Corner; bays: readonly number[]; fills: readonly Fill[]; /** how high it is over the floor, if not as the others */ high?: number }

export interface FramePlan {
	/** the posts' axes at the corners, the front line first and then to the right, and how far apart the posts of each line stand from one another */
	corners: readonly Corner[];
	bays: readonly ( readonly number[] )[];
	/** `lift`: how much higher a corner's post is; `lean`: how far the posts' feet stand out, a share of their height; `hang`: those of the front line end so far under their heads, with nothing below */
	posts: { high: number; radius: number; lift?: number; lean?: number; inner?: boolean; hang?: number };
	/** the tie that joins the posts' heads */
	tie: { high: number; wide: number };
	/** openings and walls go only so high over the floor: a second tie lies there, and between the two the frame is closed */
	band?: number;
	inside?: readonly Inside[];
	/** no beams across it: in every line of posts from the front to the back one stands under each purlin and goes up to it, and thin ties run through them all */
	through?: boolean;
	/** what stands on the posts' heads under the outermost purlin: how high its upper side lies over them, how far out it is carried, how thick that purlin is, how many sets stand between two posts of each line */
	brackets?: { high: number; reach: number; steps: number; purlin: number; between: readonly ( readonly number[] )[] };
	seat: number;
	/** from the outermost purlin inward: how far to the next, and how much higher that is */
	steps: ReadonlyArray<readonly [ number, number ]>;
	purlin: number;
	beam: { high: number; wide: number };
	/** how far the eave hangs out over the posts' axes; how much of what is beyond the purlin lies flatter, and how steep that is; whether one row of rafters carries all of it */
	eave: { out: number; flatter?: { share: number; slope: number }; single?: boolean };
	closing: Closing | Decked;
	crest?: Crest;
	sweep?: Sweep;
	/** how thick a rafter is, and what lies on it: boards, clay, the tiles' bed */
	rafter: number;
	cover: number;
	/** how high it stands, how far it goes out from the axes, and before which bays of the front there are steps; `bare`: another frame's ground is under it already; `rail`: how high the one round its edge is */
	floor: { high: number; out: number; bare?: boolean; moulded?: boolean; rail?: number; steps?: { count: number; tread: number; bays: readonly number[]; also?: boolean } };
	/** what fills each bay of each line */
	fills: readonly ( readonly Fill[] )[];
	/** how thick the walls are, how far the outer face lies out of the posts' axes; how high the low wall under a window is; how far a gable's wall goes out in front and behind, under the eaves; whether a corner's post is left to be seen where the other line has no wall */
	wall: { thick: number; out: number; sill?: number; gable?: readonly [ number, number ]; clear?: boolean; past?: Past };
}

export const rectangle = ( wide: number, deep: number ): Corner[] => [ [ - wide / 2, deep / 2 ], [ wide / 2, deep / 2 ], [ wide / 2, - deep / 2 ], [ - wide / 2, - deep / 2 ] ];
/** A ring of `n` like sides, each `side` long, one of them in front. */
export function ring( n: number, side: number ): Corner[] {

	const R = side / 2 / Math.sin( Math.PI / n );
	return Array.from( { length: n }, ( _, i ): Corner => { const a = Math.PI / 2 + Math.PI / n - 2 * Math.PI * i / n; return [ R * Math.cos( a ), R * Math.sin( a ) ]; } );

}
const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** A rectangle's corners and its bays: those of the front, and those of the right side from the front to the back. */
export const inBays = ( front: readonly number[], side: readonly number[] ): Pick<FramePlan, 'corners' | 'bays'> => ( { corners: rectangle( sum( front ), sum( side ) ), bays: [ front, side, [ ...front ].reverse(), [ ...side ].reverse() ] } );

/** How the purlins rise, as a roof's side wants it: from the tip of the eave to the ridge, measured from the posts' axes. */
export function riseOf( { steps, eave: { out, flatter }, brackets }: Pick<FramePlan, 'steps' | 'eave' | 'brackets'> ): Rise {

	const reach = brackets?.reach ?? 0, first = steps[ 0 ][ 1 ] / steps[ 0 ][ 0 ], over = out - reach, rise: Array<readonly [ number, number ]> = [];
	if ( flatter ) rise.push( [ - out, - over * ( ( 1 - flatter.share ) * first + flatter.share * flatter.slope ) ], [ - reach - over * ( 1 - flatter.share ), - over * ( 1 - flatter.share ) * first ] );
	else rise.push( [ - out, - over * first ] );
	let d = - reach, h = 0;
	rise.push( [ d, h ] );
	for ( const [ far, up ] of steps ) rise.push( [ d += far, h += up ] );
	return rise;

}

/** The head of a gable that goes up past the roof, from the front to the back: `line`: over the roof everywhere by the same; `steps`: level, in so many steps up to the middle; `bow`: a round one in the middle, `wide` of the whole, that swings down to low shoulders. */
export type Past = { as: 'line'; high: number } | { as: 'steps'; high: number; steps: number } | { as: 'bow'; high: number; wide: number };
export function headPast( past: Past, whole: number, roof: ( p: number ) => number ): Array<readonly [ number, number ]> {

	const { high } = past, m = 2 * Math.ceil( whole / 0.2 );
	if ( past.as === 'steps' ) {

		// (each step covers the highest place of the roof under it)
		const n = 2 * past.steps - 1, each = whole / n;
		return Array.from( { length: n }, ( _, k ) => { const [ a, b ] = [ k * each, ( k + 1 ) * each ], h = Math.max( roof( a ), roof( b ), roof( ( a + b ) / 2 ) ) + high; return [ [ a, h ], [ b, h ] ] as const; } ).flat();

	}
	return Array.from( { length: m + 1 }, ( _, q ) => {

		const p = whole * q / m, x = Math.abs( p - whole / 2 ), over = roof( p ) + high;
		if ( past.as === 'line' ) return [ p, over ] as const;
		// (a half round on the middle, and a hollow curve from its foot to the shoulders)
		const R = past.wide * whole / 2, foot = roof( whole / 2 ) + high, up = x < R ? foot + 0.62 * Math.sqrt( R * R - x * x ) : 0, away = Math.min( 1, Math.max( 0, x - 0.86 * R ) / ( whole / 2 - 0.86 * R ) ), shoulder = roof( 0 ) + 1.4 * high;
		return [ p, Math.max( up, shoulder + ( foot + 0.3 * R - shoulder ) * ( 1 - away ) ** 2.6, over ) ] as const;

	} );

}

/** Stairs before bays side by side are one, as wide as all of them. */
const joinedUp = ( all: readonly Ascent[] ): Ascent[] => [ ...all ].sort( ( a, b ) => a.side - b.side || a.at - b.at ).reduce<Ascent[]>( ( out, one ) => {

	const last = out[ out.length - 1 ], start = one.at - one.wide / 2;
	if ( ! last || last.side !== one.side || start - last.at - last.wide / 2 > 0.7 ) return [ ...out, one ];
	const from = last.at - last.wide / 2, wide = one.at + one.wide / 2 - from;
	return [ ...out.slice( 0, - 1 ), { ...last, at: from + wide / 2, wide } ];

}, [] );
/** The skeleton of a frame. `from`: the height of the ground it stands on. */
export function framed( plan: FramePlan, from = 0 ): Skeleton {

	const { corners, bays, posts: { high, radius, lift = 0, lean = 0, inner = false, hang = 0 }, tie, brackets, seat, purlin, beam, band, sweep = { out: 0, up: 0, reach: 0 }, rafter, floor, fills, wall } = plan, cover = rafter + plan.cover;
	// (between two walls that go up past it a roof ends at their inner faces)
	const closing: FramePlan[ 'closing' ] = wall.past && plan.closing.as === 'gables' ? { as: 'gables', over: wall.out - wall.thick } : plan.closing;
	const out = bones(), n = corners.length, ground = from + floor.high, level = ground + high, deck = closing.as === 'floor' ? closing : null, rise: Rise = deck ? [ [ 0, 0 ], [ 1, 0 ] ] : riseOf( plan ), height = heightOf( rise ), eave = level + ( brackets?.high ?? seat );
	const shortest = Math.min( ...bays.map( sum ) ), over = shortest / 2, liftAt = ( far: number ) => lift * Math.max( 0, 1 - far / over ) ** 2;
	const sides = closing.as === 'floor' ? [] : roofOver( corners, eave, rise, closing, sweep, { corner: lift, over } ).map( ( side ): Side => ( { ...side, single: plan.eave.single } ) ), gabled = closing.as === 'gables' || closing.as === 'half' || closing.as === 'lean' || closing.as === 'floor' && wall.gable !== undefined, all = sum( bays[ 1 ] );
	/** how high over the eave's purlin the roof lies on a side line, so far from the front; how high it is over a place on the back line */
	const roofAt = ( a: number ) => closing.as === 'lean' ? height( a ) : height( Math.min( a, all - a, closing.as === 'half' ? closing.upto : Infinity ) ), raised = closing.as === 'lean' ? height( all ) : 0;
	const depths = rise.filter( ( [ d ] ) => d >= - ( brackets?.reach ?? 0 ) - 1e-6 ).map( ( [ d ] ) => d );
	if ( closing.as !== 'floor' ) out.roofs.push( { sides, closing: closing.as, purlins: depths, rafter, thick: cover, crest: plan.crest } );

	// ---- the ground, a little wider than the posts, and the steps to it
	const wider = ( by: number ): Corner[] => widened( corners, by );
	if ( floor.high > 0 && ! floor.bare ) {

		const { steps: up } = floor, stairs = ! up ? [] : [ 0, ...up.also ? [ n / 2 ] : [] ].flatMap( ( side ) => up.bays.map( ( k ): Ascent => ( { side, at: sum( bays[ side ].slice( 0, k ) ) + bays[ side ][ k ] / 2, wide: 0.92 * bays[ side ][ k ], rise: floor.high / up.count, tread: up.tread } ) ) );
		const { grounds, steps, rails } = terraced( corners, [ floor ], { from, moulded: floor.moulded, rail: floor.rail, stairs: joinedUp( stairs ) } );
		out.grounds.push( ...grounds );
		out.steps.push( ...steps );
		out.rails.push( ...rails );

	}

	corners.forEach( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % n ], long = Math.hypot( u - x, v - z ), way: Vec = [ ( u - x ) / long, 0, ( v - z ) / long ], away = cross( way, UP ), last = corners[ ( i + n - 1 ) % n ], before = Math.hypot( x - last[ 0 ], z - last[ 1 ] ), back = cross( [ ( x - last[ 0 ] ) / before, 0, ( z - last[ 1 ] ) / before ], UP );
		const at = ( a: number, h: number, o = 0 ): Vec => along( along( [ x, h, z ], way, a ), away, o ), places = [ 0 ];
		for ( const b of bays[ i ] ) places.push( places[ places.length - 1 ] + b );
		const rear = i === n / 2 ? raised : 0, headOf = ( k: number ) => level + rear + liftAt( Math.min( places[ k ], long - places[ k ] ) );
		places.slice( 0, - 1 ).forEach( ( a, k ) => {

			// ---- the posts of this line but its last, which begins the next
			const leans = lean * high, head = at( a, headOf( k ) );
			const hangs = hang > 0 && ( i === 0 || i === 1 && k === 0 );
			out.posts.push( hangs ? { foot: along( head, UP, - hang ), head, radius, corner: k === 0, hangs } : { foot: along( along( [ head[ 0 ], ground, head[ 2 ] ], away, leans ), k ? away : back, k ? 0 : leans ), head, radius, corner: k === 0 } );
			const b = places[ k + 1 ], fill = fills[ i ][ k ], top = Math.min( headOf( k ), headOf( k + 1 ) );
			out.bars.push( { as: 'tie', from: at( a, headOf( k ) - tie.high / 2 ), to: at( b, headOf( k + 1 ) - tie.high / 2 ), high: tie.high, wide: tie.wide } );
			if ( band ) {

				const y = ground + band;
				out.bars.push( { as: 'tie', from: at( a, y - tie.high / 2 ), to: at( b, y - tie.high / 2 ), high: tie.high, wide: tie.wide } );
				out.walls.push( { as: 'frieze', from: at( a, y ), to: at( b, y ), thick: 0.06, out: away, head: [ [ 0, headOf( k ) - tie.high - y ], [ b - a, headOf( k + 1 ) - tie.high - y ] ] } );

			}
			if ( fill !== 'wall' ) out.bays.push( { fill, from: at( a, ground ), to: at( b, ground ), high: ( band ? ground + band : top ) - tie.high - ground, out: away, post: radius, sill: wall.sill ?? 0.9 } );
			if ( ! brackets ) return;
			out.brackets.push( { on: k ? 'post' : 'corner', at: head, out: k ? [ away ] : [ away, back ], high: brackets.high, reach: brackets.reach, steps: brackets.steps, purlin: brackets.purlin } );
			const m = brackets.between[ i ][ k ], up = brackets.high - purlin, [ p, q ] = [ headOf( k ), headOf( k + 1 ) ];
			out.walls.push( { as: 'frieze', from: at( a, top ), to: at( b, top ), thick: 0.06, out: away, head: [ [ 0, p - top + up ], [ b - a, q - top + up ] ] } );
			for ( let j = 1; j <= m; j ++ ) out.brackets.push( { on: 'tie', at: at( a + ( b - a ) * j / ( m + 1 ), p + ( q - p ) * j / ( m + 1 ) ), out: [ away ], high: brackets.high, reach: brackets.reach, steps: brackets.steps, purlin: brackets.purlin } );

		} );

		// ---- walls: bays of wall side by side are one wall, and under a gable it goes up to the roof
		const short = i !== 0 && i !== n / 2, middle = wall.out - wall.thick / 2;
		for ( let k = 0; k < bays[ i ].length; k ++ ) {

			if ( fills[ i ][ k ] !== 'wall' ) continue;
			let e = k;
			while ( fills[ i ][ e + 1 ] === 'wall' ) e ++;
			if ( gabled && short && k === 0 && e === bays[ i ].length - 1 ) {

				const [ front, behind ] = i < n / 2 ? wall.gable ?? [ 0, 0 ] : [ ...wall.gable ?? [ 0, 0 ] ].reverse(), whole = long + front + behind, m = 2 * Math.ceil( whole / 0.3 ), up = ( p: number ) => { const a = i < n / 2 ? p - front : long - p + front; return closing.as === 'floor' ? level - ground : eave + roofAt( wall.past ? Math.max( 0, a ) : a ) - ground; };
				out.walls.push( { as: wall.past ? 'parapet' : 'gable', from: at( - front, ground, middle ), to: at( long + behind, ground, middle ), thick: wall.thick, out: away, head: wall.past ? headPast( wall.past, whole, ( p ) => up( p ) + cover ) : Array.from( { length: m + 1 }, ( _, q ) => [ whole * q / m, up( whole * q / m ) ] as const ) } );

			} else {

				// (at a corner it goes on to the outer face of the wall round it)
				const round = ( line: readonly Fill[], at: number ) => gabled && ! short ? 0 : wall.clear && line.at( at ) !== 'wall' ? - 0.8 * radius : wall.out;
				const a = places[ k ] - ( k === 0 ? round( fills[ ( i + n - 1 ) % n ], - 1 ) : 0 ), b = places[ e + 1 ] + ( e === bays[ i ].length - 1 ? round( fills[ ( i + 1 ) % n ], 0 ) : 0 ), up = ( band ? ground + band : level + rear ) - tie.high - ground;
				out.walls.push( { as: 'wall', from: at( a, ground, middle ), to: at( b, ground, middle ), thick: wall.thick, out: away, head: [ [ 0, up ], [ b - a, up ] ] } );

			}
			k = e;

		}

	} );

	// ---- the purlins, each as far as its side goes there
	if ( sides[ 0 ]?.round ) { const [ side ] = sides; for ( const d of depths ) for ( let i = 0; i < n; i ++ ) { const [ a, b ] = [ i, i + 1 ].map( ( k ) => onSide( side, ( 2 * k / n - 1 ) * side.half, d, - purlin / 2 ) ); if ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) > 0.15 ) out.bars.push( { as: 'purlin', from: a, to: b, high: purlin, wide: purlin, round: true } ); } }
	else sides.forEach( ( side, i ) => depths.forEach( ( d ) => {

		if ( d > side.top + 1e-6 || Math.abs( d - side.top ) < 1e-6 && i >= sides.length / 2 && closing.as !== 'skirt' && closing.as !== 'lean' && closing.as !== 'half' ) return;
		// (over a gable of masonry that stands as far out as the roof a purlin ends inside the wall)
		const still: Side = { ...side, sweep: { ...sweep, out: 0, up: 0 } }, short = wall.past ? - 0.1 : closing.as === 'gables' && fills[ 1 ][ 0 ] === 'wall' && closing.over <= wall.out + 0.1 ? wall.thick / 2 : 0, reach = ( k: 0 | 1 ) => Math.max( 0, reachAt( still, k, d ) - short ), thick = brackets && d === depths[ 0 ] ? brackets.purlin : purlin;
		if ( reach( 0 ) + reach( 1 ) > 0.1 ) out.bars.push( { as: 'purlin', from: onSide( still, - reach( 0 ), d, - thick / 2 ), to: onSide( still, reach( 1 ), d, - thick / 2 ), high: thick, wide: thick, round: true } );

	} ) );
	// ---- where two sides meet, the rafter that carries both
	sides.forEach( ( side ) => {

		const end = side.ends[ 0 ];
		if ( ! ( 'hip' in end ) ) return;
		const to = Math.min( side.top, end.upto ?? side.top ), line = depths.filter( ( d ) => d < to - 1e-6 ).concat( to ), tip = side.rise[ 0 ][ 0 ];
		[ tip, ...line ].forEach( ( d, k, all ) => k && out.bars.push( { as: 'hip', from: onSide( side, - reachAt( side, 0, all[ k - 1 ] ), all[ k - 1 ] ), to: onSide( side, - reachAt( side, 0, d ), d ), high: 1.1 * purlin, wide: 0.75 * purlin } ) );

	} );
	if ( closing.as === 'both' ) for ( const side of sides.filter( ( _, i ) => i % 2 ) ) {

		// ---- the small gable over a short side, where the long ones go on without it
		const main = sides[ 0 ], top = main.top, across = main.top - closing.upto, foot = onSide( side, 0, closing.upto ), [ a, b ] = [ - across, across ].map( ( k ) => along( foot, side.along, k ) ), m = 16;
		out.walls.push( { as: 'pediment', from: a, to: b, thick: 0.06, out: outOf( side ), head: Array.from( { length: m + 1 }, ( _, q ) => { const u = 2 * across * q / m; return [ u, height( top - Math.abs( u - across ) ) - height( closing.upto ) ] as const; } ) } );

	}

	// ---- across a rectangle, over every line of posts, beams one over the other, each on short posts on the one below
	if ( n === 4 && closing.as !== 'skirt' && closing.as !== 'lean' && sides.length ) {

		// (it may stand anywhere and look anywhere: `put` is a place by how far it is from its middle)
		const main = sides[ 0 ], [ wide, deep ] = [ sum( bays[ 0 ] ), sum( bays[ 1 ] ) ], [ [ x0, z0 ], [ x1, z1 ], [ x2, z2 ] ] = corners, right: Vec = [ ( x1 - x0 ) / wide, 0, ( z1 - z0 ) / wide ], ahead: Vec = [ ( x1 - x2 ) / deep, 0, ( z1 - z2 ) / deep ], put = ( x: number, y: number, z: number ): Vec => along( along( [ ( x0 + x2 ) / 2, y, ( z0 + z2 ) / 2 ], right, x ), ahead, z ), inside = depths.filter( ( d ) => d >= - 1e-6 && d < main.top - 1e-6 );
		if ( brackets && ! inside.some( ( d ) => Math.abs( d ) < 1e-6 ) ) inside.unshift( 0 );
		let x = - wide / 2;
		[ 0, ...bays[ 0 ] ].forEach( ( b, k ) => {

			x += b;
			const ends = k === 0 || k === bays[ 0 ].length, room = gabled ? main.top : Math.min( main.top, wide / 2 - Math.abs( x ) + ( closing.as === 'both' ? main.top : 0 ) );
			if ( ends && ! gabled ) return;
			if ( plan.through ) {

				const lines = [ ...inside.filter( ( d ) => d > 1e-6 ), main.top ].filter( ( d ) => d <= room + 1e-6 ), feet = lines.flatMap( ( d ) => ( d > main.top - 1e-6 ? [ 0 ] : [ 1, - 1 ] ).map( ( e ) => ( { d, at: put( x, ground, e * ( deep / 2 - d ) ) } ) ) );
				// (one of the frame's own that stands there already ends under the tie: this one takes its place)
				out.posts = out.posts.filter( ( p ) => p.corner || ! feet.some( ( { at } ) => Math.hypot( p.foot[ 0 ] - at[ 0 ], p.foot[ 2 ] - at[ 2 ] ) < 0.25 && Math.abs( p.foot[ 1 ] - ground ) < 0.05 ) );
				for ( const { d, at } of feet ) out.posts.push( { foot: at, head: [ at[ 0 ], eave + height( d ) - purlin, at[ 2 ] ], radius: 0.9 * radius, corner: false } );
				[ 0, ...lines ].forEach( ( d, q ) => { if ( d < main.top - 0.2 ) { const y = q ? eave + height( d ) - purlin - 0.7 * tie.high : level - 0.5 * tie.high, z = deep / 2 - d; out.bars.push( { as: 'tie', from: put( x, y, z ), to: put( x, y, - z ), high: 0.8 * tie.high, wide: 0.05 } ); } } );
				return;

			}
			inside.forEach( ( d, q ) => {

				if ( d > room - 0.3 ) return;
				const y = eave + height( d ) - purlin - beam.high / 2, z = deep / 2 - d, next = inside[ q + 1 ] ?? main.top, up = eave + height( next ) - purlin - ( inside[ q + 1 ] === undefined ? 0 : beam.high ), scale = 1 - 0.12 * q;
				out.bars.push( { as: 'beam', from: put( x, y, z + 0.1 ), to: put( x, y, - z - 0.1 ), high: beam.high * scale, wide: beam.wide * scale } );
				if ( next <= room + 1e-6 ) for ( const e of inside[ q + 1 ] === undefined ? [ 0 ] : [ 1, - 1 ] ) out.bars.push( { as: 'strut', from: put( x, y + beam.high * scale / 2, e * ( deep / 2 - next ) ), to: put( x, up, e * ( deep / 2 - next ) ), high: 0.8 * beam.wide, wide: 0.8 * beam.wide } );

			} );
			if ( inner && ! ends ) for ( const e of [ 1, - 1 ] ) { const z = e * ( deep / 2 - depths.find( ( d ) => d > 0.5 )! ); out.posts.push( { foot: put( x, ground, z ), head: put( x, eave + height( deep / 2 - Math.abs( z ) ) - purlin - beam.high, z ), radius: 1.08 * radius, corner: false } ); }

		} );

	}
	// ---- under a skirt every post is tied to what stands inside
	const inward = ( y: number, by: number, reach: number, thick: number ) => corners.forEach( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % n ], long = Math.hypot( u - x, v - z ), way: Vec = [ ( u - x ) / long, 0, ( v - z ) / long ], away = cross( way, UP ), k = Math.tan( Math.PI / n );
		let a = 0;
		bays[ i ].forEach( ( b, j ) => {

			// (a corner's goes half way between the two sides)
			const p = along( [ x, y, z ], way, a ), q = j ? along( p, away, - by ) : along( along( p, away, - by ), way, by * k ), o = j ? along( p, away, reach ) : along( along( p, away, reach ), way, - reach * k );
			out.bars.push( { as: 'beam', from: o, to: q, high: thick, wide: beam.wide } );
			a += b;

		} );

	} );
	if ( closing.as === 'skirt' && ! brackets ) inward( eave - purlin - beam.high / 2, closing.upto, 0.1, beam.high );
	if ( deck ) {

		// ---- the floor that closes it, on beams from the front to the back, and the rail round it
		const top = eave + deck.thick, y = eave - beam.high / 2;
		out.floors.push( { as: 'floor', corners: wider( deck.out ), holes: [], top, thick: deck.thick, way: [ corners[ 1 ][ 0 ] - corners[ 0 ][ 0 ], 0, corners[ 1 ][ 1 ] - corners[ 0 ][ 1 ] ].map( ( v ) => v / sum( bays[ 0 ] ) ) as unknown as Vec } );
		if ( deck.rail ) { const round_ = wider( deck.out - 0.1 ).map( ( [ x, z ] ): Vec => [ x, top, z ] ); out.rails.push( { as: 'rail', line: [ ...round_, round_[ 0 ] ], high: deck.rail } ); }
		if ( n === 4 ) {

			const [ [ x0, z0 ], [ x1, z1 ], [ x2, z2 ] ] = corners, wide = sum( bays[ 0 ] ), across: Vec = [ ( x1 - x0 ) / wide, 0, ( z1 - z0 ) / wide ], inn: Vec = [ ( x2 - x1 ) / all, 0, ( z2 - z1 ) / all ];
			let a = 0;
			for ( const b of [ 0, ...bays[ 0 ] ] ) { a += b; const p = along( [ x0, y, z0 ], across, a ), far = brackets ? 0 : deck.out - 0.02; out.bars.push( { as: 'beam', from: along( p, inn, - far ), to: along( p, inn, all + far ), high: beam.high, wide: beam.wide } ); }

		} else if ( ! brackets && deck.out > 0.2 ) inward( y, Math.min( ...bays.map( sum ) ) / 2, deck.out - 0.02, beam.high );

	}
	// ---- lines of posts inside
	for ( const { from: [ x, z ], to: [ u, v ], bays: spans, fills: between, high: tall = high } of plan.inside ?? [] ) {

		const long = Math.hypot( u - x, v - z ), way: Vec = [ ( u - x ) / long, 0, ( v - z ) / long ], away = cross( way, UP ), at = ( a: number, h: number ): Vec => along( [ x, h, z ], way, a ), places = [ 0 ];
		for ( const b of spans ) places.push( places[ places.length - 1 ] + b );
		for ( const a of places ) { const p = at( a, ground ); if ( ! out.posts.some( ( { foot: q } ) => Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ) < 0.2 ) ) out.posts.push( { foot: p, head: at( a, ground + tall ), radius, corner: false } ); }
		spans.forEach( ( b, k ) => {

			const [ p, q ] = [ places[ k ], places[ k + 1 ] ], fill = between[ k ];
			out.bars.push( { as: 'tie', from: at( p, ground + tall - tie.high / 2 ), to: at( q, ground + tall - tie.high / 2 ), high: tie.high, wide: tie.wide } );
			if ( fill === 'wall' ) out.walls.push( { as: 'wall', from: at( p, ground ), to: at( q, ground ), thick: Math.min( wall.thick, 0.3 ), out: away, head: [ [ 0, tall - tie.high ], [ b, tall - tie.high ] ] } );
			else out.bays.push( { fill, from: at( p, ground ), to: at( q, ground ), high: tall - tie.high, out: away, post: radius, sill: wall.sill ?? 0.9 } );

		} );

	}
	return out;

}

/** Several skeletons as one: the storeys of a tower, a house and its porch. */
export function together( ...all: readonly Skeleton[] ): Skeleton {

	const out = bones();
	for ( const s of all ) for ( const k of Object.keys( out ) as Array<keyof Skeleton> ) ( out[ k ] as unknown[] ).push( ...s[ k ] );
	return out;

}
/** How high the thing that closes a frame ends, over what the frame stands on: there the next one begins. */
export function closedAt( { floor, posts, brackets, seat, closing, rafter, cover, ...plan }: FramePlan ): number {

	const eave = floor.high + posts.high + ( brackets?.high ?? seat );
	return closing.as === 'floor' ? eave + closing.thick : closing.as === 'skirt' ? eave + heightOf( riseOf( { ...plan, brackets } ) )( closing.upto ) + rafter + cover : eave;

}
/** Walls that stand over one another in one line are one, from the lower one's foot to the upper one's head. */
function risen( below: Skeleton, above: Skeleton ): void {

	const near = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] ) < 0.02, carries = ( { as }: Wall ) => as === 'wall' || as === 'gable' || as === 'parapet';
	above.walls = above.walls.map( ( w ) => {

		const under = carries( w ) && below.walls.find( ( q ) => carries( q ) && q.thick === w.thick && near( q.from, w.from ) && near( q.to, w.to ) );
		if ( ! under ) return w;
		const by = w.from[ 1 ] - under.from[ 1 ];
		below.walls.splice( below.walls.indexOf( under ), 1 );
		return { ...w, from: under.from, to: under.to, head: w.head.map( ( [ s, h ] ) => [ s, h + by ] as const ), holes: [ ...under.holes ?? [], ...( w.holes ?? [] ).map( ( h ) => ( { ...h, foot: h.foot + by, head: h.head + by } ) ) ] };

	} );

}
/** Frames one on the other, each on what closes the one below. `lie`: how thick the floor is that lies in one which has none of its own under it. */
export function stacked( plans: readonly FramePlan[], from = 0, lie = 0.12 ): Skeleton {

	const all: Skeleton[] = [];
	let foot = from;
	plans.forEach( ( plan, k ) => {

		const one = framed( plan, foot );
		if ( k && plans[ k - 1 ].closing.as !== 'floor' ) one.floors.push( { as: 'floor', corners: [ ...plan.corners ], holes: [], top: foot + plan.floor.high, thick: lie, way: [ 1, 0, 0 ] } );
		if ( k ) risen( all[ k - 1 ], one );
		all.push( one );
		foot += closedAt( plan );

	} );
	return together( ...all );

}
/** What is left of a raised ground where another as high lies in it, both of them oblong and set the same way. */
function leftOf( ground: Ground, by: Ground ): Ground[] {

	const { corners: at } = ground, { corners: on } = by;
	if ( at.length !== 4 || on.length !== 4 || Math.abs( ground.foot + ground.high - by.foot - by.high ) > 0.01 ) return [ ground ];
	const [ [ x0, z0 ], [ x1, z1 ], [ x2, z2 ] ] = on, wide = Math.hypot( x1 - x0, z1 - z0 ), deep = Math.hypot( x1 - x2, z1 - z2 ), r = [ ( x1 - x0 ) / wide, ( z1 - z0 ) / wide ], f = [ ( x1 - x2 ) / deep, ( z1 - z2 ) / deep ], m = [ ( x0 + x2 ) / 2, ( z0 + z2 ) / 2 ];
	const own = at.map( ( [ x, z ] ) => [ ( x - m[ 0 ] ) * r[ 0 ] + ( z - m[ 1 ] ) * r[ 1 ], ( x - m[ 0 ] ) * f[ 0 ] + ( z - m[ 1 ] ) * f[ 1 ] ] ), [ a0, a1, b0, b1 ] = [ Math.min( ...own.map( ( p ) => p[ 0 ] ) ), Math.max( ...own.map( ( p ) => p[ 0 ] ) ), Math.min( ...own.map( ( p ) => p[ 1 ] ) ), Math.max( ...own.map( ( p ) => p[ 1 ] ) ) ], u = wide / 2, v = deep / 2;
	if ( a0 >= u - 0.01 || a1 <= - u + 0.01 || b0 >= v - 0.01 || b1 <= - v + 0.01 ) return [ ground ];
	const pieces = [ [ a0, a1, v, b1 ], [ a0, a1, b0, - v ], [ a0, - u, Math.max( b0, - v ), Math.min( b1, v ) ], [ u, a1, Math.max( b0, - v ), Math.min( b1, v ) ] ].filter( ( [ a, b, c, d ] ) => b - a > 0.05 && d - c > 0.05 );
	return pieces.map( ( [ a, b, c, d ] ) => ( { ...ground, corners: ( [ [ a, d ], [ b, d ], [ b, c ], [ a, c ] ] as const ).map( ( [ p, q ] ): Corner => [ m[ 0 ] + r[ 0 ] * p + f[ 0 ] * q, m[ 1 ] + r[ 1 ] * p + f[ 1 ] * q ] ) } ) );

}
/** Several houses whose roofs meet: where one lies over another only the higher is seen, and between the two there is a valley. Each of them has one roof that is meant, its last. */
export function married( ...all: readonly Skeleton[] ): Skeleton {

	const met = meeting( all.map( ( { roofs } ) => roofs[ roofs.length - 1 ].sides ) ), one = ( p: Post, q: Post ) => Math.hypot( ...p.foot.map( ( v, k ) => v - q.foot[ k ] ) ) < 0.6 * p.radius;
	return together( ...all.map( ( s, i ) => ( {
		...s, roofs: [ ...s.roofs.slice( 0, - 1 ), { ...s.roofs[ s.roofs.length - 1 ], sides: met[ i ] } ],
		// (a post both have stands once)
		posts: s.posts.filter( ( p ) => ! all.slice( 0, i ).some( ( q ) => q.posts.some( ( o ) => one( p, o ) ) ) ),
		// (each stands on what the ones before it leave free)
		grounds: all.slice( 0, i ).flatMap( ( q ) => q.grounds ).reduce( ( left, by ) => left.flatMap( ( g ) => leftOf( g, by ) ), s.grounds ),
	} ) ) );

}
