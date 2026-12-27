// What the player may set, in three sections: how loud, how it looks, and what each key does.
import type { Interface } from '../../packages/ui/index.ts';
import { amount, choice, page, rim, say, thing, not, when, words, type Amount, type Choice, type Fact, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

const SIZES = { small: 0.88, middle: 1, large: 1.14, huge: 1.28 };
const FIRST = { all: 80, music: 60, world: 90, voice: 100, hand: 45, look: 'high', size: 'middle', shake: 'on', rate: '60', whole: 'on', turned: 'off' };
const KEYS = { ahead: [ '前进', 'W' ], back: [ '后退', 'S' ], left: [ '向左', 'A' ], right: [ '向右', 'D' ], leap: [ '轻功', '空格' ], cut: [ '出剑', 'J' ], bag: [ '行囊', 'B' ] } as const;
type Act = keyof typeof KEYS;
const called = ( key: string ) => ( { ' ': '空格', Enter: '回车', Tab: 'Tab', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' } )[ key ] ?? ( key.length === 1 ? key.toUpperCase() : key );

export function settings(): Show {

	const is = { ...FIRST }, keys = Object.fromEntries( Object.entries( KEYS ).map( ( [ id, [ , key ] ] ) => [ id, key ] ) ) as Record<Act, string>;
	let open = false, section = 'sound', asked: Act | null = null, ui: Interface | null = null;

	// what each says about itself, for the side of the page
	const about = new Map<Amount | Choice, readonly [ string, string ]>();
	const much = ( id: 'all' | 'music' | 'world' | 'voice' | 'hand', name: string, says: string ) => { const f = amount( name, () => is[ id ], { most: 100, step: 1, set: ( to ) => { is[ id ] = to; } } ); about.set( f, [ name, says ] ); return f; };
	const one = ( id: 'look' | 'size' | 'shake' | 'rate' | 'whole' | 'turned', name: string, of: Record<string, string>, says: string ) => { const f = choice( Object.entries( of ).map( ( [ o, called ] ): Option => ( { id: `${ id } ${ o }`, name: called } ) ), () => `${ id } ${ is[ id ] }`, ( o ) => { is[ id ] = o.split( ' ' )[ 1 ]; }, { name } ); about.set( f, [ name, says ] ); return f; };
	const OFF = { on: '开', off: '关' };
	const bound = choice( ( Object.keys( KEYS ) as Act[] ).map( ( id ): Option => ( { id, name: KEYS[ id ][ 0 ], note: () => asked === id ? '按下新的键' : keys[ id ] } ) ), () => asked, ( id ) => {

		asked = id as Act;
		// (two acts never share a key: they change places)
		ui?.hear( ( key ) => { const to = called( key ), other = ( Object.keys( keys ) as Act[] ).find( ( k ) => keys[ k ] === to ); if ( other ) keys[ other ] = keys[ id as Act ]; keys[ id as Act ] = to; } );

	} );
	about.set( bound, [ '按键', '选中一项，再按下想用的键。和别的重了，两个就对调。' ] );
	const sections: Record<string, Fact[]> = {
		sound: [ much( 'all', '总音量', '下面几样都跟着它一起变。' ), much( 'music', '音乐', '琴和笛子。' ), much( 'world', '环境', '海浪、风、虫鸣和脚步。' ), much( 'voice', '说话', '人物说话的声音。' ) ],
		picture: [ one( 'look', '画质', { low: '低', middle: '中', high: '高', best: '极高' }, '低一档省显卡，看到的东西一样多。' ), one( 'size', '界面大小', { small: '小', middle: '中', large: '大', huge: '特大' }, '字、图标和间距一起变。坐得远，就调大一些。' ), one( 'rate', '帧率上限', { 30: '30', 60: '60', 120: '120', none: '不限' }, '笔记本用电池时，调低一些更凉快。' ), one( 'shake', '镜头晃动', OFF, '重击和落地时镜头会震。容易晕就关掉。' ), one( 'whole', '全屏', OFF, '占满整个屏幕。' ) ],
		keys: [ much( 'hand', '鼠标灵敏度', '手动一寸，镜头转多少。' ), one( 'turned', '反转上下', OFF, '往前推，镜头往下看。' ), bound ],
	};
	const parts = choice( Object.entries( { sound: '声音', picture: '画面', keys: '操作' } ).map( ( [ id, name ] ) => ( { id, name } ) ), () => section, ( id ) => { section = id; } );
	const anew = choice( [ { id: 'anew', name: '恢复默认', slow: 1, barred: () => ( Object.keys( FIRST ) as ( keyof typeof FIRST )[] ).every( ( k ) => is[ k ] === FIRST[ k ] ) && ( Object.keys( KEYS ) as Act[] ).every( ( k ) => keys[ k ] === KEYS[ k ][ 1 ] ) ? '已经是默认' : null } ], () => null, () => { Object.assign( is, FIRST ); for ( const id of Object.keys( KEYS ) as Act[] ) keys[ id ] = KEYS[ id ][ 1 ]; } );
	about.set( anew, [ '恢复默认', '按住一秒。所有设置都会回到最初的样子。' ] );
	let told: readonly [ string, string ] = [ '', '' ];
	const there = when( () => open ), spot = ( id: string, x = 0 ) => () => { const p = ui?.stands( id ) ?? [ 800, 300 ]; return [ p[ 0 ] + x, p[ 1 ] ] as const; };

	return {
		back: 'day', frames: 384, eye: 0,
		sayings: [
			say( words( '设置', 'title' ), there, page( 'head' ) ),
			say( parts, there, page( 'left' ) ),
			say( anew, there, page( 'left' ) ),
			...Object.entries( sections ).map( ( [ id, facts ] ) => say( facts, when( () => open && section === id ), page( 'middle' ) ) ),
			say( [ words( () => told[ 0 ], 'name' ), words( () => told[ 1 ] ) ], when( () => open && told[ 0 ] !== '' ), page( 'right' ) ),
			say( thing( '设置', 'build', { key: 'Esc' } ), not( there ), rim( 'bottom-right' ) ),
		],
		script: [
			[ 0.6, () => { open = true; } ], [ 2.4, ( u ) => { u.press(); } ], [ 3.6, ( u ) => { u.release(); } ], [ 4.7, ( u ) => { u.press(); u.release(); } ], [ 6, ( u ) => { u.press(); u.release(); } ], [ 7.2, ( u ) => { u.press(); u.release(); } ],
			[ 8.4, ( u ) => { u.press(); u.release(); } ], [ 9.6, ( u ) => { u.press(); u.release(); } ], [ 10.4, ( u ) => { u.key( 'f' ); } ], [ 11.6, ( u ) => { u.press(); } ], [ 12.8, ( u ) => { u.release(); } ], [ 13.8, () => { open = false; } ],
		],
		path: [ [ 0, () => [ 900, 640 ] ], [ 1.4, () => [ 900, 640 ] ], [ 2.2, spot( '音乐' ) ], [ 2.5, spot( '音乐' ) ], [ 3.4, () => [ 790, spot( '音乐' )()[ 1 ] ] ], [ 3.8, () => [ 790, spot( '音乐' )()[ 1 ] ] ], [ 4.5, spot( 'picture' ) ], [ 4.9, spot( 'picture' ) ], [ 5.8, spot( 'size large' ) ], [ 6.4, spot( 'size large' ) ], [ 7, spot( 'shake off' ) ], [ 7.4, spot( 'shake off' ) ], [ 8.2, spot( 'keys' ) ], [ 8.6, spot( 'keys' ) ], [ 9.4, spot( 'leap' ) ], [ 10.7, spot( 'leap' ) ], [ 11.4, spot( 'anew' ) ], [ 14.5, spot( 'anew' ) ] ],
		step( _t, _dt, u ) {

			ui = u;
			if ( ! u.hearing ) asked = null;
			u.size = SIZES[ is.size as keyof typeof SIZES ];
			const at = [ ...about.keys() ].find( ( f ) => u.over( f ) !== null );
			if ( at ) told = about.get( at )!;

		},
		press( key ) { if ( key === 'Escape' || key === 'Tab' ) open = ! open; },
	};

}
