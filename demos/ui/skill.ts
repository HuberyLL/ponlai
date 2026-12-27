// What one can learn: each thing grows from another, and is learnt by holding it down, because it cannot be unlearnt.
import type { Interface } from '../../packages/ui/index.ts';
import { amount, choice, not, page, rim, say, thing, when, words, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

type Gift = 'edge' | 'light' | 'inner';
interface Skill { name: string; picture: string; after: readonly string[]; takes: number; kind: string; about: string; gives: Partial<Record<Gift, number>> }
const S = ( name: string, picture: string, after: string, takes: number, kind: string, about: string, gives: Skill[ 'gives' ] ): Skill => ( { name, picture, after: after ? after.split( ' ' ) : [], takes, kind, about, gives } );
const SKILLS: Record<string, Skill> = {
	stand: S( '站桩', 'person', '', 1, '入门', '先学站，再学走。每天一个时辰，站到腿不抖为止。', { edge: 6, light: 6, inner: 8 } ),
	slash: S( '连斩', 'sword', 'stand', 1, '剑', '一剑接着一剑，第三剑最重。', { edge: 14 } ),
	split: S( '破甲', 'stone', 'slash', 2, '剑', '找到甲片之间的缝，把力气全放在剑尖上。', { edge: 18 } ),
	fly: S( '御剑', 'feather', 'slash', 2, '剑', '剑离了手，还听你的。能刺到二十步以外。', { edge: 16, inner: 6 } ),
	rain: S( '剑雨', 'rain', 'fly', 3, '剑', '一柄化作许多柄，从天上落下来。', { edge: 26 } ),
	light: S( '轻身', 'leaf', 'stand', 1, '身法', '落地没有声音，从高处跳下来也不伤腿。', { light: 14 } ),
	wave: S( '踏浪', 'drop', 'light', 2, '身法', '在水面上能走七步，第八步就沉。', { light: 16 } ),
	wind: S( '御风', 'dash', 'light', 2, '身法', '顺着风，一步抵得上三步。', { light: 20 } ),
	cloud: S( '乘云', 'overcast', 'wind guard', 3, '身法', '踩着云上山。高处风大，得先护得住身子。', { light: 28, inner: 8 } ),
	breath: S( '吐纳', 'fog', 'stand', 1, '内功', '气息匀了，灵力回得快一些。', { inner: 14 } ),
	guard: S( '护体', 'guard', 'breath', 2, '内功', '一层薄薄的气，替你挡下一次。', { inner: 16 } ),
	jade: S( '玉骨', 'jade', 'guard', 3, '内功', '刀砍上来，只留一道白印。', { inner: 24 } ),
	fire: S( '内火', 'fuel', 'breath', 2, '内功', '雪地里睡一夜也不会冷。', { inner: 14, edge: 6 } ),
	storm: S( '引雷', 'storm', 'fire', 3, '内功', '只有下雨天才用得出来，自己也会疼。', { edge: 20, inner: 18 } ),
};

export function skill(): Show {

	const has = new Set( [ 'stand', 'slash', 'light', 'breath', 'fly' ] ), base = { edge: 10, light: 12, inner: 8 };
	let points = 6, open = false, seen = 'slash', ui: Interface | null = null;
	const why = ( id: string ): string | null => { const s = SKILLS[ id ], first = s.after.find( ( a ) => ! has.has( a ) ); return has.has( id ) ? null : first ? `先学${ SKILLS[ first ].name }` : points < s.takes ? '悟性不够' : null; };
	const all = choice( Object.entries( SKILLS ).map( ( [ id, s ] ): Option => ( { id, name: s.name, picture: s.picture, after: s.after, slow: 0.9, has: () => has.has( id ), barred: () => why( id ) } ) ), () => seen, ( id ) => { points -= SKILLS[ id ].takes; has.add( id ); } );
	const it = () => SKILLS[ seen ], sum = ( g: Gift, more?: string ) => [ ...has, ...more ? [ more ] : [] ].reduce( ( t, id ) => t + ( SKILLS[ id ].gives[ g ] ?? 0 ), base[ g ] );
	const gift = ( name: string, g: Gift ) => amount( name, () => sum( g ), { most: 100, would: () => sum( g, has.has( seen ) ? undefined : seen ) } );
	const there = when( () => open ), spot = ( id: string ) => () => ui?.stands( id ) ?? [ 800, 300 ] as const;

	return {
		back: 'duel', frames: 247, eye: 0,
		sayings: [
			say( words( '功法', 'title' ), there, page( 'head' ) ),
			say( all, there, page( 'middle' ) ),
			say( [ words( () => it().name, 'name' ), words( () => `${ it().kind }${ has.has( seen ) ? '　已学会' : '' }`, 'aside' ), words( () => it().about ) ], there, page( 'right' ) ),
			say( [ gift( '剑力', 'edge' ), gift( '身法', 'light' ), gift( '内息', 'inner' ) ], there, page( 'right' ) ),
			say( [ thing( '悟性', 'moon', { count: () => points, of: () => it().takes } ), words( () => why( seen ) ?? '按住不放，学会它', 'aside' ) ], when( () => open && ! has.has( seen ) ), page( 'right' ) ),
			// shut, only that there is something to learn
			say( thing( '悟性', 'moon', { count: () => points, key: 'K' } ), not( there ), rim( 'bottom-right' ) ),
		],
		script: [ [ 0.6, () => { open = true; } ], [ 3.3, ( u ) => { u.press(); } ], [ 3.6, ( u ) => { u.release(); } ], [ 5.3, ( u ) => { u.press(); } ], [ 6.4, ( u ) => { u.release(); } ], [ 8, ( u ) => { u.press(); } ], [ 9.1, ( u ) => { u.release(); } ], [ 11.2, () => { open = false; } ] ],
		path: [ [ 0, () => [ 1000, 300 ] ], [ 1.6, () => [ 1000, 300 ] ], [ 2.3, spot( 'fly' ) ], [ 2.6, spot( 'fly' ) ], [ 3.2, spot( 'cloud' ) ], [ 4.3, spot( 'cloud' ) ], [ 5, spot( 'wind' ) ], [ 7, spot( 'wind' ) ], [ 7.8, spot( 'guard' ) ], [ 9.4, spot( 'guard' ) ], [ 10, spot( 'cloud' ) ], [ 12, spot( 'cloud' ) ] ],
		step( _t, _dt, u ) { ui = u; seen = u.over( all ) ?? seen; },
		press( key ) { if ( key === 'k' || key === 'Escape' || key === 'Tab' ) open = key === 'Escape' ? false : ! open; },
	};

}
