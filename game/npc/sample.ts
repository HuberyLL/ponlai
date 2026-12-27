import { GROUND, register } from './kinds.ts';
import type { ActivityKind } from './kinds.ts';

// The kinds the words are written for now (words/*.json): a few things of life outdoors.
//
// They are an example: a world registers its own kinds, with words for each, and leaves this out.
// The package's check (game/tools/npc/verify-npc.mjs) runs on them.

const self = () => 'self', place = ( args: Readonly<Record<string, string>> ) => args.place, lying = ( { item }: Readonly<Record<string, string>> ) => `${ GROUND }:${ item }`;
const at = ( id: string, args: readonly string[] = [ 'place' ] ): ActivityKind => ( { id, args, content: place } );
const felt = { fine: 70, slight: 45, strong: 20, very: 5 };

export const registerSample = (): () => void => register( {
	needs: [ { id: 'satiety', felt }, { id: 'hydration', felt }, { id: 'energy', felt: { ...felt, slight: 30 } } ],
	items: [ { id: 'coconut', weight: 1.5 }, { id: 'stone', weight: 10 }, { id: 'branch', weight: 1 }, { id: 'log', weight: 16 }, { id: 'culm', weight: 9 } ],
	buildings: [
		{ id: 'chest', materials: { branch: 20 }, capacity: 100 },
		{ id: 'bed', materials: { log: 4, culm: 3 } },
		{ id: 'campfire', materials: { stone: 3 }, runs: { supply: 'fuel', perHour: 1.5, most: 32 } },
	],
	yields: [
		{ id: 'gather', of: 'palm', item: 'coconut', own: true },
		{ id: 'gather', of: 'stone', item: 'stone', own: true },
		{ id: 'gather', of: 'shrub', item: 'branch', own: true },
		{ id: 'fell', of: 'pine', item: 'log', own: false },
		{ id: 'fell', of: 'bamboo', item: 'culm', own: false },
	],
	activities: [
		{ id: 'approach', args: [ 'place', 'item' ], content: ( args ) => args.place === GROUND ? lying( args ) : args.place },
		{ id: 'explore', args: [ 'side' ], content: ( { side } ) => side },
		at( 'harvest', [ 'way', 'place' ] ),
		at( 'fuel', [ 'place', 'item' ] ),
		at( 'deposit', [ 'place', 'item' ] ),
		at( 'withdraw', [ 'place', 'item' ] ),
		{ id: 'lift', args: [ 'place', 'item' ], content: lying },
		at( 'deliver', [ 'place', 'item' ] ),
		at( 'construct' ),
		{ id: 'repose', args: [], content: self },
		{ id: 'doze', args: [ 'place' ], content: ( args ) => args.place === GROUND ? self() : args.place },
		at( 'trail' ),
		at( 'hand', [ 'place', 'item' ] ),
		{ id: 'consume', args: [ 'item', 'use' ], content: ( { item } ) => item },
		{ id: 'unload', args: [ 'item' ], content: self },
	],
} );
