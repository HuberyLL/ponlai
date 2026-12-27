"""How much of the sky each point sees: its horizon in several directions, how open it lies, and how what
is worn or grown over it takes light from it. frame() gives the two directions along the skin that the
shader counts them from.
"""

from surface import *

def even( n, rg ):
	"""N directions over the sphere"""
	i = np.arange( n ) + .5
	z = 1 - 2 * i / n
	a = np.pi * ( 1 + 5 ** .5 ) * i
	r = np.sqrt( 1 - z ** 2 )
	return np.stack( [ r * np.cos( a ), r * np.sin( a ), z ], 1 )

# each point's sky
def frame( N ):
	"""Two directions along the skin for a normal ( game axes ), the same as the shader's; they turn over
	only where it looks straight down
	"""
	k = 1 / np.maximum( 1 + N[ :, 1 ], 1e-4 )
	m = -N[ :, 0 ] * N[ :, 2 ] * k
	return np.stack(
		[ 1 - N[ :, 0 ] ** 2 * k, -N[ :, 0 ], m ], 1
	), np.stack( [ m, -N[ :, 2 ], 1 - N[ :, 2 ] ** 2 * k ], 1 )

STEPS = np.sin( np.radians( np.arange( 4., 90., 7.5 ) ) )

# how far off ( m ) what stands in the light's way is still a point's own: an arm before the body lies
# further, moves against it, and is left to the scene's map of what moves
NEAR = .10

# under a jaw a point's own heights reach this far ( m ), and what of the head stands farther off is told
# by the distances to it
APART = .05

def height( tree, O, N, D, dark=1e3, off=.0009, far=NEAR ):
	"""The sine of the angle over the skin below which the body or its clothes hide the light in the way
	along D. Where light passes under what overhangs ( the tip of a nose ) one angle cannot be right for
	all: the one that goes wrong for the least light is taken, a lit place drawn dark counting 1 and a
	dark one drawn lit `dark` ( a number, or one each )
	"""
	every = np.arange( len( O ) )
	hit = lambda s, q: np.asarray(
		tree.trace(
			O[ q ] + N[ q ] * off, D[ q ] * np.sqrt( 1 - s ** 2 )[ :, None ] + N[ q ] * s[ :, None ], far, 1
		)[ 1 ]
	) >= 0
	shut = np.stack( [ hit( np.full( len( O ), s ), every ) for s in STEPS ], 1 )
	light = np.diff( np.concatenate( [ [ 0. ], ( STEPS[ 1: ] + STEPS[ :-1 ] ) / 2, [ 1. ] ] ) ** 2 )
	none = np.zeros( ( len( O ), 1 ) )
	wrong = np.concatenate(
		[ none, np.cumsum( ~shut * light, 1 ) ], 1
	) + np.broadcast_to( dark, len( O ) )[ :, None ] * np.concatenate(
		[ np.cumsum( ( shut * light )[ :, ::-1 ], 1 )[ :, ::-1 ], none ], 1
	)
	j = wrong.argmin( 1 )
	at = np.concatenate( [ [ 0. ], STEPS, [ 1. ] ] )
	low, high = at[ j ], at[ j + 1 ]
	q = np.nonzero( ( j > 0 ) & ( j < len( STEPS ) ) )[ 0 ]
	for _ in range( 3 ):
		mid = ( low[ q ] + high[ q ] ) / 2
		h = hit( mid, q )
		low[ q ] = np.where( h, mid, low[ q ] )
		high[ q ] = np.where( h, high[ q ], mid )
	return np.where( j > 0, ( low + high ) / 2, 0. )

def horizon( tree, O, N, ways, dark=1e3, far=NEAR, along=None ):
	"""That height for each of so many directions round the normal. O, N in the game's axes, as the tree.
	Three times as many are asked, and the numbers are those whose straight lines between, as the shader
	draws them, lie nearest to the answers: asked in these directions alone, a shade's edge ran in
	teeth. along: the two directions along the skin, where O and N are not as somebody stands
	"""
	T, B = along or frame( N )
	m = 3 * ways
	asked = np.stack(
		[
			height(
				tree, O, N, T * np.cos( 2 * np.pi * a / m ) + B * np.sin( 2 * np.pi * a / m ), dark, far=far
			)
			for a in range( m )
		],
		1
	)
	x = np.arange( m ) / 3
	i = np.floor( x ).astype( int )
	f = x - i
	A = np.zeros( ( m, ways ) )
	A[ np.arange( m ), i ] = 1 - f
	A[ np.arange( m ), ( i + 1 ) % ways ] += f
	return np.clip( asked @ np.linalg.pinv( A ).T, 0, 1 ).astype( np.float32 )

def evened( hz, V, N, T, rounds=1 ):
	"""The horizons drawn halfway to their neighbours' along the mesh, so that a shade's edge runs smoothly
	through the triangles; what is closed all round stays so
	"""
	e = np.unique(
		np.sort( np.concatenate( [ T[ :, [ 0, 1 ] ], T[ :, [ 1, 2 ] ], T[ :, [ 2, 0 ] ] ] ), 1 ), axis=0
	)
	e = np.concatenate( [ e, e[ :, ::-1 ] ] )
	a, b = e.T
	X, Y = frame( N )
	m = hz.shape[ 1 ]
	D = X[ b ]
	ph = np.arctan2( ( D * Y[ a ] ).sum( 1 ), ( D * X[ a ] ).sum( 1 ) ) / ( 2 * np.pi ) * m
	w = np.clip( ( N[ a ] * N[ b ] ).sum( 1 ), 0, 1 ) ** 4
	k = ( np.arange( m )[ None ] - ph[ :, None ] ) % m
	i = np.floor( k ).astype( int ) % m
	f = k - np.floor( k )
	s = np.bincount( a, w, len( hz ) )
	part = ( .5 * ( 1 - ss( .85, .93, hz.mean( 1 ) ) ) * ( s > 1e-3 ) )[ :, None ]
	for _ in range( rounds ):
		g = np.take_along_axis( hz[ b ], i, 1 ) * ( 1 - f ) + np.take_along_axis(
			hz[ b ], ( i + 1 ) % m, 1
		) * f
		q = np.stack(
			[ np.bincount( a, w * g[ :, c ], len( hz ) ) for c in range( m ) ], 1
		) / np.maximum( s, 1e-6 )[ :, None ]
		hz = hz + ( q - hz ) * part
	return hz

