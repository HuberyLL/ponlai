// What fills an opening in the desert's houses, and wherever else it is asked for: a screen cut through with stars, a half round of coloured glass
// in plaster, a lattice of turned sticks, the closed balcony of lattice that hangs before a window, the rope of
// tile round a portal's arch.
import { type Carved, type Inlay, type Point, type StarPlan, type DrawnStroke as Stroke, type Structure, type MadeVec as Vec, growCarved, growInlay, starsOf } from '../../../packages/render/making.ts';
import { type Area, type Skeleton, outlineOf } from '../../../packages/render/building.ts';
import { type OpeningKit, opened } from './Openings.ts';
import { type CoatedTimber, Y, carved, from, jog, seenBy, timber } from './Laying.ts';
import { type Lay, clearAt, evened, fieldLaid, isFar, keyed } from './Fields.ts';
import { outlineIn } from './Mud.ts';

/** Cut through with a pattern of stars: its look, the pattern, how broad its ribs are, how thick it is, how far behind the wall's face it stands, the rim; `behind`: what is seen through it, dark or coloured. */
export interface Screen { as: 'screen'; look: Omit<Carved, 'form'>; plan: StarPlan; rib: number; thick: number; rim: number; set: number; behind?: { surface: string; colours: ReadonlyArray<readonly [ number, number, number ]> } }
/** Sticks turned with a bead at every crossing, so close that one sees out and not in. `apart`: from one to the next; `every`: how many a panel has each way. */
export interface Lattice { stick: Omit<Carved, 'form'>; apart: number; thick: number; every: number }
export interface Latticed { as: 'latticed'; lattice: Lattice; frame: CoatedTimber; set: number; out: number }
/** A balcony closed on all sides, hung before a window: how far it stands out, a panel below, lattice over it with small openings, a crown with a row of teeth, brackets under it. */
export interface Oriel { as: 'oriel'; lattice: Lattice; frame: CoatedTimber; board: CoatedTimber; crown: CoatedTimber; bracket: CoatedTimber; out: number; low: number }
/** A rope of glazed clay round an arch: one turn of its strand, a spindle that lies askew across it; how far one is from the next, how far askew, how far the rope's middle is from the opening's edge and from the wall. */
export interface Rope { as: 'rope'; strand: Carved; every: number; askew: number; off: number; out: number }
/** An arch before a wall and not through it: what that wall is covered with, how far behind the face; `door`: one in it, its breadth and height. */
export interface Blind { as: 'blind'; of: Lay; set: number; door?: { wide: number; high: number; rise: number; kit: OpeningKit } }
export type Filling = Screen | Latticed | Oriel | Rope | Blind;
type Opening = Skeleton[ 'openings' ][ number ];

