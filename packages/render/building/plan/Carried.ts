// A house carried by its walls, whatever they are of: stone, brick, or timber filled with clay.
//
// It stands on a ring of straight lines or on a circle, storey on storey. A storey may stand out over the one
// below, or its wall may be of another kind; two that are alike have one wall that goes up through both. The
// last is closed by a roof, by a parapet, by battlements, or by nothing where the next thing is planned by
// itself.
//
// Every side is told what it opens to. What stands in an opening, a door, glass between bars of stone, a
// grille that falls, is said by name only; so is what a wall is of.
//
// Seen from outside, places along a side are counted from its left end; on a round one they are degrees from
// the front, to the right more than 0.
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';
import type { ArchShape } from './Arches.ts';
import { buttress } from './Buttress.ts';
import { type Corbel, crenelled, machicolated } from './Corbels.ts';
import { type Hole, type Stretch, alongRun, longOf, roundRun, shifted } from './Courses.ts';
import { type Closing, type Corner, type Rise, heightOf, onSide, reachAt, roofOver } from './Roof.ts';
import { type Bar, type Past, type Roof, type Skeleton, type Wall, bones, headPast, ring } from './Skeleton.ts';
import { type TrussPlan, trussed } from './Trusses.ts';

/** What stands in an opening of a wall, by name: the middle of the opening's foot on the wall's outer face, the way along that as one sees it from outside, to the right, and the way out; how thick the wall is; the opening as the wall has it; into how many lights it is divided. `of`: what the wall is called. */
export interface Opened { as: string; at: Vec; along: Vec; out: Vec; thick: number; hole: Hole; lights?: number; of?: string }
/** A row of corbels, and what they are called; a moulding along the faces of walls, so high over their foot, on their outer side or on both. */
export interface Corbelled { of: string; places: Corbel[]; /** how many times as large as they are drawn */ size?: number }
/** `size`: how many times as large as it is drawn; `rakes`: it climbs with the heads of its stretches; `past`: how far it goes on past its open ends, drawn. */
export interface Banding { of: string; on: Stretch[]; at: number; inside?: boolean; size?: number; rakes?: boolean; past?: number }

/** An opening as a side is told of it. `at`: where its middle is, or those of several alike; `foot`: over the storey's floor; `high`: its straight part, up to where an arch springs; `sunk`: how much wider it gets inward. */
export interface Opens { as: string; at: number | readonly number[]; wide: number; foot?: number; high: number; arch?: ArchShape; rise?: number; ring?: number; rests?: number; round?: boolean; sunk?: number; lights?: number }
/** Something said once for every side, or side by side; `null`: that side has no wall. */
type Each<T> = T | readonly T[];
const each = <T>( of: Each<T> | undefined, i: number ): T | undefined => ( Array.isArray( of ) ? ( of as readonly T[] )[ i ] : of as T | undefined );

export interface Storey {
	high: number;
	/** what its walls are called; as the last storey's if not said */
	of?: Each<string | null>;
	thick?: Each<number>;
	/** how much further out than the storey below it stands */
	out?: Each<number>;
	opens?: ReadonlyArray<readonly Opens[] | undefined>;
	/** how thick the floor it stands on is, none if not said; the way its joists run is over the shorter span */
	floor?: number;
	/** mouldings along it, so high over its foot */
	bands?: ReadonlyArray<{ of: string; at: number; inside?: boolean; size?: number }>;
	/** where the posts of a frame stand along a side: those that carry */
	posts?: ReadonlyArray<readonly number[] | undefined>;
}
export interface Roofing {
	closing: Closing;
	/** degrees; `flatter`: the eave's last so many metres lie less steep */
	pitch: number;
	flatter?: readonly [ far: number, pitch: number ];
	/** so far in from the walls' faces it breaks, and goes on less steep: the steep part holds a storey of rooms */
	broken?: readonly [ far: number, pitch: number ];
	/** how far it hangs out over the walls' faces */
	eave: number;
	rafter: number;
	cover: number;
	/** its gables look to the front and the back, not to the sides */
	toward?: boolean;
	/** the gables go up past it, and it ends against them */
	past?: Past;
	/** how far in its purlins lie, besides the plate on the wall and the ridge */
	purlins?: readonly number[];
	purlin?: number;
	truss?: TrussPlan;
	of?: string;
}
/** What is on a wall's head instead of eaves. `out`: it stands so far before the wall on corbels `every` so far, `under` high. */
export interface Head { of?: string; thick: number; high: number; sill?: number; merlon?: number; gap?: number; slit?: { wide: number; foot: number; high: number }; out?: { by: number; every: number; broad: number; under: number; arch?: ArchShape }; sides?: readonly number[] }
/** Buttresses against a side, so far along it, or slantwise against its left corner ( `at`: 'corner' ). */
export interface Props { side: number; at: readonly number[] | 'corner'; wide: number; stages: ReadonlyArray<{ out: number; high: number }>; slope?: number; of?: string }

