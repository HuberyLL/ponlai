// Ink: words and pictures written with a brush, white on the world, and no frame round anything.
//
// An amount is a stroke with as much ink in it; what goes on is a ring being written; what is chosen
// is ringed in gold; what runs out turns to vermilion from its end. What comes is written, what goes
// fades. A person's name is written large and upright, and what is known of them stands beside it.
import { brush, hand, level, round, through, upright, type Stroke } from '../Brush.ts';
import type { Face } from '../Letters.ts';
import { WHOLE, bow, faint, hex, kept, mix, type Colour, type Pen } from '../Pen.ts';
import { read, type Amount, type Choice, type Fact, type Option, type Thing, type Words } from '../Say.ts';
import { PICTURES } from '../Pictures.ts';
import { chart, dab, known, type Pigment } from './chart.ts';
import { clamp, column, ease, figures, row, space, tree, type Block, type Group, type Life, type Style } from '../Style.ts';

const BRUSH: Face = { family: '"Ma Shan Zheng", "LXGW WenKai GB", serif' }, HAND: Face = { family: '"LXGW WenKai GB", serif', even: true };
const WHITE = hex( '#f4f0e6' ), GOLD = hex( '#efbd62' ), RED = hex( '#ee5a3e' ), DARK = hex( '#141a21' ), PAGE = hex( '#0c121a' );
// the pigments of a painting, thinned
const SORTS: Record<string, Colour> = { food: hex( '#e6b45c' ), water: hex( '#8cc3da' ), rest: hex( '#b9add8' ), warmth: hex( '#e39a6c' ), life: hex( '#a8cf9f' ), guard: hex( '#9fd0dc' ), shots: WHITE };

/** How the land of a map is drawn: how strong its light and shade, and its lines of equal height, 0..1. */
export interface LandLook { shade: number; lines: number }

/** What the style writes of itself, in the reader's language: the marks round what is said aloud, and the metre after a distance. */
export interface OwnWords { quotes: readonly [ string, string ]; metres: string }

