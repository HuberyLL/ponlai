"""How the hair stops light: the strands as a coarse box of cells ( how much of a ray's way through each
they take, how far it is to the skin ), and for every piece of a strand how deep it lies under the others.
Also which hairs are drawn, as short pieces one of which stands for several.
"""

from surface import *
from pack import u8

def cloud( P, R, n, cell=.012, most=40 ):
	"""How much of a ray's way through each cell the strands take: their shaded breadth by volume ( 1 / m )
	"""
	e = np.ones( len( P ), bool )
	e[ np.cumsum( n ) - 1 ] = False
	k = np.nonzero( e )[ 0 ]
	a, b = P[ k ], P[ k + 1 ]
	l = np.linalg.norm( b - a, axis=1 )
	lo, hi = P.min( 0 ) - 1.5 * cell, P.max( 0 ) + 1.5 * cell
	cell = max( cell, ( hi - lo ).max() / most )
	s = np.ceil( ( hi - lo ) / cell ).astype( int )
	D = np.zeros( s )
	c = ( ( a + b ) / 2 - lo ) / cell - .5
	j = np.floor( c ).astype( int )
	t = c - j
	w = l * ( R[ k ] + R[ k + 1 ] ) * np.pi / 4
	for o in np.ndindex( 2, 2, 2 ):
		q = np.clip( j + o, 0, s - 1 )
		np.add.at( D, tuple( q.T ), w * np.prod( np.where( o, t, 1 - t ), 1 ) )
	return D / cell ** 3, lo, cell

def through( D, lo, cell, O, dirs, reach=.22, first=0. ):
	"""What share of the light from each direction gets through to each point O"""
	s = np.array( D.shape )
	n = max( 2, int( reach / cell / .9 ) )
	st = reach / n
	out = np.empty( ( len( O ), len( dirs ) ), np.float32 )
	for a, d in enumerate( dirs ):
		o = np.zeros( len( O ) )
		for i in range( n ):
			q = np.floor( ( O + d * ( first + ( i + .5 ) * st ) - lo ) / cell ).astype( int )
			ok = ( ( q >= 0 ) & ( q < s ) ).all( 1 )
			o[ ok ] += D[ tuple( q[ ok ].T ) ] * st
		out[ :, a ] = np.exp( -o )
	return out

def depths( P, R, n, ends, faces ):
	"""How deep points of strands ( `ends` ) lie in the hair: how much of a light that comes in straight,
	the way the hair faces there, the hair over them takes, from 1.5 mm out to 18 mm ( an optical depth
	); and how dense the hair is at them ( 1 / m )
	"""
	D, lo, cell = cloud( P, R, n, .003, 400 )
	s = np.array( D.shape )
	k = int( round( .018 / cell ) )
	h = .018 / k

	def at( Q ):
		j = np.floor( ( Q - lo ) / cell ).astype( int )
		ok = ( ( j >= 0 ) & ( j < s ) ).all( 1 )
		r = np.zeros( len( Q ) )
		r[ ok ] = D[ tuple( j[ ok ].T ) ]
		return r

	return sum( at( ends + faces * ( .0015 + ( i + .5 ) * h ) ) for i in range( k ) ) * h, at( ends )

def depth_bytes( over, dense ):
	"""A piece's three bytes of it: at its first point, at its last, and the density between them ( Rows.ts
	reads them back )
	"""
	return np.concatenate(
		[
			u8( np.exp( -.35 * over ) ).reshape( -1, 2 ),
			u8( np.sqrt( dense.reshape( -1, 2 ).mean( 1 ) / 6400 ) )[ :, None ]
		],
		1
	)

def finer( P, n, m=4 ):
	"""The same strands with m - 1 points more between every two, on a smooth curve through them ( Catmull
	and Rom 1974 )
	"""
	own = np.repeat( np.arange( len( n ) ), n )
	s = np.cumsum( n ) - n
	i = np.nonzero( own[ 1: ] == own[ :-1 ] )[ 0 ]
	a, d = P[ np.maximum( i - 1, s[ own[ i ] ] ) ], P[ np.minimum( i + 2, ( s + n - 1 )[ own[ i ] ] ) ]
	b, c = P[ i ], P[ i + 1 ]
	t = ( np.arange( m ) / m )[ None, :, None ]
	b_, a, c, d = b[ :, None ], a[ :, None ], c[ :, None ], d[ :, None ]
	q = .5 * (
		2 * b_ + ( c - a ) * t + ( 2 * a - 5 * b_ + 4 * c - d ) * t ** 2
		+ ( 3 * b_ - a - 3 * c + d ) * t ** 3
	)
	out = np.zeros( ( int( ( ( n - 1 ) * m + 1 ).sum() ), 3 ) )
	n2 = ( n - 1 ) * m + 1
	s2 = np.cumsum( n2 ) - n2
	at = ( s2[ own[ i ] ] + ( i - s[ own[ i ] ] ) * m )[ :, None ] + np.arange( m )
	out[ at ] = q
	out[ s2 + n2 - 1 ] = P[ s + n - 1 ]
	return out, n2

