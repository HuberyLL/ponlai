// People and beasts that stand out of a wall by half their thickness and more, put together of limbs and balls.
//
// A figure is told by where its joints are and what it wears, so a dozen postures cost a dozen lines, and one posture
// is another figure again when it is mirrored, wears something else or leans a little more. A band of them is laid from
// such a handful, never two alike beside one another ( unlike ): that is what makes a row look carved by many hands.
//
// Each stands on y = 0 and looks toward + z, its middle at x = 0, its back at z = 0, a person one high and a beast
// as high as it says. They are as fine as one sees from the foot of the wall: a face has a brow, a nose and a chin.
import type { Rng } from '../../util/noise.ts';
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Rgb } from '../../ground/Skin.ts';
import type { Point } from '../../making/Drawing.ts';
import type { Placed } from '../../making/Form.ts';
import { asLarge, otherHand } from '../../making/Lofted.ts';

type Joint = readonly [ x: number, y: number, z: number ];
type Way = readonly ( readonly [ x: number, y: number, z: number, radius: number ] )[];
const limb = ( line: Way, soft = 0.012, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, soft } ), ball = ( size: Vec, at: Vec, soft = 0.012, turn?: Vec ): Placed => ( { form: { kind: 'ball', size }, at, soft, turn } );
/** The same painted in one colour, if there is one: what a figure wears, a roof on a painted shrine. */
export const dyed = ( hue: Rgb | undefined, ...of: readonly Placed[] ): Placed[] => hue ? of.map( ( p ) => ( { ...p, hue } ) ) : [ ...of ];
const plate = ( line: readonly Point[], thick: number, at: Vec, soft = 0.006, turn?: Vec ): Placed => ( { form: { kind: 'sawn', line, thick }, at, soft, turn } );
const both = ( of: ( e: 1 | - 1 ) => readonly Placed[] ): Placed[] => ( [ 1, - 1 ] as const ).flatMap( of );
/** A ring about something upright, lying slantwise if it hangs lower in front. */
const girdle = ( y: number, r: readonly [ number, number ], z: number, thick: number, drops = 0, x = 0, tilt = 0 ): Placed => limb( Array.from( { length: 13 }, ( _, k ) => { const a = k / 12 * 2 * Math.PI, u = Math.sin( a ), w = Math.cos( a ); return [ x + r[ 0 ] * u, y - drops * ( 0.5 + 0.5 * w ) + tilt * u, z + r[ 1 ] * w, thick ] as const; } ), 0.004 );

/** A person's joints: how far the hips stand to one side and how far the shoulders lean back over them, the hands and the elbows, the knees and the feet, all metres of a person one high; the left ones first, as they are seen. */
export interface Stance { hip: number; lean: number; arms: readonly [ elbow: Joint, hand: Joint, elbow: Joint, hand: Joint ]; legs: readonly [ knee: Joint, foot: Joint, knee: Joint, foot: Joint ]; turn?: number; /** the hips' height, if it does not stand upright */ seat?: number }
/** What it wears on its head: hair in a knot at the side, a high crown, a pointed one, a cap. `skirt`: how long, a share of the legs, spread or not. `holds`: in the left hand and in the right. `hues`: the colours of a painted one's cloth, of its gold and of its hair; its skin has the colour of what it is cut from. */
export interface Garb { head: 'knot' | 'crown' | 'spire' | 'cap'; skirt?: number; wide?: boolean; woman?: boolean; holds?: readonly [ Held | null, Held | null ]; halo?: boolean; hues?: { cloth: Rgb; gold: Rgb; hair: Rgb } }
export type Held = 'staff' | 'flower' | 'whisk' | 'pot' | 'club' | 'drum' | 'cloth';

const held = ( what: Held | null, [ x, y, z ]: Joint, e: number ): Placed[] => what === null ? [] : what === 'staff' ? [ limb( [ [ x, y + 0.38, z + 0.01, 0.012 ], [ x, 0.02, z + 0.01, 0.014 ] ] ), ball( [ 0.06, 0.09, 0.06 ], [ x, y + 0.4, z ] ) ] : what === 'flower' ? [ limb( [ [ x, y - 0.02, z, 0.01 ], [ x + 0.03 * e, y + 0.12, z, 0.009 ], [ x + 0.02 * e, y + 0.2, z, 0.008 ] ] ), ball( [ 0.085, 0.075, 0.07 ], [ x + 0.02 * e, y + 0.22, z ] ) ] : what === 'whisk' ? [ limb( [ [ x, y, z, 0.012 ], [ x + 0.05 * e, y + 0.1, z, 0.022 ], [ x + 0.12 * e, y + 0.1, z, 0.04 ], [ x + 0.17 * e, y - 0.02, z, 0.02 ] ] ) ] : what === 'pot' ? [ ball( [ 0.12, 0.11, 0.11 ], [ x, y + 0.05, z ] ), limb( [ [ x, y + 0.1, z, 0.025 ], [ x, y + 0.13, z, 0.034 ] ] ) ] : what === 'club' ? [ limb( [ [ x, y, z, 0.018 ], [ x + 0.01 * e, y - 0.26, z, 0.034 ], [ x + 0.01 * e, y - 0.36, z, 0.05 ] ] ) ] : what === 'drum' ? [ limb( [ [ x - 0.12, y, z + 0.02, 0.05 ], [ x, y, z + 0.03, 0.062 ], [ x + 0.12, y, z + 0.02, 0.05 ] ] ) ] : [ limb( [ [ x, y, z, 0.014 ], [ x + 0.07 * e, y - 0.12, z - 0.01, 0.02 ], [ x + 0.04 * e, y - 0.3, z - 0.02, 0.026 ], [ x + 0.09 * e, y - 0.42, z - 0.02, 0.014 ] ] ) ];

