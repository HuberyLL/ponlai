// What is laid along, against and out of a wall of stone: mouldings that follow it round corners and curves,
// corbels in one or several stones, the cover of a slope, the steps of a winding stair.
//
// Where they lie is worked out without a material ( packages/render/building/plan/: Courses, Corbels,
// Buttress, Winding ); here each gets its stone from a list.
import type { Carved, Placed, Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Corbel, type Outline, type Stretch, type Weathering, type Winding, alongRun, headAt, lengthOf, longOf, onOutline, outlinesAt, winding } from '../../../packages/render/building.ts';
import { Y, carved, from, jog } from './Laying.ts';

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** A stone without a form, and how it is laid: how long one is, the joint between two. */
export interface Course { stone: Omit<Carved, 'form'>; /** its section, closed: how far out of the wall, how far up */ section: readonly Point[]; long: number; joint?: number; variants?: number }

/** Lays a moulding along the faces of walls, so high over their foot: a plinth's edge, a string course, a cornice. It is mitred at corners, bent round towers, and ends at openings. `side`: only the faces on one hand ( the ends of a wall are 0 ). */
export function banded( s: Structure, name: string, n: Course, chain: readonly Stretch[], y: number, { sides = [ 1, 0 ], inset = 0 }: { sides?: readonly Outline[ 'side' ][]; inset?: number } = {} ): void {

	for ( const o of outlinesAt( chain, y, inset ) ) if ( sides.includes( o.side ) ) coursed( s, name, n, o, o.turns );

}
/** Lays a moulding along one outline. */
export function coursed( s: Structure, name: string, { stone, section, long, joint = 0.004, variants = 3 }: Course, o: Outline, [ start, end ]: readonly [ number, number ] = [ 0, 0 ] ): void {

	const all = lengthOf( o ), n = Math.max( 1, Math.round( all / long ) ), each = all / n, far = Math.max( ...section.map( ( p ) => p[ 0 ] ) );
	for ( let k = 0; k < n; k ++ ) {

		const { at, along } = onOutline( o, ( k + 0.5 ) * each ), out: Vec = [ along[ 2 ], 0, - along[ 0 ] ], older = jog( s, 0.12 );
		if ( o.about ) {

			// (round a tower it is a piece of something turned, its axis upright)
			const { radius, turn } = o.about, line = section.map( ( [ z, y ] ): Point => [ y, tidy( radius + ( turn > 0 ? z : - z ) ) ] ), arc = Math.round( ( each - joint ) / radius * 1e4 ) / 1e4, sign = turn > 0 ? 1 : - 1;
			s.place( carved( s, `${ name } round`, { ...stone, form: { kind: 'turned', straight: true, line, arc } }, variants ), [ o.about.at[ 0 ], at[ 1 ], o.about.at[ 1 ] ], Y, [ sign * out[ 0 ], 0, sign * out[ 2 ] ], { older } );
			continue;

		}
		// (x goes the other way than the walk: the outside is on its + z then)
		const x: Vec = [ - along[ 0 ], 0, - along[ 2 ] ], a = k ? 0 : start, b = k < n - 1 ? 0 : end, line = section.map( ( [ z, y ] ): Point => [ z, y ] ), more = far * Math.max( 0, a, b ), run = { kind: 'run' as const, straight: true, line };
		if ( ! a && ! b ) { s.place( carved( s, name, { ...stone, form: { ...run, long: tidy( each - joint ) } }, variants ), at, x, Y, { older } ); continue; }
		const cut = ( e: 1 | - 1, slant: number ): Placed => { const w = Math.atan( slant ); return { form: { kind: 'box', size: [ 3, 3, 3 ] }, at: [ e * ( ( each - joint ) / 2 + 1.5 * Math.cos( w ) ), 0, - 1.5 * Math.sin( w ) ], turn: [ 0, e * w, 0 ], less: true, soft: 0.001 }; };
		s.place( carved( s, `${ name } corner`, { ...stone, form: { kind: 'joined', of: [ { form: { ...run, long: tidy( each + 2 * more ) } }, cut( - 1, b ), cut( 1, a ) ] } }, 1 ), at, x, Y, { older } );

	}

}

