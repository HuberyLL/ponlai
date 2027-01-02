// What the interface's page shows, a place each: the picture under it, how the stand-in begins, and the player's own script for a film.
//
// All of them are the same interface over the same stand-in; a scene only says where one stands and
// what is done. The script presses real keys and moves a real pointer, so a film shows what a player
// would see.
import type { PictureSpot } from '../../packages/ui/sentences.ts';
import type { Overlay } from './Overlay.ts';

export interface Scene {
	/** the pictures under it, a folder of `artifacts/ui/back/`, and how many there are */
	back: string; frames: number;
	/** how long its film is, seconds */
	long: number;
	begin?( o: Overlay ): void;
	/** each frame, `t` the world's own time */
	step?( o: Overlay, t: number ): void;
	script: readonly ( readonly [ second: number, act: ( o: Overlay ) => void ] )[];
	/** where the pointer is at what second: on something by its id, or at a place, units */
	path?: readonly ( readonly [ second: number, at: string | readonly [ number, number ] ] )[];
}

const press = ( ...codes: string[] ) => ( o: Overlay ) => { for ( const c of codes ) { o.key( c, true ); o.key( c, false ); } };
const hold = ( code: string ) => ( o: Overlay ) => o.key( code, true ), free = ( code: string ) => ( o: Overlay ) => o.key( code, false );
const click = press( 'Mouse0' ), spot = ( x: number, y: number, r = 0 ): PictureSpot => ( { x, y, r, ahead: true } );

/** Where the lion is in its film: it walks past, and then it stands before one. */
const lion = ( t: number ): PictureSpot => t % ( 280 / 24 ) < 155 / 24 ? spot( 560 - 6 * ( t % ( 280 / 24 ) ), 330, 205 ) : spot( 560, 510, 370 );
/** the middle of a picture's width, in units, for a page as wide as 16 to 9 */
const MIDDLE = 800;
/** the key of jumping on the page of the keys */
const JUMP = [ 578, 401 ] as const;

export const SCENES = {
	walk: { back: 'walk', frames: 288, long: 12, begin: ( o ) => o.play.setGoal( 'den' ), script: [
		[ 1.4, ( o ) => { hold( 'KeyW' )( o ); hold( 'ShiftLeft' )( o ); } ], [ 5.4, free( 'ShiftLeft' ) ], [ 7.6, press( 'KeyV' ) ], [ 11.4, free( 'KeyW' ) ] ] },
	gather: { back: 'wood', frames: 1, long: 6, step: ( o, t ) => o.play.beside( t > 0.6 && t < 4.4 ? 'tree' : null, () => spot( 1222, 420 ) ), script: [ [ 1.4, hold( 'KeyE' ) ], [ 4.2, free( 'KeyE' ) ] ] },
	fight: { back: 'lion', frames: 280, long: 11.6, begin: ( o ) => { o.play.body.health = 0.83; o.play.meet( 'lion', [ 45100, 53490 ], () => lion( o.play.time ) ); }, script: [
		[ 0.7, press( 'KeyQ' ) ], [ 1.4, press( 'Mouse0' ) ], [ 1.9, press( 'Mouse0' ) ], [ 3.4, press( 'Mouse0' ) ], [ 5.1, press( 'KeyC' ) ], [ 5.9, press( 'Mouse0' ) ], [ 7.9, ( o ) => o.play.bitten( 0.34, spot( 200, 420 ) ) ], [ 10.1, press( 'KeyR' ) ] ] },
	bag: { back: 'river', frames: 1, long: 12, script: [
		[ 0.5, press( 'Tab' ) ], [ 3.5, click ], [ 4.4, press( 'KeyF' ) ], [ 6.4, hold( 'Mouse0' ) ], [ 7.9, free( 'Mouse0' ) ], [ 9.6, hold( 'Mouse0' ) ], [ 10.6, free( 'Mouse0' ) ] ],
	path: [ [ 0.8, [ 900, 560 ] ], [ 2.2, 'p0' ], [ 3.2, 'p2' ], [ 5, 'p2' ], [ 6.1, 'p9' ], [ 6.5, 'p9' ], [ 7.8, 'q3' ], [ 9.3, 'p4' ], [ 9.7, 'p4' ], [ 10.5, 'head' ] ] },
	map: { back: 'river', frames: 1, long: 12, script: [
		[ 0.5, press( 'KeyM' ) ], [ 4.3, click ], ...Array.from( { length: 14 }, ( _, i ) => [ 5.6 + i * 0.06, ( o: Overlay ) => o.game.wheel( - 60 ) ] as const ), [ 9.6, click ] ],
	path: [ [ 0.8, [ MIDDLE, 470 ] ], [ 2.6, 'mine' ], [ 4, 'den' ], [ 7, 'den' ], [ 8.4, 'wood' ], [ 9.4, [ 560, 640 ] ], [ 11, [ 540, 660 ] ] ] },
	settings: { back: 'beach', frames: 1, long: 13, script: [
		[ 0.5, press( 'Escape' ) ], [ 2.4, press( 'KeyE' ) ], [ 3.8, press( 'KeyE' ) ], [ 5.2, press( 'KeyE' ) ], [ 6.9, click ], [ 7.8, press( 'KeyG' ) ], [ 9, press( 'KeyE', 'KeyE' ) ], [ 10.7, hold( 'Mouse0' ) ], [ 12, free( 'Mouse0' ) ] ],
	path: [ [ 0.8, [ 520, 420 ] ], [ 6.6, JUMP ], [ 8.6, JUMP ], [ 10.4, '界面大小' ], [ 10.7, '界面大小' ], [ 11.8, [ 700, 283 ] ] ] },
	talk: { back: 'near', frames: 1, long: 13, begin: ( o ) => o.play.beside( 'person', () => spot( 1010, 430 ) ), script: [
		[ 1.2, press( 'KeyE' ) ], [ 4.6, click ], [ 8, press( 'Digit5' ) ], [ 8.6, ( o ) => o.write( '要不要今晚' ) ], [ 9.1, ( o ) => o.write( '要不要今晚一起守着村口？' ) ], [ 10.2, press( 'Enter' ) ] ],
	path: [ [ 1.4, [ 1000, 600 ] ], [ 3.4, 'help' ], [ 4.2, 'what' ], [ 6, 'what' ] ] },
	trade: { back: 'near', frames: 1, long: 12, begin: ( o ) => o.play.deal(), script: [
		[ 2.6, click ], [ 4.6, click ], [ 5.9, hold( 'Mouse0' ) ], [ 7, free( 'Mouse0' ) ], [ 9, hold( 'Mouse0' ) ], [ 10.2, free( 'Mouse0' ) ] ],
	path: [ [ 0.4, [ MIDDLE, 520 ] ], [ 2.4, 't0' ], [ 2.7, 't0' ], [ 4.4, 'p0' ], [ 4.7, 'p0' ], [ 5.8, 'p3' ], [ 6, 'p3' ], [ 6.9, 'g1' ], [ 7.1, 'g1' ], [ 8.6, 'deal' ], [ 10.6, 'deal' ] ] },
	build: { back: 'build', frames: 168, long: 9, script: [
		[ 0.5, press( 'KeyB' ) ], [ 2, press( 'Digit2' ) ], [ 2.8, press( 'Mouse0' ) ], [ 4.4, press( 'KeyE' ) ], [ 5.4, press( 'Digit2' ) ], [ 6.4, press( 'KeyE', 'KeyE' ) ], [ 7.2, press( 'Digit4' ) ] ] },
} as const satisfies Record<string, Scene>;
