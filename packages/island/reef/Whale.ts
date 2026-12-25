// The skeleton of a great whale that sank here long ago, and what its bones wear ( render/reef/Bones.ts ).
//
// The reef has taken it over as it takes a rock, but less: what is ivory still shows between the
// crusts, pitted where the sea has eaten into it.
import type { Rock, Whale } from '../../render/reef.ts';
import { rock } from './Rock.ts';

export const whale: Whale = { long: 21, fallen: 0.16, slipped: 1, blend: 0.022 };

export const bones: Rock = {
	surface: 'ivory', cell: 0.008, blend: 0.012, uneven: 0.005,
	relief: [ { over: 0.21, high: 0.014, crease: 0.2 }, { over: 0.06, high: 0.007, crease: 0.4, pits: 0.16 }, { over: 0.022, high: 0.0036, crease: 0.5, pits: 0.2 }, { over: 0.009, high: 0.0012, crease: 0.4 } ],
	settle: 0.05, ragged: 0.85, free: 15, crusts: rock.crusts,
	down: { ...rock.down, bare: 0.62 },
	sitting: rock.sitting.map( ( s ) => ( { ...s, share: 0.62 * s.share } ) ),
};
