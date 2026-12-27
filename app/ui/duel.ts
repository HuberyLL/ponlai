// A duel at close quarters: one great foe held in sight, blows to get out of the way of, and what is in the hands.
import type { Interface } from '../../packages/ui/index.ts';
import { always, amount, any, changed, course, low, on, over, place, rim, say, thing, when, words } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

export function duel(): Show {

	const me = { life: 100, breath: 100, spirit: 70, drink: 3, hurt: 9 }, foe = { life: 1, poise: 0.35 }, arts = { cut: 1, step: 1, sword: 0.4, bell: 0.1 }, long = { cut: 3, step: 2, sword: 9, bell: 24 };
	const blow = { at: - 1, takes: 1.2 }, clock = { t: 0 };
	const him = () => ( { x: 950, y: 520, r: 190, ahead: true } ), chest = () => ( { x: 952, y: 465, r: 62, ahead: true } );
	const art = ( name: string, picture: string, id: keyof typeof arts, key: string ) => course( name, () => arts[ id ], { picture, key, left: () => ( 1 - arts[ id ] ) * long[ id ] } );
	const coming = () => blow.at >= 0 && clock.t < blow.at + blow.takes;

	const hit = ( much: number, ui: Interface, sort = 'harm' ) => {

		foe.life = Math.max( 0, foe.life - much / 2400 );
		foe.poise = Math.min( 1, foe.poise + much / 900 );
		ui.tell( String( much ), { sort, spot: { x: 1062 + Math.sin( much ) * 26, y: 450 + Math.cos( much * 3 ) * 26, r: 0, ahead: true } } );
		if ( foe.poise >= 1 ) { foe.poise = 0; ui.tell( '破绽', { sort: 'hit', stays: 1.2, spot: chest() } ); }

	};
	const use = ( id: keyof typeof arts, ui: Interface ) => { if ( arts[ id ] < 1 ) return; arts[ id ] = 0; if ( id === 'step' ) me.breath = Math.max( 0, me.breath - 34 ); else hit( { cut: 128, sword: 386, bell: 240 }[ id ], ui, id === 'sword' ? 'great' : 'harm' ); };
	const drink = () => { if ( me.drink > 0 ) { me.drink --; me.life = Math.min( 100, me.life + 38 ); } };
	const hurt = ( much: number ) => { me.life = Math.max( 1, me.life - much ); me.hurt = 0; };

	return {
		back: 'duel', frames: 247, eye: 0,
		sayings: [
			// him: who he is, how much is left of him, and how near he is to losing his footing
			say( [ words( '守林人 · 玄夜', 'name' ), amount( '', () => foe.life, { sort: 'boss' } ) ], always, rim( 'top' ) ),
			say( place( '', 'lock' ), always, on( chest ) ),
			say( course( '', () => ( clock.t - blow.at ) / blow.takes, { sort: 'blow' } ), when( coming ), on( chest ) ),
			say( amount( '架势', () => foe.poise, { sort: 'foe' } ), any( changed( 2.5 ), when( () => foe.poise > 0.7 ) ), over( him ) ),
			say( place( '受击', 'harm' ), when( () => me.hurt < 1.2 ), on( () => ( { x: 640, y: 470, r: 0, ahead: true } ) ) ),
			// oneself; the breath only while it is spent
			say( [ amount( '生命', () => me.life, { most: 100, low: 0.35, picture: 'health', sort: 'life' } ), amount( '灵力', () => me.spirit, { most: 100, picture: 'energy', sort: 'guard' } ) ], always, rim( 'bottom-left' ) ),
			say( amount( '气息', () => me.breath, { most: 100, low: 0.3 } ), any( low, when( () => me.breath < 99 ) ), rim( 'bottom-left' ) ),
			say( [ art( '斩', 'sword', 'cut', 'J' ), art( '闪', 'dash', 'step', 'K' ), art( '御剑', 'feather', 'sword', 'U' ), art( '镇', 'jade', 'bell', 'I' ), thing( '药葫芦', 'gourd', { count: () => me.drink, low: 1, key: 'R' } ) ], always, rim( 'bottom-right' ) ),
		],
		script: [
			[ 0.6, () => { blow.at = 0.6; } ], [ 1.7, ( u ) => use( 'step', u ) ], [ 2.1, ( u ) => use( 'cut', u ) ], [ 3.05, () => { blow.at = 3.05; blow.takes = 0.55; } ], [ 3.62, () => hurt( 46 ) ], [ 4.3, ( u ) => hit( 112, u ) ], [ 4.7, () => hurt( 24 ) ],
			[ 5.6, drink ], [ 6.5, ( u ) => use( 'cut', u ) ], [ 6.9, ( u ) => hit( 97, u ) ], [ 7.6, ( u ) => { arts.sword = 1; use( 'sword', u ); } ], [ 8.4, () => { blow.at = 8.4; blow.takes = 1; } ], [ 9.3, ( u ) => use( 'step', u ) ],
		],
		step( t, dt ) {

			clock.t = t;
			me.hurt += dt;
			me.breath = Math.min( 100, me.breath + dt * 14 );
			foe.poise = Math.max( 0, foe.poise - dt * 0.02 );
			for ( const id of Object.keys( arts ) as ( keyof typeof arts )[] ) arts[ id ] = Math.min( 1, arts[ id ] + dt / long[ id ] );

		},
		press( key, ui ) { const id = ( { j: 'cut', k: 'step', u: 'sword', i: 'bell' } as const )[ key ]; if ( id ) use( id, ui ); else if ( key === 'r' ) drink(); },
	};

}
