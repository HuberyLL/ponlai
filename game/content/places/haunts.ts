// Where the animals of the Classic of Mountains and Seas live in the realm.
//
// Each has its home where the book has it: at a mountain, or in a quarter of the world. There it takes the ground that it
// lives on ( game/content/beasts/Creatures.ts ), the stronger ones where there is more spirit energy, and keeps as far from people as its
// temper asks. What is written down is where a few of a kind live and how far they go about: whoever draws the world lets
// them live where the eye is.
import { CREATURES, type CreatureCard } from '../beasts/Creatures.ts';
import { PLACES, whereIs, type PlaceName } from './book.ts';
import { aroundKunlun, best, clamp, type Energy, Field, lot } from './energy.ts';

/** `many` of a kind live round a place, and go no further from it than `reach` metres. */
export interface Lair { kind: string; x: number; z: number; many: number; reach: number }

/** How one is towards men, as the book tells: it eats them and attacks; it keeps a place and warns who comes in; where it is seen something befalls the land, but it harms nobody; it brings good; or it is wild and goes out of one's way. */
export type Temper = 'fierce' | 'keeper' | 'omen' | 'kind' | 'wild';
type Quarter = 'north' | 'east' | 'south' | 'west' | 'south-east' | 'middle';
/** Temper, rank, and home. Rank 5 and 4 there is one of each, with a country of its own ( LORDS in book.ts ); 3, 2 and 1 are ever weaker and more of them. */
export const BEASTS: Readonly<Record<string, readonly [ Temper, 1 | 2 | 3 | 4 | 5, PlaceName | Quarter ]>> = {
	xiangliu: [ 'fierce', 5, 'zhongdi' ], jiuwei: [ 'fierce', 4, 'qingqiu' ], taotie: [ 'fierce', 4, 'jishi' ], qiongqi: [ 'fierce', 4, 'qiongqi' ], yayu: [ 'fierce', 4, 'ruoshui' ], feiyi: [ 'fierce', 4, 'taihua' ], bashe: [ 'fierce', 4, 'basheshan' ], longzhi: [ 'fierce', 4, 'longzhi' ],
	gudiao: [ 'fierce', 3, 'south-east' ], zheng: [ 'fierce', 3, 'yushan' ], aoyin: [ 'fierce', 3, 'sanwei' ], bo: [ 'fierce', 3, 'north' ], tulou: [ 'fierce', 3, 'kunlun' ], zhuhuai: [ 'fierce', 3, 'north' ], heyu: [ 'fierce', 3, 'east' ], geju: [ 'fierce', 3, 'east' ], qique: [ 'fierce', 3, 'east' ], shuhu: [ 'fierce', 3, 'fangshan' ], mafu: [ 'fierce', 3, 'xiongshan' ], xiqu: [ 'fierce', 3, 'middle' ], zhi: [ 'fierce', 3, 'south' ],
	zhulong: [ 'keeper', 5, 'zhongshan' ], yinglong: [ 'keeper', 5, 'xiongli' ], dijiang: [ 'keeper', 5, 'tianshan' ], jinwu: [ 'keeper', 5, 'tanggu' ], kaiming: [ 'keeper', 5, 'jiumen' ], luwu: [ 'keeper', 5, 'kunlun' ], yingzhao: [ 'keeper', 5, 'huaijiang' ], tianwu: [ 'keeper', 5, 'chaoyang' ], jiufeng: [ 'keeper', 5, 'tiangui' ], leishen: [ 'keeper', 5, 'leize' ],
	kui: [ 'keeper', 4, 'liubo' ], zouwu: [ 'keeper', 4, 'zouwu' ], yanwei: [ 'keeper', 4, 'cangwu' ], dae: [ 'keeper', 3, 'zhongshan' ],
	zhuyan: [ 'omen', 4, 'xiaoci' ], fei: [ 'omen', 4, 'feidi' ], bifang: [ 'omen', 3, 'yushan' ], huashe: [ 'omen', 3, 'qingyao' ], fuzhu: [ 'omen', 3, 'qingyao' ], bibi: [ 'omen', 3, 'east' ], yong: [ 'omen', 3, 'south' ], wenlin: [ 'omen', 3, 'middle' ],
	mingshe: [ 'omen', 2, 'xiongshan' ], zhuru: [ 'omen', 2, 'east' ], changyou: [ 'omen', 2, 'south' ], huahuai: [ 'omen', 2, 'south' ], yonghe: [ 'omen', 2, 'fengshan' ], shengyu: [ 'omen', 2, 'yushan' ], fuxi: [ 'omen', 2, 'west' ], zhuniao: [ 'omen', 2, 'south' ], suanyu: [ 'omen', 2, 'north' ], qizhong: [ 'omen', 2, 'middle' ], lili: [ 'omen', 2, 'south' ], luoyu: [ 'omen', 2, 'west' ],
	phoenix: [ 'kind', 5, 'danxue' ], qingluan: [ 'kind', 4, 'woye' ], chenghuang: [ 'kind', 3, 'xuanyuan' ], sanqing: [ 'kind', 3, 'sanwei' ], yuanchu: [ 'kind', 3, 'south' ],
	jingwei: [ 'kind', 2, 'fajiu' ], xuangui: [ 'kind', 2, 'south' ], lushu: [ 'kind', 2, 'zhaoyao' ], xingxing: [ 'kind', 2, 'zhaoyao' ], biyi: [ 'kind', 2, 'west' ], tiangou: [ 'kind', 2, 'west' ], dangkang: [ 'kind', 2, 'east' ], jiao: [ 'kind', 2, 'yushan' ], huanshu: [ 'kind', 2, 'north' ], jiliang: [ 'kind', 2, 'huaijiang' ], qinggeng: [ 'kind', 2, 'middle' ], wenyao: [ 'kind', 1, 'west' ], feifei: [ 'kind', 1, 'middle' ], guanguan: [ 'kind', 1, 'qingqiu' ],
	si: [ 'wild', 3, 'cangwu' ], zhujian: [ 'wild', 3, 'north' ], yiniao: [ 'wild', 3, 'north' ],
	huan: [ 'wild', 2, 'west' ], qitu: [ 'wild', 2, 'west' ], tianma: [ 'wild', 2, 'north' ], mengji: [ 'wild', 2, 'north' ], ershu: [ 'wild', 2, 'north' ], boyi: [ 'wild', 2, 'south' ], heluo: [ 'wild', 2, 'north' ], ranyi: [ 'wild', 2, 'west' ], lu: [ 'wild', 2, 'south' ], chiru: [ 'wild', 2, 'qingqiu' ], bingfeng: [ 'wild', 2, 'lingshan' ], jufu: [ 'wild', 2, 'west' ], tuofei: [ 'wild', 2, 'taihua' ], congcong: [ 'wild', 2, 'east' ], kuiniu: [ 'wild', 2, 'xiongshan' ], xixi: [ 'wild', 2, 'north' ],
	qiuyu: [ 'wild', 1, 'east' ], maoniu: [ 'wild', 1, 'north' ], feishu: [ 'wild', 1, 'north' ], haozhi: [ 'wild', 1, 'taihua' ], xianyang: [ 'wild', 1, 'taihua' ], conglong: [ 'wild', 1, 'taihua' ], danghu: [ 'wild', 1, 'west' ], xibian: [ 'wild', 1, 'taihua' ], haoyu: [ 'wild', 1, 'heshui' ], baiye: [ 'wild', 1, 'north' ], juju: [ 'wild', 1, 'north' ],
};
/** Those of legend that have no one home in that book: temper, rank, quarter, or anywhere, and at how many places they live. Most of them harm nobody. They come after all the others, whom they leave where they are. */
const LEGEND: Readonly<Record<string, readonly [ Temper, 1 | 2 | 3, PlaceName | Quarter | 'all', number ]>> = {
	// the four that keep the quarters of the sky, and the dragons of rain over the mountains: seen from kilometres away
	loong: [ 'kind', 3, 'all', 18 ], kun: [ 'wild', 3, 'all', 9 ], baihu: [ 'keeper', 3, 'west', 2 ], zhuque: [ 'keeper', 3, 'south', 3 ], xuanwu: [ 'keeper', 3, 'north', 3 ], jiaolong: [ 'wild', 3, 'all', 12 ], tengshe: [ 'wild', 3, 'all', 7 ], chongming: [ 'kind', 3, 'all', 9 ],
	qilin: [ 'kind', 2, 'all', 12 ], 'qilin-jade': [ 'kind', 2, 'all', 7 ], jiuselu: [ 'kind', 1, 'all', 26 ], yutu: [ 'kind', 1, 'all', 26 ], baize: [ 'kind', 3, 'all', 4 ], pixiu: [ 'kind', 3, 'west', 3 ], xiezhi: [ 'kind', 3, 'middle', 3 ], bixie: [ 'kind', 3, 'south', 3 ], diting: [ 'kind', 3, 'all', 3 ],
	suanni: [ 'wild', 3, 'west', 3 ], hou: [ 'wild', 3, 'north', 3 ], baxia: [ 'kind', 3, 'east', 3 ], chiwen: [ 'wild', 3, 'all', 4 ], yazi: [ 'fierce', 3, 'north', 2 ], nian: [ 'fierce', 3, 'north', 2 ], taowu: [ 'fierce', 3, 'west', 2 ], huodou: [ 'omen', 3, 'south', 2 ],
};
/** where those live that are told of in Builds.ts, which does not say it */
const LIVES: Readonly<Record<string, CreatureCard[ 'lives' ]>> = {
	bifang: 'hill', huashe: 'shore', lushu: 'grass', jingwei: 'over the sea', loong: 'hill', kun: 'sea', baihu: 'hill', zhuque: 'hill', xuanwu: 'shore', jiaolong: 'shore', tengshe: 'hill', chongming: 'wood', qilin: 'grass', 'qilin-jade': 'grass', jiuselu: 'grass', baize: 'hill',
	pixiu: 'hill', xiezhi: 'wood', bixie: 'hill', diting: 'hill', suanni: 'hill', hou: 'hill', baxia: 'shore', chiwen: 'over the sea', yazi: 'hill', nian: 'hill', taowu: 'wood', huodou: 'hill',
};
const TOGETHER: Readonly<Record<string, readonly [ number, number ]>> = { lushu: [ 2, 5 ], jingwei: [ 1, 3 ], jiuselu: [ 4, 9 ], qilin: [ 1, 2 ], chongming: [ 1, 3 ] };
/** how large those are to look at that are larger than ten metres: about the side of the square that one fills, metres. A long one is far longer than that */
const LARGE: Readonly<Record<string, number>> = {
	feiyi: 16, bashe: 20, xiangliu: 32, leishen: 26, yinglong: 42, zhulong: 110, loong: 32, kun: 180, jinwu: 15, jiufeng: 17, phoenix: 17, qingluan: 13, zhuque: 17, dijiang: 11, yingzhao: 16, xuanwu: 24, jiaolong: 9, tengshe: 9, chiwen: 8, bixie: 13, qiongqi: 13, baxia: 12, kaiming: 8, luwu: 9, tianwu: 10, nian: 8, yuanchu: 9, yiniao: 6, chongming: 7,
};
/** About how large one is to look at, metres. */
export const largeOf = ( kind: string ): number => LARGE[ kind ] ?? 2.6 * ( CREATURES[ kind ]?.build.size ?? 1.6 );
/** how far each keeps from where people live, metres */
const SHY: Readonly<Record<Temper, number>> = { fierce: 3000, omen: 1800, keeper: 1500, wild: 900, kind: 350 };
/** by rank 1, 2 and 3: at how many places a kind lives at the most, how far these lie apart, and how far one goes about */
const MANY = [ 40, 16, 4 ], APART = [ 1700, 2300, 4200 ], REACH = [ 350, 500, 800 ];
/** how far those of legend that are large go about, and how far from one another they live */
const ROVES = 1500, SELDOM = 6500;
const QUARTERS: Readonly<Record<Exclude<Quarter, 'middle'>, readonly [ number, number ]>> = { north: [ 0, - 1 ], east: [ 1, 0 ], south: [ 0, 1 ], west: [ - 1, 0 ], 'south-east': [ Math.SQRT1_2, Math.SQRT1_2 ] };

