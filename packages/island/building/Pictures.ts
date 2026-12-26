// Pictures in bands as what a building is covered with: a tablet in a panel, a strip along a door or over its arch,
// a whole face of a wall with the joints of its blocks running through the figures, the drums of a column, and a
// beast put together of its own bricks that stands on the wall by itself.
//
// What stands in the bands is told as rows of figures ( render/building/plan/Registers.ts ) and how they are made as
// one more number or two: raised, sunk or painted, how deep, how worn. A stone, a glaze or a plaster is only the look
// they are cut in, so the same row serves a temple's wall, a border of glazed brick and a painted cornice.
import { type Area, type Carved, type Carving, type Figure, type Palette, type PictureRow, type Point, type Relieved, type Stroke, type Structure, bent, boundsOf, faded, jointed, laid, registered, signed } from '../../render/building.ts';
import { mulberry32 } from '../../render/data.ts';
import { carved, from, jog } from './Laying.ts';
import type { Flat } from './Skins.ts';

type Look = Omit<Carved, 'form'>;
/** `size`: how wide and how high one of it is, metres; `rows`: from the top down, or `signs`: columns of signs so high; `colours`: without them it is bare stone; `joints`: courses so high of pieces so long go through it; `step`: how fine it is worked out, metres. */
export interface Picture { size: readonly [ number, number ]; rows?: readonly PictureRow[]; signs?: number; boxed?: boolean; relief: Relieved; colours?: Palette; joints?: readonly [ high: number, long: number ]; step?: number }
/** A face covered with a picture again and again: as slabs so thick. */
export interface Pictured { as: 'pictured'; name: string; of: Picture; look: Look; thick: number; variants?: number }

const tidy = ( v: number, by = 0.002 ) => Math.round( v / by ) * by, STROKES = new WeakMap<Picture, Map<number, Stroke[]>>();
/** What is drawn of a picture, its middle at 0; another `seed` changes its signs. */
function strokesOf( picture: Picture, seed: number ): Stroke[] {

	let all = STROKES.get( picture );
	if ( ! all ) STROKES.set( picture, all = new Map() );
	const has = all.get( seed );
	if ( has ) return has;
	const { size, rows, signs = 0, boxed, relief, joints } = picture, next = mulberry32( seed * 7919 + 13 ), out = rows ? registered( size, rows, relief, next ) : signed( size, signs, relief, next, boxed );
	if ( joints ) out.push( ...jointed( size, joints, 0.003, 0.006 ) );
	all.set( seed, out );
	return out;

}
const cut = ( { relief, colours, step }: Picture, on: Carving[ 'on' ], of: Stroke[], more: Partial<Carving> = {} ): Carving => ( { on, of, ...colours && { paints: faded( colours, relief.worn ), ground: 0 }, ...step !== undefined && { step }, ...more } );

/** A slab with a picture on it; `over`: bent round a circle so far below its middle, one stone of an arch. */
export function tablet( look: Look, picture: Picture, thick: number, { seed = 1, over = 0 }: { seed?: number; over?: number } = {} ): Carved {

	const [ w, h ] = picture.size, of = strokesOf( picture, seed ), k = ( y: number ) => over ? ( over + y ) / over : 1, drop = ( x: number, y: number ) => over ? ( over + y ) * Math.cos( x / over ) - over : y, n = over ? 5 : 1;
	const rim = ( y: number, back = false ): Point[] => { const all = Array.from( { length: n + 1 }, ( _, i ): Point => { const x = ( i / n - 0.5 ) * ( w - 0.004 ); return [ tidy( over ? ( over + y ) * Math.sin( x / over ) : x * k( y ) ), tidy( drop( x, y ) ) ]; } ); return back ? all.reverse() : all; };
	return { ...look, form: { kind: 'sawn', straight: true, thick, line: [ ...rim( - h / 2 ), ...rim( h / 2, true ) ] }, carved: [ cut( picture, 'front', over ? bent( of, over ) : of ) ] };

}
/** A drawing round a drum of a column one metre thick at its foot, `long` high: so many times about. */
export const roundDrum = ( picture: Picture, long: number, times: number, seed: number ): Carving => cut( picture, 'round', laid( strokesOf( picture, seed ), { at: [ 0, long / 2 ] } ), { times } );
/** A drawing along the side of a beam, again and again. */
export const alongBeam = ( picture: Picture, on: 'front' | 'back', seed = 1 ): Carving => cut( picture, on, strokesOf( picture, seed ), { every: picture.size[ 0 ] } );

