// What one carries and wears, laid open on a page: a bag, a body to put things on, and what each thing would change.
import type { Interface } from '../../packages/ui/index.ts';
import { always, amount, choice, page, rim, say, thing, when, words, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

interface Item { name: string; picture: string; count: number; kind: string; heavy: number; about: string; /** what it gives whoever wears or takes it */ gives?: Partial<Record<Gift, number>> }
type Gift = 'cut' | 'guard' | 'life' | 'food';
const I = ( name: string, picture: string, count: number, kind: string, heavy: number, about: string, gives: Item[ 'gives' ] = {} ): Item => ( { name, picture, count, kind, heavy, about, gives } );

export function bag(): Show {

	const lies: Record<string, Item | null> = {}, wears = { hand: [ '手中', '兵器' ], body: [ '身上', '衣物' ], head: [ '头上', '斗笠' ], neck: [ '颈上', '佩饰' ], left: [ '腰左', '药' ], right: [ '腰右', '药' ] } as const;
	Object.assign( lies, { hand: I( '青锋', 'sword', 1, '兵器', 3.2, '旧剑，刃口磨得很薄。', { cut: 34 } ), body: null, head: I( '竹笠', 'hat', 1, '斗笠', 0.8, '边上缺了一角。', { guard: 6 } ), neck: null, left: I( '药葫芦', 'gourd', 3, '药', 0.6, '喝一口，伤口慢慢合上。', { life: 30 } ), right: null } );
	[ I( '重剑', 'sword', 1, '兵器', 9.5, '没有开锋。砸下去，石头也会裂。', { cut: 52 } ), I( '桑木弓', 'bow', 1, '兵器', 1.8, '湿气重的时候弦会松，雨天别指望它。', { cut: 26 } ), I( '蓑衣', 'robe', 1, '衣物', 2.4, '挡雨，也挡一点风。', { guard: 14 } ), I( '白玉环', 'jade', 1, '佩饰', 0.2, '贴着皮肤是温的。', { guard: 9, life: 5 } ), I( '干鱼', 'fish', 5, '吃的', 0.4, '晒了三天，很咸。', { food: 22 } ), I( '椰子', 'coconut', 2, '吃的', 1.1, '砸开能喝。', { food: 14 } ), I( '红菇', 'mushroom', 8, '吃的', 0.1, '没人试过。', { food: 8, life: - 25 } ), I( '麻绳', 'rope', 4, '材料', 0.5, '一根够绑一张床。' ), I( '石料', 'stone', 12, '材料', 0.9, '有棱角的好用。' ), I( '竹竿', 'bamboo', 9, '材料', 0.3, '直，中空，敲着响。' ), I( '白羽', 'feather', 6, '材料', 0, '海边捡的。' ), I( '残卷', 'scroll', 1, '杂物', 0.1, '字被水泡过，只看得清一半：“……潮退之前，不要回头。”' ), I( '夜珠', 'pearl', 1, '杂物', 0.1, '天黑以后自己会亮。' ) ].forEach( ( it, i ) => { lies[ `c${ i }` ] = it; } );
	const cells = Array.from( { length: 24 }, ( _, i ) => `c${ i }` ), me = { life: 58, food: 46 };
	let chosen: string | null = 'c0', open = false, ui: Interface | null = null;

	const goes = ( it: Item, at: string ) => ! ( at in wears ) || wears[ at as keyof typeof wears ][ 1 ] === it.kind;
	const may = ( to: string ) => ( from: string ) => {

		const it = lies[ from ]!, back = lies[ to ];
		return ! goes( it, to ) ? `这里只放${ wears[ to as keyof typeof wears ][ 1 ] }` : back && ! goes( back, from ) ? `${ back.name }放不到那边` : null;

	};
	const put = ( to: string, from: string ) => { [ lies[ to ], lies[ from ] ] = [ lies[ from ], lies[ to ] ]; chosen = to; };
	const eat = ( id: string ) => { const it = lies[ id ]!; me.life = Math.min( 100, me.life + ( it.gives?.life ?? 0 ) ); me.food = Math.min( 100, me.food + ( it.gives?.food ?? 0 ) ); if ( -- it.count < 1 ) lies[ id ] = null; };
	// once chooses it, again puts it to its use
	const pick = ( id: string ) => {

		const it = lies[ id ], at = it && Object.keys( wears ).find( ( w ) => goes( it, w ) && ! lies[ w ] ) || it && Object.keys( wears ).find( ( w ) => goes( it, w ) );
		if ( chosen !== id || ! it ) chosen = id; else if ( it.kind === '吃的' || it.kind === '药' ) eat( id ); else if ( at && cells.includes( id ) ) put( at, id );

	};
	const slot = ( id: string, name = '' ): Option => ( { id, name, holds: () => { const it = lies[ id ]; return it && thing( it.name, it.picture, { count: it.count } ); }, takes: may( id ) } );
	const worn = choice( Object.entries( wears ).map( ( [ id, [ name ] ] ) => slot( id, name ) ), () => chosen, pick, { put } ), kept = choice( cells.map( ( id ) => slot( id ) ), () => chosen, pick, { put } );

	const at = () => ( ui && ( ui.carrying ?? ui.over( kept ) ?? ui.over( worn ) ) ) ?? chosen, it = () => lies[ at() ?? '' ] ?? null;
	const sum = ( g: Gift, but?: string ) => Object.keys( wears ).reduce( ( t, w ) => t + ( w === but || lies[ w ]?.kind === '药' ? 0 : lies[ w ]?.gives?.[ g ] ?? 0 ), 0 );
	/** what it would come to if what is pointed at were worn or taken */
	const would = ( g: 'cut' | 'guard' ) => () => { const q = it(), w = q && cells.includes( at()! ) && Object.keys( wears ).find( ( k ) => goes( q, k ) ); return w && q.kind !== '药' ? sum( g, w ) + ( q.gives?.[ g ] ?? 0 ) : sum( g ); };
	const after = ( g: 'life' | 'food' ) => () => { const q = it(); return me[ g ] + ( q && ( q.kind === '吃的' || q.kind === '药' ) ? q.gives?.[ g ] ?? 0 : 0 ); };
	const heavy = () => Object.values( lies ).reduce( ( t, q ) => t + ( q ? q.heavy * q.count : 0 ), 0 );
	const there = when( () => open ), spot = ( id: string ) => () => ui?.stands( id ) ?? [ 800, 300 ] as const;

	return {
		back: 'night', frames: 264, eye: 0,
		sayings: [
			say( words( '行囊', 'title' ), there, page( 'head' ) ),
			say( worn, there, page( 'left' ) ),
			say( [ amount( '生命', () => me.life, { most: 100, would: after( 'life' ) } ), amount( '饱足', () => me.food, { most: 100, would: after( 'food' ) } ), amount( '锋利', () => sum( 'cut' ), { most: 60, would: would( 'cut' ) } ), amount( '护身', () => sum( 'guard' ), { most: 40, would: would( 'guard' ) } ) ], there, page( 'left' ) ),
			say( kept, there, page( 'middle' ) ),
			say( amount( '负重', heavy, { most: 60, low: 0, sort: 'burden' } ), there, page( 'middle' ) ),
			say( [ thing( () => it()?.name ?? '', () => it()?.picture ?? '', { sort: 'shown' } ), words( () => it()?.name ?? '空着', 'name' ), words( () => { const q = it(); return q ? `${ q.kind }　重 ${ ( q.heavy * q.count ).toFixed( 1 ) }` : ''; }, 'aside' ), words( () => it()?.about ?? '' ) ], there, page( 'right' ) ),
			// before it is opened, and while one walks, only this
			say( amount( '生命', () => me.life, { most: 100, low: 0.3, picture: 'health', sort: 'life' } ), always, rim( 'bottom-left' ) ),
		],
		script: [ [ 0.7, () => { open = true; } ], [ 4.1, ( u ) => { u.press(); } ], [ 5.5, ( u ) => { u.release(); } ], [ 6.5, ( u ) => { u.press(); } ], [ 7.6, ( u ) => { u.release(); } ], [ 8.9, ( u ) => { u.press(); u.release(); } ], [ 9.4, ( u ) => { u.press(); u.release(); } ], [ 10.4, () => { open = false; } ] ],
		path: [ [ 0, () => [ 820, 330 ] ], [ 1.4, () => [ 820, 330 ] ], [ 2, spot( 'c0' ) ], [ 2.7, spot( 'c0' ) ], [ 3.1, spot( 'c1' ) ], [ 3.5, spot( 'c1' ) ], [ 3.9, spot( 'c2' ) ], [ 4.2, spot( 'c2' ) ], [ 5.3, spot( 'body' ) ], [ 5.6, spot( 'body' ) ], [ 6.4, spot( 'c0' ) ], [ 6.6, spot( 'c0' ) ], [ 7.4, spot( 'neck' ) ], [ 7.8, spot( 'neck' ) ], [ 8.3, spot( 'c6' ) ], [ 8.5, spot( 'c6' ) ], [ 8.8, spot( 'c4' ) ], [ 11, spot( 'c4' ) ] ],
		step( _t, _dt, u ) { ui = u; },
		press( key ) { if ( key === 'b' || key === 'Escape' || key === 'Tab' ) open = key === 'Escape' ? false : ! open; },
	};

}
