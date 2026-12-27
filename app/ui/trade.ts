// A trade: two bags, what each side puts forward, and a balance between them. Nothing changes hands before both are content.
import type { Interface } from '../../packages/ui/index.ts';
import { amount, choice, not, page, rim, say, thing, when, words, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

interface Ware { name: string; picture: string; kind: string; count: number; /** what one of it is worth */ worth: number; about: string }
const G = ( name: string, picture: string, kind: string, count: number, worth: number, about: string ): Ware => ( { name, picture, kind, count, worth, about } );
type Side = 'mine' | 'theirs';

export function trade(): Show {

	const lies: Record<string, Ware | null> = {}, places = ( key: string, many: number ) => Array.from( { length: many }, ( _, i ) => `${ key }${ i }` );
	const rows = { mine: { bag: places( 'm', 12 ), table: places( 'a', 4 ) }, theirs: { bag: places( 't', 12 ), table: places( 'b', 4 ) } };
	for ( const id of Object.values( rows ).flatMap( ( r ) => [ ...r.bag, ...r.table ] ) ) lies[ id ] = null;
	const fill = ( of: readonly string[], wares: readonly Ware[] ) => wares.forEach( ( w, i ) => { lies[ of[ i ] ] = w; } );
	fill( rows.mine.bag, [ G( '贝母', 'pearl', '材料', 5, 9, '对着光看，里面有一道虹。' ), G( '鱼干', 'fish', '吃食', 8, 3, '能放一个月。' ), G( '羽毛', 'feather', '材料', 14, 1, '白的多，灰的少。' ), G( '竹笠', 'hat', '衣物', 1, 8, '边上缺了一角。' ), G( '绳子', 'rope', '材料', 6, 2, '搓得很紧。' ), G( '蘑菇', 'mushroom', '吃食', 9, 2, '早上刚采的。' ), G( '椰子', 'coconut', '吃食', 4, 3, '摇一摇，有水声。' ) ] );
	fill( rows.theirs.bag, [ G( '青锋', 'sword', '兵器', 1, 46, '刃口磨得很薄。他说是祖上传的。' ), G( '玉佩', 'jade', '佩饰', 1, 38, '摸着是凉的，戴一会儿就暖了。' ), G( '药葫芦', 'gourd', '药', 3, 12, '喝一口，伤口慢慢合上。' ), G( '麻布', 'robe', '材料', 6, 5, '够做两件衣裳。' ), G( '木弓', 'bow', '兵器', 1, 24, '弦是新换的。' ), G( '画轴', 'scroll', '杂物', 2, 15, '画的是一座岛，不是这一座。' ), G( '火把', 'fuel', '工具', 7, 2, '能烧大半夜。' ), G( '石料', 'stone', '材料', 20, 1, '他嫌重，便宜卖。' ) ] );

	let open = false, at = 't0', ui: Interface | null = null, done = 0;
	const side = ( id: string ): Side => 'ma'.includes( id[ 0 ] ) ? 'mine' : 'theirs', onTable = ( id: string ) => 'ab'.includes( id[ 0 ] );
	const home = ( name: string, of: readonly string[] ) => of.find( ( p ) => lies[ p ]?.name === name ) ?? of.find( ( p ) => ! lies[ p ] );
	/** so many of what lies at one place, to another: onto the same, or where nothing lies */
	const move = ( from: string, to: string | undefined, many: number ) => {

		const w = lies[ from ];
		if ( ! w || ! to ) return;
		const there = lies[ to ];
		if ( there && there.name !== w.name ) { [ lies[ to ], lies[ from ] ] = [ w, there ]; return; }
		if ( there ) there.count += many; else lies[ to ] = { ...w, count: many };
		if ( ( w.count -= many ) < 1 ) lies[ from ] = null;

	};
	// once moves one of them to the table, or back
	const pick = ( id: string ) => { const w = lies[ id ], r = rows[ side( id ) ]; if ( w ) move( id, home( w.name, onTable( id ) ? r.bag : r.table ), 1 ); };
	const put = ( to: string, from: string ) => move( from, to, lies[ from ]?.count ?? 0 );
	const slot = ( id: string ): Option => ( { id, name: '', holds: () => { const w = lies[ id ]; return w && thing( w.name, w.picture, { count: w.count } ); }, takes: ( from ) => side( from ) === side( id ) ? null : side( from ) === 'mine' ? '先放到你这边' : '这还是他的' } );
	const field = ( of: readonly string[] ) => choice( of.map( slot ), () => null, pick, { put } ), mine = field( rows.mine.bag ), theirs = field( rows.theirs.bag ), give = field( rows.mine.table ), take = field( rows.theirs.table );
	const worth = ( of: readonly string[] ) => of.reduce( ( t, p ) => t + ( lies[ p ] ? lies[ p ].count * lies[ p ].worth : 0 ), 0 ), given = () => worth( rows.mine.table ), asked = () => worth( rows.theirs.table );
	const thinks = () => {

		const a = given(), b = asked(), off = a - b;
		if ( ! a && ! b ) return done ? '还想要什么，慢慢看。' : '随便看。看中什么，拿你的来换。';
		if ( ! b ) return '东西不错。你想换什么？';
		if ( off < - b * 0.4 ) return '差得远呢，再添些。';
		return off < 0 ? '就差一点了。' : off > b * 0.3 + 4 ? '你可亏了，我不退的啊。' : '行，就这么换。';

	};
	const swap = () => { for ( const [ from, to ] of [ [ rows.mine.table, rows.theirs.bag ], [ rows.theirs.table, rows.mine.bag ] ] as const ) for ( const p of from ) if ( lies[ p ] ) move( p, home( lies[ p ].name, to ), lies[ p ].count ); done ++; };
	const deal = choice( [ { id: 'deal', name: '换', slow: 0.6, barred: () => ! asked() ? '还没挑东西' : given() < asked() ? '他还不肯' : null } ], () => null, swap, { sort: 'act' } );
	const there = when( () => open ), spot = ( id: string ) => () => ui?.stands( id ) ?? [ 800, 420 ] as const, it = () => lies[ at ];

	return {
		back: 'dune', frames: 1, eye: 0,
		sayings: [
			say( words( '以物易物', 'title' ), there, page( 'head' ) ),
			say( mine, there, page( 'left' ) ),
			say( [ words( '我给', 'aside' ), give ], there, page( 'left' ) ),
			say( words( thinks, 'speech', '老邢' ), there, page( 'middle' ) ),
			say( amount( '分量', given, { against: asked, most: 200 } ), there, page( 'middle' ) ),
			say( deal, there, page( 'middle' ) ),
			say( [ words( () => it()?.name ?? '', 'name' ), words( () => { const w = it(); return w ? `${ w.kind }　一个值 ${ w.worth }` : ''; }, 'aside' ), words( () => it()?.about ?? '' ) ], there, page( 'middle' ) ),
			say( theirs, there, page( 'right' ) ),
			say( [ words( '他给', 'aside' ), take ], there, page( 'right' ) ),
			say( thing( '买卖', 'bag', { key: 'T' } ), not( there ), rim( 'bottom-right' ) ),
		],
		script: [
			[ 0.6, () => { open = true; } ], [ 3, ( u ) => { u.press(); u.release(); } ], [ 4.4, ( u ) => { u.press(); } ], [ 5.4, ( u ) => { u.release(); } ], ...[ 6.4, 6.7, 7 ].map( ( s ): Show[ 'script' ][ number ] => [ s, ( u ) => { u.press(); u.release(); } ] ), [ 8.3, ( u ) => { u.press(); } ], [ 9.1, ( u ) => { u.release(); } ], [ 11, () => { open = false; } ],
		],
		path: [ [ 0, () => [ 820, 640 ] ], [ 1.4, () => [ 820, 640 ] ], [ 2.1, spot( 't0' ) ], [ 2.4, spot( 't0' ) ], [ 2.9, spot( 't4' ) ], [ 3.2, spot( 't4' ) ], [ 4.2, spot( 'm3' ) ], [ 4.5, spot( 'm3' ) ], [ 5.2, spot( 'a0' ) ], [ 5.5, spot( 'a0' ) ], [ 6.2, spot( 'm0' ) ], [ 7.2, spot( 'm0' ) ], [ 8.1, spot( 'deal' ) ], [ 9.4, spot( 'deal' ) ], [ 10.2, spot( 'm7' ) ], [ 12, spot( 'm7' ) ] ],
		step( _t, _dt, u ) {

			ui = u;
			const id = u.carrying ?? u.over( mine ) ?? u.over( theirs ) ?? u.over( give ) ?? u.over( take );
			if ( id && lies[ id ] ) at = id;

		},
		press( key ) { if ( key === 't' || key === 'Escape' || key === 'Tab' ) open = key === 'Escape' ? false : ! open; },
	};

}
