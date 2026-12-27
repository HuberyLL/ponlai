// What can be made: a list longer than the page, sorted by what it is for, and what each thing needs.
import type { Interface } from '../../packages/ui/index.ts';
import { choice, not, page, rim, say, thing, when, words } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

const STUFF: Record<string, readonly [ name: string, picture: string, have: number ]> = {
	log: [ '木料', 'log', 14 ], culm: [ '竹子', 'bamboo', 9 ], stone: [ '石料', 'stone', 22 ], twig: [ '树枝', 'branch', 26 ], grass: [ '草叶', 'leaf', 31 ], rope: [ '绳子', 'rope', 4 ], plume: [ '羽毛', 'feather', 6 ], nut: [ '椰子', 'coconut', 5 ],
	fish: [ '鲜鱼', 'fish', 3 ], cap: [ '蘑菇', 'mushroom', 7 ], water: [ '泉水', 'drop', 8 ], pearl: [ '贝母', 'pearl', 2 ], cloth: [ '麻布', 'robe', 3 ], iron: [ '铁料', 'fuel', 1 ],
};
type Needs = Readonly<Record<string, number>>;
interface Way { id: string; name: string; picture: string; kind: string; needs: Needs; about: string; /** how many come of it */ makes: number }
const W = ( id: string, name: string, picture: string, kind: string, needs: Needs, about: string, makes = 1 ): Way => ( { id, name, picture, kind, needs, about, makes } );
const WAYS: readonly Way[] = [
	W( 'rope', '绳子', 'rope', '工具', { grass: 3 }, '搓紧的草绳，很多东西都用得上。' ), W( 'axe', '石斧', 'axe', '工具', { log: 1, stone: 2, rope: 1 }, '砍树快一倍，刃口钝了可以再磨。' ), W( 'pick', '石镐', 'pick', '工具', { log: 1, stone: 4, rope: 1 }, '开石头用，也能刨硬土。' ),
	W( 'rod', '鱼竿', 'rod', '工具', { culm: 1, rope: 1 }, '竹梢够软，鱼咬钩时手上能觉出来。' ), W( 'pack', '竹篓', 'basket', '工具', { culm: 4 }, '背在身后，能多带十二件东西。' ), W( 'torch', '火把', 'fuel', '工具', { twig: 2, grass: 1 }, '能烧大半夜，下雨就灭。', 2 ),
	W( 'ladder', '竹梯', 'ladder', '工具', { culm: 3, rope: 2 }, '够得着二楼，也够得着树上的果子。' ), W( 'oar', '木桨', 'oar', '工具', { log: 2 }, '划船用。备一支，海上没处找。' ), W( 'tube', '竹筒', 'culm', '工具', { culm: 1 }, '装水、装盐，也能当枕头。', 2 ),
	W( 'spear', '竹矛', 'spear', '兵器', { culm: 1, stone: 1, rope: 1 }, '比刀长，够得着水里的鱼。' ), W( 'bow', '木弓', 'bow', '兵器', { log: 1, rope: 1, plume: 1 }, '拉满能射六十步。' ), W( 'arrow', '箭', 'arrow', '兵器', { twig: 3, stone: 1, plume: 1 }, '尾羽要用同一只翅膀上的。', 6 ),
	W( 'blade', '青锋', 'sword', '兵器', { iron: 3, log: 1 }, '岛上铁少，一把剑要攒很久。' ), W( 'shield', '木盾', 'guard', '兵器', { log: 3, rope: 1 }, '挡得住箭，挡不住火。' ), W( 'bomb', '烟丸', 'grenade', '兵器', { cap: 3, twig: 2 }, '摔开是一大团白烟，够你跑掉。', 2 ),
	W( 'hat', '竹笠', 'hat', '衣物', { culm: 2, grass: 2 }, '遮太阳，也遮雨。' ), W( 'coat', '蓑衣', 'robe', '衣物', { grass: 8, rope: 1 }, '挡雨，也挡一点风。' ), W( 'shirt', '麻布衣', 'robe', '衣物', { cloth: 3 }, '穿软了最舒服。' ),
	W( 'cape', '羽披', 'feather', '衣物', { plume: 12, cloth: 2 }, '很轻，冷天夜里才知道它的好。' ), W( 'charm', '贝母坠', 'pearl', '衣物', { pearl: 1, rope: 1 }, '对着月亮看，里面有一道虹。' ), W( 'jade', '玉佩', 'jade', '衣物', { pearl: 2, stone: 6 }, '磨三天才亮。送人最合适。' ),
	W( 'roast', '烤鱼', 'fish', '吃食', { fish: 1, twig: 1 }, '外面焦，里面嫩。趁热吃。' ), W( 'soup', '蘑菇汤', 'satiety', '吃食', { cap: 3, water: 1, twig: 1 }, '一锅够两个人喝。', 2 ), W( 'dried', '鱼干', 'fish', '吃食', { fish: 2 }, '能放一个月，出海带它。', 2 ),
	W( 'juice', '椰汁', 'coconut', '吃食', { nut: 1 }, '解渴，比水甜。' ), W( 'cake', '椰子糕', 'satiety', '吃食', { nut: 2, water: 1 }, '蒸出来是白的，冷了更好吃。', 3 ), W( 'grilled', '烤蘑菇', 'mushroom', '吃食', { cap: 2, twig: 1 }, '撒一点盐就够了。' ),
	W( 'salve', '草药膏', 'leaf', '药', { grass: 4 }, '抹在伤口上，血很快就止住。' ), W( 'gourd', '药葫芦', 'gourd', '药', { grass: 3, water: 2 }, '喝一口，伤口慢慢合上。' ), W( 'warm', '姜汤', 'satiety', '药', { grass: 2, water: 1, twig: 1 }, '淋了雨赶紧喝一碗。' ),
	W( 'cool', '凉茶', 'cold', '药', { grass: 2, water: 1 }, '很苦。大热天离不了它。' ), W( 'cure', '解毒丸', 'pills', '药', { cap: 2, grass: 3 }, '吃错了蘑菇，就靠它。' ),
	W( 'mat', '草席', 'mat', '起居', { grass: 6 }, '铺在地上，潮气上不来。' ), W( 'bed', '竹床', 'b_bed', '起居', { culm: 6, rope: 2 }, '夏天睡最凉快，翻身会响。' ), W( 'chest', '木箱', 'b_chest', '起居', { log: 4 }, '能放二十四件东西。' ),
	W( 'stove', '石灶', 'b_stove', '起居', { stone: 8 }, '有了它才能煮东西。' ), W( 'lamp', '灯笼', 'lantern', '起居', { culm: 1, cloth: 1 }, '挂在门口，回来时远远就看见。' ), W( 'scroll', '画轴', 'scroll', '起居', { cloth: 1, culm: 1 }, '空白的。画什么，挂起来才知道。' ), W( 'boat', '小船', 'boat', '起居', { log: 12, rope: 4, cloth: 2 }, '坐得下三个人，去得了近处的岛。' ),
];
const KINDS = [ '全部', '能做的', '工具', '兵器', '衣物', '吃食', '药', '起居' ];

