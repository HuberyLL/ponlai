"""One figure for everybody, head and body in one mesh. The scanned head and the body meet point by point
in one ring that runs over the collarbones, up the shoulders' slope and across the root of the neck
behind; both meshes happen to have 54 points there. That is done once, here: no person is cut or sewn. A
person is a set of places for the same points, man and woman alike: the face gives the head's, the build
the body's, and the neck between them has one form ( neck.py ) that follows its two ends.

make() leaves DATAwhole.npz: F faces ( all quads ); nh how many points are the head's ( they come first );
body which points of the body's finest used level the others are; her which of the woman's points stands
at each of the man's; ring and rim the shared ring on the head and on the body; F0 and the rest: the same
on the coarse level, for the neck's motion.
"""

import collections
from scan import *

FILE = DATA + 'whole.npz'
# the body's coarse points come first in its finer levels too
NC = 10582

def edges( F ):
	ok, nx = corners( F )
	return F[ ok ], nx[ ok ], np.nonzero( ok )[ 0 ]

def cage( b ):
	n, L = b[ 'cage_n' ], b[ 'cage_L' ]
	s = np.cumsum( n ) - n
	F = np.full( ( len( n ), 4 ), -1, np.int64 )
	for k in range( 4 ):
		m = n > k
		F[ m, k ] = L[ s[ m ] + k ]
	return F

class Walk:
	"""Goes straight on along the edges of a mesh of quads"""

	def __init__( s, F ):
		s.F = F
		s.ef, s.vn = collections.defaultdict( list ), collections.defaultdict( set )
		for a, b, f in zip( *( x.tolist() for x in edges( F ) ) ):
			s.ef[ ( min( a, b ), max( a, b ) ) ].append( f )
			s.vn[ a ].add( b )
			s.vn[ b ].add( a )

	def on( s, a, b ):
		if len( s.vn[ b ] ) != 4:
			return None
		side = set()
		for f in s.ef[ ( min( a, b ), max( a, b ) ) ]:
			q = s.F[ f ].tolist()
			i = q.index( b )
			side |= { q[ ( i + 1 ) % 4 ], q[ ( i - 1 ) % 4 ] }
		c = [ x for x in s.vn[ b ] if x != a and x not in side ]
		return c[ 0 ] if len( c ) == 1 else None

	def ring( s, a, b, most=400 ):
		r = [ a, b ]
		while len( r ) < most:
			c = s.on( r[ -2 ], r[ -1 ] )
			if c is None:
				return None
			if c == r[ 0 ]:
				return r
			r.append( c )

def headfaces():
	d = data()
	F, M = d[ 'F' ], d[ 'M' ]
	return F[ ( ( M == 0 ) | ( M == 1 ) ) & ( F < 14062 ).all( 1 ) ]

def her_order( bm, bf, n ):
	"""The two bodies have one and the same mesh, but some of her faces begin at another corner, so that
	the points between the coarse ones are numbered otherwise: which of hers stands where his do. The
	coarse points are held and everything between spread evenly over either mesh; then like lies on like
	"""
	val = bm[ 'cage' ].astype( float )
	U = []
	for b in ( bm, bf ):
		i, j, _ = edges( b[ 'L2' ] )
		i, j = np.concatenate( [ i, j ] ), np.concatenate( [ j, i ] )
		X = np.tile( val.mean( 0 ), ( n, 1 ) )
		X[ :NC ] = val
		m = np.bincount( i, minlength=n )[ :, None ]
		for _ in range( 260 ):
			X = np.stack( [ np.bincount( i, X[ j, c ], n ) for c in range( 3 ) ], 1 ) / m
			X[ :NC ] = val
		U.append( np.round( X * 2e6 ).astype( np.int64 ) )
	code = lambda u: ( ( u[ :, 0 ] + 2 ** 20 ) << 42 ) ^ (
		( u[ :, 1 ] + 2 ** 20 ) << 21
	) ^ ( u[ :, 2 ] + 2 ** 20 )
	a, b = code( U[ 0 ] ), code( U[ 1 ] )
	oa, ob = np.argsort( a ), np.argsort( b )
	p = np.empty( n, int )
	p[ oa ] = ob
	assert abs( U[ 0 ] - U[ 1 ][ p ] ).max() <= 2, 'the two bodies do not match'
	return p

def front_first( r, P, ahead, side ):
	"""A ring turned so that it begins at the middle in front and goes toward + side"""
	r = np.asarray( r )
	mid = np.nonzero( abs( P[ r, side ] ) < 1e-3 * np.ptp( P[ r, side ] ) + 1e-9 )[ 0 ]
	i = mid[ np.argmax( P[ r[ mid ] ] @ ahead ) ]
	r = np.roll( r, -i )
	return r if P[ r[ 2 ], side ] > 0 else np.roll( r[ ::-1 ], 1 )

