// How a library of motion is written in its file, and read back.
//
// The file is one JSON header and then columns of whole numbers, all deflated together. A column is
// one number of the body followed over the frames of a stretch (one joint's x, the hips' height).
// A body moves smoothly, so each number is written as its difference from where the last two would
// carry it on: nearly all of them then fit in a byte, and the file is about a third of the plain
// one's size. Frames of a stretch stay a stretch's: nothing is carried on across two of them.
//
// Quantities and their steps: a turn's x, y, z (its w is taken positive) in 1/16384, some 0.007
// degrees; a place in 1/8192 of a leg, about a tenth of a millimetre; the way the root faces in
// 1/8192 rad; how far a finger leans or is bent in 1/1024 rad, 0.06 degrees. Fingers were captured in some takes alone: only the
// stretches of those have columns of them.
import { SHAPE } from './Fingers.ts';
import { COUNT } from './Skeleton.ts';

export const TURN = 16384, PLACE = 8192, LEAVING = 64, FINGER = 1024;
/** each joint's turn, the hips' place from the root and the ground under it, the root's place and way,
 * the height of the ground there, and of the ground under each foot from that */
export const COLUMNS = COUNT * 3 + 3 + 3 + 3;
/** and those of a stretch with fingers: the shape of the left hand and of the right (Fingers.ts `Shape`) */
export const FINGERS = SHAPE * 2;

/** One stretch of a take, played through without a break. */
export interface Stretch {
	/** its first frame in the library, and how many it has */
	start: number;
	count: number;
	/** the height of its performer's hip joints (m) */
	leg: number;
	/** the take it was cut from */
	take: string;
	/** the hands whose fingers were captured: 1 the left, 2 the right, 3 both (none: neither) */
	fingers?: number;
}

/** What two do together, as two people were captured at it at once (Together.ts). Its moments are counted from its beginning, in
 * frames; the first of the two is the one who does it to the other, where one does. */
export interface Act {
	/** what a game asks for it by: several captures may show the same */
	name: string;
	frames: number;
	/** whether it can be gone on with as long as it is asked for */
	on: boolean;
	/** whether it is no other thing with left and right exchanged (a handshake is one of the right hands) */
	handed: boolean;
	/** the way of moving in which each is as it begins: on its feet, or seated */
	begins: [ string, string ];
	/** of each of the two: its stretch, the frame of that at which the act begins, whether the library has it mirrored, and where
	 * its root was as the stretch began (x, z in m; the same axes for both) */
	who: [ Role, Role ];
	/** which hand (1 the right one) of which of them is at what of the other (a part, Volume.ts `PARTS`), from when to when, and at
	 * which place of its surface (`placeOn`); null: it has hold of that hand */
	touches: { by: number; hand: number; part: number; from: number; to: number; spot: number[] | null }[];
	/** which hand of which of them a thing leaves, when, and to which hand of the other it comes, when */
	passes: { by: number; hand: number; at: number; to: number; then: number }[];
}
export interface Role { stretch: number; from: number; mirrored: boolean; at: [ number, number ] }

export interface Header {
	/** frames a second */
	fps: number;
	/** the ways of moving, as the manifest names them; a frame's is an index here (255: between two) */
	ways: string[];
	/** those one hand leads in, which is the right one in every capture */
	handed: string[];
	/** those a body stays in as it is, to and fro through the capture */
	resting: string[];
	/** those that are one act: begun at its beginning, and gone through to its end */
	through: string[];
	/** those in which it holds a load, and what holds it (Library.ts `Holder`) */
	holds: Record<string, string>;
	/** those in which one hand may keep what it holds */
	keeps: string[];
	/** how the right arm carries something: the turns of its shoulder, upper arm, forearm and hand from their
	 * parents' */
	arms: Record<string, number[]>;
	stretches: Stretch[];
	frames: number;
	/** what two do together in it, if any do */
	acts?: Act[];
}

/** `columns`: whole numbers, frame by frame, COLUMNS to a frame. `ways`, `contacts`, `leaving`: a byte a frame:
 * the way of moving, what the body has hold of (1 the left foot planted, 2 the right one, 4 a load in
 * the left hand, 8 one in the right), and what it costs to leave the capture there (Choice.ts `later`, in 1/64:
 * 255 is that and more). `fingers`: FINGERS to a frame, of the frames of the stretches that have them, one after another. */