/** A person in relief. `back`: how far in front of the wall its spine is. */
export function person( { hip, lean, arms, legs, turn = 0, seat = 0.5 }: Stance, { head, skirt = 0, wide, woman, holds = [ null, null ], halo, hues }: Garb ): Placed[] {

	const z = 0.075, waist = seat + 0.12, chest = seat + 0.235, neck = seat + 0.33, hx = hip, sx = hip * 0.1 - lean, wx = ( hx + sx ) / 2 + 0.25 * hip, tx = sx - 0.35 * lean + turn * 0.02, top = neck + 0.105, [ el, hl, er, hr ] = arms, [ kl, fl, kr, fr ] = legs;
	const out: Placed[] = [
		// the body from the hips to the neck
		limb( [ [ hx, seat, z, woman ? 0.092 : 0.08 ], [ wx, waist, z + 0.008, woman ? 0.056 : 0.07 ], [ sx, chest, z, woman ? 0.076 : 0.09 ], [ sx, chest + 0.045, z, 0.072 ] ], 0.03, 0.82 ), limb( [ [ sx - 0.105, chest + 0.055, z, 0.042 ], [ sx + 0.105, chest + 0.055, z, 0.042 ] ], 0.03 ), limb( [ [ sx, chest + 0.06, z, 0.034 ], [ tx, neck + 0.035, z + 0.006, 0.03 ] ], 0.014 ),
		// the head, a little bowed: a face with a brow, a nose, lips and a chin
		ball( [ 0.108, 0.142, 0.125 ], [ tx, top, z + 0.014 ] ), ball( [ 0.066, 0.052, 0.06 ], [ tx + turn * 0.012, top - 0.046, z + 0.05 ], 0.02 ), limb( [ [ tx + turn * 0.02, top + 0.014, z + 0.075, 0.0075 ], [ tx + turn * 0.026, top - 0.016, z + 0.088, 0.0115 ] ], 0.005 ), limb( [ [ tx - 0.02 + turn * 0.02, top - 0.036, z + 0.076, 0.006 ], [ tx + turn * 0.02, top - 0.037, z + 0.083, 0.008 ], [ tx + 0.02 + turn * 0.02, top - 0.036, z + 0.076, 0.006 ] ], 0.003 ), limb( [ [ tx - 0.042, top + 0.016, z + 0.062, 0.007 ], [ tx, top + 0.02, z + 0.076, 0.008 ], [ tx + 0.042, top + 0.016, z + 0.062, 0.007 ] ], 0.006 ),
		...both( ( e ) => [ ball( [ 0.026, 0.056, 0.036 ], [ tx + 0.057 * e, top - 0.014, z + 0.008 ], 0.005 ), ball( [ 0.034, 0.034, 0.03 ], [ tx + 0.06 * e, top - 0.052, z + 0.014 ], 0.004 ), ...woman ? [ ball( [ 0.072, 0.07, 0.07 ], [ sx + 0.037 * e, chest + 0.012, z + 0.06 ], 0.012 ) ] : [] ] ),
	];
	const { cloth, gold, hair } = hues ?? {}, leg = ( e: number, k: Joint, f: Joint ) => { out.push( ...dyed( cloth, limb( [ [ hx + 0.045 * e, seat - 0.01, z, 0.07 ], [ ( hx + 0.045 * e + k[ 0 ] ) / 2, ( seat + k[ 1 ] ) / 2, ( z + k[ 2 ] ) / 2 + 0.008, 0.062 ], [ k[ 0 ], k[ 1 ], k[ 2 ], 0.042 ] ], 0.02 ) ), limb( [ [ k[ 0 ], k[ 1 ], k[ 2 ], 0.042 ], [ k[ 0 ] * 0.6 + f[ 0 ] * 0.4, k[ 1 ] * 0.6 + f[ 1 ] * 0.4, k[ 2 ] * 0.6 + f[ 2 ] * 0.4 - 0.01, 0.041 ], [ f[ 0 ], f[ 1 ] + 0.03, f[ 2 ], 0.024 ] ], 0.014 ), ball( [ 0.06, 0.036, 0.13 ], [ f[ 0 ] + 0.012 * e, f[ 1 ] + 0.018, f[ 2 ] + 0.035 ], 0.01, [ 0, 0.4 * e, 0 ] ), ...dyed( gold, girdle( f[ 1 ] + 0.05, [ 0.032, 0.032 ], f[ 2 ], 0.009, 0, f[ 0 ] ) ) ); };
	leg( - 1, kl, fl );
	leg( 1, kr, fr );
	const arm = ( e: number, k: Joint, h: Joint ) => out.push( limb( [ [ sx + 0.118 * e, chest + 0.045, z, 0.036 ], [ k[ 0 ], k[ 1 ], k[ 2 ], 0.027 ] ], 0.014 ), limb( [ [ k[ 0 ], k[ 1 ], k[ 2 ], 0.027 ], [ h[ 0 ], h[ 1 ], h[ 2 ], 0.019 ] ], 0.01 ), ball( [ 0.044, 0.05, 0.036 ], [ h[ 0 ], h[ 1 ], h[ 2 ] ], 0.008 ), ...dyed( gold, ball( [ 0.066, 0.034, 0.066 ], [ ( sx + 0.118 * e + k[ 0 ] ) / 2, ( chest + 0.045 + k[ 1 ] ) / 2, ( z + k[ 2 ] ) / 2 ], 0.003 ) ) );
	arm( - 1, el, hl );
	arm( 1, er, hr );
	out.push( ...dyed( gold, ...held( holds[ 0 ], hl, - 1 ), ...held( holds[ 1 ], hr, 1 ) ) );
	// a belt with its hanging ends, beads round the neck
	out.push( ...dyed( gold, girdle( seat + 0.045, [ woman ? 0.096 : 0.088, 0.084 ], z, 0.015, 0.03, hx, - 0.25 * hip ), girdle( chest + 0.075, [ 0.062, 0.07 ], z, 0.0095, 0.07, sx ) ), ...dyed( cloth, limb( [ [ hx, seat + 0.01, z + 0.09, 0.02 ], [ hx + 0.2 * hip, seat - 0.12, z + 0.082, 0.017 ], [ hx, seat - 0.24, z + 0.07, 0.012 ] ], 0.006 ) ) );
	if ( skirt ) { const y = seat - skirt * ( seat - 0.05 ), w = wide ? 1.9 : 1.12, m = ( kl[ 0 ] + kr[ 0 ] ) / 2; out.push( ...dyed( cloth, { form: { kind: 'limb', flat: 0.62, line: [ [ hx, seat + 0.03, z, 0.092 ], [ ( hx + m ) / 2, ( seat + y ) / 2, z, 0.1 * w ], [ m, y + 0.09, z, 0.105 * w ] ] }, soft: 0.02 } ), ...dyed( gold, girdle( y + 0.012, [ 0.104 * w, 0.066 * w ], z, 0.013, 0, m ) ) ); }
	if ( head === 'knot' ) out.push( ...dyed( hair, ball( [ 0.122, 0.07, 0.12 ], [ tx, top + 0.048, z ], 0.006 ), ball( [ 0.09, 0.078, 0.08 ], [ tx - 0.052 * ( turn || 1 ), top + 0.07, z - 0.012 ], 0.004 ) ) );
	else if ( head === 'cap' ) out.push( ...dyed( cloth, ball( [ 0.126, 0.085, 0.126 ], [ tx, top + 0.045, z ], 0.004 ) ), ...dyed( gold, girdle( top + 0.03, [ 0.06, 0.066 ], z + 0.008, 0.01, 0, tx ) ) );
	else { const long = head === 'spire' ? 0.24 : 0.13; out.push( ...dyed( gold, girdle( top + 0.036, [ 0.058, 0.066 ], z + 0.008, 0.014, 0, tx ), { form: { kind: 'turned', line: head === 'spire' ? [ [ 0, 0 ], [ 0, 0.056 ], [ 0.03, 0.058 ], [ 0.04, 0.048 ], [ 0.075, 0.046 ], [ 0.085, 0.036 ], [ 0.12, 0.034 ], [ 0.13, 0.022 ], [ long, 0.006 ], [ long, 0 ] ] : [ [ 0, 0 ], [ 0, 0.056 ], [ 0.05, 0.06 ], [ 0.06, 0.05 ], [ 0.1, 0.045 ], [ 0.11, 0.026 ], [ long, 0.02 ], [ long, 0 ] ] }, at: [ tx, top + 0.045, z ], turn: [ 0, 0, Math.PI / 2 ], soft: 0.003 } ) ); }
	if ( halo ) out.push( { form: { kind: 'turned', line: [ [ 0, 0 ], [ 0, 0.115 ], [ 0.02, 0.12 ], [ 0.028, 0.105 ], [ 0.022, 0.095 ], [ 0.022, 0 ] ] }, at: [ tx, top, 0.01 ], turn: [ 0, - Math.PI / 2, 0 ], soft: 0.004 } );
	return out;

}

