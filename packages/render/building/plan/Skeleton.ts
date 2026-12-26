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
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';
import { type Hole } from './Courses.ts';
import { type Front } from './Front.ts';
import { type Closing, type Corner, type Rise, type Side, type Sweep, heightOf, onSide, outOf, reachAt, roofOver } from './Roof.ts';

/** What stands between two posts: a wall, leaves of a door, a window over a low wall, a door of boards, a seat with a rail, nothing. */
export type Fill = 'wall' | 'leaves' | 'window' | 'boards' | 'seat' | 'open';

/** What anything in a skeleton may be called besides, so that a list of materials can tell two of one sort apart: the wall to the street and the one to the yard, a shop's front and the windows over it. It says where something is, never what it is made of. */
interface Named { of?: string }
/** `wide`: a post that is not as broad as it is deep, half its size along `way` and across it; `radius` is then its larger half. */
export interface Post extends Named { foot: Vec; head: Vec; radius: number; corner: boolean; wide?: readonly [ number, number ]; way?: Vec }
/** Something long that lies or leans: a tie between two posts, a beam across the house, a post that stands on a beam, a purlin, the rafter of a hip. */
export interface Bar extends Named { as: 'tie' | 'beam' | 'strut' | 'purlin' | 'hip'; from: Vec; to: Vec; high: number; wide: number; round?: boolean }
/** A set of brackets on a post's head, on a corner's or on the tie between two: where its foot stands, the ways it reaches out, how high it is, how far it reaches and how thick the purlin on it is. */
export interface Brackets { on: 'post' | 'corner' | 'tie'; at: Vec; out: Vec[]; high: number; reach: number; purlin: number }
/** The opening between two posts: from the one axis to the other at the floor, how high it is under the tie, the way out. */
export interface Bay { fill: Exclude<Fill, 'wall'>; from: Vec; to: Vec; high: number; out: Vec; post: number; sill: number }
/** A wall in one piece, with what it leaves open besides the bays ( `pediment`: over a short side of a roof with both hips and gables; `frieze`: the thin one between two sets of brackets ), along the line of its middle, from its foot to its head: how high that is so far along. */
export interface Wall extends Named { as: 'wall' | 'gable' | 'pediment' | 'frieze'; from: Vec; to: Vec; thick: number; head: ReadonlyArray<readonly [ number, number ]>; out: Vec; holes?: readonly Hole[] }
/** A floor over a storey, a landing of a stair or a flat roof: its outline, what is left out of it for a stair or a court, how high its upper side lies, how thick all of it is, and the way the joists or the ribs under it run. */
export interface Floor extends Named { as: 'floor' | 'landing' | 'roof'; corners: Corner[]; holes: Corner[][]; top: number; thick: number; way: Vec }
/** A straight run of steps: from the middle of the lowest one's foot to the middle of the edge it comes up to, how wide it is, how many times one steps up. `open`: there is air under it. Several with landings between them are a stair. */
export interface Flight extends Named { from: Vec; to: Vec; wide: number; count: number; open: boolean }
/** What keeps one from falling, along a line and so high over it: something one sees through, a wall breast-high, or one with gaps to shoot from. */
export interface Rail extends Named { as: 'rail' | 'parapet' | 'battlement'; line: Vec[]; high: number }
/** A roof of masonry over a passage or a room: the room's outline, how high its curve begins, how much it rises from there, how thick it is. A barrel runs along the first side. */
export interface Vault { as: 'barrel' | 'groin' | 'ribs' | 'dome'; corners: Corner[]; spring: number; rise: number; thick: number }
/** The raised ground a house stands on, and the steps up to it: where they begin at its edge, how wide they are, how many. */
export interface Ground { corners: Corner[]; foot: number; high: number }
export interface Steps { at: Vec; out: Vec; wide: number; high: number; count: number; tread: number }
export interface Roof { sides: Side[]; closing: Closing[ 'as' ]; /** how far in each purlin lies, the outermost first */ purlins: number[]; /** how thick what lies on the purlins is, metres */ thick: number }
export interface Skeleton { grounds: Ground[]; steps: Steps[]; posts: Post[]; bars: Bar[]; brackets: Brackets[]; bays: Bay[]; walls: Wall[]; roofs: Roof[]; floors: Floor[]; flights: Flight[]; rails: Rail[]; vaults: Vault[]; fronts: Front[] }
/** A skeleton of some of these: whoever plans a house in another way than a frame's begins here. */
export const bones = ( some: Partial<Skeleton> = {} ): Skeleton => ( { grounds: [], steps: [], posts: [], bars: [], brackets: [], bays: [], walls: [], roofs: [], floors: [], flights: [], rails: [], vaults: [], fronts: [], ...some } );