def pieces( P, n, tol, k=8 ):
	"""Strands ( n points each ) as pieces of k points, as many as each needs to stay within tol of its
	way; returns the points, whose strand each piece is, and from where to where along it
	"""
	s = np.cumsum( n ) - n
	out, whose, part = [], [], []
	counts = np.unique( n )
	for c in counts:
		i = np.nonzero( n == c )[ 0 ]
		for a in range( 0, len( i ), 4000 ):
			j = i[ a:a + 4000 ]
			Q = P[ s[ j ][ :, None ] + np.arange( c ) ]
			d = np.linalg.norm( np.diff( Q, axis=1 ), axis=2 )
			l = np.concatenate( [ np.zeros( ( len( j ), 1 ) ), np.cumsum( d, 1 ) ], 1 )
			L = l[ :, -1: ].clip( 1e-6 )
			u = l / L
			left = np.ones( len( j ), bool )
			for m in ( 1, 2, 3, 4, 6, 9, 13, 19, 28 ):
				r = np.nonzero( left )[ 0 ]
				if not len( r ):
					break
				t = np.linspace( 0, 1, m * ( k - 1 ) + 1 )
				q = np.stack(
					[ np.array( [ np.interp( t, u[ x ], Q[ x, :, y ] ) for x in r ] ) for y in range( 3 ) ],
					-1
				)
				back = np.stack(
					[
						np.array( [ np.interp( u[ x ], t, q[ z, :, y ] ) for z, x in enumerate( r ) ] )
						for y in range( 3 )
					],
					-1
				)
				ok = np.linalg.norm( back - Q[ r ], axis=2 ).max( 1 ) < tol
				if m == 28:
					ok[ : ] = True
				g = np.nonzero( ok )[ 0 ]
				for y in range( m ):
					out.append( q[ g ][ :, y * ( k - 1 ):y * ( k - 1 ) + k ] )
					whose.append( j[ r[ g ] ] )
					part.append( np.tile( [ y / m, ( y + 1. ) / m ], ( len( g ), 1 ) ) )
				left[ r[ g ] ] = False
	return np.concatenate( out ), np.concatenate( whose ), np.concatenate( part )

# how far from the skin ( m ) the distances to it reach that the hair's cells hold ( `distances` ): the
# shade of the head on what it stands over ( person.wgsl `pastHead` )
WIDE = .06

def nearest( P, Q, cell=.012 ):
	"""Which point of P lies nearest to each of Q"""
	lo = np.minimum( P.min( 0 ), Q.min( 0 ) ) - 2 * cell
	at = lambda X: np.floor( ( X - lo ) / cell ).astype( np.int64 )
	key = lambda i: ( i[ :, 0 ] * 4096 + i[ :, 1 ] ) * 4096 + i[ :, 2 ]
	kp = key( at( P ) )
	o = np.argsort( kp, kind='stable' )
	ks = kp[ o ]
	iq = at( Q )
	best, who = np.full( len( Q ), np.inf ), np.full( len( Q ), -1 )
	for d in np.ndindex( 3, 3, 3 ):
		k = key( iq + d - 1 )
		a, b = np.searchsorted( ks, k, 'left' ), np.searchsorted( ks, k, 'right' )
		for j in range( int( ( b - a ).max( initial=0 ) ) ):
			q = np.nonzero( a + j < b )[ 0 ]
			c = o[ a[ q ] + j ]
			e = ( ( P[ c ] - Q[ q ] ) ** 2 ).sum( 1 )
			n = e < best[ q ]
			best[ q[ n ] ] = e[ n ]
			who[ q[ n ] ] = c[ n ]
	far = np.nonzero( who < 0 )[ 0 ]
	for a in range( 0, len( far ), 256 ):
		q = far[ a:a + 256 ]
		who[ q ] = ( ( P[ None ] - Q[ q ][ :, None ] ) ** 2 ).sum( 2 ).argmin( 1 )
	return who

def inside( tree, V, F, O ):
	"""Which points lie within the body: most ways out of them first meet the skin from behind"""
	n = np.cross( V[ F[ :, 1 ] ] - V[ F[ :, 0 ] ], V[ F[ :, 2 ] ] - V[ F[ :, 0 ] ] )
	c = np.zeros( len( O ) )
	for d in np.concatenate( [ np.eye( 3 ), -np.eye( 3 ) ] ) + .013:
		d = np.tile( nz( d[ None ] ), ( len( O ), 1 ) )
		r = tree.trace( O, d, 3. )
		k = np.asarray( r[ 1 ] ).astype( int )
		c += ( k >= 0 ) & ( ( n[ np.maximum( k, 0 ) ] * d ).sum( 1 ) > 0 )
	return c > 3.5