/** A turned stick `every` beads long, lying along x. */
const stickOf = ( { stick, apart, thick, every }: Lattice ): Carved => { const line: Point[] = [ [ - every * apart / 2, 0 ] ], r = thick / 2; for ( let k = 0; k < every; k ++ ) { const x = ( k - every / 2 ) * apart; line.push( [ x, 0.55 * r ], [ x + 0.22 * apart, 0.5 * r ], [ x + 0.36 * apart, 0.95 * r ], [ x + 0.5 * apart, 1.25 * r ], [ x + 0.64 * apart, 0.95 * r ], [ x + 0.78 * apart, 0.5 * r ] ); } line.push( [ every * apart / 2, 0.55 * r ], [ every * apart / 2, 0 ] ); return { ...stick, form: { kind: 'turned', line } }; };
const PANELS = new WeakMap<Lattice, Carved>();
/** One panel of it, its middle at 0, its face toward z. */
const panelOf = ( n: Lattice ): Carved => {

	let one = PANELS.get( n );
	if ( ! one ) {

		const { form } = stickOf( n ), at = Array.from( { length: n.every }, ( _, k ) => ( k - ( n.every - 1 ) / 2 ) * n.apart );
		PANELS.set( n, one = { ...n.stick, form: { kind: 'joined', of: [ ...at.map( ( y ) => ( { form, at: [ 0, y, 0 ] as Vec } ) ), ...at.map( ( x ) => ( { form, at: [ x, 0, 0 ] as Vec, turn: [ 0, 0, Math.PI / 2 ] as Vec } ) ) ] } } );

	}
	return one;

};
/** Lattice in an oblong of a plane: whole panels, a little larger or smaller so that they fill it. */
function lattice( s: Structure, n: Lattice, middle: Vec, way: Vec, wide: number, high: number ): void {

	if ( isFar( s ) ) {

		// (from far off flat bars, half of it open as it is near by: the turned sticks would be thinner than what is told of them)
		const w = 0.42 * n.apart, bars = ( l: number ) => Math.max( 1, Math.round( l / n.apart ) ), [ W, H ] = [ wide, high ], own = { surface: n.stick.surface, size: [ W, H ] as const, tints: [ { colours: n.stick.skin.beds, rough: 0.7 } ], bed: { surface: n.stick.surface, colour: [ 0, 0, 0 ] as const, deep: 0 }, joint: 0, edge: [ 0, 0 ] as const, leans: 0, differ: 0.3, pieces: [] };
		s.place( s.kind( 'lattice far', [ W, H, n.apart ], 1, ( mesh, seed ) => growInlay( mesh, { ...own, pieces: [ ...Array.from( { length: bars( W ) }, ( _, k ) => { const x = ( ( k + 0.5 ) / bars( W ) - 0.5 ) * W; return { line: [ [ x - w / 2, - H / 2 ], [ x + w / 2, - H / 2 ], [ x + w / 2, H / 2 ], [ x - w / 2, H / 2 ] ] as Point[], tint: 0 }; } ), ...Array.from( { length: bars( H ) }, ( _, k ) => { const y = ( ( k + 0.5 ) / bars( H ) - 0.5 ) * H; return { line: [ [ - W / 2, y - w / 2 ], [ W / 2, y - w / 2 ], [ W / 2, y + w / 2 ], [ - W / 2, y + w / 2 ] ] as Point[], tint: 0 }; } ) ] }, seed, { flat: true, open: true } ), own ), middle, way, Y, { older: jog( s, 0.05 ) } );
		return;

	}
	const each = n.every * n.apart, nx = Math.max( 1, Math.round( wide / each ) ), k = wide / nx / each, ny = Math.max( 1, Math.round( high / each / k ) ), one = panelOf( n );
	for ( let i = 0; i < nx; i ++ ) for ( let j = 0; j < ny; j ++ ) s.place( carved( s, 'lattice', one, 2 ), from( from( middle, way, ( i - ( nx - 1 ) / 2 ) * wide / nx ), Y, ( j - ( ny - 1 ) / 2 ) * high / ny ), way, Y, { size: k, older: jog( s, 0.05 ) } );

}
/** A length of timber from one place to another. */
const stave = ( s: Structure, name: string, n: CoatedTimber, a: Vec, b: Vec, up: Vec, size: readonly [ number, number ] = [ n.size[ 1 ], n.size[ 2 ] ] ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ); s.place( timber( s, name, { ...n, size: [ Math.round( l * 200 ) / 200, size[ 0 ], size[ 1 ] ] }, 2 ), [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l, ( b[ 2 ] - a[ 2 ] ) / l ], up, { older: jog( s, 0.06 ) } ); };