const D = 0.1;
/** Ways a person stands, dances, sits; each is said once and serves both hands ( mirrored ). */
export const STANCES = {
	/** the weight on one leg, a hand at the hip, the other lifting something to the shoulder */
	leaning: { hip: 0.05, lean: 0.03, turn: 1, arms: [ [ - 0.2, 0.62, D ], [ - 0.13, 0.76, 0.15 ], [ 0.2, 0.64, D ], [ 0.12, 0.53, 0.13 ] ], legs: [ [ - 0.01, 0.27, 0.12 ], [ - 0.05, 0, 0.07 ], [ 0.1, 0.26, 0.09 ], [ 0.08, 0, 0.07 ] ] },
	/** both arms over the head, the body in a long bow */
	reaching: { hip: 0.07, lean: 0.05, turn: - 1, arms: [ [ - 0.2, 0.93, 0.09 ], [ - 0.06, 1.05, 0.08 ], [ 0.17, 0.92, 0.09 ], [ 0.03, 1.06, 0.08 ] ], legs: [ [ 0.02, 0.27, 0.13 ], [ - 0.06, 0, 0.09 ], [ 0.13, 0.26, 0.08 ], [ 0.08, 0, 0.07 ] ] },
	/** a leg lifted across, the arms in angles */
	dancing: { hip: 0.03, lean: - 0.02, turn: 1, seat: 0.46, arms: [ [ - 0.24, 0.72, D ], [ - 0.2, 0.9, 0.12 ], [ 0.23, 0.66, 0.12 ], [ 0.33, 0.56, 0.13 ] ], legs: [ [ - 0.19, 0.36, 0.15 ], [ 0, 0.2, 0.17 ], [ 0.13, 0.23, 0.12 ], [ 0.04, 0, 0.08 ] ] },
	/** knees out wide, one hand up */
	stamping: { hip: 0, lean: 0.02, turn: - 1, seat: 0.41, arms: [ [ - 0.22, 0.6, 0.12 ], [ - 0.1, 0.5, 0.17 ], [ 0.24, 0.66, D ], [ 0.25, 0.84, 0.13 ] ], legs: [ [ - 0.21, 0.27, 0.13 ], [ - 0.13, 0, 0.09 ], [ 0.21, 0.27, 0.13 ], [ 0.14, 0.03, 0.11 ] ] },
	/** upright, the hands before the breast */
	greeting: { hip: 0.015, lean: 0, arms: [ [ - 0.17, 0.6, 0.13 ], [ - 0.02, 0.7, 0.17 ], [ 0.17, 0.6, 0.13 ], [ 0.02, 0.7, 0.17 ] ], legs: [ [ - 0.045, 0.26, 0.09 ], [ - 0.055, 0, 0.07 ], [ 0.055, 0.26, 0.09 ], [ 0.06, 0, 0.07 ] ] },
	/** a guard: one hand on a club, one at the hip */
	guarding: { hip: - 0.03, lean: - 0.02, turn: - 1, arms: [ [ - 0.22, 0.58, 0.1 ], [ - 0.22, 0.42, 0.13 ], [ 0.23, 0.62, D ], [ 0.12, 0.52, 0.13 ] ], legs: [ [ - 0.1, 0.26, 0.09 ], [ - 0.12, 0, 0.07 ], [ 0.04, 0.27, 0.12 ], [ 0.12, 0, 0.09 ] ] },
	/** upright and still, both arms down */
	standing: { hip: 0, lean: 0, arms: [ [ - 0.175, 0.6, 0.08 ], [ - 0.17, 0.43, 0.11 ], [ 0.18, 0.61, 0.1 ], [ 0.17, 0.72, 0.17 ] ], legs: [ [ - 0.045, 0.26, 0.09 ], [ - 0.05, 0, 0.07 ], [ 0.045, 0.26, 0.09 ], [ 0.05, 0, 0.07 ] ] },
	/** on the crossed legs, the hands in the lap: 0.66 high */
	seated: { hip: 0, lean: 0, seat: 0.13, arms: [ [ - 0.17, 0.23, 0.12 ], [ - 0.03, 0.15, 0.19 ], [ 0.17, 0.23, 0.12 ], [ 0.03, 0.15, 0.19 ] ], legs: [ [ - 0.21, 0.07, 0.15 ], [ 0.03, 0.03, 0.2 ], [ 0.21, 0.07, 0.15 ], [ - 0.03, 0.04, 0.21 ] ] },
	/** the same with a hand let down over the knee */
	calling: { hip: 0, lean: 0, seat: 0.13, arms: [ [ - 0.18, 0.24, 0.11 ], [ - 0.19, 0.08, 0.2 ], [ 0.17, 0.23, 0.12 ], [ 0.02, 0.16, 0.19 ] ], legs: [ [ - 0.21, 0.07, 0.15 ], [ 0.03, 0.03, 0.2 ], [ 0.21, 0.07, 0.15 ], [ - 0.03, 0.04, 0.21 ] ] },
	/** a knee drawn up, a drum before the breast */
	playing: { hip: 0.02, lean: 0.02, seat: 0.16, turn: 1, arms: [ [ - 0.21, 0.36, 0.12 ], [ - 0.11, 0.38, 0.19 ], [ 0.21, 0.34, 0.12 ], [ 0.12, 0.38, 0.19 ] ], legs: [ [ - 0.17, 0.27, 0.14 ], [ - 0.12, 0, 0.12 ], [ 0.21, 0.08, 0.15 ], [ - 0.01, 0.03, 0.19 ] ] },
} as const satisfies Readonly<Record<string, Stance>>;

