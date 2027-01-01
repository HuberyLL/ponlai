// A pipe one blows: a tube with a row of openings along it, across the lips or at its end, bound with thread or not.
import { type HeldItem as Item, type Placed, type Point } from '../../../../packages/render/making.ts';
import { silkCord } from '../Looks.ts';
import { type Hung, type Look, type Pieces, type Stuff, made, trailing, twice } from './Kit.ts';

export interface Pipe {
	long: number;
	/** radii at shares of its length, a bamboo's knots with them, and how wide it is bored */
	line: readonly Point[];
	bore: number;
	of: Look;
	/** where its openings are, shares, and how large: the first is blown across */
	holes: ReadonlyArray<readonly [ share: number, r: number ]>;
	caps?: Stuff;
	/** thread wound round it, so broad, at these shares */
	bound?: { dye: Hung[ 'dye' ]; at: readonly number[]; wide: number };
	hung?: Hung;
}
export function pipeOf( { long, line, bore, of, holes, caps, bound, hung }: Pipe ): Item {

	const r = ( t: number ) => { const i = Math.max( 1, line.findIndex( ( p ) => p[ 0 ] >= t ) ), [ a, b ] = [ line[ i - 1 ], line[ i ] ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( t - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ); }, ends = [ line[ 0 ][ 1 ], line[ line.length - 1 ][ 1 ] ];
	const tube: Placed = { form: { kind: 'turned', line: [ [ 0, 0 ], ...twice( [ 0, ends[ 0 ] ] ), ...line.slice( 1, - 1 ).map( ( [ t, w ] ): Point => [ t * long, w ] ), ...twice( [ long, ends[ 1 ] ] ), [ long, 0 ] ] } }, bored: Placed = { form: { kind: 'turned', line: twice( [ - 0.01, 0 ], [ - 0.01, bore ], [ long + 0.01, bore ], [ long + 0.01, 0 ] ) }, less: true };
	const pieces: Pieces = { pipe: made( of, { kind: 'joined', of: [ tube, bored, ...holes.map( ( [ t, w ] ): Placed => ( { form: { kind: 'turned', line: twice( [ 0, 0 ], [ 0, w ], [ 0.03, 1.1 * w ], [ 0.03, 0 ] ) }, turn: [ 0, - Math.PI / 2, 0 ], at: [ t * long, 0, 0 ], less: true, soft: 0.0006 } ) ) ] }, { room: [ 1.02 * long, 0.05, 0.05 ], net: 0.0007, edge: 0.6 } ) };
	if ( caps ) pieces.caps = { ...made( caps, { kind: 'turned', hollow: true, line: twice( [ - 0.0014, bore ], [ - 0.0014, Math.max( ...ends ) + 0.0012 ], [ 0.016, Math.max( ...ends ) + 0.0012 ], [ 0.016, Math.min( ...ends ) - 0.0006 ], [ 0.0002, Math.min( ...ends ) - 0.0006 ], [ 0.0002, bore ] ) }, { edge: 0.4 } ), times: [ { at: [ 0, 0, 0 ] }, { at: [ long, 0, 0 ], turn: [ 0, Math.PI, 0 ] } ] };
	bound?.at.forEach( ( t, k ) => { const step = 0.0009, x = t * long; pieces[ `bound${ k }` ] = { by: 'winding', of: silkCord( bound.dye, 0.0009 ), on: [ 'pipe' ], round: { from: [ x - bound.wide / 2, 0, 0 ], to: [ x + bound.wide / 2, 0, 0 ], up: [ 0, - 1, 0 ], passes: [ { at: 0.0005, step, turns: Math.floor( bound.wide / step ) - 1 } ] } }; } );
	if ( hung ) { const w = r( 0.97 ); pieces.loop = { by: 'laying', of: silkCord( hung.dye, 0.0014 ), line: Array.from( { length: 15 }, ( _, k ) => { const a = 2 * Math.PI * k / 14; return [ 0.955 * long, - ( w + 0.0008 ) * Math.cos( a ), ( w + 0.0008 ) * Math.sin( a ) ] as const; } ) }; Object.assign( pieces, trailing( 'tassel', hung, [ 0.955 * long, - w - 0.0004, 0 ], - 0.9, - w ) ); }
	return { pieces, down: [ 0, 0, - 1 ], grips: { hand: { from: [ 0.5 * long, 0, 0 ], to: [ 0.62 * long, 0, 0 ], palm: [ 0, 1, 0 ], pinched: true, worn: 0.2 } } };

}
