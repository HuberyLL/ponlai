"""What everybody who moves wears under a wrap or a tunic: short breeches, made of the body's own
triangles, which go with the bones as the skin there goes. A thigh that lifts and the cloth that falls on
it come nearer to each other than their triangles can follow, and skin came through.

Nobody's skin is drawn under them ( `gone` ). There they lie into the body, which gives the cloth above
room; at their edges they lie out of the skin that goes on beneath them, which is sunk where they hide it,
because skin so close beneath came out when a hip folded.
"""

from surface import *
import hangs

# between these heights on the mean body ( cm ) nobody's skin is drawn: under every belt and over every
# hem
GONE = ( -86.5, -65.2 )
INTO, OUT, SUNK = .003, .0025, .005
# ( m; and how far to the side the hips reach: beyond hang the hands )
REACH = 26.

def of_arms( W ):
	import grips
	# ( the arms' bones and those that only roll with them: a forearm hangs close by the hip, and wore a
	# piece of the breeches )
	return W[ :, grips.LIMBS[ 0 ] + grips.LIMBS[ 1 ] ].sum( 1 ) > .2

def gone( T, P, h ):
	return (
		( h < .5 ) & ( P[ :, 1 ] > GONE[ 0 ] ) & ( P[ :, 1 ] < GONE[ 1 ] ) & ( abs( P[ :, 0 ] ) < REACH )
	)[ T ].all( 1 )

def clip( Q, T, f ):
	"""The part of a mesh where f, a number a point, is not below nothing; what the edge cuts gets points
	of its own
	"""
	on = f >= 0
	k = on[ T ].sum( 1 )
	out = [ T[ k == 3 ] ]
	at, new = {}, []

	def edge( a, b ):
		e = ( min( a, b ), max( a, b ) )
		if e not in at:
			t = f[ e[ 0 ] ] / ( f[ e[ 0 ] ] - f[ e[ 1 ] ] )
			at[ e ] = len( Q ) + len( new )
			new.append( Q[ e[ 0 ] ] * ( 1 - t ) + Q[ e[ 1 ] ] * t )
		return at[ e ]

	for t in T[ ( k == 1 ) | ( k == 2 ) ]:
		i = int( np.argmax( on[ t ] if on[ t ].sum() == 1 else ~on[ t ] ) )
		a, b, c = ( int( t[ ( i + j ) % 3 ] ) for j in range( 3 ) )
		p, q = edge( a, b ), edge( a, c )
		out.append( [ [ a, p, q ] ] if on[ a ] else [ [ p, b, c ], [ p, c, q ] ] )
	return np.concatenate(
		[ Q, np.array( new ).reshape( -1, Q.shape[ 1 ] ) ]
	), np.concatenate( out ).astype( int )

def beside( T, n ):
	e = np.unique(
		np.sort( np.concatenate( [ T[ :, [ 0, 1 ] ], T[ :, [ 1, 2 ] ], T[ :, [ 2, 0 ] ] ] ), 1 ), axis=0,
		return_counts=True
	)
	a, b = np.concatenate( [ e[ 0 ], e[ 0 ][ :, ::-1 ] ] ).T
	rim = np.zeros( n, bool )
	rim[ e[ 0 ][ e[ 1 ] == 1 ] ] = True
	return a, b, rim

def reach( V, N, P, h, tree, child ):
	"""From where to where they reach ( cm on the mean body ): from under the belt to over the hem, by
	where the cloth lies over the skin
	"""
	m = np.nonzero(
		( h < .5 ) & ( P[ :, 1 ] < -48 ) & ( P[ :, 1 ] > -118 ) & ( abs( P[ :, 0 ] ) < REACH )
	)[ 0 ]
	on = tree.trace( V[ m ] + N[ m ] * .001, N[ m ], .09 )[ 1 ] >= 0
	x, y, z = P[ m ].T
	a = np.floor( ( np.arctan2( x, z + 2 ) / 2 / np.pi + .5 ) * 15.99 ).astype( int )
	l = np.floor( ( np.arctan2( abs( x ) - 11, z + 2 ) / 2 / np.pi + .5 ) * 11.99 ).astype( int )
	belt = min( y[ on & ( a == k ) & ( y > -75 ) ].max() for k in range( 16 ) )
	outer = abs( x ) > 11
	hem = max( y[ on & outer & ( l == k ) ].min( initial=-78. ) for k in range( 6, 12 ) )
	return (
		-96. if child else float( np.clip( hem + 4, -100, -88.5 ) )
	), float( np.clip( belt - 1., -64.8, -52 ) )