export interface Raw { header: Header; columns: Int32Array; fingers: Int32Array; ways: Uint8Array; contacts: Uint8Array; leaving: Uint8Array }

const zigzag = ( v: number ) => v < 0 ? - 2 * v - 1 : 2 * v;
const zagzig = ( v: number ) => v & 1 ? - ( v + 1 ) / 2 : v / 2;

/** The columns of a file, `width` to a frame, each with where in them the frames of each stretch that has them are. */
function* columnsOf( { stretches }: Header ): Generator<[ 'columns' | 'fingers', number, readonly Pick<Stretch, 'start' | 'count'>[] ]> {

	let start = 0;
	yield [ 'columns', COLUMNS, stretches ];
	yield [ 'fingers', FINGERS, stretches.filter( ( { fingers } ) => fingers ).map( ( { count } ) => ( { count, start: ( start += count ) - count } ) ) ];

}

/** The file's bytes, before they are deflated. */
export function encode( { header, ways, contacts, leaving, ...raw }: Raw ): Uint8Array {

	const out: number[][] = [];
	for ( const [ of, width, stretches ] of columnsOf( header ) ) for ( let c = 0; c < width; c ++ ) {

		const bytes: number[] = [], columns = raw[ of ];
		for ( const s of stretches ) {

			let last = 0, step = 0;
			for ( let f = s.start; f < s.start + s.count; f ++ ) {

				const v = columns[ f * width + c ];
				let z = zigzag( v - last - step );
				step = f === s.start ? 0 : v - last;
				last = v;
				while ( z > 127 ) {

					bytes.push( z % 128 | 128 );
					z = Math.floor( z / 128 );

				}
				bytes.push( z );

			}

		}
		out.push( bytes );

	}
	const text = new TextEncoder().encode( JSON.stringify( header ) );
	const size = out.reduce( ( n, b ) => n + b.length, 0 ), file = new Uint8Array( 4 + text.length + 3 * header.frames + size );
	new DataView( file.buffer ).setUint32( 0, text.length, true );
	file.set( text, 4 );
	let at = 4 + text.length;
	for ( const bytes of [ ways, contacts, leaving ] ) {

		file.set( bytes, at );
		at += header.frames;

	}
	for ( const b of out ) {

		file.set( b, at );
		at += b.length;

	}
	return file;

}

/** frames of work after which a long reading gives way: a millisecond or two of it */
const PIECE = 32768;
/** Lets what else the thread has to do go first: a library is read while the game is played, and its
 * frames must not wait for all of it. */
export const giveWay = (): Promise<void> => new Promise( ( go ) => {

	const { port1, port2 } = new MessageChannel();
	port1.onmessage = () => {

		port1.close();
		go();

	};
	port2.postMessage( null );

} );

/** `file`: inflated. */
export async function decode( file: Uint8Array ): Promise<Raw> {

	const size = new DataView( file.buffer, file.byteOffset ).getUint32( 0, true );
	const header = JSON.parse( new TextDecoder().decode( file.subarray( 4, 4 + size ) ) ) as Header;
	const n = header.frames, raw = { columns: new Int32Array( n * COLUMNS ), fingers: new Int32Array( header.stretches.reduce( ( sum, s ) => sum + ( s.fingers ? s.count : 0 ), 0 ) * FINGERS ) };
	let at = 4 + size;
	const ways = file.slice( at, at += n ), contacts = file.slice( at, at += n ), leaving = file.slice( at, at += n );
	let done = 0;
	for ( const [ of, width, stretches ] of columnsOf( header ) ) for ( let c = 0; c < width; c ++ ) for ( const s of stretches ) {

		if ( ( done += s.count ) > PIECE ) {

			done = 0;
			await giveWay();

		}

		let last = 0, step = 0;
		for ( let f = s.start; f < s.start + s.count; f ++ ) {

			let z = 0, place = 1, b = 0;
			do {

				b = file[ at ++ ];
				z += ( b & 127 ) * place;
				place *= 128;

			} while ( b & 128 );
			const v = last + step + zagzig( z );
			step = f === s.start ? 0 : v - last;
			last = v;
			raw[ of ][ f * width + c ] = v;

		}

	}
	if ( at !== file.length ) throw new Error( `a motion library ends ${ file.length - at } bytes from where its columns do` );
	return { header, ...raw, ways, contacts, leaving };

}