const SCREENS = new WeakMap<Screen, Map<number, Carved>>();
/** The strokes of a screen that fills an opening. */
function strokesOf( { plan, rib, rim, thick }: Screen, o: Opening[ 'hole' ] ): Stroke[] {

	const { size: [ W, H ], lines } = starsOf( plan ), high = o.head - o.foot, top = high + ( o.arch ? o.rise ?? 0 : 0 ), half = ( y: number ) => clearAt( o, Math.max( 0, y ), 0.4 * rim ), out: Stroke[] = [], nx = Math.ceil( o.wide / W / 2 ) + 1, ny = Math.ceil( top / H ) + 1, inside = ( [ x, y ]: Point ) => y > 0 && y < top && Math.abs( x ) < half( y ) + 1e-4;
	for ( let j = 0; j < ny; j ++ ) for ( let i = - nx; i <= nx; i ++ ) for ( const [ a, b ] of lines ) {

		// (each line only as far as the rim)
		const p: Point = [ a[ 0 ] + i * W, a[ 1 ] + ( j + 0.5 ) * H ], q: Point = [ b[ 0 ] + i * W, b[ 1 ] + ( j + 0.5 ) * H ], at = ( t: number ): Point => [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ], n = 12;
		let first = - 1, last = - 1;
		for ( let k = 0; k <= n; k ++ ) if ( inside( at( k / n ) ) ) { if ( first < 0 ) first = k; last = k; }
		if ( last > first ) out.push( { line: [ at( first / n ), at( last / n ) ], straight: true, wide: rib, high: thick } );

	}
	const right: Point[] = [], m = 26;
	for ( let k = 0; k <= m; k ++ ) { const y = 0.5 * rim + ( top - rim ) * k / m; right.push( [ Math.max( 0, clearAt( o, y, 0.5 * rim ) ), y ] ); }
	const ring = [ ...right, ...right.slice().reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ];
	out.push( { line: [ ...ring, ring[ 0 ] ], straight: true, wide: rim, high: thick } );
	return out;

}