export interface Carried {
	/** the outer faces of its lowest walls */
	on: readonly Corner[] | { round: number; at?: Corner };
	of: Each<string | null>;
	thick: Each<number>;
	storeys: readonly Storey[];
	roof?: Roofing;
	/** a gable of another kind than the wall under it, standing out by so much */
	gable?: { of: string; thick?: number; out?: number; opens?: readonly Opens[]; posts?: readonly number[] };
	head?: Head;
	props?: readonly Props[];
}

/** A ring of lines with each moved out by so much. */
export function moveOut( corners: readonly Corner[], by: ( i: number ) => number ): Corner[] {

	const n = corners.length, line = corners.map( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ), d: Corner = [ ( u - x ) / l, ( v - z ) / l ], o: Corner = [ - d[ 1 ], d[ 0 ] ]; return { p: [ x + o[ 0 ] * by( i ), z + o[ 1 ] * by( i ) ] as Corner, d }; } );
	return line.map( ( { p, d }, i ): Corner => { const q = line[ ( i + n - 1 ) % n ], k = q.d[ 0 ] * d[ 1 ] - q.d[ 1 ] * d[ 0 ]; if ( Math.abs( k ) < 1e-6 ) return p; const t = ( ( p[ 0 ] - q.p[ 0 ] ) * d[ 1 ] - ( p[ 1 ] - q.p[ 1 ] ) * d[ 0 ] ) / k; return [ q.p[ 0 ] + q.d[ 0 ] * t, q.p[ 1 ] + q.d[ 1 ] * t ]; } );

}
export const box = ( wide: number, deep: number, [ x, z ]: Corner = [ 0, 0 ] ): Corner[] => [ [ x - wide / 2, z + deep / 2 ], [ x + wide / 2, z + deep / 2 ], [ x + wide / 2, z - deep / 2 ], [ x - wide / 2, z - deep / 2 ] ];
/** So many places evenly along a side, the first and the last so far from its ends. */
export const evenly = ( n: number, long: number, ends: number ): number[] => Array.from( { length: n }, ( _, k ) => n === 1 ? long / 2 : ends + ( long - 2 * ends ) * k / ( n - 1 ) );
/** The ring of a rectangle turned by a corner, so that what was its left side is the first: for a roof whose gables look to the front. */
const turnedRing = ( corners: readonly Corner[] ): Corner[] => [ ...corners.slice( 1 ), corners[ 0 ] ];
const tan = ( degrees: number ) => Math.tan( degrees * Math.PI / 180 );

/** How a roof rises from the tip of its eave to `deep` metres in. */
export function risen( { pitch, flatter, broken, eave }: Pick<Roofing, 'pitch' | 'flatter' | 'broken' | 'eave'>, deep: number ): Rise {

	const t = tan( pitch );
	if ( broken && broken[ 0 ] < deep ) return [ ...eave > 0.001 ? [ [ - eave, - eave * t ] as const ] : [], [ 0, 0 ], [ broken[ 0 ], broken[ 0 ] * t ], [ deep, broken[ 0 ] * t + ( deep - broken[ 0 ] ) * tan( broken[ 1 ] ) ] ];
	if ( ! flatter ) return [ ...eave > 0.001 ? [ [ - eave, - eave * t ] as const ] : [], [ 0, 0 ], [ deep, deep * t ] ];
	const [ far, less ] = flatter, bend = far - eave, low = bend * t - far * tan( less );
	return [ [ - eave, low ], [ - eave + 0.5 * far, low + 0.5 * far * tan( less ) ], [ bend, bend * t ], [ bend + 0.3, ( bend + 0.3 ) * t ], [ deep, deep * t ] ];

}