export function craft(): Show {

	const have: Record<string, number> = Object.fromEntries( Object.entries( STUFF ).map( ( [ id, [ , , n ] ] ) => [ id, n ] ) );
	let open = false, kind = '全部', at = WAYS[ 1 ], ui: Interface | null = null;
	const lacks = ( w: Way ) => { const id = Object.keys( w.needs ).find( ( n ) => ( have[ n ] ?? 0 ) < w.needs[ n ] ); return id ? `${ STUFF[ id ][ 0 ] }不够` : null; };
	const make = ( id: string ) => { const w = WAYS.find( ( q ) => q.id === id )!; for ( const [ n, k ] of Object.entries( w.needs ) ) have[ n ] -= k; have[ id ] = ( have[ id ] ?? 0 ) + w.makes; };
	const all = WAYS.map( ( w ) => ( { id: w.id, name: w.name, picture: w.picture, slow: 0.5, note: () => have[ w.id ] ? `有 ${ have[ w.id ] }` : '', barred: () => lacks( w ) } ) );
	const of = ( w: Way ) => kind === '全部' || ( kind === '能做的' ? ! lacks( w ) : w.kind === kind );
	const kinds = choice( KINDS.map( ( name ) => ( { id: name, name } ) ), () => kind, ( id ) => { kind = id; at = WAYS.find( of ) ?? at; } );
	const list = choice( () => all.filter( ( _, i ) => of( WAYS[ i ] ) ), () => null, make );
	const need = ( i: number ) => { const id = () => Object.keys( at.needs )[ i ]; return thing( () => STUFF[ id() ]?.[ 0 ] ?? '', () => STUFF[ id() ]?.[ 1 ] ?? 'none', { count: () => have[ id() ] ?? 0, of: () => at.needs[ id() ] ?? 0 } ); };
	const there = when( () => open ), spot = ( id: string ) => () => ui?.stands( id ) ?? [ 800, 420 ] as const;
	const turn = ( from: number, many: number, d: number ): Show[ 'script' ] => Array.from( { length: many }, ( _, i ) => [ from + i * 0.06, ( u ) => { u.wheel( d ); } ] );

	return {
		back: 'day', frames: 384, eye: 0,
		sayings: [
			say( words( '制作', 'title' ), there, page( 'head' ) ),
			say( kinds, there, page( 'left' ) ),
			say( list, there, page( 'middle' ) ),
			say( [ thing( () => at.name, () => at.picture, { sort: 'shown' } ), words( () => at.name, 'name' ), words( () => at.makes > 1 ? `${ at.kind }　一次做 ${ at.makes } 个` : at.kind, 'aside' ), words( () => at.about ) ], there, page( 'right' ) ),
			say( [ need( 0 ), need( 1 ), need( 2 ) ], there, page( 'right' ) ),
			say( words( () => lacks( at ) ?? '按住，做一次', 'aside' ), there, page( 'right' ) ),
			say( thing( '制作', 'build', { key: 'C' } ), not( there ), rim( 'bottom-right' ) ),
		],
		script: [
			[ 0.6, () => { open = true; } ], ...turn( 2.6, 9, 70 ), ...turn( 3.9, 9, 90 ), ...turn( 5.2, 12, - 130 ), [ 7.2, ( u ) => { u.press(); } ], [ 8.35, ( u ) => { u.release(); } ],
			[ 9.5, ( u ) => { u.press(); u.release(); } ], [ 10.7, ( u ) => { u.press(); } ], [ 11.4, ( u ) => { u.release(); } ], [ 12.4, () => { open = false; } ],
		],
		path: [ [ 0, () => [ 900, 640 ] ], [ 1.4, () => [ 900, 640 ] ], [ 2.1, () => [ 700, 420 ] ], [ 6.2, () => [ 700, 420 ] ], [ 6.9, spot( 'rope' ) ], [ 8.6, spot( 'rope' ) ], [ 9.3, spot( '兵器' ) ], [ 9.7, spot( '兵器' ) ], [ 10.4, spot( 'bow' ) ], [ 13, spot( 'bow' ) ] ],
		step( _t, _dt, u ) {

			ui = u;
			const id = u.over( list );
			if ( id ) at = WAYS.find( ( w ) => w.id === id ) ?? at;

		},
		press( key ) { if ( key === 'c' || key === 'Escape' || key === 'Tab' ) open = key === 'Escape' ? false : ! open; },
	};

}