/** The same seen in a mirror. */
export const mirrored = ( of: readonly Placed[] ): Placed[] => of.map( ( p ): Placed => {

	const at: Vec | undefined = p.at && [ - p.at[ 0 ], p.at[ 1 ], p.at[ 2 ] ], turn: Vec | undefined = p.turn && [ p.turn[ 0 ], - p.turn[ 1 ], - p.turn[ 2 ] ], { form } = p;
	switch ( form.kind ) {

		case 'limb': return { ...p, at, turn, form: { ...form, line: form.line.map( ( [ x, y, z, r ] ) => [ - x, y, z, r ] as const ) } };
		case 'sawn': return { ...p, at, turn, form: { ...form, line: form.line.map( ( [ x, y ] ): Point => [ - x, y ] ).reverse() } };
		case 'joined': return { ...p, at, turn, form: { ...form, of: mirrored( form.of ) } };
		case 'lofted': case 'hanging': return { ...p, at, turn, form: otherHand( form ) };
		// ( turned about its length: upright it is its own mirror image once it is turned the other way round )
		case 'turned': return p.turn && Math.abs( Math.abs( p.turn[ 2 ] ) - Math.PI / 2 ) < 1e-6 ? { ...p, at } : { ...p, at, turn };
		default: return { ...p, at, turn };

	}

} );
/** Moved and sized as a whole. */
export const sized = ( of: readonly Placed[], size: number, [ x, y, z ]: Vec = [ 0, 0, 0 ], turn?: Vec ): Placed[] => {

	const scaled = of.map( ( p ): Placed => {

		const { form } = p, k = size, at: Vec = p.at ? [ p.at[ 0 ] * k, p.at[ 1 ] * k, p.at[ 2 ] * k ] : [ 0, 0, 0 ], soft = p.soft && p.soft * k, pts = ( l: readonly Point[] ) => l.map( ( [ a, b ] ): Point => [ a * k, b * k ] );
		switch ( form.kind ) {

			case 'limb': return { ...p, at, soft, form: { ...form, line: form.line.map( ( [ a, b, c, r ] ) => [ a * k, b * k, c * k, r * k ] as const ) } };
			case 'ball': case 'box': return { ...p, at, soft, form: { ...form, size: [ form.size[ 0 ] * k, form.size[ 1 ] * k, form.size[ 2 ] * k ] } };
			case 'sawn': return { ...p, at, soft, form: { ...form, thick: form.thick * k, line: pts( form.line ), holes: form.holes?.map( pts ) } };
			case 'run': return { ...p, at, soft, form: { ...form, long: form.long * k, line: pts( form.line ) } };
			case 'turned': return { ...p, at, soft, form: { ...form, line: pts( form.line ), ...form.ribs && { ribs: { ...form.ribs, deep: form.ribs.deep * k } } } };
			case 'joined': return { ...p, at, soft, form: { ...form, soft: form.soft && form.soft * k, of: sized( form.of, k ) } };
			case 'lofted': case 'hanging': return { ...p, at, soft, form: asLarge( form, k ) };
			default: return p;

		}

	} );
	return [ { form: { kind: 'joined', of: scaled, soft: 0 }, at: [ x, y, z ], turn } ];

};

