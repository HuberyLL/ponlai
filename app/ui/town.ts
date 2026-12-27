// Running a place: people with needs, a store, things to build. Every sentence of its interface is in `sayings`.
import type { Interface } from '../../packages/ui/index.ts';
import { aim, always, amount, choice, course, all, low, not, over, on, pointed, rim, say, thing, when, words, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

export function town(): Show {

	const store = { log: 48, bamboo: 126, stone: 7, meal: 12 }, me = { fed: 0.31, drunk: 0.74, rested: 0.52, warm: 0.63, doing: '站在水边，望着火', says: '' };
	const world = { hour: 0.905, chosen: false, building: false, what: null as string | null, at: { x: 700, y: 560 }, site: 0, left: 24, days: 12 };
	// (where the two stand in the film's frame, measured from it: a game asks its camera)
	const film = { places: null as null | { ahe: number[][]; site: number[][] }, frame: 0 };
	const of = ( p: number[][] | undefined, or: number[] ) => p?.[ film.frame % p.length ] ?? or;
	const ahe = () => { const [ x, top, foot ] = of( film.places?.ahe, [ 946, 316, 670 ] ); return { x, y: ( top + foot ) / 2, r: ( foot - top ) / 2, ahead: true }; }, site = () => { const [ x, y, s ] = of( film.places?.site, [ 604, 590, 1 ] ); return { x, y, r: 34 * s, ahead: true }; }, here = () => ( { ...world.at, r: 0, ahead: true } );
	const wood = ( of: number ) => thing( '木头', 'log', { count: () => store.log, of } ), cane = ( of: number ) => thing( '竹子', 'bamboo', { count: () => store.bamboo, of } ), rock = ( of: number ) => thing( '石头', 'stone', { count: () => store.stone, of } );
	const lacks = ( ...of: ReturnType<typeof wood>[] ) => () => { const t = of.find( ( q ) => ( q.count as () => number )() < ( q.of as number ) ); return t ? `${ t.name }还差 ${ ( t.of as number ) - ( t.count as () => number )() }` : null; };
	const builds: Option[] = ( [ [ 'fire', '篝火', 'b_campfire', [ wood( 6 ) ] ], [ 'bed', '竹床', 'b_bed', [ cane( 10 ) ] ], [ 'hut', '草棚', 'b_hut', [ wood( 24 ), cane( 40 ) ] ], [ 'stone', '石屋', 'b_stonehouse', [ rock( 60 ), wood( 20 ) ] ], [ 'well', '水井', 'b_well', [ rock( 6 ) ] ], [ 'garden', '菜园', 'b_garden', [ cane( 8 ) ] ] ] as const )
		.map( ( [ id, name, picture, costs ], i ) => ( { id, name, picture, costs, key: String( i + 1 ), barred: lacks( ...costs ) } ) );

	// (a game asks its ground: here only one place is level enough)
	const fits = () => { const s = site(); return Math.hypot( world.at.x - s.x, ( world.at.y - s.y ) * 1.6 ) < 95; };
	const need = ( name: string, picture: string, sort: string, now: () => number ) => amount( name, () => now() * 100, { most: 100, low: 0.25, picture, sort } );
	const fed = need( '饱腹', 'satiety', 'food', () => me.fed );

	const sayings = [
		// the store, and the day
		say( [ thing( '木头', 'log', { count: () => store.log } ), thing( '竹子', 'bamboo', { count: () => store.bamboo } ), thing( '石头', 'stone', { count: () => store.stone, low: 10 } ), thing( '饭食', 'satiety', { count: () => store.meal } ) ], always, rim( 'top-left' ) ),
		say( [ words( () => `第${ '一二三四五六七八九十'[ world.days - 11 ] === undefined ? '' : '十' }${ '一二三四五六七八九十'[ world.days - 11 ] }日`, 'title' ), course( '一天', () => world.hour, { sort: 'day' } ), words( '晴，后半夜起风', 'aside' ) ], always, rim( 'top-right' ) ),
		// who is pointed at; and what someone runs out of, unless their card says it already
		say( words( '阿禾', 'name' ), all( pointed( ahe ), not( when( () => world.chosen ) ) ), over( ahe ) ),
		say( fed, all( low, not( when( () => world.chosen ) ) ), over( ahe ) ),
		say( words( () => me.says, 'speech' ), when( () => me.says !== '' ), over( ahe ) ),
		// the one chosen
		say( [ words( '阿禾', 'name' ), words( () => me.doing, 'aside' ), fed, need( '水分', 'drop', 'water', () => me.drunk ), need( '精力', 'energy', 'rest', () => me.rested ), need( '体温', 'temperature', 'warmth', () => me.warm ), thing( '斧子', 'build', { count: 1 } ), thing( '椰子', 'coconut', { count: 2 } ) ], when( () => world.chosen ), rim( 'left' ), 'person' ),
		// what to build, where, and how far along it is
		say( choice( builds, () => world.what, ( id ) => { world.what = id; } ), when( () => world.building ), rim( 'bottom' ) ),
		say( aim( 56, fits, 'ground' ), when( () => world.what !== null ), on( here ) ),
		say( [ course( '搭篝火', () => world.site, { picture: 'b_campfire' } ), thing( '木头', 'log', { count: () => Math.min( 6, Math.floor( world.site * 9 ) ), of: 6 } ) ], when( () => world.site > 0 && world.site < 1 ), over( site ) ),
	];

	const act = ( ui: Interface ) => {

		if ( world.what && fits() ) {

			world.what = null;
			world.building = false;
			world.site = 0.001;
			store.log -= 6;
			ui.tell( '开始搭一处篝火', { picture: 'build' } );

		} else if ( ! world.what ) world.chosen = ui.pointedAt( ahe );

	};
	let ui: Interface | null = null;
	void fetch( '/artifacts/ui/back/night-places.json' ).then( async ( r ) => { film.places = await r.json() as typeof film.places; } ).catch( () => {} ); // (without them, where they stand most of the time)
	return {
		back: 'night', frames: 264, eye: 0, sayings,
		step( t, dt, face ) {

			ui = face;
			film.frame = Math.round( t * 24 );
			world.hour = ( world.hour + dt * 0.002 ) % 1;
			me.fed = Math.max( 0.12, me.fed - dt * 0.016 );
			me.drunk -= dt * 0.004;
			me.warm = Math.min( 1, me.warm + dt * 0.012 );
			if ( world.site > 0 && world.site < 1 ) {

				world.site = Math.min( 1, world.site + dt * 0.21 );
				if ( world.site === 1 ) face.tell( '篝火搭好了', { picture: 'b_campfire', sort: 'good' } );

			}
			me.says = t > 0.4 && t % 30 < 3.1 ? '天亮以后，去北边看看。' : '';

		},
		move( x, y ) { world.at = { x, y }; },
		act() { if ( ui ) act( ui ); },
		press( key, face ) {

			if ( key === 'b' ) { world.building = ! world.building; world.what = null; }
			if ( key === 'Escape' ) { if ( world.what ) world.what = null; else if ( world.building ) world.building = false; else world.chosen = false; }
			const o = builds.find( ( b ) => b.key === key );
			if ( o && world.building ) face.pick( ( sayings[ 6 ].what[ 0 ] as ReturnType<typeof choice> ), o.id );

		},
		script: [ [ 0.3, ( f ) => f.tell( '小满砍倒了一棵雨树，得到 6 根木头', { picture: 'log' } ) ], [ 1.5, ( f ) => f.tell( '石头不够 10 块了', { picture: 'stone', sort: 'bad' } ) ], [ 3.2, () => act( ui! ) ], [ 5.0, ( f ) => { world.building = true; void f; } ], [ 6.5, ( f ) => { f.take(); } ], [ 8.0, ( f ) => { f.take(); } ], [ 9.6, () => act( ui! ) ] ],
		path: ( [ [ 0, 720, 640 ], [ 1.6, 760, 620 ], [ 2.6 ], [ 4.7 ], [ 5.7, 846, 800 ], [ 7.0, 846, 800 ], [ 7.6, 570, 800 ], [ 8.1, 570, 800 ], [ 8.6, 480, 700 ], [ 8.9, 470, 690 ], [ 9.4, 0 ], [ 10.0, 0 ], [ 11, 900, 640 ] ] as const ).map( ( [ at, x, y ]: readonly number[] ) => [ at, () => { const a = ahe(), s = site(); return x === undefined ? [ a.x + 20, a.y - 10 ] : x === 0 ? [ s.x, s.y ] : [ x, y ]; } ] as const ),
	};

}
