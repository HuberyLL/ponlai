// The keys by which a world's word is known as its own (gate.ts): one that it keeps to itself, and one that it gives to all.
import type { Check, Sign } from './gate.ts';
import { bytesOf } from './piece.ts';

const KIND = 'Ed25519';
const hex = ( bytes: Uint8Array ): string => Array.from( bytes, ( b ) => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );
const unhex = ( text: string ): Uint8Array<ArrayBuffer> => Uint8Array.from( text.match( /../g ) ?? [], ( b ) => parseInt( b, 16 ) );

/** `secret` is kept by the world, on its own machine and never with its saves; `open` is for the others. */
export async function newKeys(): Promise<{ secret: CryptoKey; open: CryptoKey }> {

	const { privateKey, publicKey } = await crypto.subtle.generateKey( KIND, true, [ 'sign', 'verify' ] ) as CryptoKeyPair;
	return { secret: privateKey, open: publicKey };

}

export const signsWith = ( secret: CryptoKey ): Sign => async ( text ) => hex( new Uint8Array( await crypto.subtle.sign( KIND, secret, bytesOf( text ) ) ) );

/** Knows the worlds whose keys it has, and no other. */
export const checksWith = ( keys: Readonly<Record<string, CryptoKey>> ): Check => async ( world, text, signature ) =>
	Object.hasOwn( keys, world ) && crypto.subtle.verify( KIND, keys[ world ], unhex( signature ), bytesOf( text ) );