// ---- beasts

/** An elephant that walks to the right, 1 high and 1.35 long. `trunk`: hangs, curls up or reaches ahead. */
export function elephant( { trunk = 'hangs', step = 0, rider = false }: { trunk?: 'hangs' | 'curls' | 'reaches'; step?: number; rider?: boolean } = {} ): Placed[] {

	const z = 0.17, s = 0.07 * step, nose: Way = trunk === 'curls' ? [ [ 0.5, 0.68, z + 0.08, 0.085 ], [ 0.62, 0.5, z + 0.08, 0.06 ], [ 0.72, 0.52, z + 0.08, 0.046 ], [ 0.7, 0.68, z + 0.07, 0.036 ], [ 0.62, 0.69, z + 0.07, 0.028 ] ] : trunk === 'reaches' ? [ [ 0.5, 0.68, z + 0.08, 0.085 ], [ 0.64, 0.6, z + 0.07, 0.06 ], [ 0.76, 0.72, z + 0.06, 0.044 ], [ 0.8, 0.88, z + 0.05, 0.034 ] ] : [ [ 0.5, 0.68, z + 0.08, 0.085 ], [ 0.6, 0.48, z + 0.08, 0.064 ], [ 0.62, 0.28, z + 0.08, 0.046 ], [ 0.56, 0.13, z + 0.08, 0.034 ] ];
	return [
		ball( [ 1, 0.6, 0.42 ], [ - 0.06, 0.62, z ], 0.05 ), ball( [ 0.4, 0.46, 0.36 ], [ 0.42, 0.72, z + 0.03 ], 0.06 ), ball( [ 0.2, 0.16, 0.2 ], [ 0.42, 0.9, z + 0.04 ], 0.05 ), limb( nose, 0.03 ), ball( [ 0.24, 0.36, 0.07 ], [ 0.27, 0.68, z + 0.2 ], 0.012, [ 0.05, 0.3, 0.12 ] ),
		...[ [ 0.27 + s, 0.05 ], [ 0.13 - s, - 0.04 ], [ - 0.32 + s, 0.05 ], [ - 0.45 - s, - 0.04 ] ].map( ( [ x, o ], k ): Placed => limb( [ [ k < 2 ? 0.2 : - 0.38, 0.5, z + o, 0.115 ], [ x, 0.26, z + o + 0.01, 0.088 ], [ x, 0.06, z + o + 0.01, 0.092 ] ], 0.02 ) ), limb( [ [ 0.52, 0.55, z + 0.13, 0.024 ], [ 0.62, 0.48, z + 0.16, 0.018 ], [ 0.7, 0.5, z + 0.16, 0.009 ] ], 0.004 ), limb( [ [ - 0.54, 0.7, z, 0.022 ], [ - 0.6, 0.5, z + 0.03, 0.016 ], [ - 0.58, 0.32, z + 0.04, 0.02 ] ], 0.006 ),
		// a cloth on its back with its girth, a cord on its brow
		ball( [ 0.46, 0.4, 0.46 ], [ - 0.06, 0.75, z ], 0.004 ), girdle( 0.64, [ 0.05, 0.225 ], z, 0.014, 0, 0.18 ), limb( [ [ 0.36, 0.95, z + 0.1, 0.012 ], [ 0.52, 0.8, z + 0.17, 0.014 ], [ 0.56, 0.66, z + 0.16, 0.012 ] ], 0.003 ), ball( [ 0.024, 0.024, 0.02 ], [ 0.5, 0.76, z + 0.17 ], 0.003 ),
		...rider ? sized( person( STANCES.playing, { head: 'cap', holds: [ 'staff', null ] } ), 0.52, [ 0.02, 0.88, z - 0.04 ] ) : [],
	];

}
/** A horse at a trot to the right, 1 high and 1.1 long. */
export function horse( { step = 0, rider = false }: { step?: number; rider?: boolean } = {} ): Placed[] {

	const z = 0.12, s = 0.06 * step;
	return [
		limb( [ [ - 0.36, 0.6, z, 0.15 ], [ - 0.08, 0.57, z, 0.13 ], [ 0.2, 0.6, z, 0.15 ] ], 0.04 ), limb( [ [ 0.24, 0.66, z, 0.12 ], [ 0.38, 0.84, z, 0.075 ], [ 0.42, 0.93, z, 0.062 ] ], 0.04 ), limb( [ [ 0.41, 0.93, z, 0.062 ], [ 0.52, 0.84, z + 0.01, 0.046 ], [ 0.57, 0.78, z + 0.01, 0.036 ] ], 0.02 ), ball( [ 0.03, 0.08, 0.03 ], [ 0.4, 1.01, z + 0.03 ], 0.006 ),
		limb( [ [ 0.2, 0.5, z + 0.05, 0.075 ], [ 0.33 + s, 0.4, z + 0.06, 0.042 ], [ 0.27 + s, 0.2, z + 0.06, 0.028 ], [ 0.24 + s, 0.14, z + 0.06, 0.034 ] ], 0.014 ), limb( [ [ 0.17, 0.48, z - 0.03, 0.075 ], [ 0.17, 0.26, z - 0.03, 0.038 ], [ 0.15 - s, 0.03, z - 0.03, 0.036 ] ], 0.014 ), limb( [ [ - 0.36, 0.54, z + 0.05, 0.1 ], [ - 0.32 - s, 0.34, z + 0.06, 0.05 ], [ - 0.42 - s, 0.2, z + 0.06, 0.032 ], [ - 0.4 - s, 0.03, z + 0.06, 0.036 ] ], 0.014 ), limb( [ [ - 0.38, 0.52, z - 0.03, 0.1 ], [ - 0.3 + s, 0.3, z - 0.03, 0.046 ], [ - 0.3 + s, 0.03, z - 0.03, 0.036 ] ], 0.014 ),
		limb( [ [ - 0.49, 0.68, z, 0.034 ], [ - 0.6, 0.6, z, 0.044 ], [ - 0.61, 0.36, z, 0.024 ] ], 0.01 ), limb( [ [ 0.38, 1, z, 0.03 ], [ 0.3, 0.88, z, 0.036 ], [ 0.2, 0.76, z, 0.03 ] ], 0.006, 1.5 ), ball( [ 0.26, 0.2, 0.32 ], [ - 0.04, 0.66, z ], 0.004 ), girdle( 0.7, [ 0.075, 0.14 ], z, 0.012, 0.1, 0.26 ),
		...rider ? sized( person( { ...STANCES.playing, legs: [ [ - 0.1, 0.12, 0.17 ], [ - 0.12, - 0.12, 0.18 ], [ 0.12, 0.12, 0.17 ], [ 0.1, - 0.14, 0.18 ] ] }, { head: 'cap', holds: [ null, 'staff' ] } ), 0.62, [ - 0.05, 0.68, z - 0.05 ] ) : [],
	];

}
/** A goose with its neck bent back, a sprig in its beak: 1 high. */
export const goose = ( { bent = 0 }: { bent?: number } = {} ): Placed[] => [
	ball( [ 0.7, 0.4, 0.34 ], [ - 0.06, 0.42, 0.13 ], 0.03, [ 0, 0, 0.22 ] ), limb( [ [ 0.2, 0.5, 0.13, 0.095 ], [ 0.34, 0.68 + bent, 0.14, 0.058 ], [ 0.24, 0.84 + bent, 0.14, 0.05 ], [ 0.33, 0.93 + bent, 0.15, 0.066 ] ], 0.03 ), limb( [ [ 0.36, 0.93 + bent, 0.15, 0.03 ], [ 0.5, 0.88 + bent, 0.16, 0.013 ] ], 0.006 ), limb( [ [ - 0.32, 0.46, 0.13, 0.11 ], [ - 0.5, 0.66, 0.12, 0.08 ], [ - 0.42, 0.86, 0.11, 0.05 ], [ - 0.28, 0.84, 0.11, 0.028 ] ], 0.03 ), plate( [ [ 0.2, 0.06 ], [ 0.02, 0.17 ], [ - 0.3, 0.12 ], [ - 0.46, - 0.02 ], [ - 0.2, - 0.1 ], [ 0.08, - 0.1 ] ], 0.05, [ - 0.02, 0.48, 0.29 ], 0.012 ),
	limb( [ [ - 0.02, 0.28, 0.14, 0.032 ], [ 0.02, 0.05, 0.15, 0.022 ] ] ), limb( [ [ 0.14, 0.28, 0.14, 0.032 ], [ 0.2, 0.05, 0.15, 0.022 ] ] ), ball( [ 0.14, 0.04, 0.1 ], [ 0.06, 0.03, 0.17 ] ), ball( [ 0.14, 0.04, 0.1 ], [ 0.24, 0.03, 0.17 ] ), limb( [ [ 0.5, 0.88 + bent, 0.16, 0.014 ], [ 0.52, 0.7 + bent, 0.15, 0.022 ], [ 0.44, 0.6 + bent, 0.14, 0.012 ] ] ),
];
/** A lion that sits upright and looks ahead, its mane in curls, its mouth open: 1 high. */
export const lion = (): Placed[] => [
	limb( [ [ 0, 0.18, 0.12, 0.17 ], [ 0, 0.42, 0.16, 0.15 ], [ 0, 0.6, 0.2, 0.14 ] ], 0.05 ), ball( [ 0.36, 0.34, 0.32 ], [ 0, 0.76, 0.26 ], 0.02 ), ...Array.from( { length: 9 }, ( _, k ): Placed => { const a = ( k - 4 ) / 4 * 2.2; return ball( [ 0.12, 0.12, 0.12 ], [ 0.2 * Math.sin( a ), 0.76 + 0.19 * Math.cos( a ), 0.2 ], 0.008 ); } ), ball( [ 0.2, 0.13, 0.16 ], [ 0, 0.73, 0.4 ], 0.02 ), ball( [ 0.15, 0.05, 0.12 ], [ 0, 0.64, 0.38 ], 0.012 ), ball( [ 0.08, 0.05, 0.05 ], [ 0, 0.78, 0.48 ], 0.008 ),
	...both( ( e ) => [ ball( [ 0.075, 0.06, 0.05 ], [ 0.085 * e, 0.82, 0.39 ], 0.004 ), limb( [ [ 0.03 * e, 0.87, 0.39, 0.018 ], [ 0.11 * e, 0.9, 0.38, 0.024 ], [ 0.17 * e, 0.86, 0.33, 0.014 ] ], 0.006 ), ball( [ 0.08, 0.1, 0.05 ], [ 0.17 * e, 0.93, 0.24 ], 0.008 ), limb( [ [ 0.11 * e, 0.5, 0.24, 0.07 ], [ 0.13 * e, 0.26, 0.31, 0.054 ], [ 0.13 * e, 0.06, 0.32, 0.05 ] ], 0.02 ), ball( [ 0.14, 0.08, 0.18 ], [ 0.13 * e, 0.04, 0.38 ], 0.014 ), limb( [ [ 0.14 * e, 0.2, 0.08, 0.13 ], [ 0.25 * e, 0.16, 0.22, 0.08 ], [ 0.24 * e, 0.05, 0.32, 0.055 ] ], 0.03 ) ] ),
	limb( [ [ 0.1, 0.12, 0, 0.04 ], [ 0.27, 0.3, 0.02, 0.034 ], [ 0.24, 0.52, 0.02, 0.05 ], [ 0.3, 0.64, 0.02, 0.02 ] ], 0.01 ),
];
/** A lion with horns that rears over a small one, as it stands before a pillar: 1 high, its back at 0. */
export const rearing = (): Placed[] => [
	limb( [ [ 0, 0.36, 0.14, 0.085 ], [ 0.01, 0.52, 0.2, 0.088 ], [ 0, 0.68, 0.22, 0.09 ], [ 0, 0.78, 0.25, 0.07 ] ], 0.04 ), ball( [ 0.19, 0.17, 0.2 ], [ 0, 0.86, 0.3 ], 0.015 ), ball( [ 0.12, 0.08, 0.14 ], [ 0, 0.85, 0.41 ], 0.014 ), ball( [ 0.09, 0.03, 0.11 ], [ 0, 0.79, 0.39 ], 0.008 ), limb( [ [ 0, 0.88, 0.45, 0.022 ], [ 0, 0.94, 0.5, 0.02 ], [ 0, 0.98, 0.46, 0.014 ] ], 0.008 ),
	...both( ( e ) => [ ball( [ 0.05, 0.045, 0.04 ], [ 0.055 * e, 0.9, 0.38 ], 0.004 ), limb( [ [ 0.05 * e, 0.94, 0.3, 0.022 ], [ 0.11 * e, 1, 0.24, 0.018 ], [ 0.08 * e, 1.04, 0.18, 0.01 ] ], 0.006 ), limb( [ [ 0.08 * e, 0.68, 0.24, 0.055 ], [ 0.12 * e, 0.6, 0.38, 0.034 ], [ 0.09 * e, 0.68, 0.48, 0.03 ] ], 0.014 ), ball( [ 0.07, 0.06, 0.08 ], [ 0.09 * e, 0.69, 0.5 ], 0.01 ), limb( [ [ 0.07 * e, 0.38, 0.16, 0.085 ], [ 0.12 * e, 0.26, 0.28, 0.055 ], [ 0.1 * e, 0.13, 0.2, 0.034 ], [ 0.1 * e, 0.03, 0.26, 0.04 ] ], 0.018 ), ...[ 0, 1, 2, 3 ].map( ( k ): Placed => ball( [ 0.07, 0.07, 0.07 ], [ 0.095 * e, 0.9 - 0.075 * k, 0.22 - 0.012 * k ], 0.006 ) ) ] ),
	limb( [ [ 0.02, 0.36, 0.08, 0.026 ], [ 0.14, 0.42, 0.06, 0.022 ], [ 0.15, 0.6, 0.06, 0.028 ], [ 0.09, 0.66, 0.07, 0.014 ] ], 0.008 ), limb( [ [ - 0.12, 0.07, 0.36, 0.06 ], [ 0.02, 0.09, 0.38, 0.064 ], [ 0.13, 0.12, 0.4, 0.052 ] ], 0.02 ), ball( [ 0.11, 0.11, 0.11 ], [ 0.17, 0.17, 0.42 ], 0.01 ),
];
/** A face with bulging eyes and fangs from whose mouth garlands hang: 1 wide, 0.9 high, its middle at 0. It looks down from the head of arches and niches. */
export const monster = (): Placed[] => [
	ball( [ 0.7, 0.62, 0.3 ], [ 0, 0.02, 0.05 ], 0.03 ), ball( [ 0.24, 0.17, 0.2 ], [ 0, - 0.03, 0.2 ], 0.03 ), ball( [ 0.46, 0.1, 0.16 ], [ 0, - 0.17, 0.18 ], 0.02 ), limb( [ [ 0, 0.3, 0.14, 0.05 ], [ 0, 0.44, 0.12, 0.07 ], [ 0, 0.54, 0.1, 0.025 ] ], 0.012 ),
	...both( ( e ) => [ ball( [ 0.18, 0.18, 0.14 ], [ 0.17 * e, 0.09, 0.19 ], 0.004 ), ball( [ 0.07, 0.07, 0.05 ], [ 0.16 * e, 0.08, 0.265 ], 0.003 ), limb( [ [ 0.05 * e, 0.15, 0.2, 0.028 ], [ 0.18 * e, 0.23, 0.2, 0.034 ], [ 0.33 * e, 0.16, 0.13, 0.02 ] ], 0.008 ), limb( [ [ 0.15 * e, - 0.2, 0.22, 0.026 ], [ 0.16 * e, - 0.3, 0.23, 0.01 ] ], 0.003 ), limb( [ [ 0.05 * e, - 0.21, 0.24, 0.018 ], [ 0.05 * e, - 0.26, 0.245, 0.012 ] ], 0.003 ),
		limb( [ [ 0.24 * e, 0.3, 0.08, 0.05 ], [ 0.34 * e, 0.4, 0.07, 0.04 ], [ 0.44 * e, 0.36, 0.06, 0.03 ], [ 0.4 * e, 0.28, 0.06, 0.022 ] ], 0.008 ), limb( [ [ 0.34 * e, 0.14, 0.06, 0.05 ], [ 0.47 * e, 0.2, 0.05, 0.04 ], [ 0.54 * e, 0.12, 0.05, 0.028 ], [ 0.48 * e, 0.07, 0.05, 0.02 ] ], 0.008 ), limb( [ [ 0.22 * e, - 0.2, 0.14, 0.04 ], [ 0.36 * e, - 0.24, 0.1, 0.046 ], [ 0.46 * e, - 0.14, 0.08, 0.04 ], [ 0.42 * e, - 0.05, 0.08, 0.028 ], [ 0.35 * e, - 0.1, 0.08, 0.02 ] ], 0.008 ) ] ),
	...[ - 1, 0, 1 ].map( ( k ): Placed => limb( [ [ 0.11 * k, - 0.22, 0.16, 0.026 ], [ 0.12 * k, - 0.36, 0.12, 0.034 ], [ 0.12 * k, - 0.47, 0.08, 0.018 ] ], 0.006 ) ),
];
/** The hood of a snake with five or seven heads, that rises at the end of a rail: 1 high, 0.8 wide, its foot at 0. */
export const hood = ( heads: 5 | 7 = 7 ): Placed[] => {

	const line: Point[] = [ [ - 0.16, 0 ], [ 0.16, 0 ], [ 0.3, 0.3 ], [ 0.4, 0.55 ], [ 0.33, 0.78 ], [ 0.17, 0.9 ], [ 0, 1 ], [ - 0.17, 0.9 ], [ - 0.33, 0.78 ], [ - 0.4, 0.55 ], [ - 0.3, 0.3 ] ], m = ( heads - 1 ) / 2;
	return [ { form: { kind: 'sawn', line, thick: 0.13 }, at: [ 0, 0, 0.08 ], soft: 0.02 }, limb( [ [ 0, 0.02, - 0.12, 0.13 ], [ 0, 0.18, 0.06, 0.12 ], [ 0, 0.5, 0.12, 0.07 ] ], 0.04 ), ...Array.from( { length: heads }, ( _, k ): Placed[] => { const a = ( k - m ) / m * 1.25, r = 0.36 + 0.1 * Math.cos( a ), x = 0.98 * r * Math.sin( a ), y = 0.44 + r * Math.cos( a ), s = k === m ? 1.25 : 1; return [ limb( [ [ 0.3 * x, 0.34, 0.12, 0.05 ], [ 0.75 * x, 0.34 + 0.7 * ( y - 0.34 ), 0.15, 0.045 ], [ x, y, 0.2, 0.05 * s ] ], 0.014 ), ball( [ 0.105 * s, 0.09 * s, 0.13 * s ], [ x, y, 0.24 ], 0.012 ), ball( [ 0.08 * s, 0.03 * s, 0.09 * s ], [ x, y - 0.055 * s, 0.24 ], 0.004 ), limb( [ [ x, y + 0.05, 0.2, 0.024 * s ], [ x * 1.1, y + 0.13 * s, 0.18, 0.01 ] ], 0.006 ) ]; } ).flat() ];

};

/** An order in which `count` things out of `n` are taken so that none stands beside its like, nor beside the one before that where there are enough. */
export function unlike( count: number, n: number, rng: Rng ): number[] {

	const out: number[] = [];
	for ( let i = 0; i < count; i ++ ) { let k = Math.floor( rng() * n ); for ( let t = 0; t < n && ( n > 1 && k === out[ i - 1 ] || n > 2 && k === out[ i - 2 ] || n > 4 && k === out[ i - 3 ] ); t ++ ) k = ( k + 1 ) % n; out.push( k ); }
	return out;

}
