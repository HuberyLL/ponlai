// The game's interface over the open world: `world.html?ui`. The stand-in is asked as on the interface's own page, but one
// walks a real land: the horizon turns with the view, a goal stands where it is, and a tree one stands before can be cut.
import type { PictureProfile } from '../../packages/render/setup.ts';
import type { Group } from '../../packages/sound/index.ts';
import type { InterfaceDevice } from '../../packages/ui/index.ts';
import type { OpenWorld, Sight } from '../../packages/world/index.ts';
import type { Action } from '../../game/interface/data.ts';
import { groundOf } from './land.ts';
import { Overlay } from './Overlay.ts';
import { spotFrom, type Pose } from './spot.ts';

/** what the world's own page walks by (demos/open/Walker.ts), for each act */
const WALKS: Partial<Record<Action, string>> = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft' };
/** how near a tree must be to be cut, metres */
const REACH = 2.4;

export interface Under { canvas: HTMLCanvasElement; device: object; format: string; world: OpenWorld; name: string; look: Sight; held: Set<string> }

/** What draws the interface over the world's finished picture, called once a frame with where to and how many seconds went by; and what the player has set of the picture itself. */
export async function overWorld( { canvas, device, format, world, name, look, held }: Under ): Promise<{ over( to: object, dt: number, shown: OpenWorld[ 'shown' ] ): void; picture(): PictureProfile; /** the volumes that the player has set, and whether a page lies over the game */ volumes(): Partial<Record<Group | 'all', number>>; paged(): boolean }> {

	const land = await groundOf( name ), pose = (): Pose => [ ...look.eye, look.turn, look.lift, look.angle ], wide = () => 900 * canvas.width / canvas.height;
	const high = ( x: number, z: number ) => Math.max( world.cooked.sea ?? - 1e4, world.tiles.highAt( x, z ) ?? 0 );
	const overlay = new Overlay( canvas, device as InterfaceDevice, format, {
		get at() { return [ look.eye[ 0 ] + land.half, look.eye[ 2 ] + land.half ] as const; },
		get facing() { return look.turn; },
		spot: ( x, z, y ) => spotFrom( pose(), [ x - land.half, high( x - land.half, z - land.half ) + y, z - land.half ], wide() ),
	}, land ), { play } = overlay;
	await overlay.ready();
	overlay.listen( true );
	const { settings, game } = overlay;
	return { picture: () => overlay.picture, volumes: () => ( { all: settings.number( 'volume' ), music: settings.number( 'music' ), ambience: settings.number( 'ambience' ), sounds: settings.number( 'sounds' ), voices: settings.number( 'voices' ), interface: settings.number( 'sounds' ) } ), paged: () => game.pointing, over: ( to, dt, shown ) => {

		const [ x, , z ] = look.eye;
		let tree: readonly number[] | null = null, near = REACH;
		for ( const { at } of world.things.trunks.near( x, z ) ) {

			const far = Math.hypot( at[ 0 ] - x, at[ 2 ] - z );
			if ( far < near && ( at[ 0 ] - x ) * Math.sin( look.turn ) - ( at[ 2 ] - z ) * Math.cos( look.turn ) > far * 0.5 ) { tree = at; near = far; }

		}
		play.beside( tree && 'tree', () => tree ? spotFrom( pose(), [ tree[ 0 ], tree[ 1 ] + 1.3, tree[ 2 ] ], wide() ) : { x: 0, y: 0, r: 0, ahead: false } );
		held.clear();
		for ( const act of play.held ) { const key = WALKS[ act ]; if ( key && ( act !== 'sprint' || play.body.stamina > 0.01 ) ) held.add( key ); }
		overlay.took( dt );
		overlay.sheet.over( shown );
		overlay.draw( to as NonNullable<Parameters<Overlay[ 'draw' ]>[ 0 ]>, Math.min( 0.05, dt ) );

	} };

}