/** The stones of one corbel from below: the outline of each as one sees it from the side ( how far out, how far up over the corbel's foot ), and how broad all are. */
export interface CorbelKit { stone: Omit<Carved, 'form'>; stones: ReadonlyArray<readonly Point[]>; broad: number; /** a head or a leaf on its front instead of a plain one */ carved?: Carved[ 'carved' ]; variants?: number }
export function corbelled( s: Structure, name: string, { stone, stones, broad, carved: drawing, variants = 4 }: CorbelKit, places: readonly Corbel[] ): void {

	for ( const { at, along, out, further } of places ) stones.forEach( ( line, k ) => {

		// (sawn from a side: x out of the wall, y up)
		const own = line.map( ( [ x, y ] ): Point => [ tidy( x > 0 ? x * further : x ), y ] );
		s.place( carved( s, `${ name } ${ k }`, { ...stone, form: { kind: 'sawn', straight: true, thick: tidy( broad - 0.004 * ( k % 2 ) ), line: own }, carved: drawing }, variants ), from( at, along, jog( s, 0.002 ) ), out, Y, { older: jog( s, 0.15 ) } );

	} );

}

/** What covers a slope: slabs from its foot up, each over the one below. `over`: how far it stands out at both sides; `lap`: how far one goes over the next. */
export interface CoverKit { stone: Omit<Carved, 'form'>; /** its section across the slope from the middle to one edge, closed on the axis: how far from the middle, how high over the slope */ half: ( wide: number ) => Point[]; long: number; over: number; variants?: number }
export function weathered( s: Structure, name: string, { stone, half, long, over, variants = 3 }: CoverKit, slopes: readonly Weathering[] ): void {

	for ( const { from: a, to: b, wide } of slopes ) {

		const all = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ), d: Vec = [ ( a[ 0 ] - b[ 0 ] ) / all, ( a[ 1 ] - b[ 1 ] ) / all, ( a[ 2 ] - b[ 2 ] ) / all ], flat = Math.hypot( d[ 0 ], d[ 2 ] ) || 1, up: Vec = [ - d[ 0 ] * d[ 1 ] / flat, flat, - d[ 2 ] * d[ 1 ] / flat ], reach = all + over, n = Math.max( 1, Math.round( reach / long ) ), each = reach / n, side = half( wide / 2 + over ), line = [ ...side, ...side.filter( ( [ z ] ) => z > 1e-6 ).map( ( [ z, y ] ): Point => [ - z, y ] ).reverse() ];
		for ( let k = 0; k < n; k ++ ) s.place( carved( s, name, { ...stone, form: { kind: 'run', straight: true, line, long: tidy( each - 0.004 ) } }, variants ), from( b, d, - over + ( k + 0.5 ) * each ), d, up, { older: jog( s, 0.12 ) } );

	}

}

