"""The scanned mean head everybody's head comes from ( ICT-FaceKit, packed by ictpack.py ), and what is
known of its points: which lie on the lids' edges, which are the eyeballs', which is the other side's
twin. Centimetres in the scan's own frame: y up, z ahead, the person's left +x.
"""

from functools import cache
from surface import *

# the points of the head with its inside; of those, the ones of the skin with the ears; of the face
# alone
HEAD, SKIN, FACE = 14062, 11248, 9409
MIRROR = np.array( [ -1., 1., 1. ] )

@cache
def data():
	"""V points, F faces, M which part each face belongs to, uv and T the scan's own sheet, I the ways in
	which people's heads differ, E expressions, ex their names
	"""
	z = np.load( DATA + 'ict.npz' )
	return { k: z[ k ] for k in z.files }

@cache
def lids():
	"""The points on the lids' edges, per eye ( the person's left first ), going round"""
	d = data()
	V, F, M = d[ 'V' ], d[ 'F' ], d[ 'M' ]
	f = F[ M == 0 ]
	e = np.sort(
		np.concatenate( [ f[ :, [ 0, 1 ] ], f[ :, [ 1, 2 ] ], f[ :, [ 2, 3 ] ], f[ :, [ 3, 0 ] ] ] ), 1
	)
	e = e[ ( e >= 0 ).all( 1 ) ]
	u, n = np.unique( e, axis=0, return_counts=True )
	v = np.unique( u[ n == 1 ] )
	v = v[
		( V[ v, 1 ] > 2.7 ) & ( V[ v, 1 ] < 4.4 ) & ( V[ v, 2 ] > 8 ) & ( abs( V[ v, 0 ] ) > 1.9 )
		& ( abs( V[ v, 0 ] ) < 4.7 )
	]
	go = lambda i, x: i[ np.argsort( np.arctan2( V[ i, 1 ] - 3.5, ( V[ i, 0 ] - x ) * np.sign( x ) ) ) ]
	return go( v[ V[ v, 0 ] > 0 ], 3.2 ), go( v[ V[ v, 0 ] < 0 ], -3.2 )

@cache
def whites():
	"""The points of the scan's own eyeballs, the person's left first"""
	d = data()
	w = [ np.unique( d[ 'F' ][ d[ 'M' ] == m ] ) for m in ( 4, 6 ) ]
	return [ i[ i >= 0 ] for i in w ]

@cache
def twins():
	"""For each point of the mean head the one on the other side"""
	f = DATA + 'twins.npy'
	if os.path.exists( f ):
		return np.load( f )
	d = data()
	V, F, M = d[ 'V' ].astype( float ), d[ 'F' ], d[ 'M' ]
	twin = np.arange( len( V ) )
	part = np.zeros( len( V ), int )
	for m in range( M.max() + 1 ):
		i = F[ M == m ]
		# the two balls are each other's
		part[ np.unique( i[ i >= 0 ] ) ] = { 6: 4 }.get( m, m ) + 1
	for m in np.unique( part ):
		i = np.nonzero( part == m )[ 0 ]
		for a in range( 0, len( i ), 1500 ):
			twin[ i[ a:a + 1500 ] ] = i[
				( ( ( V[ i[ a:a + 1500 ] ] * MIRROR )[ :, None ] - V[ i ] ) ** 2 ).sum( 2 ).argmin( 1 )
			]
	np.save( f, twin )
	return twin

@cache
def ways():
	"""The scans' hundred ways to differ, the same on both sides"""
	I = data()[ 'I' ].astype( float )
	return ( I + I[ :, twins() ] * MIRROR ) / 2

def sphere( P ):
	"""The ball that lies best on the points P: its middle and radius"""
	x = np.linalg.lstsq(
		np.hstack( [ 2 * P, np.ones( ( len( P ), 1 ) ) ] ), ( P ** 2 ).sum( 1 ), rcond=None
	)[ 0 ]
	return x[ :3 ], np.sqrt( x[ 3 ] + x[ :3 ] @ x[ :3 ] )
