// What is written on the signs of the crowded city: letters as strokes on a field of nine by nine, so that the same
// stroke can be bent from a tube of glass, cut from foil, painted with a brush or shown on a sheet of light. The
// names are nobody's: made up of plain words for food, water, days and numbers, in Chinese, Japanese and Latin.
import type { Point } from '../../../../packages/render/building.ts';

/** Every stroke is a row of places, two digits each, along and up; between two strokes stands a gap. */
const GLYPHS: Readonly<Record<string, string>> = {
	一: '0595', 二: '1787 0292', 三: '1888 2575 0191', 七: '0497 4941508092', 九: '494500 1777718091', 十: '0595 4940', 口: '1811818818', 日: '2920707929 2575', 月: '292400 29797060 2676 2373', 山: '4941 06018186', 水: '494030 063601 8755 5590', 火: '1724 8764 494500 4590', 土: '1686 4940 0090', 木: '0696 4940 4601 4691', 大: '0696 494600 4690', 小: '494030 2602 6692',
	中: '1713838717 4940', 上: '4940 4585 0090', 下: '0898 4840 5674', 天: '1888 0595 484500 4590', 王: '1888 1585 0191 4841', 田: '1810808818 4840 1484', 井: '0696 0393 292310 6960', 半: '1827 8876 1585 0393 4940', 品: '2926767929 0400303404 6460909464', 牛: '2916 2787 0494 5950', 羊: '2937 7967 1787 2575 0393 4740', 米: '1836 8866 0595 4940 4501 4591',
	茶: '0898 2927 6967 4704 4794 1383 4540 3210 6280', 店: '4948 1888 181400 5753 5585 3330808333', 豆: '1989 2724747727 2331 7361 0090', 白: '4937 2720707727 2474', 明: '0802323808 0535 595440 59999080 5696 5393', 门: '1928 1710 38888070', 面: '0999 4937 1610808616 3630 6660 3464 3262', 雨: '0999 4941 1710 17878070 2736 2433 6756 6453', 万: '0898 383500 35857051', 人: '494600 4690', 工: '1888 4841 0191', 古: '0797 4945 2520707525',
	ア: '088855 464310', イ: '7904 4740', ウ: '4947 0407878430', カ: '07877051 494600', キ: '1787 0494 3950', ク: '3905 38886310', サ: '0696 2923 797440', ス: '18885300 5490', ッ: '1523 4553 857240', ツ: '0815 4855 987330', ト: '3930 3683', ナ: '0696 595520', ノ: '896410', ム: '491182 6590', メ: '795400 2682', ヤ: '059764 3950', ヨ: '18888010 1484', ラ: '1989 06968230', ル: '383400 696194', ロ: '1811818818', ン: '0836 976210', ー: '0595', コ: '18888101', タ: '3904 38886310 3563', テ: '1989 0696 565320', フ: '08987320', リ: '2824 797440', レ: '292095',
	A: '003960 1353', B: '000949674505 45624000', C: '6749290702204062', D: '00093966633000', E: '69090060 0555', F: '690900 0555', G: '674929070220606444', H: '0900 6960 0565', I: '1910', K: '0900 6904 2660', L: '090060', M: '0009346960', N: '00096069', O: '294967624020020729', P: '000949674505', R: '000949674505 3560', S: '68491907155462501001', T: '0969 3930', U: '090220406269', V: '093069', W: '0910365069', X: '0960 6900', Y: '0935 6935 3530', Z: '09690060',
	0: '294967624020020729', 1: '1739 3930', 2: '072949670060', 3: '0969355563624020', 4: '50590363', 5: '690905456362402002', 6: '490702204062644515', 7: '096920', 8: '25072949674525 250320406345', 9: '6745250729496762402002',
};
const STROKES = new Map( Object.entries( GLYPHS ).map( ( [ c, said ] ) => [ c, said.split( ' ' ).map( ( s ) => Array.from( { length: s.length / 2 }, ( _, k ): Point => [ + s[ 2 * k ], + s[ 2 * k + 1 ] ] ) ) ] as const ) );
/** How far one letter reaches along a line: Latin letters are narrow. */
const broad = ( c: string ) => c === ' ' ? 4 : c === 'I' ? 2 : c === '1' ? 3 : c === 'M' || c === 'W' ? 6 : /[A-Z0-9]/.test( c ) ? 6 : 9;

