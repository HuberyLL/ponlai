// Flights of steps of any height and any number of steps, laid of whatever they are made of.
//
// A flight is a slab with its steps on it, cast in one; or treads between two strings, with risers behind them or
// air; or the slab with a tread and a riser of something better laid over every step. The skeleton says where it
// begins and ends and how many steps there are ( plan/Stairs.ts finds that ), so the tread's depth comes out of it.
import type { Structure, ThinSheet, MadeVec as Vec } from '../../../packages/render/making.ts';
import type { StairFlight as Flight } from '../../../packages/render/building.ts';
import { type Look, type Member, drawn, oblong, strip } from './Drawn.ts';
import { type CoatedTimber, Y, jog, timber } from './Laying.ts';
import type { Wear } from './Wear.ts';

/** A plate or a board of one thickness, its front edge rounded by `round`. */
export interface Plate { look: Look; thick: number; round?: number; wear?: Wear; more?: Partial<ThinSheet> }
export interface StairKit {
	/** cast in one: how thick it is under its steps */
	slab?: Plate;
	/** laid on each step; `nose`: how far it stands out over the one below; `lip`: how far a tread of plate is folded down in front */
	tread?: Plate & { nose?: number; lip?: number };
	riser?: Plate;
	/** a tread of bars with air between them: how high and how thick one is, how far apart */
	grate?: { bar: Plate; high: number; apart: number };
	/** along both sides: the middle of its section lies on the line through the steps' edges, so far under it */
	string?: { member: Member; under: number; aside?: number };
	wood?: { tread: CoatedTimber; riser?: CoatedTimber; string: CoatedTimber; nose?: number };
}

const MADE = new WeakMap<object, Map<string, Member>>();
/** One member for each set of numbers, so that a part is known again. */
export function made( of: object, key: string, build: () => Member ): Member { let all = MADE.get( of ); if ( ! all ) MADE.set( of, all = new Map() ); let m = all.get( key ); if ( ! m ) all.set( key, m = build() ); return m; }