export interface FramePlan {
	/** the posts' axes at the corners, the front line first and then to the right, and how far apart the posts of each line stand from one another */
	corners: readonly Corner[];
	bays: readonly ( readonly number[] )[];
	/** `lift`: how much higher a corner's post is; `lean`: how far the posts' feet stand out, a share of their height */
	posts: { high: number; radius: number; lift?: number; lean?: number; inner?: boolean };
	/** the tie that joins the posts' heads */
	tie: { high: number; wide: number };
	/** what stands on the posts' heads under the outermost purlin: how high its upper side lies over them, how far out it is carried, how thick that purlin is, how many sets stand between two posts of each line */
	brackets?: { high: number; reach: number; purlin: number; between: readonly ( readonly number[] )[] };
	seat: number;
	/** from the outermost purlin inward: how far to the next, and how much higher that is */
	steps: ReadonlyArray<readonly [ number, number ]>;
	purlin: number;
	beam: { high: number; wide: number };
	/** how far the eave hangs out over the posts' axes; how much of what is beyond the purlin lies flatter, and how steep that is; whether one row of rafters carries all of it */
	eave: { out: number; flatter?: { share: number; slope: number }; single?: boolean };
	closing: Closing;
	sweep?: Sweep;
	cover: number;
	/** how high it stands, how far it goes out from the axes, and before which bays of the front there are steps */
	floor: { high: number; out: number; steps?: { count: number; tread: number; bays: readonly number[]; also?: boolean } };
	/** what fills each bay of each line */
	fills: readonly ( readonly Fill[] )[];
	/** how thick the walls are, how far the outer face lies out of the posts' axes; how high the low wall under a window is; how far a gable's wall goes out in front and behind, under the eaves; whether a corner's post is left to be seen where the other line has no wall */
	wall: { thick: number; out: number; sill?: number; gable?: readonly [ number, number ]; clear?: boolean };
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

/** The skeleton of a frame. `from`: the height of the ground it stands on. */
export function framed( plan: FramePlan, from = 0 ): Skeleton {

	const { corners, bays, posts: { high, radius, lift = 0, lean = 0, inner = false }, tie, brackets, seat, purlin, beam, closing, sweep = { out: 0, up: 0, reach: 0 }, cover, floor, fills, wall } = plan;
	const out = bones(), n = corners.length, ground = from + floor.high, level = ground + high, rise = riseOf( plan ), height = heightOf( rise ), eave = level + ( brackets?.high ?? seat );
	const shortest = Math.min( ...bays.map( sum ) ), over = shortest / 2, liftAt = ( far: number ) => lift * Math.max( 0, 1 - far / over ) ** 2;
	const sides = roofOver( corners, eave, rise, closing, sweep, { corner: lift, over } ).map( ( side ): Side => ( { ...side, single: plan.eave.single } ) ), gabled = closing.as === 'gables';
	const depths = rise.filter( ( [ d ] ) => d >= - ( brackets?.reach ?? 0 ) - 1e-6 ).map( ( [ d ] ) => d );
	out.roofs.push( { sides, closing: closing.as, purlins: depths, thick: cover } );

	// ---- the ground, a little wider than the posts, and the steps to it
	const wider = ( by: number ): Corner[] => { const k = by * Math.tan( Math.PI / n ); return corners.map( ( [ x, z ], i ): Corner => { const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ), a = ( u - x ) / l, b = ( v - z ) / l; return [ x - b * by - a * k, z + a * by - b * k ]; } ); };
	if ( floor.high > 0 ) out.grounds.push( { corners: wider( floor.out ), foot: from, high: floor.high } );