/** What the land is to an animal, all of them as fine as each other: how high and how steep it is, how warm and dry; metres to fresh water, below 0 in it, and to the sea, below 0 at sea; to where people live, and to a school of those who cultivate. */
export interface Wilds { high: Field; steep: Field; warm: Field; fresh: Field; sea: Field; people: Field; school: Field }
/** One that is there already: the great one of each country, or whoever guards a hidden valley. */
export interface Guard { kind: string; x: number; z: number; reach: number }

const quarter = ( where: PlaceName | Quarter | 'all', x: number, z: number ): number => {

	if ( where === 'all' ) return 1;
	const r = Math.hypot( x, z );
	if ( where === 'middle' ) return clamp( ( 21000 - r ) / 6000 );
	if ( where in QUARTERS ) { const [ u, w ] = QUARTERS[ where as keyof typeof QUARTERS ]; return clamp( ( ( x * u + z * w ) / ( r + 1 ) - 0.55 ) / 0.25 ) * clamp( ( r - 9000 ) / 5000 ); }
	const [ a, b ] = whereIs( PLACES[ where as PlaceName ] );
	return Math.exp( - ( ( x - a ) ** 2 + ( z - b ) ** 2 ) / 6500 ** 2 );

};
/** how well a cell is what one lives on */
const likes = ( lives: CreatureCard[ 'lives' ], { high, steep, warm, fresh, sea }: Wilds, k: number ): number => {

	const s = steep.v[ k ], f = fresh.v[ k ], c = sea.v[ k ], dry = c > 0 && f > 0 ? 1 : 0;
	if ( lives === 'sea' ) return f <= 0 ? s < 0.12 && high.v[ k ] < 2900 ? 1 : 0 : c < 0 && high.v[ k ] < - 4 ? clamp( 1 + ( c + 400 ) / 1500 ) * 0.8 : 0;
	if ( lives === 'over the sea' ) return clamp( 1 - Math.abs( c + 150 ) / 700 );
	if ( lives === 'shore' ) return dry * clamp( 1.2 - Math.min( f, c ) / 600 ) * ( s < 0.55 ? 1 : 0 );
	if ( lives === 'grass' ) return dry * clamp( ( 0.32 - s ) / 0.1 );
	if ( lives === 'hill' ) return dry * clamp( ( s - 0.18 ) / 0.2 ) * clamp( ( 1.1 - s ) / 0.2 );
	return dry * clamp( ( s - 0.03 ) / 0.1 ) * clamp( ( 0.75 - s ) / 0.15 ) * clamp( ( 0.27 - Math.abs( warm.v[ k ] - 0.5 ) ) / 0.05 );

};
/** Where a kind is at home, whichever file tells of it. */
export const livesOf = ( kind: string ): CreatureCard[ 'lives' ] => LIVES[ kind ] ?? CREATURES[ kind ]?.lives ?? 'hill';
const togetherOf = ( kind: string, seed: number ): number => { const [ a, b ] = TOGETHER[ kind ] ?? CREATURES[ kind ]?.together ?? [ 1, 1 ]; return a + Math.floor( lot( seed, 77 ) * ( b - a + 1 ) ); };