def add( g, V, N, T, P, h, W, child ):
	"""G: what is worn ( shade.py `worn` ), and these with it; and of them which points they are, the
	shares they go with, and which points of the skin they were made of
	"""
	own, grids, S = g[ 6 ], g[ 7 ], g[ 3 ]
	size = lambda i: np.ptp( g[ 0 ][ own == i ][ :, 2 ] )
	round_ = [
		i for i in grids if S[ own == i ][ 0, 0 ] == 0
		and hangs.goes_round(
			(
				lambda q: q[ abs( q[ :, 1 ] - q[ :, 1 ].mean() ) < .02 ]
			)(
				np.stack(
					[ g[ 0 ][ own == i ][ :, 0 ], g[ 0 ][ own == i ][ :, 2 ], -g[ 0 ][ own == i ][ :, 1 ] ],
					1
				)
			)
		)
	]
	wrap = max( round_, key=lambda i: size( i ) if g[ 0 ][ own == i ][ :, 2 ].mean() < 1.0 else -1 )
	c = S[ own == wrap ][ 0 ]
	tree = Tree( g[ 0 ], g[ 4 ][ S[ g[ 4 ][ :, 0 ], 0 ] == 0 ] )
	y0, y1 = reach( V, N, P, h, tree, child )
	arm = of_arms( W )
	m = (
		( h < .5 ) & ~arm & ( abs( P[ :, 0 ] ) < REACH ) & ( P[ :, 1 ] > y0 - 6 ) & ( P[ :, 1 ] < y1 + 6 )
	)
	t = T[ m[ T ].all( 1 ) ]
	Q = np.concatenate( [ V, N, P, W, np.arange( len( V ) )[ :, None ] ], 1 )
	k, t = np.unique( t, return_inverse=True )
	Q, t = Q[ k ], t.reshape( -1, 3 )
	n0 = len( Q )
	for f in ( lambda q: q[ :, 7 ] - y0, lambda q: y1 - q[ :, 7 ] ):
		Q, t = clip( Q, t, f( Q ) )
	k, t = np.unique( t, return_inverse=True )
	t = t.reshape( -1, 3 )
	whole = k < n0
	Q = Q[ k ]
	v, n, p, w = Q[ :, :3 ], nz( Q[ :, 3:6 ] ), Q[ :, 6:9 ], Q[ :, 9:-1 ]
	a, b, rim = beside( t, len( Q ) )
	cnt = np.bincount( a, minlength=len( Q ) )[ :, None ]
	# ( how far within what is not drawn )
	far = np.minimum( p[ :, 1 ] - GONE[ 0 ], GONE[ 1 ] - p[ :, 1 ] )
	off = OUT - ( OUT + INTO ) * ss( .2, 1.8, far )
	x = v + n * off[ :, None ]
	for _ in range( 14 ):
		y = np.stack( [ np.bincount( a, x[ b, j ], len( x ) ) for j in range( 3 ) ], 1 ) / cnt
		x = np.where( rim[ :, None ], x, .4 * x + .6 * y )
		x = x + n * np.maximum( off - ( ( x - v ) * n ).sum( 1 ), 0 )[ :, None ]
	wide = np.arctan2( abs( p[ :, 0 ] ), p[ :, 2 ] + 2 ) * 15.
	A = np.stack( [ wide * .01, p[ :, 1 ] * .01, 0 * wide - .05, wide / .115, p[ :, 1 ] / .115 ], 1 )
	f = np.c_[ t, np.full( len( t ), -1 ) ]
	at = slice( len( g[ 0 ] ), len( g[ 0 ] ) + len( x ) )
	src = np.where( whole, Q[ :, -1 ].round().astype( int ), -1 )
	g = (
		np.concatenate( [ g[ 0 ], x ] ), np.concatenate( [ g[ 1 ], vnormals( x, f ) ] ),
		np.concatenate( [ g[ 2 ], A ] ),
		np.concatenate( [ S, np.tile( np.array( [ 0, 0, c[ 2 ], 0 ], np.uint8 ), ( len( x ), 1 ) ) ] ),
		np.concatenate( [ g[ 4 ], t + len( g[ 0 ] ) ] ), g[ 5 ],
		np.concatenate( [ own, np.full( len( x ), own.max() + 1 ) ] ), grids
	)
	return g, dict(
		at=at, W=w, skin=src, wrap=wrap,
		sunk=SUNK * ss( 0, 1.4, np.minimum( P[ :, 1 ] - y0, y1 - P[ :, 1 ] ) )
		* ( ( h < .5 ) & ~arm & ( abs( P[ :, 0 ] ) < REACH ) ),
		reach=( round( y0, 1 ), round( y1, 1 ) ), points=len( x )
	)

def like( low, X, N, own, a, b, hw ):
	"""How open what is worn lies, outside and within, and what stands before it ( shade.py ): the
	breeches have what the wrap has on its outside over them, for they are seen where they come through
	it, in its place, or when it has fallen away from a lifted thigh, in the open ( with their own, all
	closed, they were black holes in it )
	"""
	i = np.arange( len( X ) )[ low[ 'at' ] ]
	w = np.nonzero( own == low[ 'wrap' ] )[ 0 ]
	near = np.concatenate(
		[
			w[ ( ( c[ :, None ] - X[ w ][ None ] ) ** 2 ).sum( 2 ).argmin( 1 ) ]
			for c in np.array_split( X[ i ], len( i ) // 300 + 1 )
		]
	)
	a, b, hw = a.copy(), b.copy(), hw.copy()
	a[ i ], b[ i ] = a[ near ], b[ near ]
	import shade
	hw[ i ] = shade.turned_heights( hw[ near ], N[ near ], N[ i ] )
	return a, b, hw