/** A roof over a ring, its feet at a height: its sides, its purlins, and the frames that carry it. */
export function roofing( corners: readonly Corner[], high: number, plan: Roofing ): { roof: Roof; bars: Bar[]; posts: Skeleton[ 'posts' ]; over: ( d: number ) => number; deep: number } {

	const { closing, rafter, cover, toward, purlins = [], purlin = 0.2, truss, of } = plan, on = toward ? turnedRing( corners ) : corners, n = on.length;
	const long = ( i: number ) => Math.hypot( on[ ( i + 1 ) % n ][ 0 ] - on[ i ][ 0 ], on[ ( i + 1 ) % n ][ 1 ] - on[ i ][ 1 ] ), deep = closing.as === 'lean' ? long( 1 ) : n === 4 ? long( 1 ) / 2 : long( 0 ) / 2 / Math.tan( Math.PI / n ), rise = risen( plan, deep ), over = heightOf( rise );
	const sides = roofOver( on, high, rise, closing, { out: 0, up: 0, reach: 0 }, { corner: 0, over: 1 } ).map( ( side ) => ( { ...side, single: true } ) ), depths = [ 0, ...purlins ], bars: Bar[] = [];
	if ( n === 4 && ! sides[ 0 ].round ) sides.forEach( ( side, i ) => {

		// (the ridge belongs to the first of the two)
		for ( const d of [ ...depths.slice( 1 ), ...i ? [] : [ side.top ] ] ) {

			if ( d > side.top + 1e-6 ) continue;
			// (between two hips it ends in their corners and not on the slopes beside it)
			const short = 'hip' in side.ends[ 0 ] ? 0.4 * purlin : 0, [ a, b ] = [ short - reachAt( side, 0, d ), reachAt( side, 1, d ) - short ];
			if ( b - a > 0.3 ) bars.push( { as: 'purlin', from: onSide( side, a, d, - purlin / 2 ), to: onSide( side, b, d, - purlin / 2 ), high: purlin, wide: 0.75 * purlin, of } );

		}

	} );
	/** from where to where along the ridge the first side goes, so far in */
	const clear = ( d: number ) => [ sides[ 0 ].half - reachAt( sides[ 0 ], 0, d ), sides[ 0 ].half + reachAt( sides[ 0 ], 1, d ) ] as const;
	const carried = truss ? trussed( truss, { corners: on, high, over, deep, purlins, rafter, purlin, clear } ) : { bars: [], posts: [] };
	return { roof: { sides, closing: closing.as, purlins: depths, rafter, thick: rafter + cover, of }, bars: [ ...bars, ...carried.bars ], posts: carried.posts, over, deep };

}

interface Course { wall: Wall; side: number; from: number; to: number; deep: number; start: number }