def make():
	bm, bf = ( np.load( DATA + f'body-{w}.npz' ) for w in ( 'male', 'female' ) )
	n = len( bm[ 'v2' ] )
	her = her_order( bm, bf, n )
	C, L2 = cage( bm ), bm[ 'L2' ].astype( np.int64 )
	W = Walk( C )
	X = bm[ 'cage' ].astype( float )
	# the lowest ring of 54 points round the neck, on the coarse body, then the same ring between its
	# points on the finer one
	best = None
	seen = set()
	for a, b in list( W.ef ):
		if ( a, b ) in seen or not 1.30 < X[ a, 2 ] < 1.45:
			continue
		r = W.ring( a, b )
		if r is None:
			continue
		seen |= { ( min( x, y ), max( x, y ) ) for x, y in zip( r, r[ 1: ] + r[ :1 ] ) }
		if len( r ) == 54 and ( best is None or X[ r, 2 ].mean() < X[ best, 2 ].mean() ):
			best = r
	rim0 = front_first( best, X, np.array( [ 0, -1., 0 ] ), 0 )
	W2 = Walk( L2 )
	rim = []
	for a, b in zip( rim0.tolist(), np.roll( rim0, -1 ).tolist() ):
		way = [ ( a, x ) for x in W2.vn[ a ] ]
		way = [
			( lambda q: [ q := q + ( W2.on( q[ -2 ], q[ -1 ] ), ) for _ in range( 3 ) ][ -1 ] )( w )
			if None not in w else w for w in way
		]
		w = [ q for q in way if q[ -1 ] == b ]
		assert len( w ) == 1, 'the ring is not found on the finer body'
		rim += w[ 0 ][ :-1 ]
	rim = np.array( rim )
	assert len( rim ) == 216

	def below( F, r, seed ):
		"""The faces on the feet's side of a ring"""
		cut = { ( min( a, b ), max( a, b ) ) for a, b in zip( r.tolist(), np.roll( r, -1 ).tolist() ) }
		a, b, f = edges( F )
		k = np.array(
			[ ( min( x, y ), max( x, y ) ) not in cut for x, y in zip( a.tolist(), b.tolist() ) ]
		)
		m = F.max() + 1
		key = np.minimum( a, b ) * m + np.maximum( a, b )
		o = np.argsort( key[ k ] )
		q, g = key[ k ][ o ], f[ k ][ o ]
		t = q[ 1: ] == q[ :-1 ]
		i, j = g[ 1: ][ t ], g[ :-1 ][ t ]
		lab = np.arange( len( F ) )
		while True:
			old = lab.copy()
			np.minimum.at( lab, i, lab[ j ] )
			np.minimum.at( lab, j, lab[ i ] )
			lab = lab[ lab ]
			if ( lab == old ).all():
				return lab == lab[ seed ]

	low0 = below(
		C, rim0, int( np.where( C >= 0, X[ np.where( C >= 0, C, 0 ), 2 ], 9 ).mean( 1 ).argmin() )
	)
	Y = bm[ 'v2' ].astype( float )
	low = below( L2, rim, int( Y[ L2, 2 ].mean( 1 ).argmin() ) )
	d = data()
	V = d[ 'V' ].astype( float )
	H0 = headfaces()
	assert ( np.unique( H0 ) == np.arange( 14062 ) ).all()
	ring0 = front_first( loops( H0 )[ 0 ], V, np.array( [ 0, 0, 1. ] ), 0 )
	h, H = V[ :14062 ], H0
	for _ in range( 2 ):
		h, H = catmull( h, H )
	ring = front_first( loops( H )[ 0 ], h, np.array( [ 0, 0, 1. ] ), 0 )
	assert len( ring0 ) == 54 and len( ring ) == 216

	def sew( Fh, nh, rg, Fb, rm ):
		u = np.setdiff1d( np.unique( Fb[ Fb >= 0 ] ), rm )
		m = np.full( n + 1, -1 )
		m[ u ] = nh + np.arange( len( u ) )
		m[ rm ] = rg
		return np.concatenate( [ Fh, m[ Fb ] ] ).astype( np.int32 ), u

	F, body = sew( H, len( h ), ring, L2[ low ], rim )
	F0, body0 = sew( H0, 14062, ring0, C[ low0 ], rim0 )
	a, b, _ = edges( F )
	m = int( F.max() ) + 1
	way = a.astype( np.int64 ) * m + b
	assert len( np.unique( way ) ) == len( way ), 'faces that look different ways'
	print(
		'whole:', m, 'points,', len( F ), 'faces, quads all:', bool( ( F >= 0 ).all() ), '; coarse',
		int( F0.max() ) + 1, len( F0 ), 'triangles', int( ( F0[ :, 3 ] < 0 ).sum() ), '; open edges',
		[ len( r ) for r in loops( F ) ][ :6 ]
	)
	np.savez(
		FILE, F=F, nh=len( h ), body=body, her=her, ring=ring, rim=rim, F0=F0, body0=body0, ring0=ring0,
		rim0=rim0
	)
