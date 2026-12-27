// The crowds on the walls of both halves: handfuls of carved people and beasts, each a list from which a band takes
// one after another so that no two alike stand beside each other ( Building.ts ). What they are made of comes from outside.
//
// They are nobody by name: dancers, guards, people who bring something, people who sit.
import type { Carved, Placed } from '../../../../packages/render/making.ts';
import { type Garb, STANCES, elephant, goose, horse, lion, mirrored, monster, person, rearing, sizedAs } from '../../../../packages/render/building.ts';

export type Look = Omit<Carved, 'form'>;
/** Something carved out of one stone; `fine`: how closely it is told, metres of it as it is drawn. */
export const cut = ( look: Look, of: readonly Placed[], fine = 0.011, more: Partial<Look> = {} ): Carved => ( { ...look, chips: undefined, edge: 0.004, wears: 0.02, ...more, fine, form: { kind: 'joined', of, soft: 0 } } );

type Way = keyof typeof STANCES;
/** Who they are: how they stand and what they wear. */
const PEOPLE = {
	/** those who stand on the walls of a tower of the north and of the south: women who lean, guards, dancers */
	graces: [ [ 'leaning', { head: 'knot', woman: true, holds: [ 'flower', null ] } ], [ 'standing', { head: 'crown', skirt: 0.35, holds: [ null, 'pot' ] } ], [ 'reaching', { head: 'knot', woman: true } ], [ 'guarding', { head: 'crown', holds: [ 'club', null ] } ], [ 'leaning', { head: 'crown', woman: true, skirt: 0.8, holds: [ 'whisk', null ] } ], [ 'dancing', { head: 'knot', woman: true } ], [ 'greeting', { head: 'spire', skirt: 0.5 } ] ],
	/** those who dance on the temples of the east: high crowns, long cloths, still faces */
	maidens: [ [ 'standing', { head: 'spire', woman: true, skirt: 0.94, wide: false, holds: [ 'cloth', 'flower' ] } ], [ 'greeting', { head: 'crown', woman: true, skirt: 0.94 } ], [ 'leaning', { head: 'spire', woman: true, skirt: 0.9, holds: [ 'flower', null ] } ], [ 'standing', { head: 'crown', woman: true, skirt: 0.94, holds: [ null, 'whisk' ] } ] ],
	dancers: [ [ 'stamping', { head: 'spire', woman: true } ], [ 'dancing', { head: 'spire', woman: true } ], [ 'stamping', { head: 'crown', holds: [ null, 'flower' ] } ] ],
	/** people of a story told along a wall: they walk, bring, sit, make music */
	folk: [ [ 'standing', { head: 'cap', skirt: 0.5, holds: [ null, 'pot' ] } ], [ 'greeting', { head: 'knot', skirt: 0.8, woman: true } ], [ 'guarding', { head: 'cap', skirt: 0.4, holds: [ 'staff', null ] } ], [ 'leaning', { head: 'knot', woman: true, skirt: 0.9, holds: [ 'flower', null ] } ], [ 'standing', { head: 'knot', skirt: 0.45, holds: [ 'staff', null ] } ], [ 'greeting', { head: 'crown', skirt: 0.6, holds: [ null, null ] } ] ],
	sitting: [ [ 'seated', { head: 'knot' } ], [ 'calling', { head: 'knot' } ] ], playing: [ [ 'playing', { head: 'knot', woman: true, holds: [ null, null ] } ], [ 'playing', { head: 'crown' } ] ],
} as const satisfies Readonly<Record<string, ReadonlyArray<readonly [ Way, Garb ]>>>;
/** A handful of them, each also as its own mirror image. `look`: what they are cut from, or painted ones' skin; `wear`: the colours of their clothes, one after another. */
export function crowd( who: keyof typeof PEOPLE, look: Look | readonly Look[], fine = 0.0105, wear?: ReadonlyArray<Garb[ 'hues' ]> ): Carved[] {

	const looks = Array.isArray( look ) ? look as readonly Look[] : [ look as Look ], all = PEOPLE[ who ].flatMap( ( [ way, garb ] ) => [ false, true ].map( ( other ) => ( hues: Garb[ 'hues' ] ): Placed[] => { const one = person( STANCES[ way ], { ...garb, hues } ); return other ? mirrored( one ) : one; } ) );
	return Array.from( { length: Math.max( all.length, looks.length ) }, ( _, k ) => cut( looks[ k % looks.length ], all[ k * 3 % all.length === 0 && k % all.length ? k % all.length : k * 3 % all.length ]( wear?.[ k % wear.length ] ), fine ) );

}
/** Two that stand close, one's arm about the other. */
export const pair = ( look: Look ): Carved => cut( look, [ ...sizedAs( person( { ...STANCES.leaning, arms: [ [ - 0.2, 0.62, 0.1 ], [ - 0.13, 0.76, 0.15 ], [ 0.22, 0.72, 0.12 ], [ 0.33, 0.68, 0.16 ] ] }, { head: 'crown' } ), 1, [ - 0.17, 0, 0 ] ), ...sizedAs( mirrored( person( STANCES.leaning, { head: 'knot', woman: true, holds: [ 'flower', null ] } ) ), 0.94, [ 0.16, 0, 0.03 ] ) ] );

/** Rows of beasts, one high: they all go one way. */
export const elephants = ( look: Look, fine = 0.013 ): Carved[] => [ elephant( { trunk: 'hangs', step: 1 } ), elephant( { trunk: 'curls', step: - 0.6 } ), elephant( { trunk: 'reaches', step: 0.4 } ), elephant( { trunk: 'hangs', step: - 1 } ) ].map( ( of ) => cut( look, of, fine ) );
export const horses = ( look: Look ): Carved[] => [ horse( { step: 1, rider: true } ), horse( { step: - 0.7 } ), horse( { step: 0.3, rider: true } ) ].map( ( of ) => cut( look, of, 0.013 ) );
export const geese = ( look: Look ): Carved[] => [ goose(), goose( { bent: 0.05 } ), goose( { bent: - 0.06 } ) ].map( ( of ) => cut( look, of, 0.013 ) );
/** Riders, people on foot and beasts among one another, all toward one end. */
export const procession = ( look: Look ): Carved[] => { const small = ( of: readonly Placed[], size: number ) => cut( look, sizedAs( of, size ), 0.013 ); return [ small( horse( { step: 1, rider: true } ), 0.78 ), cut( look, person( STANCES.guarding, { head: 'cap', skirt: 0.4, holds: [ null, null ] } ), 0.013 ), small( elephant( { step: 1, rider: true } ), 0.8 ), cut( look, person( STANCES.dancing, { head: 'knot' } ), 0.013 ), cut( look, person( STANCES.standing, { head: 'cap', skirt: 0.5, holds: [ null, 'pot' ] } ), 0.013 ), small( horse( { step: - 0.6 } ), 0.8 ) ]; };
export const lions = ( look: Look ): Carved => cut( look, lion() ), rampant = ( look: Look ): Carved => cut( look, rearing() ), face = ( look: Look ): Carved => cut( look, monster() );
