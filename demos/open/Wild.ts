// Beasts of legend that live in the open world: `world.html?beasts` has all of them, `beasts=phoenix,baihu` some, and `beasts=animals` the
// animals of the Shan Hai Jing in their herds, flocks and shoals, each kind where it is at home ( game/content/beasts/Creatures.ts ). They live round the
// place where the eye first stands, each where the land has room for it, and go about there by themselves ( packages/beasts/ ): round the
// trees and the stones, not into the water, and over the woods those that fly.
import { CREATURES, type CreatureCard } from '../../game/content/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { Footing, type Guest, type Moment, type OpenWorld } from '../../packages/world/index.ts';
import { BEASTS, bodiesOf, Herd, STEP } from '../beasts/Herd.ts';

/** What the land is like where each of them is at home: how high over the sea it lies ( m ), how much of a wood is there, and how steep it is. */
type Like = ReturnType<Footing[ 'like' ]>;
const HOMES: Readonly<Record<CreatureCard[ 'lives' ], ( like: Like ) => boolean>> = {
	'wood': ( { wooded } ) => wooded > 0.3,
	'grass': ( { over, wooded, steep } ) => over > 3 && wooded < 0.15 && steep < 0.3,
	'hill': ( { over, steep } ) => over > 8 && steep > 0.25,
	'shore': ( { over } ) => over > 0.5 && over < 5,
	'sea': ( { over } ) => over < - 5,
	'over the sea': ( { over } ) => over < - 1.5,
};

export class Wild implements Guest {

	/** whether all that grows on them is there */
	ready = false;
	private readonly dressing: () => void;
	private left = 0;
	private eye: Moment[ 'view' ][ 'eye' ] = [ 0, 0, 0 ];

	constructor( private readonly world: OpenWorld, private readonly herd: Herd, private readonly footing: Footing ) {

		let begin = (): void => {};
		void new Promise<void>( ( done ) => { begin = done; } ).then( () => herd.dress( () => this.eye ) ).then( () => { this.ready = true; } );
		this.dressing = begin;

	}

	/** Where one of them is now, and how large it is to look at; null: it is not there yet. */
	whereIs( name: string ): { at: readonly number[]; heading: number; size: number } | null {

		const one = this.herd.living.find( ( b ) => b.name === name );
		return one ? { at: one.shown, heading: one.life.heading(), size: one.life.size } : null;

	}

	find( { step, still }: Moment ): void {

		const { herd, world } = this;
		this.eye = still.eye;
		if ( herd.living.length === 0 ) {

			// ( not before the ground and the trees are there )
			if ( ! world.tiles.settled || world.things.missing ) return;
			herd.begin( herd.homes( still.eye[ 0 ], still.eye[ 2 ], ( name, x, z ) => ! ( name in CREATURES ) || HOMES[ CREATURES[ name ].lives ]( this.footing.like( x, z ) ) ) );
			this.dressing();

		}
		this.left += step;
		while ( this.left >= STEP ) { herd.goOn(); this.left -= STEP; }
		herd.show( this.left / STEP );

	}

	destroy(): void {}

}
export async function wild( kit: Kit, world: OpenWorld, asked: string ): Promise<readonly Guest[]> {

	const names = asked ? ( asked === 'animals' ? Object.keys( CREATURES ) : asked.split( ',' ) ).flatMap( ( name ) => Array<string>( name in CREATURES ? CREATURES[ name ].together[ 1 ] : 1 ).fill( name ) ) : BEASTS, bodies = await bodiesOf( names ), footing = new Footing( world ), herd = new Herd( kit, world, bodies, footing );
	return [ new Wild( world, herd, footing ), ...herd.guests ];

}