/** A figure alone, `high` from its foot to its top and its middle at 0, that stands out of whatever is behind it; nothing of a ground is left round it. */
export function alone( look: Look, { of, high: tall, wide }: Figure, high: number, { colours, relief, thick, joints, flip = false }: { colours: Palette; relief: Relieved; thick: number; joints?: Picture[ 'joints' ]; flip?: boolean } ): Carved {

	const size = high / tall, own = laid( of, { at: [ 0, - high / 2 ], size, flip } ), deep = relief.deep;
	const up = own.map( ( s, i ): Stroke => ( { ...s, high: deep * of[ i ].high, lift: s.cut ? undefined : 0.5 } ) );
	if ( joints ) up.push( ...jointed( [ wide * size, high ], joints, 0.003, 0.005 ) );
	return { ...look, form: { kind: 'pierced', thick, of: own.filter( ( s ) => ! s.cut ).map( ( s ): Stroke => ( { ...s, high: 0, lift: 1, paint: undefined } ) ) }, carved: [ { on: 'front', of: up, paints: faded( colours, relief.worn ), ground: 1 } ] };

}

/** What of an outline lies within another one that is convex, both against the clock. */
const clipped = ( line: readonly Point[], by: Area[ 'corners' ] ): Point[] => by.reduce( ( left: Point[], a, i ) => {

	const b = by[ ( i + 1 ) % by.length ], side = ( p: Point ) => ( b[ 0 ] - a[ 0 ] ) * ( p[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( p[ 0 ] - a[ 0 ] );
	return left.flatMap( ( p, k ): Point[] => { const q = left[ ( k + 1 ) % left.length ], u = side( p ), v = side( q ), cross: Point[] = u * v < - 1e-12 ? [ [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * u / ( u - v ), p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * u / ( u - v ) ] ] : []; return u >= - 1e-9 ? [ p, ...cross ] : cross; } );

}, [ ...line ] );
const areaOf = ( line: readonly Point[] ) => Math.abs( line.reduce( ( t, [ x, y ], i ) => { const [ u, v ] = line[ ( i + 1 ) % line.length ]; return t + x * v - u * y; }, 0 ) / 2 );

/** Covers a face with a picture: side by side so many as go into it, each a little larger or smaller for it, one row over the other from its foot; a door or a window is cut out of it. */
export function picturedOn( s: Structure, { at, along, up, out, area }: Flat, { name, of: picture, look, thick, variants = 2 }: Pictured ): void {

	const [ a0, a1, b0, b1 ] = boundsOf( area ), [ w, h ] = picture.size, across = Math.max( 1, Math.round( ( a1 - a0 ) / w ) ), size = tidy( ( a1 - a0 ) / across / w, 0.001 ), rows = Math.max( 1, Math.ceil( ( b1 - b0 ) / h / size - 0.08 ) ), W = ( a1 - a0 ) / across, H = h * size;
	for ( let k = 0; k < rows; k ++ ) for ( let i = 0; i < across; i ++ ) {

		const x = a0 + ( i + 0.5 ) * W, y = b0 + ( k + 0.5 ) * H, whole: Point[] = [ [ x - W / 2, y - H / 2 ], [ x + W / 2, y - H / 2 ], [ x + W / 2, y + H / 2 ], [ x - W / 2, y + H / 2 ] ], line = clipped( whole, area.corners );
		if ( line.length < 3 || areaOf( line ) < 0.02 ) continue;
		const own = ( [ u, v ]: readonly [ number, number ] ): Point => [ tidy( ( u - x ) / size, 0.01 ), tidy( ( v - y ) / size, 0.01 ) ], holes = area.holes.filter( ( o ) => Math.max( ...o.map( ( p ) => p[ 0 ] ) ) > x - W / 2 && Math.min( ...o.map( ( p ) => p[ 0 ] ) ) < x + W / 2 && Math.max( ...o.map( ( p ) => p[ 1 ] ) ) > y - H / 2 && Math.min( ...o.map( ( p ) => p[ 1 ] ) ) < y + H / 2 ).map( ( o ) => o.map( own ) );
		s.place( carved( s, name, { ...tablet( look, picture, thick / size, { seed: 1 + ( i + k ) % variants } ), form: { kind: 'sawn', straight: true, thick: tidy( thick / size ), line: line.map( own ), ...holes.length && { holes } } }, 1 ), from( from( at, along, x, up, y ), out, - thick / 2 ), along, up, { size, older: jog( s, 0.06 ) } );

	}

}