export function carried( plan: Carried, from = 0 ): Skeleton {

	const { on, storeys, roof, gable, head, props = [] } = plan, out = bones(), round = 'round' in on ? on : null;
	// (a circle is walked with its outside to the right, like every other wall, and begins behind)
	const middle: Corner = round?.at ?? [ 0, 0 ], start = 1.5 * Math.PI, sides = round ? 1 : ( on as readonly Corner[] ).length;
	let ringed: readonly Corner[] = round ? [] : on as readonly Corner[], radius = round?.round ?? 0, foot = from, of = plan.of, thick = plan.thick;
	const open: Course[] = [];
	const done = ( c: Course ) => { const l = longOf( c.wall ); out.walls.push( { ...c.wall, head: [ [ 0, c.to - c.from ], [ l, c.to - c.from ] ] } ); };
	const holed = ( list: readonly Opens[], c: Pick<Course, 'wall' | 'start' | 'deep'>, over: number ) => list.flatMap( ( { as, at, wide, foot: f = 0, high, arch, rise = arch ? wide / 2 : undefined, ring: closes = 0.25, rests, round: whole, sunk = 0, lights } ) => ( Array.isArray( at ) ? at as readonly number[] : [ at as number ] ).map( ( a ): Hole => {

		const s = round ? ( radius - c.deep / 2 ) * ( Math.PI + a * Math.PI / 180 ) : a - c.start, low = over + f, hole: Hole = { at: s, wide, foot: low, head: whole ? low + wide / 2 : low + high, ...arch || whole ? { arch: arch ?? 'arc', rise: whole ? wide / 2 : rise } : { rests: rests ?? 0.15 }, ring: closes, ...whole ? { round: true } : {}, ...sunk ? { splay: [ sunk, 0 ] as const } : {} };
		const { at: p, along: d } = alongRun( c.wall, s ), o = cross( d, UP );
		if ( as !== 'bare' ) out.openings.push( { as, at: along( along( p, UP, low ), o, c.deep / 2 ), along: d, out: o, thick: c.deep, hole, lights, of: c.wall.of } );
		return hole;

	} ) );
	storeys.forEach( ( storey ) => {

		of = storey.of === undefined ? of : storey.of;
		thick = storey.thick ?? thick;
		const outs = Array.from( { length: sides }, ( _, i ) => each( storey.out, i ) ?? 0 ), names = Array.from( { length: sides }, ( _, i ) => each<string | null>( of, i ) ?? null ), deeps = names.map( ( name, i ) => name === null ? 0 : each( thick, i )! ), below = ringed;
		if ( round ) radius += outs[ 0 ];
		else if ( outs.some( Boolean ) ) ringed = moveOut( ringed, ( i ) => outs[ i ] );
		if ( storey.floor ) {

			const inside = round ? ring( 16, 2 * ( radius - 0.6 * deeps[ 0 ] ) * Math.sin( Math.PI / 16 ) ).map( ( [ x, z ] ): Corner => [ x + middle[ 0 ], z + middle[ 1 ] ] ) : moveOut( ringed, ( i ) => outs[ i ] > 0 ? 0 : - Math.min( 0.6 * deeps[ i ], Math.max( 0.02, deeps[ i ] - 0.12 ) ) ), [ p, q, r ] = inside, a = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), b = Math.hypot( r[ 0 ] - q[ 0 ], r[ 1 ] - q[ 1 ] );
			// (joists that carry a storey standing out run toward it; others the shorter way)
			const toFront = outs[ 0 ] || outs[ 2 ] ? true : outs[ 1 ] || outs[ 3 ] ? false : a > b, way: Vec = toFront ? [ ( r[ 0 ] - q[ 0 ] ) / b, 0, ( r[ 1 ] - q[ 1 ] ) / b ] : [ ( q[ 0 ] - p[ 0 ] ) / a, 0, ( q[ 1 ] - p[ 1 ] ) / a ];
			out.floors.push( { as: 'floor', corners: inside, holes: [], top: foot, thick: storey.floor, way, ...outs.some( ( v ) => v > 0 ) ? { over: below.map( ( c ) => c ) } : {} } );

		}
		const now: Course[] = names.map( ( name, i ): Course => {

			const deep = deeps[ i ];
			if ( round ) return { wall: { as: 'wall', of: name ?? undefined, out: [ 0, 0, 1 ], ...roundRun( middle, radius - deep / 2, { thick: deep, head: [], holes: [] }, { foot, from: start, turn: - 2 * Math.PI } ) }, side: i, from: foot, to: foot + storey.high, deep, start: 0 };
			const inner = moveOut( ringed, ( j ) => - deeps[ j ] / 2 ), [ a, b ] = [ inner[ i ], inner[ ( i + 1 ) % sides ] ], c = ringed[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 1 ] - a[ 1 ] ) / l ];
			return { wall: { as: 'wall', of: name ?? undefined, from: [ a[ 0 ], foot, a[ 1 ] ], to: [ b[ 0 ], foot, b[ 1 ] ], thick: deep, head: [], out: cross( d, UP ), holes: [] }, side: i, from: foot, to: foot + storey.high, deep, start: ( a[ 0 ] - c[ 0 ] ) * d[ 0 ] + ( a[ 1 ] - c[ 1 ] ) * d[ 2 ] };

		} );
		now.forEach( ( c, i ) => {

			if ( names[ i ] === null ) { const last = open[ i ]; if ( last ) done( last ); delete open[ i ]; return; }
			const last = open[ i ], same = last && last.wall.of === c.wall.of && last.deep === c.deep && Math.hypot( last.wall.from[ 0 ] - c.wall.from[ 0 ], last.wall.from[ 2 ] - c.wall.from[ 2 ], last.wall.to[ 0 ] - c.wall.to[ 0 ], last.wall.to[ 2 ] - c.wall.to[ 2 ] ) < 1e-4 && ! storey.posts?.[ i ];
			if ( same ) last.to = c.to;
			else { if ( last ) done( last ); open[ i ] = c; if ( storey.posts?.[ i ] ) c.wall.posts = storey.posts[ i ]!.map( ( a ) => a - c.start ); }
			const now_ = open[ i ];
			now_.wall.holes = [ ...now_.wall.holes ?? [], ...holed( storey.opens?.[ i ] ?? [], { ...now_, wall: { ...now_.wall } }, foot - now_.from ) ];

		} );
		for ( const { of: name, at, inside, size } of storey.bands ?? [] ) out.bands.push( { of: name, on: now.filter( ( _, i ) => names[ i ] !== null ).map( ( c ) => ( { ...c.wall, head: [ [ 0, storey.high ], [ longOf( c.wall ), storey.high ] ], holes: open[ c.side ].wall.holes!.map( ( h ) => ( { ...h, foot: h.foot - foot + open[ c.side ].from, head: h.head - foot + open[ c.side ].from } ) ) } ) ), at, inside, ...size ? { size } : {} } );
		foot += storey.high;

	} );
	const top = foot;
	if ( roof ) {

		const corners = round ? ring( 16, 2 * radius * Math.sin( Math.PI / 16 ) ).map( ( [ x, z ] ): Corner => [ x + middle[ 0 ], z + middle[ 1 ] ] ) : ringed, { roof: one, bars, posts, over } = roofing( corners, top, roof.past && roof.closing.as === 'gables' ? { ...roof, closing: { as: 'gables', over: Math.min( roof.closing.over, 0.06 - ( gable?.thick ?? each( thick, roof.toward ? 0 : 1 ) ?? 0.2 ) ) } } : roof ), { closing, past, rafter, cover, toward } = roof;
		out.roofs.push( one );
		out.bars.push( ...bars );
		out.posts.push( ...posts );
		if ( closing.as === 'gables' || closing.as === 'half' || closing.as === 'lean' ) for ( const i of toward ? [ 0, 2 ] : [ 1, 3 ] ) {

			const [ a, b ] = [ corners[ i ], corners[ ( i + 1 ) % 4 ] ], long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), low = open[ i ], front = i === ( toward ? 0 : 1 );
			/** how high the roof's bed is over the wall's head, so far along this side */
			const up = ( p: number ) => closing.as === 'lean' ? over( front ? p : long - p ) : over( Math.min( p, long - p, closing.as === 'half' ? closing.upto : Infinity ) ), beds = past ? rafter + cover : rafter - 0.01;
			const line = ( s0: number, s1: number, base: number ): Wall[ 'head' ] => {

				if ( past ) return headPast( past, s1 - s0, ( p ) => up( p + s0 ) + beds ).map( ( [ s, h ] ) => [ s, h + base ] as const );
				const at = closing.as === 'lean' ? [ s0, s1 ] : closing.as === 'half' ? [ s0, closing.upto, long - closing.upto, s1 ] : [ s0, long / 2, s1 ];
				return at.map( ( p ) => [ p - s0, up( Math.max( 0, Math.min( long, p ) ) ) + beds + base ] as const );

			};
			if ( ! low && ! gable ) continue;
			if ( gable && ( gable.of !== low?.wall.of || gable.out ) ) {

				const t = gable.thick ?? low?.deep ?? 0.2, d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, 0, ( b[ 1 ] - a[ 1 ] ) / long ], o = cross( d, UP ), by = ( gable.out ?? 0 ) - t / 2, wall: Wall = { as: past ? 'parapet' : 'gable', of: gable.of, from: [ a[ 0 ] + o[ 0 ] * by, top, a[ 1 ] + o[ 2 ] * by ], to: [ b[ 0 ] + o[ 0 ] * by, top, b[ 1 ] + o[ 2 ] * by ], thick: t, out: o, head: line( 0, long, 0 ), posts: gable.posts };
				wall.holes = holed( gable.opens ?? [], { wall, start: 0, deep: t }, 0 );
				out.walls.push( wall );

			} else if ( low ) {

				const base = low.to - low.from, l = longOf( low.wall );
				if ( gable?.opens ) low.wall.holes = [ ...low.wall.holes ?? [], ...holed( gable.opens, low, base ) ];
				out.walls.push( { ...low.wall, as: past ? 'parapet' : 'gable', head: line( low.start, low.start + l, base ) } );
				delete open[ i ];

			}

		}

	}
	if ( roof?.closing.as === 'both' && gable && ! round ) {

		// (the small gables over the hips of the short sides)
		const { closing: { upto }, toward, rafter } = roof as Roofing & { closing: { upto: number } }, over = heightOf( risen( roof, 100 ) ), t = gable.thick ?? 0.15, foot = top + over( upto ) + rafter;
		for ( const i of toward ? [ 0, 2 ] : [ 1, 3 ] ) {

			const [ a, b ] = [ ringed[ i ], ringed[ ( i + 1 ) % 4 ] ], long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, 0, ( b[ 1 ] - a[ 1 ] ) / long ], o = cross( d, UP ), l = long - 2 * upto, put = ( s: number ): Vec => [ a[ 0 ] + d[ 0 ] * s - o[ 0 ] * ( upto + t / 2 ), foot, a[ 1 ] + d[ 2 ] * s - o[ 2 ] * ( upto + t / 2 ) ];
			if ( l > 0.4 ) out.walls.push( { as: 'gable', of: gable.of, from: put( upto ), to: put( upto + l ), thick: t, out: o, head: [ [ 0, 0 ], [ l / 2, over( long / 2 ) - over( upto ) ], [ l, 0 ] ] } );

		}

	}
	if ( head ) {

		const { sides: which } = head, chain = open.filter( ( c ) => c && ( ! which || which.includes( c.side ) ) ).map( ( c ): Stretch => ( { ...c.wall, holes: [], head: [ [ 0, c.to - c.from ], [ longOf( c.wall ), c.to - c.from ] ], from: [ c.wall.from[ 0 ], top, c.wall.from[ 2 ] ], to: [ c.wall.to[ 0 ], top, c.wall.to[ 2 ] ] } ) ), { walls, corbels, bands } = headed( chain, head );
		out.walls.push( ...walls );
		out.corbels.push( ...corbels );
		out.bands.push( ...bands );

	}
	for ( const c of open ) if ( c ) done( c );
	for ( const p of props ) {

		const first = round ? [] : on as readonly Corner[], a = first[ p.side ], b = first[ ( p.side + 1 ) % first.length ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 1 ] - a[ 1 ] ) / l ], o = cross( d, UP );
		const put = ( at: Vec, way: Vec, sinks = 0.05 ) => { const { walls, slopes } = buttress( at, way, p.wide, p.stages, { slope: p.slope, sinks } ); out.walls.push( ...walls.map( ( w ): Wall => ( { ...w, as: 'free', of: p.of ?? 'buttress', out: cross( [ way[ 0 ], 0, way[ 2 ] ], UP ) } ) ) ); out.slopes.push( ...slopes ); };
		if ( p.at === 'corner' ) { const e = first[ ( p.side + first.length - 1 ) % first.length ], m = Math.hypot( a[ 0 ] - e[ 0 ], a[ 1 ] - e[ 1 ] ), q = cross( [ ( a[ 0 ] - e[ 0 ] ) / m, 0, ( a[ 1 ] - e[ 1 ] ) / m ], UP ), k = Math.hypot( q[ 0 ] + o[ 0 ], q[ 2 ] + o[ 2 ] ); put( [ a[ 0 ], from, a[ 1 ] ], [ ( q[ 0 ] + o[ 0 ] ) / k, 0, ( q[ 2 ] + o[ 2 ] ) / k ], p.wide / 2 + 0.05 ); }
		else for ( const s of p.at ) put( [ a[ 0 ] + d[ 0 ] * s, from, a[ 1 ] + d[ 2 ] * s ], o );

	}
	return out;

}

/** What stands on the head of walls: a parapet, or battlements, flush with them or before them on corbels. The walls are walked with their outside to the right. */
export function headed( chain: readonly Stretch[], { of = 'parapet', thick, high, sill, merlon = 1.2, gap = 0.6, slit, out }: Head ): Pick<Skeleton, 'walls' | 'corbels' | 'bands'> {

	const { walls, corbels } = out ? machicolated( chain, 0, { out: out.by, thick, high, every: out.every, broad: out.broad, under: out.under, arch: out.arch, hand: - 1 } ) : { walls: shifted( chain, 0, thick, - 1 ).map( ( r ): Stretch => ( { ...r, holes: [], head: [ [ 0, high ], [ longOf( r ), high ] ] } ) ), corbels: [] };
	const cut = walls.map( ( r ): Stretch => sill === undefined ? r : crenelled( r, { high, sill, merlon, gap, slit } ) );
	return { walls: cut.map( ( w ): Wall => ( { ...w, as: 'free', of, out: cross( alongRun( w, 0 ).along, UP ) } ) ), corbels: corbels.length ? [ { of: 'corbel', places: corbels } ] : [], bands: [] };

}