/** Who would keep a hidden valley there: the strongest of those at home round about that no valley has yet. `had`: how often each has one. */
export function guardAt( x: number, z: number, wilds: Wilds, had: Map<string, number>, seed: number ): string {

	const k = wilds.steep.in( x, z );
	let one = '', most = - Infinity;
	for ( const [ kind, [ temper, rank, home ] ] of Object.entries( BEASTS ) ) {

		if ( rank > 3 || rank < 2 || temper === 'kind' && rank < 3 || /sea/.test( livesOf( kind ) ) ) continue;
		const fits = ( 0.05 + quarter( home, x, z ) ) * ( 0.5 + likes( livesOf( kind ), wilds, k ) ) * ( rank === 3 ? 1 : 0.55 ) / ( 1 + 1.6 * ( had.get( kind ) ?? 0 ) ) ** 2 * ( 0.85 + 0.3 * lot( seed, k, kind.charCodeAt( 0 ), kind.length ) );
		if ( fits > most ) { most = fits; one = kind; }

	}
	had.set( one, ( had.get( one ) ?? 0 ) + 1 );
	return one;

}

/** Where all of them live. `guards` are there before the others. */
export function hauntsOf( wilds: Wilds, energy: Energy, guards: readonly Guard[], seed: number ): Lair[] {

	const { steep } = wilds, { n, size, cell } = steep, out: Lair[] = guards.map( ( { kind, x, z, reach }, g ) => ( { kind, x, z, many: togetherOf( kind, seed + g ), reach } ) );
	/** how many live round a cell already, and how far it is to the nearest that eats others */
	const used = new Float32Array( n * n ), fear = new Float32Array( n * n ).fill( 1e9 );
	const settle = ( x: number, z: number, far: number, fierce: boolean ): void => {

		const c = steep.in( x, z ), ci = c % n, cj = ( c - ci ) / n, r = Math.ceil( 3 * far / cell );
		for ( let j = Math.max( 0, cj - r ); j <= Math.min( n - 1, cj + r ); j ++ ) for ( let i = Math.max( 0, ci - r ); i <= Math.min( n - 1, ci + r ); i ++ ) { const k = j * n + i, d = Math.hypot( i - ci, j - cj ) * cell; used[ k ] += Math.exp( - ( ( d / far ) ** 2 ) ); if ( fierce ) fear[ k ] = Math.min( fear[ k ], 1.3 * d ); }

	};
	for ( const { kind, x, z } of guards ) settle( x, z, 2400, BEASTS[ kind ][ 0 ] === 'fierce' );
	// the strongest choose first
	const told = ( of: typeof BEASTS | typeof LEGEND ) => Object.entries( of ).sort( ( a, b ) => b[ 1 ][ 1 ] - a[ 1 ][ 1 ] );
	for ( const [ kind, [ temper, rank, home, most = MANY[ rank - 1 ] ] ] of [ ...told( BEASTS ), ...told( LEGEND ) ] as [ string, readonly [ Temper, number, PlaceName | Quarter | 'all', number? ] ][] ) {

		if ( rank > 3 ) continue;
		const roves = kind in LEGEND && largeOf( kind ) >= 7, apart = roves && home === 'all' ? SELDOM : APART[ rank - 1 ];
		const lives = livesOf( kind ), at = out.filter( ( h ) => h.kind === kind ), left = most - ( rank === 3 ? 0 : at.length );
		const score = new Field( n, size, ( k ) => {

			const like = likes( lives, wilds, k );
			// ( a whale of the air wants the open sea under it, in sight of a shore )
			if ( like < 0.1 || kind === 'kun' && ( wilds.sea.v[ k ] > - 900 || wilds.sea.v[ k ] < - 3500 ) ) return 0;
			const x = steep.x( k ), z = steep.z( k ), there = quarter( home, x, z );
			if ( there < 0.05 || home !== 'kunlun' && temper !== 'kind' && aroundKunlun( x, z ) ) return 0;
			const q = energy.at( x, z ), strong = rank === 3 ? clamp( ( q - 0.2 ) / 0.1 ) : rank === 2 ? clamp( ( q - 0.1 ) / 0.08 ) * clamp( ( 0.62 - q ) / 0.1 ) : clamp( ( 0.45 - q ) / 0.15, 0.15 );
			return there * like * ( 0.15 + strong ) * clamp( wilds.people.v[ k ] / SHY[ temper ] - 0.6 ) * clamp( wilds.school.v[ k ] / ( temper === 'fierce' ? 1800 : 900 ) - 0.5 ) * clamp( fear[ k ] / 1900 - 0.5 ) * ( 0.8 + 0.2 * lot( seed, k, rank ) ) / ( 1 + used[ k ] );

		} );
		for ( const k of best( score, { least: 0.05, apart, most: left, allowed: ( k ) => at.every( ( h ) => Math.hypot( h.x - steep.x( k ), h.z - steep.z( k ) ) > apart ) } ) ) {

			const x = Math.round( steep.x( k ) ), z = Math.round( steep.z( k ) );
			out.push( { kind, x, z, many: togetherOf( kind, seed + k ), reach: roves ? ROVES : REACH[ rank - 1 ] } );
			settle( x, z, rank < 3 ? 1500 : 2400, temper === 'fierce' );

		}

	}
	return out;

}
