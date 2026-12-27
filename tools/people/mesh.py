"""The mesh that is drawn, one for everybody, out of the fine figure: fine where one looks closer, coarse
elsewhere, its edges sewn. cut() returns its points, triangles, places on the sheet ( atlas.py ), pieces
and the face each triangle came from.
"""

from surface import *
import skin

def lower_lip( q ):
	"""Which of the head's coarse faces ( their corners as fine points ) the lower lip lies on, from where
	it meets the upper one
	"""
	import base
	import figure
	V = figure.figure( base.anybody() )[ 0 ]
	x, y, z = V[ q, 3:6 ].mean( 1 ).T
	inside = np.clip( V[ q, 7 ], 0, 1 ).mean( 1 )
	return np.nonzero(
		( in2d( np.stack( [ abs( x ), y ], 1 ), skin.lipshape() ) < .10 ) & ( z > 7.5 ) & ( inside < .8 )
		& ( y < -3.25 - .02 * x ** 2 )
	)[ 0 ]

def cut():
	"""The mesh the game draws, out of the fine one: the head's own coarse faces, the body's once divided (
	its coarse cells are up to seven centimetres wide ), and the lower lip's too, where the edge of the
	upper lip's shade would run in steps from point to point; sewn together where the two meet. Returns
	the fine points it stands on, its triangles by those points, each corner's place on the sheet, and
	from which coarse face each triangle comes
	"""
	w, at = np.load( DATA + 'whole.npz' ), np.load( DATA + 'atlas.npz' )
	F0, F, a0 = w[ 'F0' ], w[ 'F' ], at[ 'at0' ]
	q = a0[ np.where( F0 >= 0, F0, F0[ :, :1 ] ) ]
	n = int( ( np.where( F0 >= 0, F0, 0 ) < 14062 ).all( 1 ).sum() )
	mid = {}
	# sixteen fine faces to a coarse one, on the body in Blender's order: the four in the middle, then
	# round the edge from the first corner
	f16, u16 = F.reshape( -1, 16, 4 )[ n: ], at[ 'uv' ].reshape( -1, 16, 4, 2 )[ n: ]
	pick = lambda x, a, b: x[ :, a, b ]
	C, M, O = [
		[ pick( x, *k ) for x in ( f16, u16 ) ]
		for k in (
			( [ 4, 7, 10, 13 ], [ 0, 1, 2, 3 ] ), ( [ 5, 8, 11, 14 ], [ 1, 2, 3, 0 ] ),
			( [ 0, 0, 0, 0 ], [ 2, 2, 2, 2 ] )
		)
	]
	assert ( C[ 0 ] == q[ n: ] ).all(), 'the faces of the levels do not follow each other'
	body, ubody = [
		np.concatenate(
			[
				np.stack( [ c_[ :, k ], m_[ :, k ], o_[ :, k ], m_[ :, ( k + 3 ) % 4 ] ], 1 )[ :, None ]
				for k in range( 4 )
			],
			1
		).reshape( -1, 4, *c_.shape[ 2: ] )
		for c_, m_, o_ in zip( C, M, O )
	]
	for k in range( 4 ):
		a, m, b = C[ 0 ][ :, k ], M[ 0 ][ :, k ], C[ 0 ][ :, ( k + 1 ) % 4 ]
		for x, y, v in zip( a.tolist(), b.tolist(), m.tolist() ):
			mid[ ( x, y ) ] = mid[ ( y, x ) ] = v
	# the lower lip: a coarse face's sixteen lie four by four. Their outer edge is walked from corner to
	# corner for the middle of each side; the point in the middle is the one that no point of that edge is
	# beside
	all_uv = at[ 'uv' ]

	def quarters( f ):
		b = F[ 16 * f:16 * f + 16 ]
		e = np.concatenate( [ b[ :, [ k, ( k + 1 ) % 4 ] ] for k in range( 4 ) ] )
		way = {}
		own = set( map( tuple, e.tolist() ) )
		[ way.update( { x: y } ) for x, y in own if ( y, x ) not in own ]
		o = [ int( q[ f, 0 ] ) ]
		while way[ o[ -1 ] ] != o[ 0 ]:
			o.append( way[ o[ -1 ] ] )
		assert len( o ) == 16 and o[
			::4
		] == q[ f ].tolist(), 'the faces of the levels do not follow each other'
		inner = set( b.ravel().tolist() ) - set( o )
		c, = inner - { y for x, y in own | { ( y, x ) for x, y in own } if x in o }
		u = dict( zip( b.ravel().tolist(), all_uv[ 16 * f:16 * f + 16 ].reshape( -1, 2 ) ) )
		f4 = [ ( o[ 4 * k ], o[ 4 * k + 2 ], c, o[ 4 * k - 2 ] ) for k in range( 4 ) ]
		return f4, [ [ u[ x ] for x in y ] for y in f4 ], [
			( o[ 4 * k ], o[ 4 * k + 2 ], o[ ( 4 * k + 4 ) % 16 ] ) for k in range( 4 )
		]

	lip = lower_lip( q[ :n ] )
	cut4 = [ quarters( f ) for f in lip ]
	for _, _, sides in cut4:
		for x, m, y in sides:
			mid[ ( x, y ) ] = mid[ ( y, x ) ] = m
	tri, uv, src = [], [], []
	two = lambda f, u, s: (
		tri.extend( ( f[ [ 0, 1, 2 ] ], f[ [ 0, 2, 3 ] ] ) ),
		uv.extend( ( u[ [ 0, 1, 2 ] ], u[ [ 0, 2, 3 ] ] ) ), src.extend( ( s, s ) )
	)
	fine = np.isin( np.arange( n ), lip )
	rim = (
		( np.isin( q[ :n ], np.unique( q[ n: ] ) ).sum( 1 ) > 1 )
		| np.array(
			[ any( ( a, b ) in mid for a, b in zip( f, f[ 1: ] + f[ :1 ] ) ) for f in q[ :n ].tolist() ]
		)
	) & ~fine
	plain = ~rim & ~fine
	sewn = 0
	ub = at[ 'uv0' ]
	tri.append( q[ :n ][ plain ][ :, [ 0, 1, 2 ] ] )
	uv.append( ub[ :n ][ plain ][ :, [ 0, 1, 2 ] ] )
	src.append( np.nonzero( plain )[ 0 ] )
	tri.append( q[ :n ][ plain ][ :, [ 0, 2, 3 ] ] )
	uv.append( ub[ :n ][ plain ][ :, [ 0, 2, 3 ] ] )
	src.append( np.nonzero( plain )[ 0 ] )
	t_, u_, s_ = [], [], []
	for f in np.nonzero( rim )[ 0 ]:
		p, pu = [], []
		for k in range( 4 ):
			p.append( q[ f, k ] )
			pu.append( ub[ f, k ] )
			m = mid.get( ( int( q[ f, k ] ), int( q[ f, ( k + 1 ) % 4 ] ) ) )
			if m is not None:
				p.append( m )
				pu.append( ( ub[ f, k ] + ub[ f, ( k + 1 ) % 4 ] ) / 2 )
				sewn += 1
		o = next( ( k for k in range( len( p ) ) if p[ k ] not in q[ f ] ), 0 )
		# a fan from a middle point
		p, pu = p[ o: ] + p[ :o ], pu[ o: ] + pu[ :o ]
		for k in range( 1, len( p ) - 1 ):
			t_.append( ( p[ 0 ], p[ k ], p[ k + 1 ] ) )
			u_.append( ( pu[ 0 ], pu[ k ], pu[ k + 1 ] ) )
			s_.append( f )
	tri.append( np.array( t_ ) )
	uv.append( np.array( u_ ) )
	src.append( np.array( s_ ) )
	bs = n + np.arange( len( body ) ) // 4
	body, ubody, bs = np.concatenate(
		[ body, np.array( [ c[ 0 ] for c in cut4 ] ).reshape( -1, 4 ) ]
	), np.concatenate(
		[ ubody, np.array( [ c[ 1 ] for c in cut4 ] ).reshape( -1, 4, 2 ) ]
	), np.concatenate( [ bs, np.repeat( lip, 4 ) ] )
	for c in ( [ 0, 1, 2 ], [ 0, 2, 3 ] ):
		tri.append( body[ :, c ] )
		uv.append( ubody[ :, c ] )
		src.append( bs )
	tri, uv, src = np.concatenate( tri ), np.concatenate( uv ), np.concatenate( src )
	pts, T = np.unique( tri, return_inverse=True )
	T = T.reshape( -1, 3 )
	ok = ( T[ :, 0 ] != T[ :, 1 ] ) & ( T[ :, 1 ] != T[ :, 2 ] ) & ( T[ :, 2 ] != T[ :, 0 ] )
	say( 'the mesh', len( pts ), 'points', int( ok.sum() ), 'triangles,', sewn, 'edges sewn' )
	return pts, T[ ok ], uv[ ok ], at[ 'island' ][ src[ ok ] ], src[ ok ]

def make():
	"""DATAgamemesh.npz: the fine points the drawn mesh stands on, and its triangles"""
	points, tri, *_ = cut()
	np.savez( DATA + 'gamemesh.npz', points=points, tri=tri )