export function stepped( s: Structure, { from, to, wide, count, ramp, turn }: Flight, { slab, tread, riser, grate, string, wood }: StairKit ): void {

	const run = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), rise = ( to[ 1 ] - from[ 1 ] ) / count, deep = count > 1 ? run / ( count - 1 ) : 0.28;
	if ( ramp && slab ) {

		// ( a slab that leans, its ends upright )
		const climb = to[ 1 ] - from[ 1 ], w = slab.thick * Math.hypot( run, climb ) / run, d: Vec = [ ( to[ 0 ] - from[ 0 ] ) / run, 0, ( to[ 2 ] - from[ 2 ] ) / run ], side: Vec = [ d[ 2 ], 0, - d[ 0 ] ], at = ( b: number ): Vec => [ from[ 0 ] + side[ 0 ] * b, from[ 1 ], from[ 2 ] + side[ 2 ] * b ];
		if ( turn ) { const t = Math.tan( turn / 2 ), k = climb / run; drawn( s, 'ramp', made( slab, `ring ${ Math.round( wide * 1000 ) }`, () => [ strip( slab.look, oblong( - wide / 2, wide / 2, - slab.thick, 0 ), slab.wear, slab.round ?? 0.004, { fine: 0.05, along: 0.06, ...slab.more } ) ] ), from, to, [ - side[ 0 ], 0, - side[ 2 ] ], { variants: 3, cuts: [ [ t, k ], [ - t, k ] ] } ); return; }
		drawn( s, 'ramp', made( slab, `ramp ${ Math.round( run * 1000 ) } ${ Math.round( climb * 1000 ) }`, () => [ strip( slab.look, [ [ 0, - w ], [ run, climb - w ], [ run, climb ], [ 0, 0 ] ], slab.wear, slab.round ?? 0.004, { fine: 0.05, along: 0.06, ...slab.more } ) ] ), at( - wide / 2 ), at( wide / 2 ), d, { variants: 1 } );
		return;

	}
	if ( count > 1 && run < 0.01 ) return;
	const d: Vec = count > 1 ? [ ( to[ 0 ] - from[ 0 ] ) / run, 0, ( to[ 2 ] - from[ 2 ] ) / run ] : [ 0, 0, - 1 ], side: Vec = [ d[ 2 ], 0, - d[ 0 ] ], at = ( a: number, h: number, b = 0 ): Vec => [ from[ 0 ] + d[ 0 ] * a + side[ 0 ] * b, from[ 1 ] + h, from[ 2 ] + d[ 2 ] * a + side[ 2 ] * b ], key = `${ Math.round( deep * 1000 ) } ${ Math.round( rise * 10000 ) }`, half = wide / 2;
	if ( slab ) {

		// ( what is laid on the steps takes its thickness off them )
		const t = tread?.thick ?? 0, r = riser?.thick ?? 0, w = slab.thick * Math.hypot( deep, rise ) / deep, line: Array<readonly [ number, number ]> = [], under = ( a: number ) => a * rise / deep - w;
		// ( the last one stands a hair before the landing's own edge )
		const face = ( i: number ) => i * deep + r - ( i === count - 1 ? 0.0015 : 0 );
		for ( let i = 0; i < count; i ++ ) line.push( [ face( i ), Math.max( 0, i * rise - ( i ? t : 0 ) ) ], [ face( i ), ( i + 1 ) * rise - t ] );
		const end = ( count - 1 ) * deep;
		line.push( [ end + r + 0.002, count * rise - t ], [ end + r + 0.002, Math.min( under( end ), count * rise - t - 0.05 ) ] );
		// ( it comes out of the floor it starts from )
		if ( count > 1 && w * deep / rise < end ) line.push( [ Math.max( r, w * deep / rise ), 0 ] );
		drawn( s, 'flight', made( slab, `${ key } ${ count } ${ t } ${ r }`, () => [ strip( slab.look, line, slab.wear, slab.round ?? 0.004, { fine: 0.02, along: 0.06, ...slab.more } ) ] ), at( 0, 0, - half ), at( 0, 0, half ), d, { variants: 2 } );

	}
	for ( let i = 0; i < count - 1; i ++ ) {

		const a = i * deep, h = ( i + 1 ) * rise;
		if ( tread ) { const { nose = 0, lip = 0, thick, look, wear, round = 0.003, more } = tread, m = made( tread, key, () => [ strip( look, [ [ - nose, - thick - lip ], ...lip ? [ [ - nose + thick, - thick - lip ], [ - nose + thick, - thick ] ] as const : [], [ deep + ( riser || slab ? 0 : 0.01 ), - thick ], [ deep + ( riser || slab ? 0 : 0.01 ), 0 ], [ - nose, 0 ] ], wear, round, more ) ] ); drawn( s, 'tread', m, at( a, h, - half ), at( a, h, half ), d, { variants: 6 } ); }
		if ( grate ) {

			const { bar, high, apart } = grate, n = Math.max( 3, Math.round( deep / apart ) ), m = made( grate, key, () => Array.from( { length: n + 1 }, ( _, k ) => { const x = ( k + 0.5 ) * deep / ( n + 1 ); return strip( bar.look, oblong( x - ( k ? 0.5 : 1.2 ) * bar.thick, x + ( k ? 0.5 : 1.2 ) * bar.thick, - high, 0 ), bar.wear, 0.0006 ); } ) ), rods = made( grate, `rod ${ key }`, () => [ strip( bar.look, oblong( - 0.0025, 0.0025, - 0.006, 0 ), bar.wear, 0.001 ) ] );
			drawn( s, 'grating', m, at( a, h, - half ), at( a, h, half ), d, { variants: 2 } );
			for ( let b = - half + 0.05; b < half; b += 0.1 ) drawn( s, 'rod', rods, at( a, h, b ), at( a + deep, h, b ), [ - side[ 0 ], 0, - side[ 2 ] ] );

		}
		if ( wood ) { const { tread: board, nose = 0.03 } = wood; s.place( timber( s, 'tread', { ...board, size: [ 1, board.size[ 1 ], Math.round( ( deep + nose + 0.01 ) * 200 ) / 200 ] }, 12, Math.round( wide * 100 ) / 100 ), at( a + ( deep - nose + 0.01 ) / 2, h - board.size[ 1 ] / 2 ), side, Y, { older: jog( s, 0.12 ) } ); }

	}
	if ( riser ) { const m = made( riser, key, () => [ strip( riser.look, oblong( 0, riser.thick, tread ? 0 : 0, rise - ( tread?.thick ?? 0 ) ), riser.wear, riser.round ?? 0.001, riser.more ) ] ); for ( let i = 0; i < count; i ++ ) drawn( s, 'riser', m, at( i * deep - 0.0015, i * rise, - half ), at( i * deep - 0.0015, i * rise, half ), d, { variants: 6 } ); }
	if ( wood?.riser ) for ( let i = 0; i < count; i ++ ) s.place( timber( s, 'riser', { ...wood.riser, size: [ 1, wood.riser.size[ 1 ], Math.round( rise * 200 ) / 200 - wood.tread.size[ 1 ] ] }, 8, Math.round( wide * 100 ) / 100 ), at( i * deep + wood.riser.size[ 1 ] / 2, ( i + 0.5 ) * rise - wood.tread.size[ 1 ] / 2 ), side, [ - d[ 0 ], 0, - d[ 2 ] ], { older: jog( s, 0.12 ) } );
	const slope = rise / deep;
	// ( each looks out on its own side, so the one on the left is walked down: the second number of a section goes up only to the left of its way )
	if ( string && count > 1 ) for ( const e of [ - 1, 1 ] ) {

		const { member, under, aside = 0 } = string, b = e * ( half + aside ), up = Math.hypot( deep, rise ) / deep, low = at( - 0.05, rise - under * up - 0.05 * slope, b ), high = at( run, rise * count - under * up, b ), k = - e * slope;
		drawn( s, 'string', member, e > 0 ? high : low, e > 0 ? low : high, [ side[ 0 ] * e, 0, side[ 2 ] * e ], { cuts: [ [ 0, k ], [ 0, k ] ] } );

	}
	if ( wood && count > 1 ) for ( const e of [ - 1, 1 ] ) { const b = e * ( half + wood.string.size[ 2 ] / 2 - 0.004 ), long = Math.hypot( run + 0.1, ( run + 0.1 ) * slope ), under = 0.32 * wood.string.size[ 1 ]; s.place( timber( s, 'string', wood.string, 4, Math.round( long * 100 ) / 100 ), at( ( run + 0.02 ) / 2 - 0.02, rise + ( run / 2 ) * slope - under, b ), [ d[ 0 ], slope, d[ 2 ] ], Y, { older: jog( s, 0.1 ) } ); }

}