	corners.forEach( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % n ], long = Math.hypot( u - x, v - z ), way: Vec = [ ( u - x ) / long, 0, ( v - z ) / long ], away = cross( way, UP ), last = corners[ ( i + n - 1 ) % n ], before = Math.hypot( x - last[ 0 ], z - last[ 1 ] ), back = cross( [ ( x - last[ 0 ] ) / before, 0, ( z - last[ 1 ] ) / before ], UP );
		const at = ( a: number, h: number, o = 0 ): Vec => along( along( [ x, h, z ], way, a ), away, o ), places = [ 0 ];
		for ( const b of bays[ i ] ) places.push( places[ places.length - 1 ] + b );
		const headOf = ( k: number ) => level + liftAt( Math.min( places[ k ], long - places[ k ] ) );
		places.slice( 0, - 1 ).forEach( ( a, k ) => {

			// ---- the posts of this line but its last, which begins the next
			const leans = lean * high, head = at( a, headOf( k ) );
			out.posts.push( { foot: along( along( [ head[ 0 ], ground, head[ 2 ] ], away, leans ), k ? away : back, k ? 0 : leans ), head, radius, corner: k === 0 } );
			const b = places[ k + 1 ], fill = fills[ i ][ k ], top = Math.min( headOf( k ), headOf( k + 1 ) );
			out.bars.push( { as: 'tie', from: at( a, headOf( k ) - tie.high / 2 ), to: at( b, headOf( k + 1 ) - tie.high / 2 ), high: tie.high, wide: tie.wide } );
			if ( fill !== 'wall' ) out.bays.push( { fill, from: at( a, ground ), to: at( b, ground ), high: top - tie.high - ground, out: away, post: radius, sill: wall.sill ?? 0.9 } );
			if ( i === 0 && floor.steps?.bays.includes( k ) || floor.steps?.also && i === n / 2 && floor.steps.bays.includes( k ) ) out.steps.push( { at: at( ( a + b ) / 2, ground, floor.out ), out: away, wide: ( b - a ) * 0.92, high: floor.high, count: floor.steps!.count, tread: floor.steps!.tread } );
			if ( ! brackets ) return;
			out.brackets.push( { on: k ? 'post' : 'corner', at: head, out: k ? [ away ] : [ away, back ], high: brackets.high, reach: brackets.reach, purlin: brackets.purlin } );
			const m = brackets.between[ i ][ k ], up = brackets.high - purlin, [ p, q ] = [ headOf( k ), headOf( k + 1 ) ];
			out.walls.push( { as: 'frieze', from: at( a, top ), to: at( b, top ), thick: 0.06, out: away, head: [ [ 0, p - top + up ], [ b - a, q - top + up ] ] } );
			for ( let j = 1; j <= m; j ++ ) out.brackets.push( { on: 'tie', at: at( a + ( b - a ) * j / ( m + 1 ), p + ( q - p ) * j / ( m + 1 ) ), out: [ away ], high: brackets.high, reach: brackets.reach, purlin: brackets.purlin } );

		} );

