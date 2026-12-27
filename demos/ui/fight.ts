// A fight seen through a visor: a gun, a body, foes, somewhere to be. Every sentence of its interface is in `sayings`.
import type { Interface } from '../../packages/ui/index.ts';
import { aim, always, amount, choice, course, gaze, low, on, over, place, rim, say, thing, when, words } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

interface Foe { u: number; v: number; far: number; name: string; life: number; gone: number; sway: number }

export function fight(): Show {

	const me = { life: 100, guard: 100, hurt: 9, from: Math.PI }, eye = { u: 0.47, v: 0.42 }, seen = 0.6;
	const guns = { rifle: { name: '长步枪', picture: 'rifle', most: 30, shots: 30, spare: 120 }, pistol: { name: '副枪', picture: 'pistol', most: 12, shots: 12, spare: 48 } };
	const hand = { gun: 'rifle' as keyof typeof guns, spread: 9, load: 0, bomb: 1, dash: 1, scan: 0.3, choosing: false, firing: false, last: 0 };
	const foes: Foe[] = [ { u: 0.545, v: 0.352, far: 84, name: '哨机', life: 1, gone: 0, sway: 0 }, { u: 0.255, v: 0.372, far: 132, name: '哨机', life: 1, gone: 0, sway: 2 }, { u: 0.3, v: 0.345, far: 140, name: '重型哨机', life: 1, gone: 0, sway: 4 } ];
	const voice = { by: '', says: '' }, flash = { u: 0, v: 0, age: 9 };
	const gun = () => guns[ hand.gun ];
	const at = ( u: number, v: number, r: number ) => ( { x: ( u - eye.u ) / seen * 1600 + 800, y: ( v - eye.v ) / seen * 900 + 450, r: r / seen, ahead: true } );
	const spot = ( f: Foe ) => () => at( f.u + Math.sin( hand.last + f.sway ) * 0.002, f.v + Math.sin( hand.last * 1.4 + f.sway ) * 0.004, 3600 / f.far );
	const near = ( f: Foe ) => { const s = spot( f )(); return Math.hypot( s.x - 800, s.y - 450 ) < s.r + 16; };
	const ammo = amount( '子弹', () => gun().shots, { most: () => gun().most, low: 0.28, pieces: true, spare: () => gun().spare, sort: 'shots' } );

	const sayings = [
		// beside the eye: the aim; the shots only when they run out; the loading while it lasts
		say( aim( () => hand.spread, true, 'shot' ), when( () => hand.load === 0 ), gaze ),
		say( ammo, low, gaze ),
		say( course( '装弹', () => hand.load ), when( () => hand.load > 0 ), gaze ),
		say( place( '受击', 'harm' ), when( () => me.hurt < 1.3 ), on( () => ( { x: 800 + Math.cos( me.from ) * 170, y: 450 + Math.sin( me.from ) * 170, r: 0, ahead: true } ) ) ),
		// the body, and what is in the hand
		say( [ amount( '生命', () => me.life, { most: 100, low: 0.4, picture: 'health', sort: 'life' } ), amount( '护盾', () => me.guard, { most: 100, low: 0.2, picture: 'guard', sort: 'guard' } ) ], always, rim( 'bottom-left' ) ),
		say( [ thing( () => gun().name, () => gun().picture, { sort: 'held' } ), ammo ], always, rim( 'bottom-right' ) ),
		say( [ course( '震爆弹', () => hand.bomb, { picture: 'grenade', left: () => ( 1 - hand.bomb ) * 9 } ), course( '疾冲', () => hand.dash, { picture: 'dash', left: () => ( 1 - hand.dash ) * 5 } ), course( '扫描', () => hand.scan, { picture: 'scan', left: () => ( 1 - hand.scan ) * 20 } ) ], when( () => ! hand.choosing ), rim( 'bottom' ) ),
		say( choice( [ { id: 'rifle', name: '长步枪', picture: 'rifle', key: '1' }, { id: 'pistol', name: '副枪', picture: 'pistol', key: '2' }, { id: 'grenade', name: '震爆弹', picture: 'grenade', key: '3', barred: () => hand.bomb < 1 ? `还要 ${ Math.ceil( ( 1 - hand.bomb ) * 9 ) } 秒` : null } ], () => hand.gun, ( id ) => { if ( id in guns ) { hand.gun = id as keyof typeof guns; hand.choosing = false; } } ), when( () => hand.choosing ), rim( 'bottom' ) ),
		// out in the world
		...foes.map( ( f ) => say( [ place( f.name, 'foe', () => f.far ), amount( '完好', () => f.life, { sort: 'foe' } ) ], when( () => f.gone === 0 ), over( spot( f ) ) ) ),
		say( place( '信标', 'goal', () => 410 - ( eye.u - 0.47 ) * 60 ), always, over( () => at( 0.915, 0.395, 14 ) ) ),
		// on the radio
		say( words( () => voice.says, 'speech', () => voice.by ), when( () => voice.says !== '' ), rim( 'top' ) ),
	];

	const shoot = ( ui: Interface ) => {

		const g = gun();
		if ( hand.load > 0 ) return;
		if ( g.shots <= 0 ) { if ( g.spare > 0 ) hand.load = 0.001; return; }
		g.shots --;
		hand.spread = Math.min( 34, hand.spread + 5 );
		const f = foes.find( ( q ) => q.gone === 0 && near( q ) );
		if ( ! f ) return;
		f.life = Math.max( 0, f.life - ( hand.gun === 'rifle' ? 0.115 : 0.2 ) );
		Object.assign( flash, { u: f.u + Math.sin( g.shots * 7 ) * 0.004, v: f.v + Math.cos( g.shots * 5 ) * 0.005, age: 0 } );
		const down = f.life <= 0;
		ui.tell( down ? '击毁' : '', { sort: 'hit', stays: down ? 1.1 : 0.35 } );
		if ( down ) { f.gone = 0.001; ui.tell( `击毁一架${ f.name }`, { sort: 'good' } ); }

	};
	const hurt = ( much: number, from: number ) => {

		const through = Math.max( 0, much - me.guard );
		me.guard = Math.max( 0, me.guard - much );
		me.life = Math.max( 1, me.life - through );
		me.hurt = 0;
		me.from = from;

	};
	const say_ = ( by: string, says: string ) => Object.assign( voice, { by, says } );
	const looks: readonly ( readonly [ number, number, number ] )[] = [ [ 0, 0.47, 0.42 ], [ 1.0, 0.5, 0.4 ], [ 1.5, 0.545, 0.354 ], [ 3.0, 0.546, 0.353 ], [ 4.3, 0.5, 0.38 ], [ 5.0, 0.302, 0.348 ], [ 8.2, 0.298, 0.346 ], [ 9.0, 0.34, 0.37 ], [ 10.2, 0.6, 0.4 ], [ 12, 0.66, 0.405 ] ];
	let turned = false, next = 0;
	return {
		back: 'dune', frames: 1, eye: 58, sayings,
		step( t, dt, ui ) {

			hand.last = t;
			hand.spread += ( 9 - hand.spread ) * Math.min( 1, dt * 6 );
			for ( const f of foes ) if ( f.gone ) f.gone += dt;
			flash.age += dt;
			me.hurt += dt;
			if ( me.hurt > 4.2 ) me.guard = Math.min( 100, me.guard + dt * 34 );
			hand.bomb = Math.min( 1, hand.bomb + dt / 9 );
			hand.dash = Math.min( 1, hand.dash + dt / 5 );
			hand.scan = Math.min( 1, hand.scan + dt / 20 );
			if ( hand.load > 0 ) {

				hand.load += dt / 1.5;
				if ( hand.load >= 1 ) { const g = gun(), n = Math.min( g.most - g.shots, g.spare ); g.shots += n; g.spare -= n; hand.load = 0; }

			}
			if ( hand.firing && t >= next ) { next = t + 0.105; shoot( ui ); }
			if ( ! turned ) {

				const i = Math.max( 0, looks.findIndex( ( l ) => l[ 0 ] > t ) - 1 ), a = looks[ i ], b = looks[ Math.min( i + 1, looks.length - 1 ) ], q = Math.min( 1, Math.max( 0, ( t - a[ 0 ] ) / Math.max( 0.01, b[ 0 ] - a[ 0 ] ) ) ), s = q * q * ( 3 - 2 * q );
				if ( t < 12 ) Object.assign( eye, { u: a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s + Math.sin( t * 1.1 ) * 0.0012, v: a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * s + Math.sin( t * 1.7 ) * 0.0016 } );

			}

		},
		press( key ) {

			if ( key === 'Tab' ) hand.choosing = ! hand.choosing;
			if ( key === 'r' && hand.load === 0 && gun().shots < gun().most ) hand.load = 0.001;
			if ( key === ' ' ) hand.dash = 0;
			if ( key === '1' ) hand.gun = 'rifle';
			if ( key === '2' ) hand.gun = 'pistol';

		},
		move( x, y ) {

			turned = true;
			eye.u = Math.min( 0.7, Math.max( 0.3, 0.47 + ( x - 800 ) / 800 * 0.24 ) );
			eye.v = Math.min( 0.7, Math.max( 0.3, 0.42 + ( y - 450 ) / 450 * 0.14 ) );

		},
		script: [
			[ 0.4, () => say_( '伊莱', '信标还在发信号。沿着沙脊走，别上坡顶。' ) ], [ 1.55, () => { hand.firing = true; } ], [ 2.75, () => { hand.firing = false; } ], [ 3.1, () => say_( '', '' ) ],
			[ 3.5, () => hurt( 38, Math.PI * 0.97 ) ], [ 3.75, () => hurt( 41, Math.PI * 0.99 ) ], [ 3.95, () => say_( '伊莱', '左边！坡后面还有两架！' ) ], [ 4.05, () => hurt( 62, Math.PI * 1.02 ) ], [ 4.4, () => { hand.dash = 0; } ],
			[ 5.1, () => { hand.firing = true; } ], [ 6.9, () => { hand.firing = false; } ], [ 6.6, () => say_( '', '' ) ], [ 7.0, () => { hand.load = Math.max( hand.load, 0.001 ); } ],
			[ 7.6, ( ui ) => { hand.bomb = 0; const f = foes[ 1 ]; f.life = 0; f.gone = 0.001; Object.assign( flash, { u: f.u, v: f.v, age: - 0.2 } ); ui.tell( '', { sort: 'hit' } ); ui.tell( '击毁一架哨机', { sort: 'good' } ); } ],
			[ 9.6, () => { hand.choosing = true; } ], [ 11, () => { hand.choosing = false; hand.gun = 'pistol'; } ],
		],
		paint( c, image, w, h ) {

			// the stand-ins of the world: a few machines in the air, and the light of the blows
			c.drawImage( image, ( eye.u - seen / 2 ) * image.width, ( eye.v - seen / 2 ) * image.height, seen * image.width, seen * image.height, 0, 0, w, h );
			for ( const f of foes ) {

				const s = spot( f )(), k = w / 1600, r = s.r * 0.52 * k, x = s.x * k, y = s.y * k + f.gone * f.gone * 260 * k;
				if ( f.gone > 1.6 ) continue;
				c.save();
				c.translate( x, y );
				c.rotate( f.gone * 1.4 );
				const g = c.createRadialGradient( r * 0.35, - r * 0.4, r * 0.1, 0, 0, r );
				g.addColorStop( 0, '#b9b5a6' ); g.addColorStop( 0.5, '#7b7a72' ); g.addColorStop( 1, '#565852' );
				c.fillStyle = '#5f6059';
				c.fillRect( - r * 1.5, - r * 0.16, r * 3, r * 0.1 );
				for ( const q of [ - 1.5, 1.5 ] ) { c.globalAlpha = 0.55; c.beginPath(); c.ellipse( q * r, - r * 0.2, r * 0.75, r * 0.07, 0, 0, 7 ); c.fill(); c.globalAlpha = 1; c.fillRect( q * r - r * 0.07, - r * 0.2, r * 0.14, r * 0.34 ); }
				c.fillStyle = g;
				c.beginPath(); c.ellipse( 0, 0, r, r * 0.74, 0, 0, 7 ); c.fill();
				c.fillStyle = f.gone ? '#4a3a30' : '#ffb08a';
				c.beginPath(); c.arc( - r * 0.2, r * 0.14, r * 0.15, 0, 7 ); c.fill();
				c.restore();

			}
			if ( flash.age < 0.16 ) {

				const s = at( flash.u, flash.v, 1 ), k = w / 1600, r = ( flash.age < 0 ? 90 : 34 ) * k * ( 1 - Math.max( 0, flash.age ) * 4 ), g = c.createRadialGradient( s.x * k, s.y * k, 0, s.x * k, s.y * k, r );
				g.addColorStop( 0, 'rgba(255,250,230,1)' ); g.addColorStop( 0.3, 'rgba(255,200,120,.7)' ); g.addColorStop( 1, 'rgba(255,150,60,0)' );
				c.fillStyle = g;
				c.fillRect( s.x * k - r, s.y * k - r, 2 * r, 2 * r );

			}

		},
	};

}