export function fillingIn( s: Structure, o: Opening, kit: Filling ): void {

	const { hole, along, out } = o, high = hole.head - hole.foot, middle = o.at;
	if ( kit.as === 'rope' ) {

		const { strand, every, askew, off } = kit, arc = outlineOf( { as: hole.arch ?? 'arc', wide: hole.wide, rise: hole.rise ?? hole.wide / 2 }, off, 0.05 ).map( ( [ x, y ] ): Point => [ x, y + high ] ), right: Point[] = [ [ hole.wide / 2 + off, 0 ], ...arc ], line = [ ...right, ...right.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ], run = [ 0 ], one = isFar( s ) ? { ...strand, fine: 0.03 / ( s.bearing.coarse ?? 1 ) } : strand;
		for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( line[ i ][ 0 ] - line[ i - 1 ][ 0 ], line[ i ][ 1 ] - line[ i - 1 ][ 1 ] ) );
		const n = Math.max( 3, Math.round( run[ run.length - 1 ] / every ) );
		for ( let k = 0, i = 1; k < n; k ++ ) {

			const l = ( k + 0.5 ) * run[ run.length - 1 ] / n;
			while ( i < line.length - 1 && run[ i ] < l ) i ++;
			const [ a, b ] = [ line[ i - 1 ], line[ i ] ], d = Math.max( 1e-9, run[ i ] - run[ i - 1 ] ), t = ( l - run[ i - 1 ] ) / d, way = Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ) + askew;
			s.place( carved( s, 'rope', one, 3 ), from( from( middle, along, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, Y, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ), out, kit.out ), [ along[ 0 ] * Math.cos( way ), Math.sin( way ), along[ 2 ] * Math.cos( way ) ], out, { older: jog( s, 0.06 ) } );

		}
		return;

	}
	if ( kit.as === 'blind' ) {

		const { of, set, door } = kit, own = { ...hole, at: 0, foot: 0, head: high }, at = from( middle, out, - set ), low = { at: 0, wide: door?.wide ?? 0, foot: 0, head: door?.high ?? 0, rise: door?.rise ?? 0, arch: 'tudor' as const }, area: Area = { corners: outlineIn( own, 0.03, 0.001 ), holes: door ? [ outlineIn( low, 0, 0.001 ).map( ( [ x, y ] ) => [ x, Math.max( - 0.02, y ) ] as const ) ] : [] };
		fieldLaid( s, 'blind', of, { at, along, up: Y, out }, area );
		if ( door ) opened( s, { ...o, at, thick: 0.4, hole: low }, door.kit );
		return;

	}
	if ( kit.as === 'screen' ) {

		const shape = evened( { ...hole, at: 0, head: high, foot: 0 } ), key = keyed( shape );
		let all = SCREENS.get( kit );
		if ( ! all ) SCREENS.set( kit, all = new Map() );
		let one = all.get( key );
		if ( ! one ) all.set( key, one = { ...kit.look, form: { kind: 'pierced', of: strokesOf( kit, shape ), thick: kit.thick } } );
		const n = seenBy( s, one ), at = from( middle, out, - kit.set - kit.thick / 2 );
		s.place( s.kind( `screen ${ key }`, [], 1, ( mesh, own ) => growCarved( mesh, n, own ), n ), at, along, Y, { older: jog( s, 0.05 ) } );
		if ( kit.behind ) {

			// (panes of glass, or only the dark of the room)
			const { surface, colours } = kit.behind, top = high + ( hole.arch ? hole.rise ?? 0 : 0 ), stars = starsOf( kit.plan ), panes: Inlay = { surface, size: [ hole.wide, top ], tints: colours.map( ( c ) => ( { colours: [ c ], rough: 0.12 } ) ), bed: { surface, colour: colours[ 0 ], deep: 0.004 }, joint: 0, edge: [ 0, 0 ], leans: 0.01, differ: 0.2, pieces: [] }, pieces: Array<Inlay[ 'pieces' ][ number ]> = [];
			const nx = Math.ceil( hole.wide / stars.size[ 0 ] / 2 ) + 1, ny = Math.ceil( top / stars.size[ 1 ] ) + 1;
			for ( let j = 0; j < ny; j ++ ) for ( let i = - nx; i <= nx; i ++ ) stars.pieces.forEach( ( p, k ) => pieces.push( { line: p.line.map( ( [ x, y ] ): Point => [ x + i * stars.size[ 0 ], y + ( j + 0.5 ) * stars.size[ 1 ] - top / 2 ] ), tint: ( Math.max( 0, p.kind ) + ( p.star ? 0 : k * 7 + ( i + nx ) * 3 + j * 5 ) ) % colours.length } ) );
			s.place( s.kind( `panes ${ key }`, [ keyed( [ kit.plan, colours ] ) ], 1, ( mesh, own ) => growInlay( mesh, { ...panes, pieces }, own, { flat: true, within: ( x, y ) => Math.min( y + top / 2, clearAt( shape, y + top / 2, 0.01 ) - Math.abs( x ) ) } ), panes ), from( from( at, Y, top / 2 ), out, - kit.thick / 2 - 0.012 ), along, Y );

		}
		return;

	}
	if ( kit.as === 'latticed' ) {

		const { frame, lattice: n, set } = kit, b = frame.size[ 1 ], top = high, base = from( middle, out, kit.out - set ), w = hole.wide / 2, put = ( x0: number, y0: number, x1: number, y1: number, up: Vec ) => stave( s, 'lattice frame', frame, from( base, along, x0, Y, y0 ), from( base, along, x1, Y, y1 ), up );
		for ( const e of [ - 1, 1 ] ) put( e * ( w - b / 2 ), 0, e * ( w - b / 2 ), top, along );
		for ( const y of [ b / 2, 0.36 * top, top - b / 2 ] ) put( - w + b, y, w - b, y, Y );
		lattice( s, n, from( base, Y, 0.18 * top ), along, 2 * w - 2 * b, 0.36 * top - b );
		lattice( s, n, from( base, Y, 0.68 * top - b / 4 ), along, 2 * w - 2 * b, 0.64 * top - 1.5 * b );
		return;

	}
	const { lattice: n, frame, board, crown, bracket, out: by, low } = kit, w = hole.wide / 2 + 0.12, y0 = - 0.12, y1 = high + 0.1, b = frame.size[ 1 ], P = ( x: number, y: number, z: number ): Vec => from( from( middle, along, x, Y, y ), out, z ), left: Vec = [ - along[ 0 ], 0, - along[ 2 ] ];
	// (the floor on its brackets, the roof with its row of teeth)
	stave( s, 'oriel floor', board, P( - w - 0.05, y0 - 0.04, by / 2 ), P( w + 0.05, y0 - 0.04, by / 2 ), Y, [ 0.08, by + 0.12 ] );
	for ( const x of [ - w + 0.12, 0, w - 0.12 ] ) s.place( timber( s, 'oriel bracket', bracket, 2 ), P( x, y0 - 0.08, 0 ), out, Y, { size: by / 0.6 } );
	stave( s, 'oriel roof', board, P( - w - 0.14, y1 + 0.05, by / 2 + 0.05 ), P( w + 0.14, y1 + 0.05, by / 2 + 0.05 ), Y, [ 0.07, by + 0.26 ] );
	const teeth = Math.max( 3, Math.round( 2 * w / crown.size[ 0 ] ) ), side = Math.max( 1, Math.round( by / crown.size[ 0 ] ) ), size = 2 * w / teeth / crown.size[ 0 ];
	for ( let i = 0; i < teeth; i ++ ) { s.place( timber( s, 'oriel crown', crown, 2 ), P( ( i + 0.5 ) * 2 * w / teeth - w, y1 + 0.085, by + 0.06 ), along, Y, { size } ); s.place( timber( s, 'oriel crown', crown, 2 ), P( ( i + 0.5 ) * 2 * w / teeth - w, y1 + 0.03, by + 0.12 ), along, [ 0, - 1, 0 ], { size: 0.62 * size } ); }
	for ( const e of [ - 1, 1 ] ) for ( let i = 0; i < side; i ++ ) s.place( timber( s, 'oriel crown', crown, 2 ), P( e * ( w + 0.05 ), y1 + 0.085, ( i + 0.5 ) * by / side ), e > 0 ? [ - out[ 0 ], 0, - out[ 2 ] ] : out, Y, { size: by / side / crown.size[ 0 ] } );
	// (three fields across the front, one on each side: a board below, lattice over it, a shutter's height, lattice)
	const fields = Math.max( 2, Math.round( 2 * w / 0.85 ) ), xs = Array.from( { length: fields + 1 }, ( _, k ) => - w + b / 2 + ( 2 * w - b ) * k / fields ), levels = [ y0, y0 + low, y0 + low + 0.62 * ( y1 - y0 - low ), y1 ];
	for ( const x of xs ) stave( s, 'oriel post', frame, P( x, y0, by - b / 2 ), P( x, y1, by - b / 2 ), along );
	for ( const e of [ - 1, 1 ] ) stave( s, 'oriel post', frame, P( e * ( w - b / 2 ), y0, b / 2 ), P( e * ( w - b / 2 ), y1, b / 2 ), along );
	for ( const y of levels.map( ( v, k ) => v + ( k ? k === levels.length - 1 ? - b / 2 : 0 : b / 2 ) ) ) { stave( s, 'oriel rail', frame, P( - w, y, by - b / 2 + 0.004 ), P( w, y, by - b / 2 + 0.004 ), Y ); for ( const e of [ - 1, 1 ] ) stave( s, 'oriel rail', frame, P( e * ( w - b / 2 + 0.004 ), y, 0 ), P( e * ( w - b / 2 + 0.004 ), y, by - b ), Y ); }
	for ( let k = 1; k <= fields; k ++ ) {

		const x = ( xs[ k ] + xs[ k - 1 ] ) / 2, l = xs[ k ] - xs[ k - 1 ] - b;
		stave( s, 'oriel panel', board, P( x - l / 2, y0 + low / 2, by - b / 2 - 0.01 ), P( x + l / 2, y0 + low / 2, by - b / 2 - 0.01 ), out, [ 0.025, low - b ] );
		for ( const q of [ 1, 2 ] ) lattice( s, n, P( x, ( levels[ q ] + levels[ q + 1 ] ) / 2, by - b / 2 ), along, l, levels[ q + 1 ] - levels[ q ] - b );

	}
	for ( const e of [ - 1, 1 ] ) {

		const way = e > 0 ? [ - out[ 0 ], 0, - out[ 2 ] ] as Vec : out, l = by - 2 * b, x = e * ( w - b / 2 );
		stave( s, 'oriel panel', board, P( x, y0 + low / 2, b ), P( x, y0 + low / 2, by - b ), e > 0 ? along : left, [ 0.025, low - b ] );
		for ( const q of [ 1, 2 ] ) lattice( s, n, P( x, ( levels[ q ] + levels[ q + 1 ] ) / 2, by / 2 ), way, l, levels[ q + 1 ] - levels[ q ] - b );

	}

}
