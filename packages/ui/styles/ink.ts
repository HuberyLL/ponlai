// Ink: words and pictures written with a brush, white on the world, and no frame round anything.
//
// The ink answers what changed and lies still otherwise. An amount is a stroke with as much ink in it:
// what is lost draws back at once and leaves its hairs on the paper, which dry up; what is gained is
// written on; and danger is vermilion that seeps in from the stroke's tip long before the end. What is
// chosen is ringed in gold, what comes is written, what goes fades. A key is a seal: a touch of white
// with its letter left dark in it.
import { brush, hand, level, round, through, upright } from '../Brush.ts';
import type { Face } from '../Letters.ts';
import { WHOLE, bow, faint, hex, kept, mix, type Colour, type Pen } from '../Pen.ts';
import { read, type KeyAct, type Amount, type Choice, type Compass, type Entry, type Fact, type Key, type Option, type Thing, type Words } from '../Say.ts';
import { PICTURES } from '../Pictures.ts';
import { chart, known, type Pigment } from './chart.ts';
import { clamp, column, ease, row, type Block, type Group, type Life, type Style } from '../Style.ts';

const BRUSH: Face = { family: '"Ma Shan Zheng", "LXGW WenKai GB", serif' }, HAND: Face = { family: '"LXGW WenKai GB", serif', even: true };
const WHITE = hex( '#f4f0e6' ), DARK = hex( '#141a21' ), PAGE = hex( '#0c121a' );
// the pigments of a painting, thinned
const SORTS: Record<string, Colour> = { breath: hex( '#b9d8a6' ), food: hex( '#e6b45c' ), water: hex( '#8cc3da' ), warmth: hex( '#e39a6c' ), foe: hex( '#f0dccb' ) };

/** What the style writes of itself, in the reader's language: the marks round what is said aloud, and the metre after a distance. */
export interface OwnWords { quotes: readonly [ string, string ]; metres: string }
/** The two colours that mean something: what is chosen, and danger. */
export interface Signs { gold: string; red: string }

/** a page's columns: how wide a line of what can be set is, where on it that which sets it begins, and how high it is */
const LINE = 830, FIELD = 440, HIGH = 46;