export function ink( own: OwnWords, look: LandLook = { shade: 0.28, lines: 1 } ): Style {

	const text = ( pen: Pen, s: string, size: number, colour: Colour, o: { face?: Face; upto?: number; track?: number; dry?: number; upright?: boolean } = {} ): Block => {

		const { face = HAND, track = 0, upright = false } = o;
		return upright ? { w: size, h: [ ...s ].length * ( size + track ) - track, draw: ( x, y ) => { pen.write( s, x + size / 2, y, { face, size, ink: colour, ...o } ); } }
			: { w: pen.long( s, { face, size, track } ), h: size * 1.12, draw: ( x, y ) => { pen.write( s, x, y + size * 0.94, { face, size, ink: colour, ...o } ); } };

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
	const come = ( l: Life, seconds = 0.7, after = 0 ) => ease( after, after + seconds, l.age );
	const beat = ( l: Life, clock: number ) => 1 - 0.38 * l.calls * ( 0.5 + 0.5 * Math.sin( clock * 5.2 ) );

	const bar = ( pen: Pen, f: Amount, l: Life, long: number, thick: number, clock: number, after = 0 ): Block => {

		const s = kept( `bar ${ f.name } ${ long } ${ thick }`, () => level( 0, long, 0, thick, { way: 'bar', seed: hand( f.name ), bend: 1.2, rise: 0.8 } ) );
		const tone = faint( mix( SORTS[ f.sort ] ?? WHITE, RED, l.low ), beat( l, clock ) ), c = come( l, 0.8, after );
		return { w: long, h: thick + 5, draw: ( x, y ) => {

			y += thick / 2 + 2;
			pen.stroke( s, x, y, faint( WHITE, 0.32 ), { to: c, dry: 0.26, halo: 1 } );
			if ( l.was > l.now + 0.004 ) pen.stroke( s, x, y, faint( RED, 0.85 ), { from: l.now, to: l.was, dry: 0.15, halo: 0 } );
			pen.stroke( s, x, y, mix( tone, WHITE, l.rose * 0.6 ), { to: l.now * c } );

		} };

	};
	const tally = ( pen: Pen, f: Amount, l: Life ): Block => {

		// counted by strokes of the brush, as a tally is kept
		const most = read( f.most ), n = Math.round( l.now * most ), step = 7.2;
		return { w: most * step, h: 26, draw: ( x, y ) => {

			for ( let i = 0; i < most; i ++ ) {

				const s = kept( `tally ${ i % 7 }`, () => brush( through( [ 1.4, 0, 0.2 + ( i % 3 ) * 0.4, 10, 0.6, 21 ] ), 3.1, 'needle', 11 + i % 7 * 13 ) );
				const spent = i >= n;
				pen.stroke( s, x + i * step, y + 2, spent ? faint( WHITE, 0.18 ) : mix( WHITE, RED, l.low ), { to: come( l, 0.5, i * 0.012 ), dry: spent ? 0.3 : 0 } );

			}

		} };

	};
	/** An amount told in full: its name, its bar, its number, and what it would come to. */
	const measured = ( pen: Pen, f: Amount, l: Life, clock: number ): Block => {

		const most = read( f.most ), long = 176, off = l.would - l.now, tone = off > 0 === ( f.sort !== 'burden' ) ? GOLD : RED, s = kept( `bar ${ f.name } ${ long } 10`, () => level( 0, long, 0, 10, { way: 'bar', seed: hand( f.name ), bend: 1.2, rise: 0.8 } ) ), sure = Math.abs( off ) * most > 0.3;
		const name = text( pen, f.name, 20, faint( WHITE, 0.86 ) ), line = bar( pen, f, l, long, 10, clock ), n = text( pen, String( Math.round( l.now * most ) ), 20, mix( WHITE, RED, l.low ) ), would = sure ? text( pen, `${ off > 0 ? '+' : '−' }${ Math.abs( Math.round( off * most ) ) }`, 18, tone ) : null;
		return { w: 62 + long + 86, h: 26, draw: ( x, y ) => {

			name.draw( x, y + 1 );
			line.draw( x + 62, y + 5 );
			if ( sure ) pen.stroke( s, x + 62, y + 12, tone, { from: Math.min( l.now, l.would ), to: Math.max( l.now, l.would ), dry: 0.12, halo: 0 } );
			n.draw( x + 62 + long + 12, y );
			would?.draw( x + 62 + long + 46, y + 1 );

		} };

	};
	const enso = ( pen: Pen, r: number, thick: number, share: number, colour: Colour, seed: number, rest = 0.2 ): Block => {

		const s = kept( `enso ${ r } ${ thick } ${ seed }`, () => round( 0, 0, r, thick, seed ) ), side = 2 * r + thick;
		return { w: side, h: side, draw: ( x, y ) => {

			if ( rest ) pen.stroke( s, x + side / 2, y + side / 2, faint( WHITE, rest ), { dry: 0.35 } );
			if ( share > 0 ) pen.stroke( s, x + side / 2, y + side / 2, colour, { to: share } );

		} };

	};
	const over = ( a: Block, b: Block ): Block => ( { w: Math.max( a.w, b.w ), h: Math.max( a.h, b.h ), draw: ( x, y ) => { const w = Math.max( a.w, b.w ), h = Math.max( a.h, b.h ); a.draw( x + ( w - a.w ) / 2, y + ( h - a.h ) / 2 ); b.draw( x + ( w - b.w ) / 2, y + ( h - b.h ) / 2 ); } } );

	const counted = ( pen: Pen, f: Thing, l: Life, size: number ): Block => {

		const n = f.count === undefined ? '' : String( Math.round( read( f.count ) ) ), of = f.of === undefined ? '' : `/${ read( f.of ) }`, short = f.of !== undefined && Number( n ) < read( f.of );
		const tone = mix( WHITE, RED, l.low );
		return row( [ icon( pen, read( f.picture ), size, tone ), row( [ n ? text( pen, n, size * 0.74, mix( tone, GOLD, l.rose ) ) : null, of ? text( pen, of, size * 0.58, faint( WHITE, short ? 0.62 : 0.9 ) ) : null ], 1, 1 ) ], 7 );

	};
	const said = ( pen: Pen, f: Words, l: Life, wide = 250, align = 0, large = false ): Block | null => {

		const s = l.text, upto = Math.min( come( l, 0.7 ), ease( 0, 0.5, l.written ) );
		if ( ! s ) return null;
		if ( f.sort === 'name' ) return text( pen, s, large ? 60 : 32, WHITE, { face: BRUSH, upto, track: 2, dry: 0.5 } );
		// (a page's title stands upright at its edge, as a painting is inscribed)
		if ( f.sort === 'title' ) return text( pen, s, large ? 88 : 30, WHITE, { face: BRUSH, upto, track: large ? 6 : 3, dry: 0.6, upright: large } );
		if ( f.sort === 'aside' ) return text( pen, s, large ? 18 : 17, faint( WHITE, 0.78 ), { upto } );
		if ( f.sort === 'speech' ) {

			const by = f.by === undefined ? '' : read( f.by );
			return column( [ by ? text( pen, by, large ? 32 : 30, GOLD, { face: BRUSH, upto } ) : null, wrapped( pen, by ? s : own.quotes.join( s ), by ? large ? 22 : 28 : 21, WHITE, by && ! large ? 800 : wide, clamp( l.written / ( 0.4 + s.length * 0.035 ) ), align ) ], 8, align );

		}
		return wrapped( pen, s, large ? 21 : 19, WHITE, wide, upto, align );

	};

	/** A thing laid before the reader: its picture painted large, stroke after stroke, in as many touches as its small one. */
	const painted = ( pen: Pen, l: Life ): Block | null => {

		const name = l.picture, art = PICTURES[ name ];
		if ( ! name || ! art ) return null;
		const [ bw, bh ] = art.box ?? [ 32, 32 ], k = Math.min( 300 / bw, 236 / bh ), of = art.marks.map( ( [ way, width, ...line ], i ) => ( { bare: way === 'paper', stroke: kept( `painted ${ name } ${ i }`, () => brush( through( line.map( ( v ) => v * k ), 2 ), width * k * 0.94, way === 'paper' ? 'wire' : way, hand( name ) + i * 17 ) ) } ) );
		const all = of.reduce( ( t, s ) => t + s.stroke.length, 0 ), upto = Math.min( come( l, 0.8, 0.1 ), clamp( l.written / 0.55 ) ) * all;
		return { w: 320, h: 248, draw: ( x, y ) => {

			let past = 0;
			for ( const { bare, stroke } of of ) {

				const to = clamp( ( upto - past ) / stroke.length );
				past += stroke.length;
				if ( to > 0 ) pen.stroke( stroke, x, y + 4 + ( 236 - bh * k ) / 2, bare ? PAGE : WHITE, { to, dry: bare ? 0 : 0.24, halo: 0 } );

			}

		} };

	};

	/** What a person is: the name upright and large at the edge, and beside it, inwards, what is known of them. */
	const person = ( pen: Pen, g: Group, clock: number ): Block => {

		let after = 0.1;
		const left = g.where.at === 'rim' && g.where.side.includes( 'left' ), out = left ? 0 : 1, turned = ( of: ( Block | null )[] ) => left ? of.reverse() : of;
		const name = g.facts.findIndex( ( f ) => f.is === 'words' && f.sort === 'name' ), parts: ( Block | null )[] = [], bag: Block[] = [];
		g.facts.forEach( ( f, i ) => {

			const l = g.lives[ i ];
			if ( i === name ) return;
			if ( f.is === 'amount' ) {

				after += 0.09;
				parts.push( row( turned( [ l.since < 1.4 ? text( pen, String( Math.round( l.now * read( f.most ) ) ), 18, faint( WHITE, 1 - l.since / 1.4 ) ) : null, bar( pen, f, l, 190, 11, clock, after ), icon( pen, f.picture ?? 'none', 30, mix( SORTS[ f.sort ] ?? WHITE, RED, l.low ) ) ] ), 13 ) );

			} else if ( f.is === 'thing' ) bag.push( counted( pen, f, l, 30 ) );
			else if ( f.is === 'words' ) parts.push( said( pen, f, l, 230, out ), f.sort === 'aside' ? space( 1, 6 ) : null );

		} );
		if ( bag.length ) parts.push( space( 1, 4 ), row( bag, 18 ) );
		const title = text( pen, g.lives[ name ]?.text ?? '', 72, WHITE, { face: BRUSH, upright: true, upto: come( g.life, 0.8 ), dry: 0.7, track: 2 } );
		return row( turned( [ column( parts, 12, out ), title ] ), 28, 0 );

	};

	/** Places for things: the things alone, and a drop of ink where nothing lies. The place itself is seen while something is carried that may go there, or under the pointer. */
	const cells = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const across = of.length < 6 ? of.length : Math.round( Math.sqrt( of.length * 1.5 ) ), step = 96, named = of.some( ( o ) => o.name ), down = step + ( named ? 22 : 0 );
		return { w: across * step, h: Math.ceil( of.length / across ) * down, draw: ( x, y ) => {

			const last: ( () => void )[] = [];
			of.forEach( ( o, i ) => {

				const q = l.of.get( o.id )!, shake = Math.sin( q.refused * 26 ) * q.refused * q.refused * 5, cx = x + ( i % across + 0.5 ) * step + shake, cy = y + Math.floor( i / across ) * down + step / 2, c = come( l, 0.4, ( i % across + Math.floor( i / across ) ) * 0.025 );
				const key = g.take( f, o.id ), lies = o.holds!();
				pen.hit( key, cx - step / 2, cy - step / 2, step, step );
				pen.with( { solid: c * ( 1 - 0.55 * q.shut ) }, () => {

					const wash = kept( `wash ${ i % 9 }`, () => brush( through( [ - 35, 1.4, - 12, - 1, 12, 1, 35, - 0.6 ] ), 66, 'pool', 5 + i % 9 * 11 ) );
					if ( q.pointed + q.open > 0.01 ) pen.stroke( wash, cx, cy, mix( faint( WHITE, 0.17 * q.pointed ), faint( GOLD, 0.2 + 0.14 * q.pointed ), q.open ), { halo: 0 } );
					if ( ! lies ) pen.picture( 'speck', cx, cy, 15, faint( WHITE, 0.34 * ( 1 - q.open ) ), { halo: 0 } );
					// what has just been put here settles
					const fresh = 1 - ease( 0, 0.3, q.since );
					if ( lies ) pen.picture( read( lies.picture ), cx, cy, pen.fit( read( lies.picture ), 72, 60 ), faint( mix( WHITE, GOLD, q.chosen * 0.35 ), ( 1 - 0.75 * q.held ) * ( 1 - 0.5 * fresh ) ), { dry: 0.4, grown: 1 + 0.06 * q.pointed + 0.3 * fresh } );
					const n = lies?.count === undefined ? 1 : read( lies.count );
					if ( lies && n > 1 ) pen.write( String( n ), cx + 45, cy + 43, { face: HAND, size: 19, ink: faint( WHITE, 1 - 0.75 * q.held ), align: 'right' } );
					if ( q.chosen > 0.01 ) pen.stroke( kept( `ringed ${ o.id }`, () => round( 0, 0, 44, 5.4, hand( o.id ) ) ), cx, cy, GOLD, { to: q.chosen > 0.985 ? 1 : q.chosen } );
					if ( o.name ) pen.write( o.name, cx, cy + step / 2 + 12, { face: HAND, size: 17, ink: faint( WHITE, ( 0.62 + 0.38 * q.open ) * ( 1 - ease( 0, 0.2, q.refused ) ) ), align: 'middle' } );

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

	/** What might be said or done, each on a line of its own; a word more beside it, and all of those under one another when every line has one. */
	const lines = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const pictures = of.some( ( o ) => o.picture ), keyed = of.some( ( o ) => o.key ), high = 46, from = pictures ? 54 : keyed ? 38 : 0, before = keyed && ! pictures ? 0 : - 34, size = g.where.at === 'page' ? 22 : 27, hurry = f.left === undefined ? null : read( f.left ), head = f.left === undefined ? 0 : 26, rows = of.map( ( o ) => ( { o, name: pen.long( o.name, { face: HAND, size } ), note: o.note === undefined ? '' : read( o.note ) } ) );
		const names = Math.max( 0, ...rows.map( ( r ) => r.name ) ), after = ( name: number ) => pictures || rows.every( ( r ) => r.note ) ? Math.max( FIELD, from + names + 26 ) : from + name + 18;
		const w = Math.max( 0, ...rows.map( ( r ) => r.note ? after( r.name ) + pen.long( r.note, { face: HAND, size: 17 } ) : from + r.name ) );
		return { w, h: head + of.length * high, draw: ( x, y ) => rows.forEach( ( { o, name, note }, i ) => {

			// the time there is to choose: a line of the brush over them, that is used up
			if ( hurry !== null && i === 0 ) pen.stroke( kept( `hurry ${ Math.round( w / 20 ) }`, () => level( from, Math.round( w / 20 ) * 20, 0, 8, { way: 'sweep', seed: 23, bend: 2, rise: 0 } ) ), x, y + 10, mix( WHITE, RED, 1 - ease( 0.1, 0.4, hurry ) ), { to: hurry * come( l ), halo: 0.8 } );
			const q = l.of.get( o.id )!, c = come( l, 0.4, 0.05 + Math.min( i, 14 ) * 0.05 ), ly = y + head + i * high, tone = mix( faint( WHITE, 0.8 - 0.4 * q.low + 0.2 * q.pointed ), GOLD, q.chosen );
			pen.hit( g.take( f, o.id ), x + before - 6, ly, w - before + 26, high );
			pen.with( { solid: c, x: ( 1 - c ) * - 10 + Math.sin( q.refused * 26 ) * q.refused * q.refused * 5 }, () => {

				if ( o.picture ) pen.picture( o.picture, x + 20, ly + 23, pen.fit( o.picture, 40, 34 ), tone, { dry: 0.35, grown: 1 + 0.06 * q.pointed } );
				// its number, and in the number's place a touch of the brush while it is pointed at
				if ( o.key ) pen.write( o.key, x + 10, ly + 30, { face: HAND, size: 17, ink: faint( WHITE, 0.6 * ( 1 - q.pointed ) ), align: 'middle' } );
				touch( pen, i, x + before, ly + 23, q.pointed );
				pen.write( o.name, x + from, ly + 30, { face: HAND, size, ink: tone } );
				// (held down, it is written over in gold)
				if ( q.press > 0 ) pen.write( o.name, x + from, ly + 30, { face: HAND, size, ink: GOLD, upto: q.press } );
				const more = q.refused > 0 ? q.why : note;
				if ( more ) pen.write( more, x + after( name ), ly + 29.4, { face: HAND, size: 17, ink: q.refused > 0 ? WHITE : mix( WHITE, GOLD, 0.45 ) } );

			} );

		} ) };

	};

	/** One line of what can be set: its name, and from FIELD on what sets it. */
	const FIELD = 174, SET = 540;
	const slider = ( pen: Pen, g: Group, f: Amount, l: Life, i: number ): Block => {

		const long = 290, high = 42, track = kept( `set ${ i % 5 }`, () => level( 0, long, 0, 9, { way: 'bar', seed: 31 + i % 5 * 17, bend: 1.4, rise: 0.6 } ) ), dab = kept( `dab ${ i % 5 }`, () => brush( through( [ - 7, - 7, - 1, - 0.6, 6, 7 ] ), 15, 'dian', 13 + i % 5 * 7 ) );
		const most = read( f.most );
		return { w: SET, h: high, draw: ( x, y ) => {

			const my = y + high / 2, c = come( l, 0.5, i * 0.05 ), now = l.now * c, tone = mix( faint( WHITE, 0.94 ), GOLD, l.pointed );
			pen.hit( g.slide( f, x + FIELD, long ), x - 40, y - 5, SET + 50, high + 10 );
			touch( pen, i, x - 34, my, l.pointed );
			pen.with( { solid: c }, () => {

				pen.write( f.name, x, my + 7.6, { face: HAND, size: 22, ink: faint( WHITE, 0.8 + 0.2 * l.pointed ) } );
				pen.stroke( track, x + FIELD, my, faint( WHITE, 0.24 ), { dry: 0.26, halo: 0.6 } );
				pen.stroke( track, x + FIELD, my, tone, { to: now } );
				pen.stroke( dab, x + FIELD + now * long, my, tone );
				pen.write( String( Math.round( l.now * most * 100 ) / 100 ), x + SET, my + 7, { face: HAND, size: 21, ink: faint( WHITE, 0.7 + 0.3 * l.pointed ), align: 'right' } );

			} );

		} };

	};
	const setting = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[], i: number ): Block => {

		const high = 42, size = 21, gap = 32, wide = of.map( ( o ) => pen.long( o.name, { face: HAND, size } ) );
		return { w: SET, h: high, draw: ( x, y ) => {

			const my = y + high / 2, on = Math.max( 0, ...of.map( ( o ) => l.of.get( o.id )!.pointed ) ), c = come( l, 0.5, i * 0.05 );
			touch( pen, i, x - 34, my, on );
			pen.with( { solid: c }, () => {

				pen.write( f.name!, x, my + 7.6, { face: HAND, size: 22, ink: faint( WHITE, 0.8 + 0.2 * on ) } );
				let ox = x + FIELD;
				of.forEach( ( o, j ) => {

					const q = l.of.get( o.id )!, w = wide[ j ], cx = ox + w / 2;
					pen.hit( g.take( f, o.id ), ox - gap / 2, y - 5, w + gap, high + 10 );
					if ( q.chosen > 0.01 ) pen.stroke( kept( `set to ${ o.id } ${ Math.round( w ) }`, () => level( - w / 2 - 16, w / 2 + 16, 0, 38, { way: 'pool', seed: hand( f.name! + o.id ), bend: 1, rise: 1 } ) ), cx, my, faint( GOLD, 0.22 ), { to: q.chosen, halo: 0 } );
					pen.write( o.name, cx, my + 7, { face: HAND, size, ink: mix( faint( WHITE, 0.62 + 0.38 * q.pointed ), GOLD, q.chosen ), align: 'middle' } );
					ox += w + gap;

				} );

			} );

		} };

	};

	/** What leads to what: a branch reaching in from the left, thinner towards its ends, and what the player has is in blossom on it. */
	const branch = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => {

		const { at, deep, wide } = tree( of ), along = 200, down = Math.min( 118, ( pen.height - 130 ) / wide ), reach = 38, trunk = 124;
		// (a branch keeps no rule: each stands a little off its place, the same way every time)
		const place = ( id: string ): [ number, number ] => { const p = at.get( id )!, h = hand( id ); return [ trunk + p.deep * along + reach + ( h % 29 ) - 14, ( p.across + 0.5 ) * down + ( h * 7 % 9 ) - 4 ]; };
		const wood = ( key: string, a: readonly [ number, number ], b: readonly [ number, number ], load: number, gap: number ): Stroke => kept( `bough ${ key }`, () => {

			// one joint on its way, where the brush was pressed and turned
			const h = hand( key ), dx = b[ 0 ] - a[ 0 ], dy = b[ 1 ] - a[ 1 ], long = Math.hypot( dx, dy ), off = ( 8 + h % 9 ) * ( dy > 4 || Math.abs( dy ) <= 4 && h % 2 ? 1 : - 1 ), t = 0.4 + h % 7 * 0.03, j = [ a[ 0 ] + dx * t - dy / long * off, a[ 1 ] + dy * t + dx / long * off ];
			const cut = ( p: readonly [ number, number ], r: number ) => { const d = Math.hypot( j[ 0 ] - p[ 0 ], j[ 1 ] - p[ 1 ] ); return [ p[ 0 ] + ( j[ 0 ] - p[ 0 ] ) * r / d, p[ 1 ] + ( j[ 1 ] - p[ 1 ] ) * r / d ]; };
			return brush( through( [ ...cut( a, gap ), ...j, ...cut( b, reach - 7 ) ] ), 4 + 3.3 * Math.sqrt( load ), 'bough', h );

		} );
		return { w: trunk + deep * along - along + 2 * reach + 20, h: wide * down + 10, draw: ( x, y ) => {

			const last: ( () => void )[] = [];
			for ( const o of of ) {

				const p = place( o.id ), q = l.of.get( o.id )!, { load, deep: d } = at.get( o.id )!, c = come( l, 0.5, d * 0.13 );
				if ( c <= 0 ) continue;
				for ( const from of o.after?.length ? o.after : [ '' ] ) {

					const s = from ? wood( `${ from }>${ o.id } ${ Math.round( down ) }`, place( from ), p, load, reach - 9 ) : wood( o.id, [ p[ 0 ] - trunk - reach, p[ 1 ] + 26 ], p, load + 3, 0 );
					pen.stroke( s, x, y, faint( WHITE, 0.24 ), { to: c, dry: 0.16, halo: 0.6 } );
					if ( q.had > 0 ) pen.stroke( s, x, y, faint( WHITE, 0.94 ), { to: q.had * c } );
					// a twig where it is jointed, once it has grown past there
					if ( q.had > 0.6 && s.length > 60 ) {

						const h = hand( o.id + from ), n = Math.round( s.points.length * ( 0.38 + h % 5 * 0.07 ) ), a = s.points[ n ], b = s.points[ n + 4 ], side = h % 2 ? 1 : - 1, turn = Math.round( ( Math.atan2( b.y - a.y, b.x - a.x ) + side * ( 0.62 + h % 7 * 0.05 ) ) * 20 ) / 20, long = 24 + h % 15;
						const t = kept( `twig ${ turn } ${ long }`, () => { const u = Math.cos( turn ), v = Math.sin( turn ); return brush( through( [ 0, 0, long * 0.5 * u + side * 2.4 * v, long * 0.5 * v - side * 2.4 * u, long * u, long * v ] ), 4.6, 'needle', h ); } );
						pen.stroke( t, x + a.x, y + a.y, faint( WHITE, 0.94 ), { to: ease( 0.6, 1, q.had ) * c, halo: 0.6 } );

					}

				}

			}
			for ( const o of of ) {

				const [ px, py ] = place( o.id ), q = l.of.get( o.id )!, d = at.get( o.id )!.deep, c = come( l, 0.4, 0.15 + d * 0.13 ), shake = Math.sin( q.refused * 26 ) * q.refused * q.refused * 5, cx = x + px + shake, cy = y + py, open = ease( 0.55, 1, q.had ), can = q.low < 0.5 ? 1 : 0;
				pen.hit( g.take( f, o.id ), cx - 40, cy - 38, 80, 80 );
				pen.with( { solid: c }, () => {

					const wash = kept( `wash ${ hand( o.id ) % 9 }`, () => brush( through( [ - 35, 1.4, - 12, - 1, 12, 1, 35, - 0.6 ] ), 66, 'pool', 5 + hand( o.id ) % 9 * 11 ) );
					if ( open < 1 && q.pointed > 0.01 ) pen.stroke( wash, cx, cy, faint( WHITE, 0.17 * q.pointed * ( 1 - open ) ), { halo: 0 } );
					if ( open > 0 ) for ( let i = 0; i < 5; i ++ ) {

						// five petals, each laid down with one press of the brush
						const h = hand( o.id ) + i * 37, a = h % 13 * 0.02 + ( i - 0.25 ) * Math.PI * 2 / 5, r = 20 * ( 0.6 + 0.4 * open ), w = kept( `petal ${ h % 11 }`, () => { const n = 17.6 + h % 11 * 0.25; return brush( through( [ - n, 0.8, - n * 0.3, - 0.6, n * 0.3, 0.6, n, - 0.4 ] ), 2 * n, 'pool', 3 + h % 11 * 7 ); } );
						pen.stroke( w, cx + Math.cos( a ) * r, cy + Math.sin( a ) * r, faint( WHITE, 0.94 * open ), { halo: i ? 0 : 0.8 } );

					}
					const size = pen.fit( o.picture ?? 'none', 54, 47 ), grown = ( 1 + 0.06 * q.pointed ) * ( 1 - 0.16 * open );
					if ( open < 1 ) pen.picture( o.picture ?? 'none', cx, cy, size, faint( WHITE, ( 0.36 + 0.6 * can ) * ( 1 - open ) ), { dry: 0.4, grown } );
					if ( open > 0 ) pen.picture( o.picture ?? 'none', cx, cy, size, faint( DARK, 0.92 * open ), { dry: 0.2, halo: 0, grown } );
					// held down, a ring is written round it; let go too soon it goes back, and once it is learnt it fades
					if ( q.press > 0 ) pen.stroke( kept( `press ${ o.id }`, () => round( 0, 0, 43, 5.6, hand( o.id ) ) ), cx, cy, faint( GOLD, q.had > 0 ? q.press : 1 ), { to: q.had > 0 ? 1 : q.press } );
					pen.write( o.name, cx, cy + 55, { face: HAND, size: 18, ink: faint( mix( WHITE, GOLD, q.chosen ), ( 0.5 + 0.5 * Math.max( can, q.had, q.pointed ) ) * ( 1 - ease( 0, 0.2, q.refused ) ) ), align: 'middle' } );

				} );
				if ( q.refused > 0 ) last.push( () => pen.with( { solid: ease( 0, 0.3, q.refused ) }, () => { pen.write( q.why, cx, cy + 55, { face: HAND, size: 18, ink: mix( WHITE, RED, 0.5 ), align: 'middle' } ); } ) );

			}
			last.forEach( ( d ) => d() );

		} };

	};

	/** A land drawn with the brush, its places on it with their names, the player, and the way they are going. */
	const PIGMENTS: Record<Pigment, Colour> = { ink: WHITE, water: SORTS.water };
	const map = ( pen: Pen, g: Group, f: Choice, l: Life, of: readonly Option[] ): Block => ( { w: pen.width, h: pen.height, draw: () => {

		const land = f.land!, { view } = g, { touches, unit } = chart( land ), [ hx, hy, turn ] = land.here?.() ?? [ land.wide / 2, land.high / 2, 0 ], [ ox, oy ] = view.place( 0, 0 ), large = view.large * unit;
		// (the world under it goes further back than under a page of words, and all of it: beyond the land's window too)
		pen.with( { pane: WHOLE }, () => pen.stroke( kept( `under ${ Math.round( pen.width ) }`, () => brush( through( [ - 700, 0, pen.width + 500, 0 ], 40 ), 2400, 'pool', 3 ) ), 0, pen.height / 2, faint( PAGE, 0.6 ), { halo: 0 } ) );
		pen.terrain( land, ox, oy, view.large, WHITE, { from: [ hx, hy ], reach: ease( 0, 1.5, l.age ) * land.wide * 1.25, ...look, step: 20 } );
		pen.with( { x: ox, y: oy, large }, () => {

			// (it comes outwards from where the player is)
			for ( const t of touches ) {

				const seen = known( land, t.at ), late = 0.25 + Math.min( 1, Math.hypot( t.at[ 0 ] - hx, t.at[ 1 ] - hy ) / land.wide );
				if ( seen > 0.02 ) pen.stroke( t.stroke, t.x, t.y, faint( PIGMENTS[ t.of ], t.strong * seen ), { to: ease( late, late + 0.45, l.age ), halo: t.of === 'ink' ? 0.9 : 0.4 } );

			}

		} );
		const way = land.way?.();
		if ( way ) {

			const line = way.length / 2, at = ( i: number ) => view.place( way[ Math.min( i, line - 1 ) * 2 ], way[ Math.min( i, line - 1 ) * 2 + 1 ] ), gone = ease( 0, 0.9, l.since ) * line, [ a0, b0 ] = [ at( 1 ), at( 2 ) ], long = Math.round( clamp( Math.hypot( b0[ 0 ] - a0[ 0 ], b0[ 1 ] - a0[ 1 ] ) * 0.62, 9, 20 ) );
			for ( let i = 1; i < line - 1; i ++ ) if ( i < gone ) { const a = at( i - 1 ), b = at( i + 1 ), p = at( i ); pen.stroke( dab( Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ), long, 2.6 + long * 0.26 ), p[ 0 ], p[ 1 ], GOLD, { halo: 0.4 } ); }

		}
		const boxes: { x: number; y: number; w: number; h: number; solid: number }[] = [], c = come( l, 0.5, 0.5 );
		for ( const o of of ) {

			const where = read( o.at! );
			if ( known( land, where ) < 0.3 ) continue;
			const q = l.of.get( o.id )!, [ px, py ] = view.place( where[ 0 ], where[ 1 ] ), size = pen.fit( o.picture ?? 'none', 34, 30 ), wide = pen.long( o.name, { face: HAND, size: 17 } ), on = Math.max( q.pointed, q.chosen );
			// (its name stands where no earlier one does; what is pointed at or chosen is always named)
			const name = { x: px - wide / 2, y: py + 19, w: wide, h: 19 }, gap = ( b: typeof name ) => Math.max( b.x - name.x - name.w, name.x - b.x - b.w, b.y - name.y - name.h, name.y - b.y - b.h ), free = boxes.reduce( ( t, b ) => Math.min( t, 1 - b.solid * ( 1 - ease( - 3, 5, gap( b ) ) ) ), 1 ), named = Math.max( free, on );
			boxes.push( { x: px - 16, y: py - 16, w: 32, h: 32, solid: 1 }, { ...name, solid: named } );
			pen.hit( g.take( f, o.id ), px - 27, py - 24, 54, 62 );
			pen.with( { solid: c }, () => {

				const wash = kept( `wash ${ hand( o.id ) % 9 }`, () => brush( through( [ - 35, 1.4, - 12, - 1, 12, 1, 35, - 0.6 ] ), 66, 'pool', 5 + hand( o.id ) % 9 * 11 ) );
				pen.with( { x: px, y: py, large: 0.72 }, () => pen.stroke( wash, 0, 0, faint( PAGE, 0.6 ), { halo: 0 } ) );
				if ( named > 0.02 ) pen.stroke( kept( `named ${ Math.round( wide / 12 ) }`, () => level( - wide / 2 - 14, wide / 2 + 14, 0, 26, { way: 'pool', seed: 7, bend: 0, rise: 0 } ) ), px, py + 28, faint( PAGE, 0.5 * named ), { halo: 0 } );
				pen.picture( o.picture ?? 'none', px, py, size, mix( WHITE, GOLD, on ), { dry: 0.3, grown: 1 + 0.1 * q.pointed } );
				if ( q.chosen > 0.01 ) pen.stroke( kept( `goal ${ o.id }`, () => round( 0, 0, 27, 4.2, hand( o.id ) ) ), px, py, GOLD, { to: q.chosen > 0.985 ? 1 : q.chosen } );
				pen.write( o.name, px, py + 34, { face: HAND, size: 17, ink: faint( mix( WHITE, GOLD, on ), named ), align: 'middle' } );

			} );

		}
		if ( land.here ) {

			// the player: a touch of gold that points where they look
			const [ px, py ] = view.place( hx, hy ), d = Math.round( turn * 18 / Math.PI ), a = d * Math.PI / 18, u = Math.cos( a ), v = Math.sin( a );
			pen.with( { solid: c }, () => pen.stroke( kept( `here ${ d }`, () => brush( through( [ - 13 * u, - 13 * v, 18 * u, 18 * v ] ), 18, 'wedge', 5 ) ), px, py, GOLD, { halo: 1 } ) );

		}

	} } );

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

	/** What the page is for, one thing to do: its name written large on a broad stroke, which fills with gold while it is held down. */
	const act = ( pen: Pen, g: Group, f: Choice, l: Life, o: Option ): Block => ( { w: 340, h: 96, draw: ( x, y ) => {

		const q = l.of.get( o.id )!, cx = x + 170 + Math.sin( q.refused * 26 ) * q.refused * q.refused * 5, cy = y + 36, half = Math.max( 92, pen.long( o.name, { face: BRUSH, size: 44 } ) / 2 + 52 ), s = kept( `act ${ o.id }`, () => level( - half, half, 0, 62, { way: 'sweep', seed: hand( o.id ), bend: 2, rise: 1.4 } ) ), can = 1 - q.low;
		pen.hit( g.take( f, o.id ), cx - half - 6, cy - 38, 2 * half + 12, 76 );
		pen.with( { solid: come( l, 0.4, 0.2 ) }, () => {

			pen.stroke( s, cx, cy, faint( WHITE, 0.1 + 0.08 * can + 0.1 * q.pointed ), { dry: 0.3, halo: 0 } );
			if ( q.press > 0 ) pen.stroke( s, cx, cy, faint( GOLD, 0.5 ), { to: q.press, halo: 0 } );
			pen.write( o.name, cx, cy + 15, { face: BRUSH, size: 44, ink: mix( faint( WHITE, 0.45 + 0.55 * can ), GOLD, q.pointed * can * ( 1 - q.press ) ), align: 'middle', track: 3, dry: 0.4 } );
			if ( q.refused > 0 ) pen.write( q.why, cx, cy + 60, { face: HAND, size: 18, ink: faint( mix( WHITE, RED, 0.5 ), ease( 0, 0.3, q.refused ) ), align: 'middle' } );

		} );

	} } );

	/** Something that is needed, on a line of its own: what it is, how many there are, and of how many. */
	const need = ( pen: Pen, f: Thing, l: Life ): Block | null => {

		const n = read( f.count ?? 0 ), of = read( f.of ?? 0 ), name = read( f.name ), long = 262, short = n < of;
		return name ? { w: long, h: 34, draw: ( x, y ) => {

			pen.picture( read( f.picture ), x + 17, y + 17, pen.fit( read( f.picture ), 35, 31 ), faint( WHITE, short ? 0.6 : 0.95 ), { dry: 0.35 } );
			pen.write( name, x + 50, y + 24.5, { face: HAND, size: 21, ink: faint( WHITE, short ? 0.7 : 0.92 ) } );
			const w = pen.write( `/${ of }`, x + long, y + 24.5, { face: HAND, size: 18, ink: faint( WHITE, 0.75 ), align: 'right' } );
			pen.write( String( n ), x + long - w - 1, y + 24.5, { face: HAND, size: 23, ink: mix( short ? RED : WHITE, GOLD, short ? 0 : l.rose ), align: 'right' } );

		} } : null;

	};

	const options = ( pen: Pen, g: Group, f: Choice, l: Life, i: number ): Block => {

		const of = l.options;
		if ( f.name !== undefined ) return setting( pen, g, f, l, of, i );
		if ( f.land ) return map( pen, g, f, l, of );
		if ( f.sort === 'act' ) return act( pen, g, f, l, of[ 0 ] );
		if ( of.some( ( o ) => o.after ) ) return branch( pen, g, f, l, of );
		if ( of.some( ( o ) => o.holds ) ) return cells( pen, g, f, l, of );
		if ( g.where.at === 'page' || ! of.some( ( o ) => o.picture ) ) return lines( pen, g, f, l, of );
		const size = 56, step = 98, head = 78, w = of.length * step;
		return { w, h: head + size + 36, draw: ( x, y ) => {

			const top = of.find( ( o ) => ( l.of.get( o.id )?.pointed ?? 0 ) > 0.4 );
			// (only one line stands above the row, and why something was refused comes before all)
			const refused = of.find( ( o ) => ( l.of.get( o.id )?.refused ?? 0 ) > 0 );
			of.forEach( ( o, i ) => {

				const q = l.of.get( o.id )!, cx = x + ( i + 0.5 ) * step + Math.sin( q.refused * 26 ) * q.refused * q.refused * 5, cy = y + head + size / 2, c = come( l, 0.4, i * 0.05 );
				pen.hit( g.take( f, o.id ), x + i * step + 6, y + head - 12, step - 12, size + 34 );
				const tone = mix( faint( WHITE, 0.82 - 0.42 * q.low + 0.18 * q.pointed ), GOLD, q.chosen * 0.35 );
				pen.with( { solid: c, y: ( 1 - c ) * 8 }, () => {

					pen.picture( o.picture ?? 'none', cx, cy, pen.fit( o.picture ?? 'none', 66, size ), tone, { dry: 0.4, grown: 1 + 0.06 * q.pointed } );
					if ( q.chosen > 0.01 ) pen.stroke( kept( `ringed ${ o.id }`, () => round( 0, 0, 44, 5.4, hand( o.id ) ) ), cx, cy, GOLD, { to: q.chosen > 0.985 ? 1 : q.chosen } );
					if ( o.key ) pen.write( o.key, cx, cy + size / 2 + 26, { face: HAND, size: 17, ink: faint( WHITE, 0.7 ), align: 'middle' } );

				} );
				const show = refused ? Number( refused === o ) : Math.max( top === o ? ease( 0.4, 1, q.pointed ) : 0, top ? 0 : q.chosen );
				if ( show <= 0.01 ) return;
				pen.with( { solid: show }, () => {

					// what it is and what it takes; refused, why
					const costs = ( o.costs ?? [] ).map( ( t ) => { const have = read( t.count ?? 0 ), of = read( t.of ?? 0 ), short = have < of; return row( [ icon( pen, read( t.picture ), 26, short ? RED : WHITE ), text( pen, String( of ), 20, short ? RED : WHITE ) ], 4 ); } );
					const why = q.refused > 0 ? q.why : null, line = row( [ text( pen, o.name, 32, WHITE, { face: BRUSH, track: 1 } ), ...( why ? [ text( pen, why, 19, WHITE ) ] : costs ) ], 16 );
					const lx = clamp( cx - line.w / 2, x - 60, x + w + 60 - line.w );
					line.draw( lx, y + 12 );

				} );

			} );

		} };

	};

	/** The words and bars that go with something of the world. */
	const tag = ( pen: Pen, g: Group, clock: number ): Block => {

		const at = g.facts.findIndex( ( f ) => f.is === 'place' ), f = g.facts[ at ];
		const others = g.facts.map( ( q, i ): Block | null => {

			const l = g.lives[ i ];
			if ( q.is === 'amount' ) return g.facts.length > 1 ? bar( pen, q, l, 104, 7.6, clock ) : row( [ q.picture ? icon( pen, q.picture, 30, mix( WHITE, RED, l.low ) ) : q.name ? text( pen, q.name, 19, WHITE ) : null, bar( pen, q, l, 112, 9.4, clock ) ], 8 );
			if ( q.is === 'course' ) return over( enso( pen, 30, 5.2, l.now, mix( WHITE, GOLD, ease( 0.9, 1, l.now ) ), hand( q.name ) ), icon( pen, q.picture ?? 'none', 34, WHITE ) );
			if ( q.is === 'thing' ) return counted( pen, q, l, 26 );
			if ( q.is === 'words' ) return said( pen, q, l );
			return null;

		} );
		if ( ! f || f.is !== 'place' ) return column( others, 7, 0.5 );
		const far = f.far === undefined ? '' : `${ Math.round( read( f.far ) ) } ${ own.metres }`, tone = f.sort === 'foe' ? mix( WHITE, RED, 0.75 ) : GOLD, turn = g.away ?? Math.PI / 2, d = Math.round( turn * 18 / Math.PI );
		// a flick of the brush towards it
		const flick = kept( `flick ${ d }`, () => { const a = d * Math.PI / 18, c = Math.cos( a ), s = Math.sin( a ); return brush( through( [ - 13 * c, - 13 * s, - 1 * c + 1.4 * s, - 1 * s - 1.4 * c, 13 * c, 13 * s ] ), 9, 'pie', 23 ); } );
		const mark: Block = { w: 30, h: 30, draw: ( x, y ) => pen.stroke( flick, x + 15, y + 15, tone ) };
		const name = row( [ text( pen, read( f.name ), 20, WHITE, { upto: come( g.life ) } ), far ? text( pen, far, 17, faint( WHITE, 0.8 ) ) : null ], 8, 1 );
		if ( f.sort === 'foe' && g.away === null ) return column( [ name, ...others ], 5, 0.5 );
		return column( g.away !== null && Math.sin( g.away ) <= 0.5 ? [ mark, name ] : [ name, ...others, mark ], 4, 0.5 );

	};

	const eye = ( pen: Pen, g: Group, clock: number ): Block => {

		// beside the eye there is room for two bows of the brush: the first fact on the right, the next on the left
		let side = 1;
		const parts: ( ( x: number, y: number ) => void )[] = [];
		g.facts.forEach( ( f, i ) => {

			const l = g.lives[ i ];
			if ( f.is === 'aim' ) {

				const s = read( f.spread );
				parts.push( ( x, y ) => { for ( let q = 0; q < 4; q ++ ) { const a = q * Math.PI / 2, c = Math.cos( a ), n = Math.sin( a ), k = kept( `aim ${ q }`, () => brush( through( [ 13 * c, 13 * n, 6.4 * c + 0.5 * n, 6.4 * n + 0.5 * c, 0, 0 ] ), 4.4, 'needle', 5 + q ) ); pen.stroke( k, x + c * ( 6 + s ), y + n * ( 6 + s ), WHITE, { halo: 0.55 } ); } } );

			} else if ( f.is === 'amount' || f.is === 'course' ) {

				const right = side > 0, now = l.now, tone = f.is === 'amount' ? faint( mix( SORTS[ f.sort ] ?? WHITE, RED, l.low ), beat( l, clock ) ) : GOLD;
				side = - side;
				const s = right ? bow( 92, 0.62, - 0.62, 6.4, 'bar', hand( f.name ) ) : bow( 92, Math.PI - 0.62, Math.PI + 0.62, 6.4, 'bar', hand( f.name ) );
				parts.push( ( x, y ) => {

					pen.stroke( s, x, y, faint( WHITE, 0.2 ), { dry: 0.3 } );
					if ( l.was > now + 0.004 ) pen.stroke( s, x, y, faint( RED, 0.85 ), { from: now, to: l.was, halo: 0 } );
					pen.stroke( s, x, y, tone, { to: now } );

				} );

			}

		} );
		return { w: 1, h: 1, pin: [ 0, 0 ], open: true, draw: ( x, y ) => parts.forEach( ( p ) => p( x, y ) ) };

	};

	const ground = ( pen: Pen, g: Group, clock: number ): Block => {

		const f = g.facts[ 0 ];
		return { w: 1, h: 1, pin: [ 0, 0 ], open: true, draw: ( x, y ) => {

			if ( f.is === 'aim' ) {

				// a ring lying on the ground where it would stand
				const s = kept( `ground ${ Math.round( read( f.spread ) ) }`, () => round( 0, 0, read( f.spread ), 8, 31 ) );
				pen.stroke( s, x, y, faint( read( f.fits ) ? GOLD : RED, 0.86 + 0.14 * Math.sin( clock * 3 ) ), { to: come( g.life, 0.6 ), squash: 0.34 } );

			} else if ( f.is === 'place' && f.sort === 'lock' ) {

				// held between two bows of the brush
				const r = Math.round( ( g.spot!.r + 10 ) / 3 ) * 3;
				for ( const a of [ 0, Math.PI ] ) pen.stroke( bow( r, a - 0.42, a + 0.42, 5.4, 'leaf', 13 ), x, y, faint( WHITE, 0.9 ), { to: come( g.life, 0.3 ), halo: 0.5 } );

			} else if ( f.is === 'course' ) {

				// a blow on its way: a ring that closes on whom it comes from, red and there when it falls (white till then: red alone is lost in a fire)
				const done = g.lives[ 0 ].now, r = Math.round( ( g.spot!.r + 10 ) * ( 2.1 - 1.1 * done ) / 3 ) * 3;
				pen.stroke( kept( `blow ${ r }`, () => round( 0, 0, r, 8.4, 19 ) ), x, y, mix( faint( WHITE, 0.7 ), RED, ease( 0.55, 0.9, done ) ), { halo: 1 } );

			} else if ( f.is === 'place' ) {

				// where the harm came from: a bow of the brush on that side of the eye
				const a = Math.round( Math.atan2( y - pen.height / 2, x - pen.width / 2 ) * 12 ) / 12;
				pen.stroke( bow( 168, a - 0.36, a + 0.36, 15, 'leaf', 17 ), pen.width / 2, pen.height / 2, RED );

			}

		} };

	};

	const plain = ( pen: Pen, g: Group, clock: number ): Block => {

		const right = g.where.at === 'rim' && g.where.side.includes( 'right' ), middle = g.where.at === 'rim' && ! g.where.side.includes( 'left' ) && ! right, align = right ? 1 : middle ? 0.5 : 0, paged = g.where.at === 'page';
		const of = g.facts.map( ( f: Fact, i ): Block | null => {

			const l = g.lives[ i ];
			if ( f.is === 'choice' ) return options( pen, g, f, l, i );
			// something to use, with its key
			if ( f.is === 'thing' && f.key ) return column( [ over( enso( pen, 30, 5.2, 0, WHITE, hand( f.key ), 0.34 ), icon( pen, read( f.picture ), 34, mix( WHITE, RED, l.low ) ) ), row( [ f.count === undefined ? null : text( pen, String( read( f.count ) ), 19, mix( WHITE, RED, l.low ) ), text( pen, f.key, 17, faint( WHITE, 0.7 ) ) ], 8 ) ], 3, 0.5 );
			if ( f.is === 'thing' && f.sort === 'shown' ) return painted( pen, l );
			if ( f.is === 'thing' && paged && f.of !== undefined ) return need( pen, f, l );
			if ( f.is === 'thing' && ! read( f.picture ) ) return null;
			if ( f.is === 'thing' ) return f.sort === 'held' ? row( [ said( pen, { is: 'words', text: '', sort: 'title' }, Object.assign( Object.create( l ) as Life, { text: read( f.name ), written: 9 } ) ), { w: 96, h: 34, draw: ( x, y ) => pen.picture( read( f.picture ), x + 48, y + 17, 34, WHITE, { dry: 0.35 } ) } ], 16 ) : counted( pen, f, l, 34 );
			if ( f.is === 'amount' && f.sort === 'boss' ) return bar( pen, f, l, 700, 15, clock );
			if ( f.is === 'amount' && f.against !== undefined ) return scales( pen, f, l );
			if ( f.is === 'amount' && f.set ) return slider( pen, g, f, l, i );
			if ( f.is === 'amount' && paged ) return measured( pen, f, l, clock );
			if ( f.is === 'amount' ) return f.pieces ? row( [ f.spare === undefined ? null : text( pen, String( read( f.spare ) ), 20, faint( WHITE, 0.7 ) ), tally( pen, f, l ), text( pen, String( Math.round( l.now * read( f.most ) ) ), 42, mix( WHITE, RED, l.low ), { face: HAND } ) ], 14 )
				: row( [ f.picture ? icon( pen, f.picture, 32, mix( SORTS[ f.sort ] ?? WHITE, RED, l.low ) ) : f.name ? text( pen, f.name, 21, WHITE ) : null, bar( pen, f, l, 250, 13, clock ), text( pen, figures( f, l ), 24, faint( mix( WHITE, RED, l.low ), 0.9 ) ) ], 12 );
			if ( f.is === 'course' && f.sort === 'day' ) {

				// the sun on its way over a line of the brush
				const s: Stroke = kept( 'day', () => level( 0, 210, 0, 3.6, { way: 'sweep', seed: 5, bend: 7, rise: 0 } ) );
				return { w: 210, h: 46, draw: ( x, y ) => {

					const p = s.points[ Math.min( s.points.length - 1, Math.round( l.now * ( s.points.length - 1 ) ) ) ], night = l.now < 0.23 || l.now > 0.77;
					pen.stroke( s, x, y + 38, faint( WHITE, 0.6 ), { to: come( l ) } );
					pen.picture( night ? 'moon' : 'sun', x + p.x, y + 16 + p.y, 27, night ? WHITE : GOLD, { dry: 0.3 } );

				} };

			}
			if ( f.is === 'course' && ! f.picture ) {

				// time alone: a line of the brush that is used up
				const s = kept( 'time', () => level( 0, 300, 0, 5, { way: 'sweep', seed: 23, bend: 2, rise: 0 } ) );
				return { w: 300, h: 14, draw: ( x, y ) => pen.stroke( s, x, y + 7, mix( WHITE, RED, 1 - ease( 0.1, 0.4, l.now ) ), { to: l.now * come( l ), halo: 0.6 } ) };

			}
			if ( f.is === 'course' ) {

				const ready = ease( 0.97, 1, l.now ), left = f.left === undefined ? 0 : read( f.left );
				return column( [ over( enso( pen, 30, 5.2, l.now >= 0.995 ? 1 : l.now, mix( faint( WHITE, 0.75 ), GOLD, ready ), hand( f.name ) ), icon( pen, f.picture ?? 'none', 34, faint( WHITE, 0.55 + 0.45 * ready ) ) ), left > 0.05 ? text( pen, String( Math.ceil( left ) ), 18, WHITE ) : f.key ? text( pen, f.key, 17, faint( WHITE, 0.7 ) ) : space( 1, 19 ) ], 3, 0.5 );

			}
			return f.is === 'words' ? said( pen, f, l, paged ? 330 : 420, align, paged ) : null;

		} );
		const beside = g.facts.every( ( f ) => f.is === 'thing' && f.sort !== 'held' && ! ( paged && f.of !== undefined ) || f.is === 'course' && f.sort !== 'day' );
		return beside ? row( of, 24 ) : column( of, paged ? 14 : 9, align );

	};

	return {
		name: 'ink',
		still: hex( '#0b1119', 0.985 ),
		carried( pen, thing, x, y ) {

			pen.picture( read( thing.picture ), x + 4, y - 4, pen.fit( read( thing.picture ), 66, 54 ), WHITE, { dry: 0.3 } );

		},
		more( pen, box, from, share, on ) {

			// the same stroke an amount is told by, upright: as much of it inked as is seen, and the rest of its way only for the pointer
			const h = Math.round( box.h ), s = kept( `more ${ h }`, () => upright( 0, 0, h, 5, { way: 'bar', seed: 29, bend: 1.6, rise: 1 } ) ), x = box.x + box.w + 26;
			pen.stroke( s, x, box.y, faint( WHITE, 0.14 * on ), { dry: 0.3, halo: 0 } );
			pen.stroke( s, x, box.y, mix( faint( WHITE, 0.17 ), GOLD, on ), { from, to: from + share, halo: 0.3 } );

		},
		rim: [ 46, 36 ],
		gap: 24,
		block: ( pen, g, clock ) => g.where.at === 'gaze' ? eye( pen, g, clock ) : g.where.at === 'on' ? ground( pen, g, clock ) : g.where.at === 'over' ? tag( pen, g, clock ) : g.about === 'person' ? person( pen, g, clock ) : plain( pen, g, clock ),
		told: ( pen, told ) => column( told.map( ( t ) => {

			const seen = Math.min( ease( 0, 0.3, t.age ), 1 - ease( t.stays - 0.7, t.stays, t.age ) ), tone = t.sort === 'bad' ? RED : t.sort === 'good' ? GOLD : WHITE;
			return row( [ icon( pen, t.picture ?? 'fine', 26, faint( tone, seen ) ), text( pen, t.text, 20, faint( WHITE, seen ), { upto: ease( 0, 0.6, t.age ) } ) ], 10 );

		} ), 9 ),
		blow( pen, t, x, y ) {

			const out = 1 - ease( t.stays * 0.35, t.stays, t.age );
			if ( t.sort === 'hit' ) for ( let i = 0; i < 4; i ++ ) {

				const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos( a ), s = Math.sin( a ), k = kept( `hit ${ i }`, () => brush( through( [ 0, 0, 5 * c + s, 5 * s - c, 13 * c, 13 * s ] ), 5.4, 'ti', 41 + i * 7 ) ), r = 17 + 5 * ease( 0, 0.12, t.age );
				pen.stroke( k, x + c * r, y + s * r, faint( WHITE, out ), { to: ease( 0, 0.07, t.age ) } );

			}
			if ( t.text ) pen.write( t.text, x, y - 26 * ease( 0, t.stays, t.age ) - 40, { face: BRUSH, size: t.sort === 'great' ? 84 : t.sort === 'hit' ? 56 : 42, grown: 1.4 - 0.4 * ease( 0, 0.12, t.age ), ink: faint( t.sort === 'bad' ? RED : GOLD, out ), align: 'middle' } );

		},
		pointer( pen, x, y, on ) {

			pen.stroke( kept( 'pointer', () => brush( through( [ 0, 0, 6, 7, 13, 17 ] ), 9, 'na', 3 ) ), x, y, on ? GOLD : WHITE, { halo: 1 } );

		},
	};

}