def clipped( hz, N, T, rounds=2 ):
	"""No point's height stands out of all its neighbours', direction by direction: where a shade's edge
	ran by, single points stood dark in the light or light in the shade, and a corner of the mouth
	looked mottled
	"""
	e = np.unique(
		np.sort( np.concatenate( [ T[ :, [ 0, 1 ] ], T[ :, [ 1, 2 ] ], T[ :, [ 2, 0 ] ] ] ), 1 ), axis=0
	)
	e = np.concatenate( [ e, e[ :, ::-1 ] ] )
	a, b = e[ np.argsort( e[ :, 0 ], kind='stable' ) ].T
	X, Y = frame( N )
	m = hz.shape[ 1 ]
	D = X[ b ]
	ph = np.arctan2( ( D * Y[ a ] ).sum( 1 ), ( D * X[ a ] ).sum( 1 ) ) / ( 2 * np.pi ) * m
	k = ( np.arange( m )[ None ] - ph[ :, None ] ) % m
	i = np.floor( k ).astype( int ) % m
	f = k - np.floor( k )
	start = np.unique( a, return_index=True )[ 1 ]
	ids = a[ start ]
	for _ in range( rounds ):
		g = np.take_along_axis( hz[ b ], i, 1 ) * ( 1 - f ) + np.take_along_axis(
			hz[ b ], ( i + 1 ) % m, 1
		) * f
		hz = hz.copy()
		hz[ ids ] = np.clip( hz[ ids ], np.minimum.reduceat( g, start ), np.maximum.reduceat( g, start ) )
	return hz

def leaks( op ):
	"""How much worse light where there is none is than a shade where there is none ( `height` ): the same
	in the open, and not at all to be had in what is nearly closed ( a nostril )
	"""
	return 1 + 1e3 * ( 1 - ss( .22, .40, op ) ) ** 4

def covered( tree, O, N, near=.02, off=.0004 ):
	"""Which points have something worn lying on them"""
	return np.asarray( tree.trace( O + N * off, N, near, 1 )[ 1 ] ) >= 0

def turned_heights( hz, N, M ):
	"""Heights asked round the normals N, as they stand round the normals M"""
	X, Y = frame( M )
	D = frame( N )[ 0 ]
	m = hz.shape[ 1 ]
	k = (
		np.arange( m )[ None ]
		- ( np.arctan2( ( D * Y ).sum( 1 ), ( D * X ).sum( 1 ) ) / ( 2 * np.pi ) * m )[ :, None ]
	) % m
	i = np.floor( k ).astype( int ) % m
	f = k - np.floor( k )
	return np.take_along_axis( hz, i, 1 ) * ( 1 - f ) + np.take_along_axis( hz, ( i + 1 ) % m, 1 ) * f

def opened( hz, extra, V, N, T, cov, rounds=5 ):
	"""Points under a cloth's edge or a cord are not seen, but the triangle that runs out from under it is:
	their horizons and what else they hold ( extra, a column each ) are taken from the open points
	beside them, a row of the mesh at a time, so that no dark tooth sticks out from under the edge
	"""
	e = np.unique(
		np.sort( np.concatenate( [ T[ :, [ 0, 1 ] ], T[ :, [ 1, 2 ] ], T[ :, [ 2, 0 ] ] ] ), 1 ), axis=0
	)
	e = np.concatenate( [ e, e[ :, ::-1 ] ] )
	a, b = e.T
	X, Y = frame( N )
	m = hz.shape[ 1 ]
	D = X[ b ]
	ph = np.arctan2( ( D * Y[ a ] ).sum( 1 ), ( D * X[ a ] ).sum( 1 ) ) / ( 2 * np.pi ) * m
	k = ( np.arange( m )[ None ] - ph[ :, None ] ) % m
	i = np.floor( k ).astype( int ) % m
	f = k - np.floor( k )
	hz, extra, shut = hz.copy(), extra.astype( float ).copy(), cov.copy()
	for _ in range( rounds ):
		w = ( shut[ a ] & ~shut[ b ] ).astype( float )
		s = np.bincount( a, w, len( hz ) )
		q = s > 0
		if not q.any():
			break
		g = np.take_along_axis( hz[ b ], i, 1 ) * ( 1 - f ) + np.take_along_axis(
			hz[ b ], ( i + 1 ) % m, 1
		) * f
		h_ = np.stack( [ np.bincount( a, w * g[ :, c ], len( hz ) ) for c in range( m ) ], 1 )
		x_ = np.stack(
			[ np.bincount( a, w * extra[ b, c ], len( hz ) ) for c in range( extra.shape[ 1 ] ) ], 1
		)
		hz[ q ] = ( h_ / np.maximum( s, 1e-6 )[ :, None ] )[ q ]
		extra[ q ] = ( x_ / np.maximum( s, 1e-6 )[ :, None ] )[ q ]
		shut &= ~q
	return hz, extra