export function ink( own: OwnWords, signs: Signs = { gold: '#efbd62', red: '#ee5a3e' } ): Style {

	const GOLD = hex( signs.gold ), RED = hex( signs.red );
	const shaken = ( l: Life ) => Math.sin( l.refused * 26 ) * l.refused * l.refused * 5;
	const come = ( l: Life, seconds = 0.7, after = 0 ) => ease( after, after + seconds, l.age );
	const beat = ( l: Life, clock: number ) => 1 - 0.3 * l.calls * ( 0.5 + 0.5 * Math.sin( clock * 5.2 ) );
	/** a broad touch of wet ink, about nothing, for something to lie on */
	const wash = ( n: number ) => kept( `wash ${ n % 9 }`, () => brush( through( [ - 35, 1.4, - 12, - 1, 12, 1, 35, - 0.6 ] ), 66, 'pool', 5 + n % 9 * 11 ) );
	const ringed = ( id: string, r = 44 ) => kept( `ringed ${ id } ${ r }`, () => round( 0, 0, r, r * 0.122, hand( id ) ) );

	const text = ( pen: Pen, s: string, size: number, colour: Colour, o: { face?: Face; upto?: number; track?: number; dry?: number } = {} ): Block => {

		const { face = HAND, track = 0 } = o;
		return { w: pen.long( s, { face, size, track } ), h: size * 1.12, draw: ( x, y ) => { pen.write( s, x, y + size * 0.94, { face, size, ink: colour, ...o } ); } };

	};
	const icon = ( pen: Pen, name: string, size: number, colour: Colour ): Block => ( { w: size, h: size, draw: ( x, y ) => pen.picture( name, x + size / 2, y + size / 2, size, colour, { dry: 0.35 } ) } );
	const wrapped = ( pen: Pen, s: string, size: number, colour: Colour, wide: number, upto: number, align = 0 ): Block => {

		const long = ( l: string ) => pen.long( l, { face: HAND, size } ), all = long( s ), n = Math.ceil( all / wide );
		const packed = ( parts: readonly string[], w: number ) => parts.reduce<string[]>( ( l, p ) => { if ( l.length && long( l[ l.length - 1 ] + p ) <= w ) l[ l.length - 1 ] += p; else l.push( p ); return l; }, [] );
		// (what stands in the middle is broken where one would draw breath, into lines as alike as that lets them be)
		let lines: string[] | null = null;
		if ( align === 0.5 && n > 1 ) for ( let w = all / n; ! lines && w < wide + size; w += size ) { const l = packed( s.match( /[^，。！？」、]+[，。！？」、]*/g ) ?? [ s ], Math.min( w, wide ) ); if ( l.length <= n && l.every( ( q ) => long( q ) <= wide ) ) lines = l; }
		lines ??= packed( s.match( /[^，。！？」、][，。！？」、]*/g ) ?? [ s ], wide );
		return column( lines.map( ( l, i ) => text( pen, l, size, colour, { upto: clamp( upto * lines.length - i ) } ) ), size * 0.35, align );

	};

	// ---- keys

	/** A key as a seal, a pad's button as a ring with its letter in it; and round it, written in gold, how far it has been held down. */
	const seal = ( pen: Pen, k: Key, solid = 1, done = 0, tone = WHITE ): Block => {

		const picture = k.picture, w = picture ? 30 : k.round || [ ...k.text ].length < 2 ? 30 : Math.max( 30, pen.long( k.text, { face: HAND, size: 17 } ) + 18 );
		return { w, h: 30, draw: ( x, y ) => {

			const cx = x + w / 2, cy = y + 15;
			if ( picture ) pen.picture( picture, cx, cy, 30, faint( tone, 0.94 * solid ), { dry: 0.2 } );
			else if ( k.round ) {

				pen.stroke( kept( 'button', () => round( 0, 0, 13.6, 2.6, 5 ) ), cx, cy, faint( tone, 0.94 * solid ), { halo: 0.9 } );
				pen.write( k.text, cx, cy + 6.2, { face: HAND, size: 18, ink: faint( tone, solid ), align: 'middle' } );

			} else {

				const half = Math.round( w / 2 - 1 ), s = kept( `seal ${ half }`, () => level( - half, half, 0, 27, { way: 'pool', seed: 11 + half, bend: 0.4, rise: 0.4 } ) );
				pen.stroke( s, cx, cy, faint( tone, 0.94 * solid ), { halo: 0.9 } );
				pen.write( k.text, cx, cy + 6.4, { face: HAND, size: k.text.length > 1 ? 16 : 19, ink: faint( DARK, solid ), align: 'middle', halo: 0 } );

			}
			if ( done > 0.01 ) pen.stroke( kept( 'seal held', () => round( 0, 0, 23, 4.6, 17 ) ), cx, cy, GOLD, { to: done } );

		} };

	};
	/** What a key does now, as one reads it on the way. */
	const act = ( pen: Pen, a: KeyAct, solid = 1 ): Block => row( [ seal( pen, read( a.key ), solid, a.done === undefined ? 0 : read( a.done ) ), text( pen, read( a.name ), 21, faint( WHITE, solid ) ) ], 10 );

	// ---- amounts

	const bar = ( pen: Pen, f: Amount, l: Life, long: number, thick: number, clock: number, after = 0 ): Block => {

		const s = kept( `bar ${ f.name } ${ long } ${ thick }`, () => level( 0, long, 0, thick, { way: 'bar', seed: hand( f.name ), bend: 1.2, rise: 0.8 } ) );
		const tone = faint( SORTS[ f.sort ] ?? WHITE, beat( l, clock ) ), c = come( l, 0.8, after ), dried = ease( 0, 1, l.dry );
		return { w: long, h: thick + 5, draw: ( x, y ) => {

			y += thick / 2 + 2;
			pen.stroke( s, x, y, faint( WHITE, 0.3 ), { to: c, dry: 0.26, halo: 1 } );
			// what was lost: its hairs, drying (red where it is blood; breath is only spent)
			if ( l.was > l.shown + 0.004 ) pen.stroke( s, x, y, f.sort === 'breath' ? faint( WHITE, 0.45 * ( 1 - dried ) ) : faint( mix( WHITE, RED, 0.5 ), 0.95 * ( 1 - dried ) ), { from: l.shown, to: l.was, dry: 0.08 + 0.4 * dried, halo: 0 } );
			pen.stroke( s, x, y, mix( tone, WHITE, l.rose * 0.6 ), { to: l.shown * c, seep: l.low > 0.01 ? { from: l.shown * ( 1 - 1.15 * l.low ), ink: RED } : undefined } );

		} };

	};
	/** What a body wants: its picture, and how much of it there is in a touch of ink under it. */
	const need = ( pen: Pen, f: Amount, l: Life, clock: number ): Block => {

		const line = bar( pen, f, l, 54, 6.4, clock ), picture = icon( pen, f.picture ?? 'none', 32, mix( faint( WHITE, beat( l, clock ) ), RED, l.low ) );
		return column( [ picture, line ], 5, 0.5 );

	};
	/** An amount told in full: its name, its bar, its number, and what it would come to. */
	const measured = ( pen: Pen, f: Amount, l: Life, clock: number ): Block => {

		const most = read( f.most ), long = 176, off = l.would - l.now, tone = off > 0 === ( f.sort !== 'burden' ) ? GOLD : RED, s = kept( `bar ${ f.name } ${ long } 10`, () => level( 0, long, 0, 10, { way: 'bar', seed: hand( f.name ), bend: 1.2, rise: 0.8 } ) ), sure = Math.abs( off ) * most > 0.3;
		const name = text( pen, f.name, 20, faint( WHITE, 0.86 ) ), line = bar( pen, f, l, long, 10, clock ), n = text( pen, String( Math.round( l.now * most ) ), 20, mix( WHITE, RED, l.low ) ), would = sure ? text( pen, `${ off > 0 ? '+' : '−' }${ Math.abs( Math.round( off * most ) ) }`, 18, tone ) : null;
		return { w: 72 + long + 92, h: 26, draw: ( x, y ) => {

			name.draw( x, y + 1 );
			line.draw( x + 72, y + 5 );
			if ( sure ) pen.stroke( s, x + 72, y + 12, tone, { from: Math.min( l.now, l.would ), to: Math.max( l.now, l.would ), dry: 0.12, halo: 0 } );
			n.draw( x + 72 + long + 12, y );
			would?.draw( x + 72 + long + 54, y + 1 );

		} };

	};
	/** Two amounts weighed: a beam on its post, and each of them in a pan of its own. */
	const scales = ( pen: Pen, f: Amount, l: Life ): Block => ( { w: 340, h: 206, draw: ( x, y ) => {

		const d = Math.round( - l.tips * 0.24 / 0.008 ), a = d * 0.008, cx = x + 170, cy = y + 42, u = Math.cos( a ) * 126, v = Math.sin( a ) * 126, c = come( l, 0.6 ), late = come( l, 0.5, 0.35 );
		pen.stroke( kept( 'post', () => upright( 0, - 5, 136, 12, { way: 'shu', seed: 11 } ) ), cx, cy, faint( WHITE, 0.92 ), { to: c } );
		pen.stroke( kept( 'foot', () => level( - 44, 44, 0, 13, { way: 'heng', seed: 21 } ) ), cx, cy + 138, faint( WHITE, 0.92 ), { to: late } );
		pen.stroke( kept( `beam ${ d }`, () => brush( through( [ - u, - v, 0, - 4, u, v ] ), 13.4, 'sweep', 17 ) ), cx, cy, WHITE, { to: c } );
		for ( const [ side, n ] of [ [ - 1, read( f.now ) ], [ 1, read( f.against ?? 0 ) ] ] as const ) pen.with( { solid: late, x: cx + side * u, y: cy + side * v }, () => {

			for ( const s of [ - 1, 1 ] ) pen.stroke( kept( `cord ${ s }`, () => brush( through( [ 0, 0, s * 15, 25, s * 33, 52 ] ), 3, 'wire', 5 + s ) ), 0, 0, faint( WHITE, 0.7 ), { halo: 0.4 } );
			pen.stroke( kept( `pan ${ side }`, () => brush( through( [ - 40, 50, - 22, 61, 0, 64.6, 22, 61, 40, 50 ] ), 9.4, 'arc', 13 + side ) ), 0, 0, WHITE );
			pen.write( String( Math.round( n ) ), 0, 45, { face: HAND, size: 27, ink: WHITE, align: 'middle' } );

		} );

	} } );

	// ---- words and things

	const said = ( pen: Pen, f: Words, l: Life, wide = 250, align = 0, large = false ): Block | null => {

		if ( f.coming !== undefined && read( f.coming ) ) return thinking( pen, f, align );
		const s = l.text, upto = Math.min( come( l, 0.7 ), ease( 0, 0.5, l.written ) );
		if ( ! s ) return null;
		if ( f.sort === 'name' ) return text( pen, s, large ? 54 : 32, WHITE, { face: BRUSH, upto, track: 2, dry: 0.5 } );
		if ( f.sort === 'section' ) return { w: LINE, h: 52, draw: ( x, y ) => { pen.write( s, x, y + 41, { face: BRUSH, size: 29, ink: faint( WHITE, 0.96 ), upto, track: 2, dry: 0.4 } ); } };
		if ( f.sort === 'aside' ) return text( pen, s, large ? 18 : 17, faint( WHITE, 0.78 ), { upto } );
		if ( f.sort === 'speech' ) {

			const by = f.by === undefined ? '' : read( f.by );
			return column( [ by ? text( pen, by, large ? 32 : 30, GOLD, { face: BRUSH, upto } ) : null, wrapped( pen, by ? s : own.quotes.join( s ), by ? large ? 22 : 27 : 21, WHITE, by && ! large ? 800 : wide, clamp( l.written / ( 0.4 + s.length * 0.035 ) ), align ) ], 8, align );

		}
		return wrapped( pen, s, large ? 21 : 19, WHITE, wide, upto, align );

	};
	/** While the words are being thought of: three drops of ink, each swelling in its turn. */
	const thinking = ( pen: Pen, f: Words, align: number ): Block => column( [ f.by === undefined ? null : text( pen, read( f.by ), 30, GOLD, { face: BRUSH } ), { w: 72, h: 30, draw: ( x, y ) => {

		for ( let i = 0; i < 3; i ++ ) { const q = 0.5 + 0.5 * Math.sin( pen.clock * 4.4 - i * 1.1 ); pen.picture( 'speck', x + 12 + i * 24, y + 15, 17, faint( WHITE, 0.3 + 0.65 * q ), { grown: 0.86 + 0.2 * q } ); }

	} } ], 8, align );

	const counted = ( pen: Pen, f: Thing, l: Life, size: number ): Block => {

		const n = f.count === undefined ? '' : String( Math.round( read( f.count ) ) ), of = f.of === undefined ? '' : `/${ read( f.of ) }`, short = f.of !== undefined && Number( n ) < read( f.of );
		return row( [ icon( pen, read( f.picture ), size, WHITE ), row( [ n ? text( pen, n, size * 0.74, mix( short ? RED : WHITE, GOLD, short ? 0 : l.rose ) ) : null, of ? text( pen, of, size * 0.58, faint( WHITE, 0.9 ) ) : null ], 1, 1 ) ], 7 );

	};
	/** A thing laid before the reader: its picture painted large, stroke after stroke, in as many touches as its small one. */
	const painted = ( pen: Pen, l: Life ): Block | null => {

		const name = l.picture, art = PICTURES[ name ];
		if ( ! name || ! art ) return null;
		const k = 220 / 32, of = art.marks.map( ( [ way, width, ...line ], i ) => ( { bare: way === 'paper', stroke: kept( `painted ${ name } ${ i }`, () => brush( through( line.map( ( v ) => v * k ), 2 ), width * k * 0.94, way === 'paper' ? 'wire' : way, hand( name ) + i * 17 ) ) } ) );
		const all = of.reduce( ( t, s ) => t + s.stroke.length, 0 ), upto = Math.min( come( l, 0.8, 0.1 ), clamp( l.written / 0.55 ) ) * all;
		return { w: 320, h: 232, draw: ( x, y ) => {

			let past = 0;
			for ( const { bare, stroke } of of ) {

				const to = clamp( ( upto - past ) / stroke.length );
				past += stroke.length;
				if ( to > 0 ) pen.stroke( stroke, x, y + 4, bare ? PAGE : WHITE, { to, dry: bare ? 0 : 0.24, halo: 0 } );

			}

		} };

	};
	/** What is being written, over a line of the brush. */
	const writing = ( pen: Pen, f: Entry, l: Life ): Block => ( { w: 720, h: 50, draw: ( x, y ) => {

		const s = read( f.text ), size = 24, at = [ ...s ].slice( 0, read( f.caret ) ).join( '' ), from = x + 14, to = Math.max( 0, pen.long( s, { face: HAND, size } ) - 680 );
		pen.stroke( kept( 'entry', () => level( 0, 720, 0, 4, { way: 'sweep', seed: 23, bend: 2, rise: 0 } ) ), x, y + 44, faint( WHITE, 0.7 ), { to: come( l, 0.5 ), halo: 0.8 } );
		pen.write( s || f.hint, from - to, y + 31, { face: HAND, size, ink: faint( WHITE, s ? 1 : 0.5 ) } );
		if ( Math.sin( pen.clock * 6 ) > - 0.2 ) pen.stroke( kept( 'caret', () => upright( 0, - 13, 13, 3, { way: 'shu', seed: 7 } ) ), from - to + pen.long( at, { face: HAND, size } ) + 3, y + 23, GOLD, { halo: 0.4 } );

	} } );

	// ---- choices

	/** Places for things: the things alone, and a drop of ink where nothing lies. The place itself is seen while something is carried that may go there, or under the pointer. */
	const cells = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const quick = f.sort === 'quick', low = g.where.at === 'rim', across = quick || of.length < 6 ? of.length : Math.round( Math.sqrt( of.length * 1.5 ) ), k = low ? 0.78 : 1, step = 96 * k, named = of.some( ( o ) => o.name ), keyed = of.some( ( o ) => o.key ), down = step + ( named ? 22 : 0 ), above = keyed ? 22 : 0;
		return { w: across * step, h: above + Math.ceil( of.length / across ) * down, draw: ( x, y ) => {

			const last: ( () => void )[] = [];
			of.forEach( ( o, i ) => {

				const q = l.of.get( o.id )!, cx = x + ( i % across + 0.5 ) * step + shaken( q ), cy = y + above + Math.floor( i / across ) * down + step / 2, c = come( l, 0.4, ( i % across + Math.floor( i / across ) ) * 0.025 ), lies = o.holds!();
				pen.hit( g.take( f, o.id ), cx - step / 2, cy - step / 2, step, step );
				pen.with( { solid: c * ( 1 - 0.55 * q.shut ) }, () => {

					pen.with( { x: cx, y: cy, large: k }, () => {

						if ( q.pointed + q.open > 0.01 ) pen.stroke( wash( i ), 0, 0, mix( faint( WHITE, 0.17 * q.pointed ), faint( GOLD, 0.2 + 0.14 * q.pointed ), q.open ), { halo: 0 } );
						if ( q.chosen > 0.01 ) pen.stroke( ringed( o.id ), 0, 0, GOLD, { to: q.chosen > 0.985 ? 1 : q.chosen } );

					} );
					if ( ! lies ) pen.picture( 'speck', cx, cy, 15 * k, faint( WHITE, 0.34 * ( 1 - q.open ) ), { halo: low ? 0.6 : 0 } );
					// what has just been put here settles
					const fresh = 1 - ease( 0, 0.3, q.since );
					if ( lies ) pen.picture( read( lies.picture ), cx, cy, 60 * k, faint( mix( WHITE, GOLD, q.chosen * 0.35 ), ( 1 - 0.75 * q.held ) * ( 1 - 0.5 * fresh ) ), { dry: 0.4, grown: 1 + 0.06 * q.pointed + 0.3 * fresh } );
					const n = lies?.count === undefined ? 1 : read( lies.count );
					if ( lies && n > 1 ) pen.write( String( n ), cx + 45 * k, cy + 43 * k, { face: HAND, size: low ? 17 : 19, ink: faint( WHITE, 1 - 0.75 * q.held ), align: 'right' } );
					if ( o.name ) pen.write( o.name, cx, cy + step / 2 + 12, { face: HAND, size: 17, ink: faint( WHITE, ( 0.62 + 0.38 * q.open ) * ( 1 - ease( 0, 0.2, q.refused ) ) ), align: 'middle' } );
					if ( o.key ) pen.write( read( o.key ).text, cx, cy - step / 2 - 2, { face: HAND, size: 17, ink: faint( mix( WHITE, GOLD, q.chosen ), ( low ? 0.8 : 0.62 ) + ( low ? 0.2 : 0.38 ) * q.chosen ), align: 'middle' } );

				} );
				// (why not, in the place of its name, where nothing else can be)
				if ( q.refused > 0 ) last.push( () => pen.with( { solid: ease( 0, 0.3, q.refused ) }, () => { pen.write( q.why, cx, o.name ? cy + step / 2 + 12 : of.length > across ? cy - step / 2 - 2 : cy + step / 2 + 15, { face: HAND, size: 18, ink: mix( WHITE, RED, 0.5 ), align: 'middle' } ); } ) );

			} );
			last.forEach( ( d ) => d() );

		} };

	};

	/** The touch of the brush before the line that is pointed at: on a page it stands outside the column, whose words keep to its edge. */
	const touch = ( pen: Pen, i: number, x: number, y: number, on: number ): void => {

		if ( on > 0.02 ) pen.stroke( kept( `line ${ i % 5 }`, () => brush( through( [ 0, 1.6, 9, - 0.6, 22, 0 ] ), 6.4, 'lead', 7 + i % 5 * 9 ) ), x + 2, y, GOLD, { to: on } );

	};

	/** What might be said or done, each on a line of its own; a word more beside it. */
	const lines = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const pictures = of.some( ( o ) => o.picture ), keyed = of.some( ( o ) => o.key ), high = 46, from = pictures ? 54 : keyed ? 46 : 0, before = keyed && ! pictures ? 0 : - 34, size = g.where.at === 'page' ? 22 : 26, rows = of.map( ( o ) => ( { o, name: pen.long( o.name, { face: HAND, size } ), note: o.note === undefined ? '' : read( o.note ) } ) );
		const names = Math.max( 0, ...rows.map( ( r ) => r.name ) ), after = ( name: number ) => pictures || rows.every( ( r ) => r.note ) ? Math.max( 174, from + names + 26 ) : from + name + 18;
		const w = Math.max( 0, ...rows.map( ( r ) => r.note ? after( r.name ) + pen.long( r.note, { face: HAND, size: 17 } ) : from + r.name ) );
		return { w, h: of.length * high, draw: ( x, y ) => rows.forEach( ( { o, name, note }, i ) => {

			const q = l.of.get( o.id )!, c = come( l, 0.4, 0.05 + Math.min( i, 14 ) * 0.05 ), ly = y + i * high, tone = mix( faint( WHITE, 0.86 - 0.4 * q.low + 0.14 * q.pointed ), GOLD, Math.max( q.chosen, keyed ? q.pointed : 0 ) );
			pen.hit( g.take( f, o.id ), x + before - 6, ly, w - before + 26, high );
			pen.with( { solid: c, x: ( 1 - c ) * - 10 + shaken( q ) }, () => {

				if ( o.picture ) pen.picture( o.picture, x + 20, ly + 23, 34, tone, { dry: 0.35, grown: 1 + 0.06 * q.pointed } );
				if ( o.key ) seal( pen, read( o.key ), 0.72 - 0.3 * q.low + 0.28 * q.pointed ).draw( x, ly + 8 ); else touch( pen, i, x + before, ly + 23, q.pointed );
				pen.write( o.name, x + from, ly + 31, { face: HAND, size, ink: tone } );
				const more = q.refused > 0 ? q.why : note;
				if ( more ) pen.write( more, x + after( name ), ly + 30, { face: HAND, size: 17, ink: q.refused > 0 ? mix( WHITE, RED, 0.5 ) : mix( WHITE, GOLD, 0.45 ) } );

			} );

		} ) };

	};

	/** The pages of a book by their names, the open one written large, between the keys that turn them. */
	const pages = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const size = 38, few = 0.7, gap = 40, wide = of.map( ( o ) => pen.long( o.name, { face: BRUSH, size, track: 2 } ) ), full = of.map( ( o, i ) => wide[ i ] * ( few + ( 1 - few ) * l.of.get( o.id )!.chosen ) ), from = f.turns ? 30 + gap * 0.7 : 0;
		return { w: full.reduce( ( t, w ) => t + w + gap, - gap ) + 2 * from, h: 46, draw: ( x, y ) => {

			let ox = x + from;
			f.turns?.forEach( ( k, i ) => seal( pen, read( k ), 0.7 * come( l, 0.4 ) ).draw( i ? x + full.reduce( ( t, w ) => t + w + gap, - gap ) + from + gap * 0.7 : x, y + 9 ) );
			of.forEach( ( o, i ) => {

				const q = l.of.get( o.id )!, w = full[ i ];
				pen.hit( g.take( f, o.id ), ox - gap / 2, y - 4, w + gap, 54 );
				pen.write( o.name, ox, y + 37, { face: BRUSH, size, track: 2, grown: few + ( 1 - few ) * q.chosen, ink: faint( mix( WHITE, GOLD, q.pointed * ( 1 - q.chosen ) ), 0.62 + 0.38 * Math.max( q.chosen, q.pointed ) ), upto: come( l, 0.4, i * 0.05 ), dry: 0.4 } );
				ox += w + gap;

			} );

		} };

	};

	/** What can be done on a page, each with its key; held down, what cannot be taken back. */
	const foot = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => row( of.map( ( o ): Block => {

		const q = l.of.get( o.id )!, key = o.key ? seal( pen, read( o.key ), 0.8 + 0.2 * q.pointed, q.press ) : null, name = text( pen, o.name, 20, mix( faint( WHITE, 0.86 - 0.4 * q.low ), GOLD, q.pointed ) ), b = row( [ key, name ], 10 );
		return { ...b, draw: ( x, y ) => { pen.hit( g.take( f, o.id ), x - 12, y - 8, b.w + 24, b.h + 16 ); b.draw( x, y ); } };

	} ), 34 );

	// ---- what can be set, a line each: its name, and from FIELD on what sets it

	/** The line itself: a band of thin ink while it is in hand. */
	const line = ( pen: Pen, name: string, l: Life, i: number, x: number, y: number, on: number, off: number, draw: ( tone: number ) => void ): void => {

		const c = come( l, 0.4, Math.min( i, 16 ) * 0.02 );
		if ( on > 0.01 ) pen.stroke( kept( `band ${ i % 4 }`, () => level( - 22, LINE + 22, 0, HIGH - 4, { way: 'pool', seed: 13 + i % 4 * 9, bend: 1, rise: 0.6 } ) ), x, y + HIGH / 2, faint( WHITE, 0.11 * on * c ), { halo: 0 } );
		touch( pen, i, x - 38, y + HIGH / 2, on * c );
		pen.with( { solid: c * ( 1 - 0.55 * off ) }, () => {

			pen.write( name, x, y + HIGH / 2 + 7.6, { face: HAND, size: 22, ink: faint( WHITE, 0.86 + 0.14 * on ) } );
			draw( 0.86 + 0.14 * on );

		} );

	};
	const slider = ( pen: Pen, g: Group, f: Amount, l: Life, i: number ): Block => {

		const long = 300, track = kept( `set ${ i % 5 }`, () => level( 0, long, 0, 8, { way: 'bar', seed: 31 + i % 5 * 17, bend: 1.2, rise: 0.5 } ) ), knob = kept( `knob ${ i % 5 }`, () => brush( through( [ - 6, - 7, - 1, - 0.6, 5, 7 ] ), 14, 'dian', 13 + i % 5 * 7 ) ), most = read( f.most );
		return { w: LINE, h: HIGH, draw: ( x, y ) => {

			const my = y + HIGH / 2, fx = x + FIELD, tone = mix( faint( WHITE, 0.94 ), GOLD, l.pointed );
			pen.hit( g.slide( f, fx, long ), x - 40, y, LINE + 60, HIGH );
			line( pen, f.name, l, i, x, y, l.pointed, 0, ( solid ) => {

				pen.stroke( track, fx, my, faint( WHITE, 0.24 ), { dry: 0.26, halo: 0.6 } );
				pen.stroke( track, fx, my, tone, { to: l.now } );
				if ( f.standard !== undefined ) pen.stroke( kept( 'standard', () => upright( 0, - 4, 4, 2.6, { way: 'shu', seed: 9 } ) ), fx + f.standard / most * long, my - 14, faint( WHITE, 0.5 ), { halo: 0.3 } );
				pen.stroke( knob, fx + l.now * long, my, tone );
				pen.write( `${ Math.round( ( read( f.now ) + ( f.from ?? 0 ) ) * 100 ) / 100 }${ f.unit ?? '' }`, x + LINE, my + 7, { face: HAND, size: 21, ink: faint( WHITE, solid ), align: 'right' } );

			} );

		} };

	};
	/** One of a few, between two arrows, and under it as many short strokes as there are to choose from. */
	const setting = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[], i: number ): Block => ( { w: LINE, h: HIGH, draw: ( x, y ) => {

		const my = y + HIGH / 2, fx = x + FIELD, wide = LINE - FIELD, n = Math.max( 0, of.findIndex( ( o ) => o.id === f.chosen() ) ), now = of[ n ], q = l.of.get( now.id )!, on = Math.max( ...of.map( ( o ) => l.of.get( o.id )!.pointed ) ), why = of.find( ( o ) => l.of.get( o.id )!.refused > 0 );
		pen.hit( g.take( f, now.id ), x - 40, y, LINE + 60, HIGH );
		line( pen, f.name!, l, i, x, y, on, q.low, ( solid ) => {

			for ( const side of [ - 1, 1 ] ) {

				const o = of[ n + side ], cx = side < 0 ? fx + 14 : fx + wide - 14, over = o ? l.of.get( o.id )!.pointed : 0;
				if ( o ) pen.hit( g.take( f, o.id ), cx - 26, y, 52, HIGH );
				pen.stroke( kept( `turn ${ side }`, () => brush( through( [ - side * 4.4, - 8, side * 4, 0, - side * 4.4, 8 ] ), 4.4, 'arc', 9 + side ) ), cx, my, mix( faint( WHITE, o ? 0.8 : 0.22 ), GOLD, over ), { halo: 0.5 } );

			}
			const cx = fx + wide / 2, step = Math.min( 26, ( wide - 90 ) / of.length ), away = why ? 1 : 0;
			pen.write( why ? l.of.get( why.id )!.why : now.name, cx, my + 4, { face: HAND, size: why ? 18 : 21, ink: why ? mix( WHITE, RED, 0.5 ) : faint( mix( WHITE, GOLD, q.pointed ), solid ), align: 'middle' } );
			if ( ! away ) of.forEach( ( o, j ) => { const lit = l.of.get( o.id )!.chosen; pen.stroke( kept( `dash ${ Math.round( step ) } ${ j % 3 }`, () => level( - step * 0.34, step * 0.34, 0, 3.4, { way: 'heng', seed: 7 + j % 3 * 5, bend: 0.3, rise: 0.2 } ) ), cx + ( j - ( of.length - 1 ) / 2 ) * step, my + 16, mix( faint( WHITE, 0.3 ), GOLD, lit ), { halo: 0.3 } ); } );

		} );

	} } );
	/** The keys of an act, each a seal that waits for another when it is taken; the first line carries the names of the columns. */
	const keys = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[], i: number ): Block => {

		const first = g.facts.findIndex( ( q ) => q.is === 'choice' && q.sort === 'keys' ) === i, head = first ? 26 : 0, wide = ( LINE - FIELD ) / of.length;
		return { w: LINE, h: HIGH + head, draw: ( x, y ) => {

			if ( first ) of.forEach( ( o, j ) => pen.write( o.name, x + FIELD + ( j + 0.5 ) * wide, y + 14, { face: HAND, size: 17, ink: faint( WHITE, 0.66 * come( l, 0.4 ) ), align: 'middle' } ) );
			y += head;
			const on = Math.max( ...of.map( ( o ) => l.of.get( o.id )!.pointed ) );
			line( pen, f.name!, l, i, x, y, on, 0, () => of.forEach( ( o, j ) => {

				const q = l.of.get( o.id )!, cx = x + FIELD + ( j + 0.5 ) * wide, my = y + HIGH / 2, k = read( o.key! ), waits = q.chosen;
				pen.hit( g.take( f, o.id ), cx - wide / 2, y, wide, HIGH );
				if ( waits > 0.5 ) { pen.write( read( o.note ?? '' ), cx, my + 6.5, { face: HAND, size: 18, ink: faint( GOLD, 0.65 + 0.35 * Math.sin( pen.clock * 5 ) ), align: 'middle' } ); return; }
				if ( k.text || k.picture ) { const b = seal( pen, k, 0.82 + 0.18 * q.pointed, 0, mix( WHITE, GOLD, q.pointed ) ); b.draw( cx - b.w / 2, my - 15 ); } else pen.picture( 'speck', cx, my, 13 + 5 * q.pointed, mix( faint( j ? WHITE : RED, j ? 0.4 : 0.9 ), GOLD, q.pointed ), { halo: 0.4 } );

			} ) );

		} };

	};

	/** A land drawn with the brush, its places on it with their names, the player, and where they are going. */
	const PIGMENTS: Record<Pigment, Colour> = { ink: WHITE, water: SORTS.water };
	const map = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => ( { w: pen.width, h: pen.height, draw: () => {

		const land = f.land!, { view } = g, { touches, unit } = chart( land ), [ hx, hy, turn ] = land.here?.() ?? [ land.wide / 2, land.high / 2, 0 ], [ ox, oy ] = view.place( 0, 0 ), large = view.large * unit;
		// (the world under it goes further back than under a page of words, and all of it: beyond the land's window too)
		pen.with( { pane: WHOLE }, () => pen.stroke( kept( `under ${ Math.round( pen.width ) }`, () => brush( through( [ - 700, 0, pen.width + 500, 0 ], 40 ), 2400, 'pool', 3 ) ), 0, pen.height / 2, faint( PAGE, 0.6 ), { halo: 0 } ) );
		// (its lines of equal height stand as far apart, whatever land it is)
		const step = [ 5, 10, 20, 50, 100, 200 ].find( ( s ) => s * view.large * land.wide / 1400 > 9 ) ?? 200;
		pen.terrain( land, ox, oy, view.large, WHITE, { from: [ hx, hy ], reach: ease( 0, 1.5, l.age ) * land.wide * 1.25, shade: 0.28, lines: 1, step } );
		pen.with( { x: ox, y: oy, large }, () => {

			// (it comes outwards from where the player is)
			for ( const t of touches ) {

				const seen = known( land, t.at ), late = 0.25 + Math.min( 1, Math.hypot( t.at[ 0 ] - hx, t.at[ 1 ] - hy ) / land.wide );
				if ( seen > 0.02 ) pen.stroke( t.stroke, t.x, t.y, faint( PIGMENTS[ t.of ], t.strong * seen ), { to: ease( late, late + 0.45, l.age ), halo: t.of === 'ink' ? 0.9 : 0.4 } );

			}

		} );
		const c = come( l, 0.5, 0.5 ), seen = of.map( ( o ) => ( { o, where: read( o.at! ) } ) ).filter( ( s ) => known( land, s.where ) >= 0.3 ).map( ( { o, where } ) => ( { o, p: view.place( where[ 0 ], where[ 1 ] ) } ) );
		const boxes: { x: number; y: number; w: number; h: number; solid: number }[] = seen.map( ( { p } ) => ( { x: p[ 0 ] - 16, y: p[ 1 ] - 16, w: 32, h: 32, solid: 1 } ) );
		for ( const { o, p: [ px, py ] } of seen ) {

			const q = l.of.get( o.id )!, size = 30, wide = pen.long( o.name, { face: HAND, size: 17 } ), on = Math.max( q.pointed, q.chosen );
			// (its name stands where no picture and no earlier name does; what is pointed at or chosen is always named)
			const name = { x: px - wide / 2, y: py + 19, w: wide, h: 19 }, gap = ( b: typeof name ) => Math.max( b.x - name.x - name.w, name.x - b.x - b.w, b.y - name.y - name.h, name.y - b.y - b.h ), free = boxes.reduce( ( t, b ) => Math.min( t, 1 - b.solid * ( 1 - ease( - 3, 3, gap( b ) ) ) ), 1 ), named = Math.max( free, on );
			boxes.push( { ...name, solid: named } );
			pen.hit( g.take( f, o.id ), px - 27, py - 24, 54, 62 );
			pen.with( { solid: c }, () => {

				pen.with( { x: px, y: py, large: 0.72 }, () => pen.stroke( wash( hand( o.id ) ), 0, 0, faint( PAGE, 0.6 ), { halo: 0 } ) );
				if ( named > 0.02 ) pen.stroke( kept( `named ${ Math.round( wide / 12 ) }`, () => level( - wide / 2 - 14, wide / 2 + 14, 0, 26, { way: 'pool', seed: 7, bend: 0, rise: 0 } ) ), px, py + 28, faint( PAGE, 0.5 * named ), { halo: 0 } );
				pen.picture( o.picture ?? 'none', px, py, size, mix( WHITE, GOLD, on ), { dry: 0.3, grown: 1 + 0.1 * q.pointed } );
				if ( q.chosen > 0.01 ) pen.stroke( ringed( o.id, 27 ), px, py, GOLD, { to: q.chosen > 0.985 ? 1 : q.chosen } );
				pen.write( o.name, px, py + 34, { face: HAND, size: 17, ink: faint( mix( WHITE, GOLD, on ), named ), align: 'middle' } );

			} );

		}
		const flag = land.flag?.();
		if ( flag ) { const [ px, py ] = view.place( flag[ 0 ], flag[ 1 ] ); pen.with( { solid: c }, () => pen.picture( 'flag', px + 9, py - 14, 36, GOLD, { dry: 0.2 } ) ); }
		if ( land.here ) {

			// the player: a touch of gold that points where they look
			const [ px, py ] = view.place( hx, hy ), d = Math.round( turn * 18 / Math.PI ), a = d * Math.PI / 18, u = Math.cos( a ), v = Math.sin( a );
			pen.with( { solid: c }, () => pen.stroke( kept( `here ${ d }`, () => brush( through( [ - 13 * u, - 13 * v, 18 * u, 18 * v ] ), 18, 'wedge', 5 ) ), px, py, GOLD, { halo: 1 } ) );

		}

	} } );

	/** What the page is for, one thing to do: its name written large on a broad stroke, which fills with gold while it is held down. */
	const deed = ( pen: Pen, g: Group, f: Choice, l: Life, o: Option ): Block => ( { w: 340, h: 96, draw: ( x, y ) => {

		const q = l.of.get( o.id )!, cx = x + 170 + shaken( q ), cy = y + 36, half = Math.max( 92, pen.long( o.name, { face: BRUSH, size: 44 } ) / 2 + 52 ), s = kept( `act ${ o.id }`, () => level( - half, half, 0, 62, { way: 'sweep', seed: hand( o.id ), bend: 2, rise: 1.4 } ) ), can = 1 - q.low;
		pen.hit( g.take( f, o.id ), cx - half - 6, cy - 38, 2 * half + 12, 76 );
		pen.with( { solid: come( l, 0.4, 0.2 ) }, () => {

			pen.stroke( s, cx, cy, faint( WHITE, 0.1 + 0.08 * can + 0.1 * q.pointed ), { dry: 0.3, halo: 0 } );
			if ( q.press > 0 ) pen.stroke( s, cx, cy, faint( GOLD, 0.5 ), { to: q.press, halo: 0 } );
			pen.write( o.name, cx, cy + 15, { face: BRUSH, size: 44, ink: mix( faint( WHITE, 0.45 + 0.55 * can ), GOLD, q.pointed * can * ( 1 - q.press ) ), align: 'middle', track: 3, dry: 0.4 } );
			if ( q.refused > 0 ) pen.write( q.why, cx, cy + 60, { face: HAND, size: 18, ink: faint( mix( WHITE, RED, 0.5 ), ease( 0, 0.3, q.refused ) ), align: 'middle' } );

		} );

	} } );

	/** Pictures in a row, and over them what the one in hand is and what it takes. */
	const shelf = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const size = 56, step = 98, head = 88, w = of.length * step;
		return { w, h: head + size + 14, draw: ( x, y ) => {

			// (only one line stands above the row, and why something was refused comes before all)
			const top = of.find( ( o ) => ( l.of.get( o.id )?.pointed ?? 0 ) > 0.4 ), refused = of.find( ( o ) => ( l.of.get( o.id )?.refused ?? 0 ) > 0 );
			of.forEach( ( o, i ) => {

				const q = l.of.get( o.id )!, cx = x + ( i + 0.5 ) * step + shaken( q ), cy = y + head + size / 2, c = come( l, 0.4, i * 0.05 );
				pen.hit( g.take( f, o.id ), x + i * step + 6, y + head - 12, step - 12, size + 24 );
				const tone = mix( faint( WHITE, 0.82 - 0.42 * q.low + 0.18 * q.pointed ), GOLD, q.chosen * 0.35 );
				pen.with( { solid: c, y: ( 1 - c ) * 8 }, () => {

					if ( o.key ) pen.write( read( o.key ).text, cx, cy - 50, { face: HAND, size: 17, ink: faint( mix( WHITE, GOLD, q.chosen ), 0.8 + 0.2 * q.chosen ), align: 'middle' } );
					pen.picture( o.picture ?? 'none', cx, cy, size, tone, { dry: 0.4, grown: 1 + 0.06 * q.pointed } );
					if ( q.chosen > 0.01 ) pen.stroke( ringed( o.id ), cx, cy, GOLD, { to: q.chosen > 0.985 ? 1 : q.chosen } );

				} );
				const show = refused ? Number( refused === o ) : Math.max( top === o ? ease( 0.4, 1, q.pointed ) : 0, top ? 0 : q.chosen );
				if ( show <= 0.01 ) return;
				pen.with( { solid: show }, () => {

					const costs = ( o.costs ?? [] ).map( ( t ) => { const have = read( t.count ?? 0 ), of = read( t.of ?? 0 ), short = have < of; return row( [ icon( pen, read( t.picture ), 26, short ? RED : WHITE ), text( pen, `${ have }/${ of }`, 19, short ? RED : WHITE ) ], 5 ); } );
					const why = q.refused > 0 ? q.why : null, over = row( [ text( pen, o.name, 32, WHITE, { face: BRUSH, track: 1 } ), ...( why ? [ text( pen, why, 19, mix( WHITE, RED, 0.5 ) ) ] : costs ) ], 18 );
					over.draw( x + ( w - over.w ) / 2, y + 8 );

				} );

			} );

		} };

	};

	const options = ( pen: Pen, g: Group, f: Choice, l: Life, i: number ): Block => {

		const of = l.options;
		if ( ! of.length ) return { w: 0, h: 0, draw: () => {} };
		if ( f.sort === 'keys' ) return keys( pen, g, f, l, of, i );
		if ( f.name !== undefined ) return setting( pen, g, f, l, of, i );
		if ( f.land ) return map( pen, g, f, l, of );
		if ( f.sort === 'pages' ) return pages( pen, g, f, l, of );
		if ( f.sort === 'foot' ) return foot( pen, g, f, l, of );
		if ( f.sort === 'act' ) return deed( pen, g, f, l, of[ 0 ] );
		if ( of.some( ( o ) => o.holds ) ) return cells( pen, g, f, l, of );
		return g.where.at === 'page' || ! of.some( ( o ) => o.picture ) ? lines( pen, g, f, l, of ) : shelf( pen, g, f, l, of );

	};

	// ---- the way one looks

	/** A stretch of the horizon: the winds by their names, and what lies that way. */
	const horizon = ( pen: Pen, f: Compass, l: Life ): Block => {

		const wide = 560, half = 1.15, facing = read( f.facing ), c = come( l, 0.6 ), off = ( a: number ) => { const d = ( a - facing ) / ( 2 * Math.PI ); return ( d - Math.round( d ) ) * 2 * Math.PI; }, seen = ( d: number ) => 1 - ease( 0.66, 1, Math.abs( d ) / half );
		return { w: wide, h: 66, draw: ( x, y ) => {

			const mid = x + wide / 2, at = ( d: number ) => mid + d / half * wide / 2;
			for ( let i = 0; i < 24; i ++ ) {

				const d = off( i * Math.PI / 12 ), solid = seen( d ) * c;
				if ( solid <= 0.01 ) continue;
				if ( i % 6 === 0 ) pen.write( f.winds[ i / 3 ], at( d ), y + 26, { face: BRUSH, size: 30, ink: faint( WHITE, solid ), align: 'middle', dry: 0.3 } );
				else if ( i % 3 === 0 ) pen.write( f.winds[ i / 3 ], at( d ), y + 23, { face: HAND, size: 16, ink: faint( WHITE, 0.72 * solid ), align: 'middle' } );
				else pen.stroke( kept( `degree ${ i % 4 }`, () => upright( 0, - 5, 5, 2.8, { way: 'shu', seed: 3 + i % 4 * 7 } ) ), at( d ), y + 17, faint( WHITE, 0.6 * solid ), { halo: 0.6 } );

			}
			pen.stroke( kept( 'horizon', () => level( - wide / 2, wide / 2, 0, 3.4, { way: 'sweep', seed: 13, bend: 1, rise: 0 } ) ), mid, y + 35, faint( WHITE, 0.5 ), { to: c, halo: 0.8 } );
			for ( const b of read( f.of ) ) {

				// (where one is going is never lost sight of: it waits at the end of the stretch)
				const goal = b.sort === 'goal', d = off( b.at ), px = at( clamp( d, - half * 0.94, half * 0.94 ) ), solid = ( goal ? 1 : seen( d ) ) * c;
				if ( solid <= 0.01 ) continue;
				if ( b.sort === 'foe' ) { pen.picture( 'speck', px, y + 48, 17, faint( RED, solid ) ); continue; }
				pen.picture( b.picture ?? 'speck', px, y + 49, 21, faint( goal ? GOLD : WHITE, solid * ( goal ? 1 : 0.8 ) ), { dry: 0.2 } );

			}

		} };

	};

	// ---- with something of the world

	/** The words and bars that go with it. */
	const tag = ( pen: Pen, g: Group, clock: number ): Block => {

		const at = g.facts.findIndex( ( f ) => f.is === 'place' ), f = g.facts[ at ];
		const others = g.facts.map( ( q, i ): Block | null => q.is === 'amount' ? bar( pen, q, g.lives[ i ], 136, 8.4, clock ) : q.is === 'thing' ? counted( pen, q, g.lives[ i ], 26 ) : q.is === 'words' ? said( pen, q, g.lives[ i ] ) : null );
		if ( ! f || f.is !== 'place' ) return column( others, 7, 0.5 );
		const far = f.far === undefined ? '' : `${ Math.round( read( f.far ) ) } ${ own.metres }`, foe = f.sort === 'foe', tone = foe ? mix( WHITE, RED, 0.75 ) : GOLD, turn = g.away ?? Math.PI / 2, d = Math.round( turn * 18 / Math.PI );
		// a flick of the brush towards it
		const flick = kept( `flick ${ d }`, () => { const a = d * Math.PI / 18, c = Math.cos( a ), s = Math.sin( a ); return brush( through( [ - 17 * c, - 17 * s, - 1 * c + 1.8 * s, - 1 * s - 1.8 * c, 17 * c, 17 * s ] ), 12, 'pie', 23 ); } );
		const mark: Block = { w: 38, h: 38, draw: ( x, y ) => pen.stroke( flick, x + 19, y + 19, tone ) };
		if ( foe && g.away !== null ) return mark;
		const name = row( [ text( pen, read( f.name ), 20, WHITE, { upto: come( g.life ) } ), far ? text( pen, far, 17, faint( WHITE, 0.8 ) ) : null ], 8, 1 );
		if ( foe ) return column( [ name, ...others ], 5, 0.5 );
		return column( g.away !== null && Math.sin( g.away ) <= 0.5 ? [ mark, name ] : [ name, ...others, mark ], 4, 0.5 );

	};
	/** What lies on it: where a thing would stand, the one that is held in the eye, and what the keys do to it. */
	const upon = ( pen: Pen, g: Group, clock: number ): Block => {

		const f = g.facts[ 0 ];
		if ( f.is === 'acts' ) {

			const of = read( f.of ), on = of[ 0 ]?.on, block = column( [ on ? text( pen, read( on ), 23, WHITE, { face: BRUSH, upto: come( g.life, 0.4 ), track: 1 } ) : null, ...of.map( ( a ) => act( pen, a ) ) ], 9 );
			return { ...block, pin: [ - 26, block.h / 2 ] };

		}
		return { w: 1, h: 1, pin: [ 0, 0 ], open: true, draw: ( x, y ) => {

			if ( f.is === 'aim' ) {

				// a ring lying on the ground where it would stand
				const s = kept( `ground ${ Math.round( read( f.spread ) ) }`, () => round( 0, 0, read( f.spread ), 8, 31 ) );
				pen.stroke( s, x, y, faint( read( f.fits ) ? GOLD : RED, 0.86 + 0.14 * Math.sin( clock * 3 ) ), { to: come( g.life, 0.6 ), squash: 0.34 } );

			} else if ( f.is === 'place' ) {

				// held between two bows of the brush, which close on it
				const r = 21 + Math.round( 14 * ( 1 - ease( 0, 0.25, g.life.age ) ) );
				for ( const a of [ 0, Math.PI ] ) pen.stroke( bow( r, a - 0.72, a + 0.72, 5.4, 'leaf', 13 ), x, y, faint( WHITE, 0.94 ), { halo: 0.8 } );
				pen.picture( 'speck', x, y, 13, RED );

			}

		} };

	};
	/** All round the picture: the ink that comes in as a body fails, beating as its heart does, and the side a blow came from. */
	const around = ( pen: Pen, g: Group, clock: number ): Block => ( { w: 1, h: 1, draw: () => g.facts.forEach( ( f, i ) => {

		const [ deep, beats, fresh, from ] = pen.edges;
		if ( f.is === 'amount' ) {

			// (twice, close together, and a rest)
			const t = clock * 1.05 % 1;
			pen.edges = [ g.lives[ i ].low * pen.solid, Math.exp( - t * 7 ) + 0.6 * Math.exp( - ( ( t + 0.76 ) % 1 ) * 7 ), fresh, from ];

		} else if ( f.is === 'harm' ) {

			const a = read( f.from ), left = 1 - ease( 0, 1, read( f.since ) / 1.1 ), d = Math.round( a * 12 ) / 12;
			if ( left <= 0 ) return;
			pen.edges = [ deep, beats, left * pen.solid, a ];
			pen.stroke( bow( 168, d - 0.34, d + 0.34, 14, 'leaf', 17 ), pen.width / 2, pen.height / 2, faint( RED, left ), { to: ease( 0, 0.12, read( f.since ) ) } );

		}

	} ) } );

	// ---- on the rim and on a page

	const plain = ( pen: Pen, g: Group, clock: number ): Block => {

		const right = g.where.at === 'rim' && g.where.side.includes( 'right' ), middle = g.where.at === 'rim' && ! g.where.side.includes( 'left' ) && ! right, align = right ? 1 : middle ? 0.5 : 0, paged = g.where.at === 'page';
		const of = g.facts.map( ( f: Fact, i ): Block | null => {

			const l = g.lives[ i ];
			if ( f.is === 'choice' ) return options( pen, g, f, l, i );
			if ( f.is === 'thing' ) return f.sort === 'shown' ? painted( pen, l ) : counted( pen, f, l, 34 );
			if ( f.is === 'amount' ) return f.against !== undefined ? scales( pen, f, l ) : f.set ? slider( pen, g, f, l, i ) : paged ? measured( pen, f, l, clock ) : f.sort === 'body' ? bar( pen, f, l, 330, 16, clock ) : f.sort === 'breath' ? bar( pen, f, l, 236, 7.6, clock ) : need( pen, f, l, clock );
			if ( f.is === 'acts' ) return row( read( f.of ).map( ( a ) => act( pen, a, 0.94 ) ), 30 );
			if ( f.is === 'compass' ) return horizon( pen, f, l );
			if ( f.is === 'entry' ) return writing( pen, f, l );
			return f.is === 'words' ? said( pen, f, l, paged ? 330 : 420, align, paged ) : null;

		} );
		// (what a body wants stands side by side)
		return g.facts.every( ( f ) => f.is === 'thing' && f.sort !== 'shown' || f.is === 'amount' && f.picture !== undefined && ! paged ) ? row( of, 26 ) : column( of, g.facts.some( ( f ) => f.is === 'choice' && f.name !== undefined ) ? 0 : paged ? 14 : 8, align );

	};

	return {
		name: 'ink',
		faces: [ BRUSH, HAND ],
		still: hex( '#0b1119', 0.985 ),
		carried( pen, thing, x, y ) {

			pen.picture( read( thing.picture ), x + 4, y - 4, 54, WHITE, { dry: 0.3 } );

		},
		more( pen, box, from, share, on ) {

			// the same stroke an amount is told by, upright: as much of it inked as is seen, and the rest of its way only for the pointer
			const h = Math.round( box.h ), s = kept( `more ${ h }`, () => upright( 0, 0, h, 5, { way: 'bar', seed: 29, bend: 1.6, rise: 1 } ) ), x = box.x + box.w + 40;
			pen.stroke( s, x, box.y, faint( WHITE, 0.14 * on ), { dry: 0.3, halo: 0 } );
			pen.stroke( s, x, box.y, mix( faint( WHITE, 0.3 ), GOLD, on ), { from, to: from + share, halo: 0.3 } );

		},
		rim: [ 46, 36 ],
		gap: 20,
		block( pen, g, clock ) {

			const { at } = g.where;
			return at === 'edge' ? around( pen, g, clock ) : at === 'on' ? upon( pen, g, clock ) : at === 'over' ? tag( pen, g, clock ) : plain( pen, g, clock );

		},
		told: ( pen, told ) => column( told.map( ( t ) => {

			const seen = Math.min( ease( 0, 0.3, t.age ), 1 - ease( t.stays - 0.7, t.stays, t.age ) ), tone = t.sort === 'bad' ? RED : t.sort === 'good' ? GOLD : WHITE;
			return row( [ t.picture ? icon( pen, t.picture, 28, faint( tone, seen ) ) : null, text( pen, t.text, 20, faint( WHITE, seen ), { upto: ease( 0, 0.5, t.age ) } ), t.count > 1 || t.picture ? text( pen, `+${ t.count }`, 20, faint( GOLD, seen ) ) : null ], 10 );

		} ), 9 ),
		pointer( pen, x, y, on ) {

			pen.stroke( kept( 'pointer', () => brush( through( [ 0, 0, 6, 7, 13, 17 ] ), 9, 'na', 3 ) ), x, y, on ? GOLD : WHITE, { halo: 1 } );

		},
	};

}