		// ---- walls: bays of wall side by side are one wall, and under a gable it goes up to the roof
		const short = i !== 0 && i !== n / 2, middle = wall.out - wall.thick / 2;
		for ( let k = 0; k < bays[ i ].length; k ++ ) {

			if ( fills[ i ][ k ] !== 'wall' ) continue;
			let e = k;
			while ( fills[ i ][ e + 1 ] === 'wall' ) e ++;
			if ( gabled && short && k === 0 && e === bays[ i ].length - 1 ) {

				const [ front, behind ] = i < n / 2 ? wall.gable ?? [ 0, 0 ] : [ ...wall.gable ?? [ 0, 0 ] ].reverse(), whole = long + front + behind, m = 2 * Math.ceil( whole / 0.3 );
				out.walls.push( { as: 'gable', from: at( - front, ground, middle ), to: at( long + behind, ground, middle ), thick: wall.thick, out: away, head: Array.from( { length: m + 1 }, ( _, q ) => { const p = whole * q / m, a = p - front; return [ p, eave + height( Math.min( a, long - a ) ) - ground ] as const; } ) } );

			} else {

				// (at a corner it goes on to the outer face of the wall round it)
				const round = ( line: readonly Fill[], at: number ) => gabled && ! short ? 0 : wall.clear && line.at( at ) !== 'wall' ? - 0.8 * radius : wall.out;
				const a = places[ k ] - ( k === 0 ? round( fills[ ( i + n - 1 ) % n ], - 1 ) : 0 ), b = places[ e + 1 ] + ( e === bays[ i ].length - 1 ? round( fills[ ( i + 1 ) % n ], 0 ) : 0 ), up = level - tie.high - ground;
				out.walls.push( { as: 'wall', from: at( a, ground, middle ), to: at( b, ground, middle ), thick: wall.thick, out: away, head: [ [ 0, up ], [ b - a, up ] ] } );

			}
			k = e;

		}

	} );

	// ---- the purlins, each as far as its side goes there
	sides.forEach( ( side, i ) => depths.forEach( ( d ) => {

		if ( d > side.top + 1e-6 || Math.abs( d - side.top ) < 1e-6 && i >= sides.length / 2 && closing.as !== 'skirt' ) return;
		// (over a gable of masonry that stands as far out as the roof a purlin ends inside the wall)
		const still: Side = { ...side, sweep: { ...sweep, out: 0, up: 0 } }, short = closing.as === 'gables' && fills[ 1 ][ 0 ] === 'wall' && closing.over <= wall.out + 0.1 ? wall.thick / 2 : 0, reach = ( k: 0 | 1 ) => Math.max( 0, reachAt( still, k, d ) - short ), thick = brackets && d === depths[ 0 ] ? brackets.purlin : purlin;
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
	if ( n === 4 && closing.as !== 'skirt' && sides.length ) {

		const main = sides[ 0 ], [ wide, deep ] = [ sum( bays[ 0 ] ), sum( bays[ 1 ] ) ], inside = depths.filter( ( d ) => d >= - 1e-6 && d < main.top - 1e-6 );
		if ( brackets && ! inside.some( ( d ) => Math.abs( d ) < 1e-6 ) ) inside.unshift( 0 );
		let x = - wide / 2;
		[ 0, ...bays[ 0 ] ].forEach( ( b, k ) => {

			x += b;
			const ends = k === 0 || k === bays[ 0 ].length, room = gabled ? main.top : Math.min( main.top, wide / 2 - Math.abs( x ) + ( closing.as === 'both' ? main.top : 0 ) );
			if ( ends && ! gabled ) return;
			inside.forEach( ( d, q ) => {

				if ( d > room - 0.3 ) return;
				const y = eave + height( d ) - purlin - beam.high / 2, z = deep / 2 - d, next = inside[ q + 1 ] ?? main.top, up = eave + height( next ) - purlin - ( inside[ q + 1 ] === undefined ? 0 : beam.high ), scale = 1 - 0.12 * q;
				out.bars.push( { as: 'beam', from: [ x, y, z + 0.1 ], to: [ x, y, - z - 0.1 ], high: beam.high * scale, wide: beam.wide * scale } );
				if ( next <= room + 1e-6 ) for ( const e of inside[ q + 1 ] === undefined ? [ 0 ] : [ 1, - 1 ] ) out.bars.push( { as: 'strut', from: [ x, y + beam.high * scale / 2, e * ( deep / 2 - next ) ], to: [ x, up, e * ( deep / 2 - next ) ], high: 0.8 * beam.wide, wide: 0.8 * beam.wide } );

			} );
			if ( inner && ! ends ) for ( const e of [ 1, - 1 ] ) { const z = e * ( deep / 2 - depths.find( ( d ) => d > 0.5 )! ); out.posts.push( { foot: [ x, ground, z ], head: [ x, eave + height( deep / 2 - Math.abs( z ) ) - purlin - beam.high, z ], radius: 1.08 * radius, corner: false } ); }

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
/** How high a skirt roof ends, over the ground its house stands on: there the storey above begins. */
export const closedAt = ( plan: FramePlan, upto: number ): number => plan.floor.high + plan.posts.high + ( plan.brackets?.high ?? plan.seat ) + heightOf( riseOf( plan ) )( upto );