/** What lies on the head of a wall: its section across the wall from the middle to one edge, how long one is. */
export interface CopingKit { stone: Omit<Carved, 'form'>; half: ( wide: number ) => Point[]; long: number; over: number; variants?: number }
/** Lays a coping on the heads of walls, whatever their plan: level, up the slope of a gable, on each merlon and in the gap between two. */
export function coped( s: Structure, name: string, { stone, half, long, over, variants = 3 }: CopingKit, runs: readonly Stretch[] ): void {

	for ( const r of runs ) {

		const all = longOf( r ), side = half( r.thick / 2 + over ), section = [ ...side, ...side.filter( ( [ z ] ) => z > 1e-6 ).map( ( [ z, y ] ): Point => [ - z, y ] ).reverse() ];
		/** from so far along to so far, at two heights: `ends`: whether it stands out there */
		const lay = ( a: number, b: number, low: number, high: number, ends: readonly [ boolean, boolean ] ) => {

			const s0 = a - ( ends[ 0 ] ? over : 0 ), s1 = b + ( ends[ 1 ] ? over : 0 ), n = Math.max( 1, Math.round( ( s1 - s0 ) / long ) ), each = ( s1 - s0 ) / n, slope = ( high - low ) / Math.max( 1e-6, b - a ), stretch = Math.hypot( 1, slope );
			for ( let k = 0; k < n; k ++ ) {

				const m = s0 + ( k + 0.5 ) * each, { at, along } = alongRun( r, m ), place = from( at, Y, low + ( m - a ) * slope ), older = jog( s, 0.12 );
				if ( r.about && Math.abs( slope ) < 1e-3 ) { const [ x, z ] = r.about.at, R = Math.hypot( r.from[ 0 ] - x, r.from[ 2 ] - z ), out: Vec = [ ( at[ 0 ] - x ) / R, 0, ( at[ 2 ] - z ) / R ]; s.place( carved( s, `${ name } round`, { ...stone, form: { kind: 'turned', straight: true, line: section.map( ( [ u, v ] ): Point => [ v, tidy( R + u ) ] ), arc: Math.round( ( each - 0.005 ) / R * 1e4 ) / 1e4 } }, variants ), [ x, place[ 1 ], z ], Y, out, { older } ); continue; }
				const d: Vec = [ along[ 0 ] / stretch, slope / stretch, along[ 2 ] / stretch ], up: Vec = [ - along[ 0 ] * slope, 1, - along[ 2 ] * slope ];
				s.place( carved( s, name, { ...stone, form: { kind: 'run', straight: true, line: section, long: tidy( each * stretch - 0.005 ) } }, variants ), place, d, up, { older } );

			}

		};
		const gaps = ( r.holes ?? [] ).filter( ( h ) => h.head > headAt( r.head, h.at ) ).map( ( h ) => ( { a: h.at - h.wide / 2, b: h.at + h.wide / 2, foot: h.foot } ) ).sort( ( p, q ) => p.a - q.a );
		for ( const g of gaps ) lay( g.a, g.b, g.foot, g.foot, [ false, false ] );
		const line = r.head.length > 1 ? r.head : [ [ 0, r.head[ 0 ][ 1 ] ], [ all, r.head[ 0 ][ 1 ] ] ] as const;
		for ( let i = 1; i < line.length; i ++ ) {

			const [ a, h ] = line[ i - 1 ], [ b, k ] = [ Math.min( all, line[ i ][ 0 ] ), line[ i ][ 1 ] ], on = ( v: number ) => h + ( k - h ) * ( v - a ) / ( line[ i ][ 0 ] - a );
			if ( b - a < 0.02 ) continue;
			let from0 = a;
			for ( const g of [ ...gaps.filter( ( v ) => v.b > a && v.a < b ), { a: b, b, foot: 0 } ] ) { if ( g.a - from0 > 0.02 ) lay( from0, g.a, on( from0 ), on( g.a ), [ from0 > a, g.a < b ] ); from0 = g.b; }

		}

	}

}

/** The stone of a winding stair: how much its front edge stands over the step below, how thick it is, how far its back lies under the next one, how far it goes into the wall. */
export interface WinderKit { stone: Omit<Carved, 'form'>; nosing: number; thick: number; laps: number; into: number; variants?: number }
export function wound( s: Structure, name: string, { stone, nosing, thick, laps, into, variants = 3 }: WinderKit, n: Winding ): void {

	// (seen from above: x out from the newel, y the way of the falling angle; its front edge is the side one comes from)
	const a = Math.abs( n.turn ) / 2, R = n.radius + into, r = n.newel, sign = n.turn > 0 ? 1 : - 1, side = ( t: number, far: number, more = 0 ): Point => [ tidy( far * Math.cos( t ) + more * Math.sin( t ) ), tidy( far * Math.sin( t ) - more * Math.cos( t ) ) ];
	const line: Point[] = [ side( - a, 0.3 * r, nosing ), side( - a, R, nosing ), ...[ - 0.5, 0, 0.5 ].map( ( k ) => side( k * a, R ) ), side( a, R, - laps ), side( a, 0.3 * r, - laps ) ].map( ( [ x, y ] ): Point => [ x, - sign * y ] ), whole = sign < 0 ? line : line.reverse();
	const form: Carved[ 'form' ] = { kind: 'joined', soft: 0.012, of: [ { form: { kind: 'sawn', straight: true, thick, line: whole }, at: [ 0, 0, n.rise - thick / 2 ] }, { form: { kind: 'turned', straight: true, line: [ [ 0, 0 ], [ 0, r ], [ n.rise, r ], [ n.rise, 0 ] ] }, at: [ 0, 0, 0 ], turn: [ 0, - Math.PI / 2, 0 ] } ] };
	// (its z goes up; its y is what is left)
	for ( const { at, out } of winding( n ) ) s.place( carved( s, name, { ...stone, form }, variants ), at, out, [ out[ 2 ], 0, - out[ 0 ] ], { older: jog( s, 0.1 ) } );

}