def to_triangles( X, A, B, C ):
	"""How far each place is from its triangle ( Ericson 2005, "Real-Time Collision Detection", 5.1.5 )"""
	dot = lambda p, q: ( p * q ).sum( -1 )
	ab, ac, ap, bp, cp = B - A, C - A, X - A, X - B, X - C
	d1, d2, d3, d4, d5, d6 = dot( ab, ap ), dot( ac, ap ), dot( ab, bp ), dot( ac, bp ), dot( ab, cp ), dot(
		ac, cp
	)
	va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2
	over = lambda a, b: a / np.where( abs( b ) < 1e-18, 1e-18, b )
	s = va + vb + vc
	P = A + ab * over( vb, s )[ :, None ] + ac * over( vc, s )[ :, None ]
	for on, q in (
		(
			( va <= 0 ) & ( d4 >= d3 ) & ( d5 >= d6 ),
			B + ( C - B ) * np.clip( over( d4 - d3, d4 - d3 + d5 - d6 ), 0, 1 )[ :, None ]
		),
		(
			( vb <= 0 ) & ( d2 >= 0 ) & ( d6 <= 0 ),
			A + ac * np.clip( over( d2, d2 - d6 ), 0, 1 )[ :, None ]
		),
		(
			( vc <= 0 ) & ( d1 >= 0 ) & ( d3 <= 0 ),
			A + ab * np.clip( over( d1, d1 - d3 ), 0, 1 )[ :, None ]
		),
		( ( d6 >= 0 ) & ( d5 <= d6 ), C ), ( ( d3 >= 0 ) & ( d4 <= d3 ), B ),
		( ( d1 <= 0 ) & ( d2 <= 0 ), A )
	):
		P = np.where( on[ :, None ], q, P )
	return np.linalg.norm( X - P, axis=1 )

def distances( tree, V, T, cells ):
	"""How far each cell lies from the skin ( m ), less than nothing within the body: to the nearest of the
	triangles that meet at its nearest point
	"""
	k = np.nonzero( ( ( V > cells.min( 0 ) - .07 ) & ( V < cells.max( 0 ) + .07 ) ).all( 1 ) )[ 0 ]
	S = V[ k ].astype( np.float32 )
	s2 = ( S * S ).sum( 1 )
	near = k[
		np.concatenate(
			[
				( s2[ None ] - 2 * c @ S.T ).argmin( 1 )
				for c in np.array_split( cells.astype( np.float32 ), len( cells ) // 800 + 1 )
			]
		)
	]
	o = np.argsort( T.ravel(), kind='stable' )
	own = T.ravel()[ o ]
	first, last = np.searchsorted( own, near ), np.searchsorted( own, near, 'right' )
	d = np.full( len( cells ), 1e3 )
	for j in range( ( last - first ).max() ):
		q = first + j < last
		t = T[ o[ first[ q ] + j ] // 3 ]
		d[ q ] = np.minimum(
			d[ q ], to_triangles( cells[ q ], V[ t[ :, 0 ] ], V[ t[ :, 1 ] ], V[ t[ :, 2 ] ] )
		)
	return np.where( inside( tree, V, T, cells ), -d, d )

def with_head( D, lo, cell, X ):
	"""The hair's cells and as many empty ones round them as it takes to hold the head and the neck ( their
	points X ) too
	"""
	s = np.array( D.shape )
	a = np.maximum( np.ceil( ( lo + 1.5 * cell - X.min( 0 ) ) / cell ), 0 ).astype( int )
	b = np.maximum( np.ceil( ( X.max( 0 ) + 1.5 * cell - lo ) / cell ) - s, 0 ).astype( int )
	return np.pad( D, np.stack( [ a, b ], 1 ) ), lo - a * cell

def around( D, solid, lo, cell, cells, dirs ):
	"""From where the light round a head comes to each cell of its hair, past the rest of the hair and the
	head: the mean direction, as long as they agree, and how open the cell lies. In the game's axes,
	slices along z, rows along y, x runs fastest
	"""
	t = through( D, lo, cell, cells, dirs, first=cell )
	o = t.mean( 1 )
	d = t @ dirs / np.maximum( t.sum( 1 ), 1e-6 )[ :, None ]
	G = np.concatenate( [ d, o[ :, None ] ], 1 ).reshape( *D.shape, 4 )
	# ( what lies in the head takes the values beside it, so that a hair at the scalp does not read the
	# dark within )
	w = ( solid < .5 ).astype( float )
	for _ in range( 2 ):
		a, b = np.pad( G * w[ ..., None ], ( ( 1, 1 ), ( 1, 1 ), ( 1, 1 ), ( 0, 0 ) ) ), np.pad( w, 1 )
		n = [
			(
				slice( 1 + i, a.shape[ 0 ] - 1 + i ), slice( 1 + j, a.shape[ 1 ] - 1 + j ),
				slice( 1 + k, a.shape[ 2 ] - 1 + k )
			)
			for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for k in ( -1, 0, 1 )
		]
		g, c = sum( a[ q ] for q in n ), sum( b[ q ] for q in n )
		G = np.where(
			( w < .5 )[ ..., None ] & ( c > 0 )[ ..., None ], g / np.maximum( c, 1e-6 )[ ..., None ], G
		)
		w = np.where( ( w < .5 ) & ( c > 0 ), 1., w )
	return u8(
		np.stack(
			[ G[ ..., 0 ] * .5 + .5, G[ ..., 2 ] * .5 + .5, -G[ ..., 1 ] * .5 + .5, G[ ..., 3 ] ], -1
		)
	).transpose( 1, 2, 0, 3 )[ ::-1 ]
