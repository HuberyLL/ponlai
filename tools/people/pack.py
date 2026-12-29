"""The form in which a people file travels, and the small numbers in it (
packages/render/people/PeopleFile.ts reads it ).

A file is gzip over: 'PPL2', the length of its head, the head ( JSON: `numbers`, and for each array its
type, its place after the head, its shape and how it `lies` ), the arrays, each from a place divisible by
4. How an array lies: none: row by row; planes: the first number of every row, then the second of every
row; steps: planes, each number as the step from the one before it. What packs smallest is taken; the
numbers stay the same.

The strands ( 'strand': pieces of 8 points, x y z in the hair's box and how far its followers stray ) go
as four arrays: `begins`, where a piece starts from the last point of the piece before ( round the ends of
16 bits ); `first`, its first step; `bends`, by how much each next step differs from the last, in bytes of
about a tenth of a millimetre ( numbers.hair.bend: how many of a point's units that is along each axis );
`strays`. A point comes back within a tenth or two of a millimetre.
"""

import gzip
import json
import struct
import zlib
from surface import *

# how fine ( m ) a bend is written at best
UNIT = 1e-4

def planes( a ):
	return a.reshape( -1, a.shape[ -1 ] ).T.copy()

def steps( a ):
	p = planes( a )
	q = p.copy()
	q[ :, 1: ] = p[ :, 1: ] - p[ :, :-1 ]
	# ( whole numbers wrap round, there and back )
	return q

def laid( a ):
	"""The array in the form that packs smallest, and that form's name"""
	ways = { None: a }
	if a.ndim > 1 and a.nbytes > 2e4:
		ways[ 'planes' ] = planes( a )
		ways.update( { 'steps': steps( a ) } if a.dtype.kind in 'iu' else {} )
	size = { k: len( zlib.compress( v.tobytes(), 1 ) ) for k, v in ways.items() }
	best = min( size, key=size.get )
	best = best if size[ best ] < .97 * size[ None ] else None
	return ways[ best ], best

def bends( s, box ):
	p = s.reshape( -1, 8, 4 ).astype( np.int64 )
	b = p[ :, :, :3 ]
	q = np.maximum(
		np.maximum( np.round( UNIT / np.array( box ) * 65535 ), 1 ),
		np.ceil( abs( np.diff( b, 2, axis=1 ) ).max( ( 0, 1 ) ) / 124 )
	).astype( np.int64 )
	r = b.copy()
	out = np.empty( ( len( b ), 6, 3 ), np.int8 )
	# ( the unit is coarser where a hair bends more sharply than a byte of them holds; each bend from the
	# points as they will be read back, so that what is lost at one does not grow along the piece )
	for k in range( 2, 8 ):
		e = 2 * r[ :, k - 1 ] - r[ :, k - 2 ]
		w = np.clip( np.round( ( b[ :, k ] - e ) / q ), -127, 127 ).astype( np.int64 )
		out[ :, k - 2 ] = w
		r[ :, k ] = np.clip( e + w * q, 0, 65535 )
	last = np.concatenate( [ np.zeros( ( 1, 3 ), np.int64 ), r[ :-1, 7 ] ] )
	return [ int( v ) for v in q ], dict(
		begins=( b[ :, 0 ] - last ).astype( np.int16 ), first=( b[ :, 1 ] - b[ :, 0 ] ).astype( np.int16 ),
		bends=out.reshape( -1, 18 ), strays=np.round( p[ :, :, 3 ] / 257 ).astype( np.uint8 )
	)

def write( path, numbers, arrays ):
	numbers, arrays = dict( numbers ), dict( arrays )
	if 'strand' in arrays:
		q, own = bends( arrays.pop( 'strand' ), numbers[ 'hair' ][ 'box' ][ 'size' ] )
		numbers[ 'hair' ] = dict( numbers[ 'hair' ], bend=q )
		arrays = dict( own, **arrays )
	at, head, body = 0, {}, []
	for k, v in arrays.items():
		v = np.ascontiguousarray( v )
		w, lies = laid( v )
		head[ k ] = dict(
			type=v.dtype.name, at=at, shape=list( v.shape ), **( { 'lies': lies } if lies else {} )
		)
		b = w.tobytes()
		b += b'\0' * ( -len( b ) % 4 )
		body.append( b )
		at += len( b )
	j = json.dumps(
		dict( numbers=numbers, arrays=head ), separators=( ',', ':' ),
		default=lambda x: np.asarray( x ).round( 6 ).tolist()
	).encode()
	j += b' ' * ( -len( j ) % 4 )
	os.makedirs( os.path.dirname( path ), exist_ok=True )
	z = gzip.compress( b'PPL2' + struct.pack( '<I', len( j ) ) + j + b''.join( body ), 9, mtime=0 )
	with open( path, 'wb' ) as f:
		f.write( z )
	return len( z ), at + len( j )

