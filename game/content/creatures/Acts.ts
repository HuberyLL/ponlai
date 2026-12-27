// What every beast on four legs does besides going somewhere, for any size of it: the lengths are given for a
// fox, whose hips are 325 high, and grow with the hips' height; the angles are the same for all.
import type { Act, Hold, Triple } from '../../../packages/render/creatures.ts';

/** How a kind bears itself against a fox: its neck and its nose so many degrees lower; and how far its mouth stands open, degrees. */
export interface Bears { neck?: number; nose?: number; jaw?: number }

const sized = ( { keys, ...act }: Act, tall: number, { neck = 0, nose = 0, jaw = 0 }: Bears ): Act => {

	const k = tall / 325, by = ( v: Triple ): Triple => [ v[ 0 ] * k, v[ 1 ] * k, v[ 2 ] * k ], turned = ( v: Triple, more: number ): Triple => [ v[ 0 ] + more, v[ 1 ], v[ 2 ] ];
	return { ...act, keys: keys.map( ( [ t, h ] ): [ number, Hold ] => [ t, { ...h, ...( h.move && { move: by( h.move ) } ), ...( h.neck && { neck: turned( h.neck, neck ) } ), ...( h.head && { head: turned( h.head, nose ) } ), ...( ( h.jaw || jaw ) && { jaw: ( h.jaw ?? 0 ) + jaw } ), ...( h.feet && { feet: h.feet.map( ( f ) => f?.at ? { ...f, at: by( f.at ) } : f ) } ) } ] ) };

};

/** It stands, looks round at who is there, hears something and looks back. */
export const look = ( tall: number, bears: Bears = {} ): Act => sized( { seconds: 6, loop: true, keys: [
	[ 0, { move: [ 4, - 4, 0 ], hips: [ 0, 0, 1.5 ], shoulders: [ - 2, 1, - 1 ], neck: [ - 26, 6, 0 ], head: [ - 4, 8, 0 ], ears: [ 0, 0, 0, 0 ], gaze: [ 2, 0 ], trail: [ 6, 8, 4, 6 ], feet: [ { at: [ 4, 0, - 34 ], slope: 8 }, { at: [ 2, 0, 26 ], slope: - 5 }, { at: [ 0, 0, 14 ], slope: - 3 }, { at: [ 0, 0, - 16 ], slope: 4 } ] } ],
	[ 1.4, { neck: [ - 27, 10, 0 ], head: [ - 4, 12, 0 ], gaze: [ 8, 0 ] } ],
	[ 2, { shoulders: [ - 2, 5, - 1 ], neck: [ - 24, 32, 4 ], head: [ 4, 52, 5 ], ears: [ 0, 0, 0, 0 ], gaze: [ 3, 1 ], trail: [ 6, 8, - 2, 10 ] } ],
	[ 3.3, { neck: [ - 24, 33, 4 ], head: [ 6, 54, 6 ], ears: [ 0, 0, 6, 4 ], gaze: [ 0, 1 ] } ],
	[ 3.6, { ears: [ 0, 0, 55, 10 ] } ],
	[ 4, { neck: [ - 25, 30, 3 ], head: [ 4, 48, 4 ], ears: [ 0, 0, 30, 6 ] } ],
	[ 4.8, { shoulders: [ - 2, 1, - 1 ], neck: [ - 27, 2, 0 ], head: [ - 5, 0, - 2 ], ears: [ 4, 0, 0, 0 ], gaze: [ - 4, 0 ], trail: [ 6, 8, 6, 2 ] } ],
] }, tall, bears );

/** It draws its head in, throws it forward with its mouth wide open, holds the roar, shaking, and shuts it again. */
export const roar = ( tall: number, bears: Bears = {} ): Act => sized( { seconds: 5, loop: true, keys: [
	[ 0, { move: [ 0, - 2, 0 ], hips: [ 0, 0, 0 ], shoulders: [ - 1, 0, 0 ], neck: [ - 26, 4, 0 ], head: [ - 2, 6, 0 ], jaw: 0, ears: [ 0, 0, 0, 0 ], lids: 0, trail: [ 4, 6, 4, 6 ], feet: [ { at: [ 4, 0, - 30 ], slope: 7 }, { at: [ 2, 0, 18 ], slope: - 4 }, { at: [ 4, 0, 12 ], slope: - 3 }, { at: [ 4, 0, - 10 ], slope: 3 } ] } ],
	[ 0.9, { move: [ 0, - 6, - 14 ], shoulders: [ 2, 2, 0 ], neck: [ - 36, 6, 0 ], head: [ 16, 8, 0 ], jaw: 3, ears: [ 20, 6, 20, 6 ], trail: [ 10, 10, 2, 4 ] } ],
	[ 1.5, { move: [ 0, - 4, 12 ], shoulders: [ - 3, 4, 0 ], neck: [ - 20, 10, 0 ], head: [ - 12, 14, 3 ], jaw: 30, ears: [ 50, 12, 50, 12 ], lids: 0.5, trail: [ 16, 16, - 4, 0 ] } ],
	[ 2.3, { neck: [ - 21, 14, 2 ], head: [ - 14, 20, 6 ], jaw: 35 } ],
	[ 2.8, { neck: [ - 20, 9, 0 ], head: [ - 12, 11, - 2 ], jaw: 33 } ],
	[ 3.3, { move: [ 0, - 3, 6 ], shoulders: [ - 2, 2, 0 ], neck: [ - 23, 8, 0 ], head: [ - 6, 10, 0 ], jaw: 14, ears: [ 30, 8, 30, 8 ], lids: 0.1, trail: [ 10, 10, 4, 4 ] } ],
	[ 4.1, { neck: [ - 26, 4, 0 ], head: [ - 1, 6, 0 ], jaw: 0, ears: [ 0, 0, 0, 0 ], lids: 0 } ],
] }, tall, bears );

/** The roar of one that has wings: it throws them open with it, and folds them when it is done. */
export const spreading = ( act: Act ): Act => ( { ...act, keys: act.keys.map( ( [ t, h ] ) => [ t, { ...h, wings: t < 0.5 || t > 4 ? [ 0, 0, 0, 0, 0 ] : t < 1 ? [ 0.14, 4, 0, 0, 0 ] : t < 3 ? [ 1, 34, 14, - 8, 6 ] : [ 0.7, 20, 6, 0, 0 ] } ] ) } );