/** What the signs say: names made up for this city, no shop's and no brand's. They are drawn, stroke by stroke, and stay as they are in every language. */
export const NAMES = [
	'茶', '面', '米', '水', '豆', '七口井', '九月茶', '半山水', '上下米店', '牛二面', '三木店', '日月井', '白井豆店', '山水田', '小雨茶', '古月面', '九品茶', '大田羊', '门口米面', '人人店',
	'ラーメン アメ', 'スナック ヨル', 'サウナ ツキ', 'アメ', 'ヨル', 'トラ ノ ツキ', 'テラ',
	'NINE WELLS', 'TEA 24', 'NOODLES', 'ROOMS', 'SOUP', 'KEYS', 'BATHS', 'HOT FISH', 'EIGHT DOORS', 'REPAIRS', 'RAIN 7', '24', 'B1', '2F',
] as const;
/** The marks a letter stands for in a row: how many letters as wide as a Chinese one. */
const lengthOf = ( name: string ) => [ ...name ].reduce( ( t, c ) => t + ( broad( c ) + 2.2 ) / 11.2, 0 );
/** A name that fills a sign well, one of a dozen by its number; written from the top down, every letter takes a place of its own. */
export function nameFor( which: number, wide: number, high: number, down: boolean ): string {

	const room = ( down ? high / wide : wide / high ) * 0.92, off = ( n: string ) => Math.abs( Math.log( ( down ? [ ...n ].length : lengthOf( n ) ) / Math.max( 0.8, room ) ) );
	const best = [ ...NAMES ].filter( ( n ) => ! down || ! n.includes( ' ' ) ).sort( ( a, b ) => off( a ) - off( b ) ).slice( 0, 12 );
	return best[ Math.abs( which ) % best.length ];

}

/** The strokes of a name laid out in a field, its middle at 0, x along and y up, metres; and how large a ninth of a letter came out. */
export function written( name: string, [ wide, high ]: readonly [ number, number ], down = false ): { strokes: Point[][]; cell: number } {

	const all = [ ...name ], strokes: Point[][] = [];
	if ( down ) {

		const cell = Math.min( wide / 9, high / ( all.length * 11 - 2 ) ), step = Math.min( 1.25 * 11 * cell, all.length > 1 ? ( high - 9 * cell ) / ( all.length - 1 ) : 0 );
		all.forEach( ( c, k ) => { const y = ( ( all.length - 1 ) / 2 - k ) * step; for ( const s of STROKES.get( c ) ?? [] ) strokes.push( c === 'ー' ? s.map( ( [ a, b ] ) => [ ( b - 5 ) * cell, y + ( 4.5 - a ) * cell ] ) : s.map( ( [ a, b ] ) => [ ( a - broad( c ) / 2 ) * cell, y + ( b - 4.5 ) * cell ] ) ); } );
		return { strokes, cell };

	}
	const run = all.reduce( ( t, c ) => t + broad( c ) + 2.2, - 2.2 ), cell = Math.min( wide / run, high / 9 ), more = all.length > 1 ? Math.min( 3 * cell, ( wide - run * cell ) / ( all.length - 1 ) ) : 0;
	let x = - ( run * cell + more * ( all.length - 1 ) ) / 2;
	for ( const c of all ) { for ( const s of STROKES.get( c ) ?? [] ) strokes.push( s.map( ( [ a, b ] ) => [ x + a * cell, ( b - 4.5 ) * cell ] ) ); x += ( broad( c ) + 2.2 ) * cell + more; }
	return { strokes, cell };

}