def unbent( A, unit ):
	"""The strands' points again out of `begins`, `first`, `bends` and `strays` ( PeopleFile.ts strandPoints )"""
	n = len( A[ 'first' ] )
	first, turns = A[ 'first' ].astype( np.int64 ), A[ 'bends' ].reshape( n, 6, 3 ).astype( np.int64 ) * unit
	q = np.zeros( ( n, 8, 3 ), np.int64 )
	q[ :, 1 ] = first
	for k in range( 2, 8 ):
		q[ :, k ] = 2 * q[ :, k - 1 ] - q[ :, k - 2 ] + turns[ :, k - 2 ]
	# ( each piece from the last point of the one before, round the ends of 16 bits )
	begins = np.cumsum( A[ 'begins' ].astype( np.int64 ) + np.concatenate( [ np.zeros( ( 1, 3 ), np.int64 ), q[ :-1, 7 ] ] ), 0 )
	p = ( ( begins & 65535 )[ :, None ] + q ).clip( 0, 65535 )
	return np.concatenate( [ p, A[ 'strays' ].reshape( n, 8, 1 ).astype( np.int64 ) * 257 ], 2 ).reshape( -1, 4 ).astype( np.uint16 )

def read( path ):
	"""The numbers and the arrays of a finished file, the strands put together again"""
	b = gzip.decompress( open( path, 'rb' ).read() )
	assert b[ :4 ] == b'PPL2', path
	n = struct.unpack( '<I', b[ 4:8 ] )[ 0 ]
	h, A = json.loads( b[ 8:8 + n ] ), {}
	for k, a in h[ 'arrays' ].items():
		v = np.frombuffer( b, a[ 'type' ], int( np.prod( a[ 'shape' ] ) ), 8 + n + a[ 'at' ] )
		if 'lies' in a:
			v = v.reshape( a[ 'shape' ][ -1 ], -1 )
			v = ( np.cumsum( v, 1, dtype=v.dtype ) if a[ 'lies' ] == 'steps' else v ).T
		A[ k ] = v.reshape( a[ 'shape' ] )
	if 'bends' in A:
		A[ 'strand' ] = unbent( A, np.array( h[ 'numbers' ][ 'hair' ][ 'bend' ] ) )
	return h[ 'numbers' ], A

def save( name, numbers, arrays ):
	"""One finished file: OUT<name>.bin"""
	packed, whole = write( f'{OUT}{name}.bin', numbers, arrays )
	say( name, round( packed / 1e6, 2 ), 'MB, unpacked', round( whole / 1e6, 1 ) )

u8 = lambda v: np.round( np.clip( v, 0, 1 ) * 255 ).astype( np.uint8 )

s8 = lambda v: np.round( np.clip( v, -1, 1 ) * 127 ).astype( np.int8 )

def box16( P ):
	lo, hi = P.min( 0 ), P.max( 0 )
	return np.round(
		( P - lo ) / np.maximum( hi - lo, 1e-9 ) * 65535
	).astype( np.uint16 ), dict( lo=lo, size=hi - lo )

def oct16( N ):
	"""A direction in two numbers"""
	n = N / abs( N ).sum( 1, keepdims=True ).clip( 1e-9 )
	q = n[ :, :2 ].copy()
	k = n[ :, 2 ] < 0
	q[ k ] = ( 1 - abs( n[ k ][ :, 1::-1 ] ) ) * np.where( n[ k, :2 ] >= 0, 1, -1 )
	return np.round( np.clip( q, -1, 1 ) * 32767 ).astype( np.int16 )

def turned( V, ground=0. ):
	V = np.asarray( V, float )
	return np.stack( [ V[ :, 0 ], V[ :, 2 ] - ground, -V[ :, 1 ] ], 1 )
