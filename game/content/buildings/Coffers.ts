// Vaults and domes cast over a mould of sunk panels: each panel steps back in frames, one within the other, so
// that the shell is thin and yet does not look it. Under a dome they grow smaller toward the top as the faces
// between them draw together.
//
// A panel is one piece with its frame, cut to the place it fills on the vault's face ( plan/Vaults.ts ).
import type { Placed, Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Vault, vaultOf } from '../../../packages/render/building.ts';
import { carved, jog } from './Laying.ts';
import type { Stone } from './Orders.ts';

/** `across`: how many panels to one course, all the way round or along the vault; `rows`: how many courses from the springing to where they end, a share of the way up ( `upto` ), over which the face is plain. `rib`: how broad the frame round a panel is, a share of it; `steps` back, each so deep, metres. `gap`: the joint round a piece, half of it, metres; less than nothing where one sheet laps over the next. */
export interface CofferKit { as: 'coffers'; stone: Stone; plain: Stone; across: number; rows: number; upto?: number; shape: 'square' | 'octagon'; rib: number; steps: number; deep: number; thick: number; gap?: number; variants?: number }
const tidy = ( v: number, by = 0.005 ) => Math.round( Math.round( v / by ) * by * 1000 ) / 1000, less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; }, cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

export function coffered( s: Structure, vault: Vault, { stone, plain, across, rows, upto = 1, shape, rib, steps, deep, thick, gap = 0.003, variants = 2 }: CofferKit, seen: 'inside' | 'outside' = 'inside' ): void {

	for ( const { patch, faces, away = false } of vaultOf( vault, { outside: seen === 'outside' } ).shells ) {

		const at = ( i: number, v: number ) => patch( i / across, v ), broad = ( v: number ) => Math.hypot( ...less( at( 1, v ), at( 0, v ) ) ), climb = ( a: number, b: number ) => { let l = 0; for ( let k = 0; k < 8; k ++ ) l += Math.hypot( ...less( at( 0, a + ( b - a ) * ( k + 1 ) / 8 ), at( 0, a + ( b - a ) * k / 8 ) ) ); return l; }, all = climb( 0, 1 );
		// ( each course is as high as it is broad, times what makes them end where they are to )
		const levels = ( k: number ): number[] => { const out = [ 0 ]; for ( let j = 0; j < rows; j ++ ) out.push( out[ j ] + k * broad( out[ j ] ) / all ); return out; };
		let low = 0.1, high = 4;
		for ( let k = 0; k < 30; k ++ ) { const m = ( low + high ) / 2; if ( levels( m )[ rows ] < upto ) low = m; else high = m; }
		const rings = levels( low ), n = upto < 0.999 ? Math.max( 1, Math.round( climb( upto, 1 ) / Math.max( 0.8, broad( upto ) ) ) ) : 0;
		for ( let j = 1; j <= n; j ++ ) rings.push( upto + ( 1 - upto ) * j / n );
		for ( let j = 1; j < rings.length; j ++ ) for ( let i = 0; i < across; i ++ ) {

			const [ a, b, c, d ] = [ at( i, rings[ j - 1 ] ), at( i + 1, rings[ j - 1 ] ), at( i + 1, rings[ j ] ), at( i, rings[ j ] ) ], mid = [ 0, 1, 2 ].map( ( e ) => ( a[ e ] + b[ e ] + c[ e ] + d[ e ] ) / 4 ) as Vec, up = [ 0, 1, 2 ].map( ( e ) => ( c[ e ] + d[ e ] - a[ e ] - b[ e ] ) / 2 ) as Vec;
			let x = unit( less( b, a ) );
			const y = unit( up.map( ( v, e ) => v - dot( up, x ) * x[ e ] ) as Vec );
			if ( ( dot( cross( x, y ), less( faces, mid ) ) < 0 ) !== away ) x = [ - x[ 0 ], - x[ 1 ], - x[ 2 ] ];
			const w0 = tidy( Math.hypot( ...less( b, a ) ) / 2 - gap ), w1 = tidy( Math.hypot( ...less( c, d ) ) / 2 - gap ), h = tidy( Math.hypot( ...up ) / 2 - gap ), sunk = j <= rows, outline: Point[] = [ [ - w0, - h ], [ w0, - h ], [ w1, h ], [ - w1, h ] ];
			const small = Math.min( w0, w1, h ), of: Placed[] = [ { form: { kind: 'sawn', straight: true, thick, line: outline }, at: [ 0, 0, - thick / 2 ] } ];
			if ( sunk ) for ( let k = 0; k < steps; k ++ ) { const by = small * ( rib + k * 0.13 ), [ p, q, r ] = [ w0 - by, w1 - by, h - by ].map( ( v ) => tidy( v ) ), cut = 0.42 * Math.min( p, q, r ), line: Point[] = shape === 'square' ? [ [ - p, - r ], [ p, - r ], [ q, r ], [ - q, r ] ] : [ [ - p + cut, - r ], [ p - cut, - r ], [ p, - r + cut ], [ q, r - cut ], [ q - cut, r ], [ - q + cut, r ], [ - q, r - cut ], [ - p, - r + cut ] ]; of.push( { form: { kind: 'sawn', straight: true, thick: 1, line }, at: [ 0, 0, 0.5 - ( k + 1 ) * deep ], less: true, soft: 0.004 } ); }
			// ( between octagons a small square stands on its corner )
			if ( sunk && shape === 'octagon' ) for ( const [ e, g ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] ) of.push( { form: { kind: 'box', size: [ 0.42 * small, 0.42 * small, 2 * deep ] }, at: [ e * ( g < 0 ? w0 : w1 ), g * h, 0 ], turn: [ 0, 0, Math.PI / 4 ], less: true, soft: 0.004 } );
			s.place( carved( s, sunk ? 'coffer' : 'plain shell', { ...sunk ? stone : plain, form: { kind: 'joined', of } }, variants ), mid, x, y, { older: jog( s, 0.15 ) } );

		}

	}

}
