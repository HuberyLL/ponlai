// Flat things with a drawing over the whole of a face: the leaves of a great gate, a square pillar, a slab of a wall, a
// cabinet of stone. One gives the size and how the face is divided ( Patterns.ts ), and the drawing is made for that
// size: on a leaf twice as wide the beast's face grows bodies to its sides and is not pulled broad.
import { type Carved, type Carving, type DrawnStroke as Stroke, type Placed, type Point, laid } from '../../../packages/render/making.ts';
import { type Thing, thing } from './Put.ts';
import { type Layout, spread } from './Patterns.ts';

type Look = Omit<Carved, 'form' | 'carved'>;

/** A slab that stands, its foot at 0, with a drawing on its front, its back and both its edges where one is said. */
export function slabOf( look: Look, [ wide, high, deep ]: readonly [ number, number, number ], { front, back, edges }: { front?: Layout; back?: Layout; edges?: Layout } ): Thing {

	const on = ( side: Carving[ 'on' ], layout: Layout | undefined, box: Point, turn = 0 ): Carving[] => layout ? [ { on: side, of: laid( spread( layout, box ), { turn } ) } ] : [];
	// ( a slab is drawn lying along x: its height runs along x, so that where it is worn and wet follows its height )
	const slab: Carved = { ...look, form: { kind: 'box', size: [ high, wide, deep ] }, carved: [ ...on( 'front', front, [ wide, high ], - Math.PI / 2 ), ...on( 'back', back, [ wide, high ], Math.PI / 2 ), ...on( 'top', edges, [ deep, high ], - Math.PI / 2 ), ...on( 'under', edges, [ deep, high ], - Math.PI / 2 ) ] };
	return thing( high, { ...slab, form: { kind: 'joined', of: [ { form: slab.form, carved: slab.carved, at: [ 0, high / 2, 0 ], turn: [ 0, 0, Math.PI / 2 ] } ] }, carved: undefined } );

}

/** Two leaves that meet in the middle, one drawing over both: its two halves meet in the seam. `gap`: how far they stand apart, metres. `studs`: rows of round knobs over the field's border. */
export function leavesOf( look: Look, [ wide, high, thick ]: readonly [ number, number, number ], layout: Layout, { gap = 0.012, back }: { gap?: number; back?: Layout } = {} ): Thing {

	const drawing = spread( layout, [ wide, high ] ), behind = back && spread( back, [ wide, high ] ), w = wide / 2 - gap / 2, leaf = ( e: 1 | - 1 ): Placed => ( { form: { kind: 'box', size: [ w, high, thick ] }, at: [ e * ( w + gap ) / 2, high / 2, 0 ], carved: [ { on: 'front', of: laid( drawing, { at: [ - e * ( w + gap ) / 2, 0 ] } ) }, ...behind ? [ { on: 'back' as const, of: laid( behind, { at: [ e * ( w + gap ) / 2, 0 ] } ) } ] : [] ] } );
	return thing( high, ...[ - 1, 1 ].map( ( e ): Carved => ( { ...look, form: { kind: 'joined', of: [ leaf( e as 1 | - 1 ) ] } } ) ) );

}

/** What stands under or on a square pillar: courses from its foot up, each so high and so far out over the shaft, sloping to the next where `to` says. */
export type Mouldings = ReadonlyArray<{ high: number; out: number; to?: number; of?: Layout }>;
/** A square pillar: a foot, a shaft of blocks with a drawing on all four sides, and a cap. */
export function pillarOf( look: Look, { wide, high, foot, cap, shaft, blocks }: { wide: number; high: number; foot: Mouldings; cap: Mouldings; shaft: Layout; /** in how many blocks the shaft is */ blocks: number } ): Thing {

	const tall = ( m: Mouldings ) => m.reduce( ( t, q ) => t + q.high, 0 ), free = high - tall( foot ) - tall( cap ), parts: Carved[] = [];
	const course = ( { high: h, out, to = out, of }: Mouldings[ number ], y: number ): Carved => {

		const a = wide / 2 + out, b = wide / 2 + to, corner = ( r: number ): Point[] => [ [ - r, r ], [ r, r ], [ r, - r ], [ - r, - r ] ];
		// ( one that slopes is a pyramid cut off: turned on a square section )
		const form: Placed = a === b ? { form: { kind: 'box', size: [ h, 2 * a, 2 * a ] }, turn: [ 0, 0, Math.PI / 2 ], at: [ 0, y + h / 2, 0 ], ...of && { carved: sides( spread( of, [ 2 * a, h ] ) ) } } : { form: { kind: 'turned', straight: true, line: [ [ - h / 2, a ], [ - h / 2, a ], [ h / 2, b ], [ h / 2, b ] ], section: corner( 1 ).flatMap( ( p ) => [ p, p ] ) }, turn: [ 0, 0, Math.PI / 2 ], at: [ 0, y + h / 2, 0 ] };
		return { ...look, form: { kind: 'joined', of: [ form ] } };

	};
	const sides = ( of: Stroke[] ): Carving[] => [ { on: 'front', of: laid( of, { turn: - Math.PI / 2 } ) }, { on: 'back', of: laid( of, { turn: Math.PI / 2 } ) }, { on: 'top', of: laid( of, { turn: - Math.PI / 2 } ) }, { on: 'under', of: laid( of, { turn: - Math.PI / 2 } ) } ];
	let y = 0;
	for ( const m of foot ) { parts.push( course( m, y ) ); y += m.high; }
	const whole = spread( shaft, [ wide, free ] ), each = free / blocks;
	for ( let k = 0; k < blocks; k ++ ) {

		// ( each block has its own piece of the one drawing )
		const mine = laid( whole, { at: [ 0, free / 2 - ( k + 0.5 ) * each ] } );
		parts.push( { ...look, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ each - 0.003, wide, wide ] }, turn: [ 0, 0, Math.PI / 2 ], at: [ 0, y + each / 2, 0 ], carved: sides( mine ) } ] } } );
		y += each;

	}
	for ( const m of cap ) { parts.push( course( m, y ) ); y += m.high; }
	return thing( high, ...parts );

}
