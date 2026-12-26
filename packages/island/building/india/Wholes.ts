// Whole buildings of India and of the lands east of it: each is a skeleton with its own numbers and the name of a list,
// and nothing else. They go by real ones, whose sizes stand beside them; where no published size was found the number is
// a guess from a photograph or from the rest.
import type { Build, Decay, Skeleton, Vec } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';
import { risen } from './Building.ts';
import { northTemple } from './India.ts';
import { INDIA } from './Lists.ts';

export const INDIA_WHOLES = {
	// ---- India
	// Khajuraho: the greatest temple, about 1030. 31 m to the top of its tower, 33 long and 18 wide, 84 small towers on the large one.
	manytowers: { list: 'buff', plan: () => northTemple( { platform: { wide: 44, deep: 31, high: 3.4 }, shrine: { x: - 8.6, half: 6.6, tower: 20.5 }, halls: [ { x: 1.6, half: [ 5.4, 5.6 ], roof: 8.6, balcony: 2.3 }, { x: 9, half: [ 3, 4 ], roof: 5.4 } ], porch: { x: 14, half: 2.5, roof: 3.6 } } ) },
} as const satisfies Readonly<Record<string, { list: Exclude<keyof typeof INDIA, 'materials'>; plan: () => Skeleton }>>;

/** One of them, or what of it stands where `near` says; `decay`: as time has left it. */
function whole( build: Build, numbers: typeof INDIA, seed: number, name: keyof typeof INDIA_WHOLES, coarse: number, { age = 0.4, near, decay }: { age?: number; near?: ( at: Vec ) => boolean; decay?: Decay } = {} ): void {

	const { list, plan } = INDIA_WHOLES[ name ];
	risen( build, { age, damp: 0.05, coarse }, seed, plan(), numbers[ list ], decay );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at } ) => near( at as unknown as Vec ) ) );

}
const show = ( name: keyof typeof INDIA_WHOLES, coarse: number, more: Parameters<typeof whole>[ 5 ] = {} ): Sample<typeof INDIA> => ( build, numbers, seed ) => whole( build, numbers, seed, name, coarse, more );

export const INDIA_WHOLE_SAMPLES = { wholemanytowers: show( 'manytowers', 5 ) } as const satisfies Record<string, Sample<typeof INDIA>>;
