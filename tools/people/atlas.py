"""One sheet for everybody's skin. The scanned head and the body come with their own texture places, cut
into pieces; here every piece gets its place on one square sheet, larger where one looks closer ( the
face, then the hands ).

make() leaves DATAatlas.npz: uv0 ( corners of the coarse faces F0 ), uv ( of the fine faces F ), island (
of each coarse face ), at0 ( which fine point each coarse one is ).
"""

from surface import *
import whole as WH

SIZE, PAD = 2048, 5

def halves( F ):
	"""A step of the subdivision for places on a sheet: straight middles, and the faces in the order
	catmull() gives them
	"""

	def go( uv ):
		c = uv.mean( 1 )
		m = ( uv + np.roll( uv, -1, 1 ) ) / 2
		return np.stack(
			[ np.stack( [ uv[ :, k ], m[ :, k ], c, m[ :, ( k - 1 ) % 4 ] ], 1 ) for k in range( 4 ) ], 1
		).reshape( -1, 4, 2 )

	return go( F )

def islands( F, uv ):
	"""The piece each face belongs to: faces that share a point at one place of the sheet"""
	key = ( F.astype( np.int64 ) << 40 ) ^ (
		np.round( uv[ ..., 0 ] * 4e4 ).astype( np.int64 ) << 20
	) ^ np.round( uv[ ..., 1 ] * 4e4 ).astype( np.int64 )
	_, inv = np.unique( key.ravel(), return_inverse=True )
	inv = inv.reshape( F.shape )
	lab = np.arange( len( F ) )
	while True:
		m = np.full( inv.max() + 1, len( F ) )
		np.minimum.at( m, inv.ravel(), np.repeat( lab, 4 ) )
		new = m[ inv ].min( 1 )
		if ( new == lab ).all():
			return np.unique( lab, return_inverse=True )[ 1 ]
		lab = new

def pack( boxes, side ):
	"""Places for boxes on a square, tallest first, each as low as it fits; None if they do not"""
	sky = np.zeros( side, int )
	at = [ None ] * len( boxes )
	for i in np.argsort( [ -b[ 1 ] * 1000 - b[ 0 ] for b in boxes ] ):
		w, h = boxes[ i ]
		if w > side:
			return None
		roll = np.lib.stride_tricks.sliding_window_view( sky, w ).max( 1 )
		x = int( np.argmin( roll ) )
		y = int( roll[ x ] )
		if y + h > side:
			return None
		sky[ x:x + w ] = y + h
		at[ i ] = ( x, y )
	return at

def make():
	w = np.load( WH.FILE )
	b = np.load( DATA + 'body-male.npz' )
	d = np.load( DATA + 'ict.npz' )
	hm = np.isin( d[ 'M' ], ( 0, 1 ) ) & ( d[ 'F' ] < 14062 ).all( 1 )
	H0 = d[ 'F' ][ hm ]
	assert ( H0 == w[ 'F0' ][ :len( H0 ) ] ).all()
	huv = d[ 'uv' ][ d[ 'T' ][ hm ] ].astype( float )
	C = WH.cage( b )
	s = np.cumsum( b[ 'cage_n' ] ) - b[ 'cage_n' ]
	cuv = np.stack(
		[ b[ 'cage_uv' ][ s + np.minimum( k, b[ 'cage_n' ] - 1 ) ] for k in range( 4 ) ], 1
	).astype( float )
	used = np.zeros( len( b[ 'v2' ] ), bool )
	used[ w[ 'body' ] ] = True
	used[ w[ 'rim' ] ] = True
	low0, low = used[ np.where( C >= 0, C, C[ :, :1 ] ) ].all( 1 ), used[ b[ 'L2' ] ].all( 1 )
	F0, F = w[ 'F0' ], w[ 'F' ]
	assert low0.sum() + len( H0 ) == len( F0 ) and low.sum() + 16 * len( H0 ) == len( F ), (
		low0.sum(), len( F0 ) - len( H0 ), low.sum(), len( F ) - 16 * len( H0 )
	)
	uv0 = np.concatenate( [ huv, cuv[ low0 ] + ( 10, 0 ) ] )
	uv = np.concatenate(
		[ halves( halves( huv ) ), b[ 'uv2' ].reshape( -1, 4, 2 )[ low ].astype( float ) + ( 10, 0 ) ]
	)
	nh = int( w[ 'nh' ] )
	at0 = np.concatenate( [ np.arange( 14062 ), nh + np.searchsorted( w[ 'body' ], w[ 'body0' ] ) ] )
	assert ( w[ 'body' ][ at0[ 14062: ] - nh ] == w[ 'body0' ] ).all()
	z = np.load( DATA + 'anybody.npz' )
	V = z[ 'V' ][ at0 ].astype( float )
	B = np.full( ( len( F0.reshape( -1 ) ) and int( F0.max() ) + 1, 3 ), 9. )
	B[ 14062: ] = b[ 'v2' ][ w[ 'body0' ] ]
	q = np.where( F0 >= 0, F0, F0[ :, :1 ] )
	isl = islands( q, uv0 )
	n = isl.max() + 1
	ar = lambda P: .5 * np.linalg.norm( np.cross( P[ :, 1 ] - P[ :, 0 ], P[ :, 2 ] - P[ :, 0 ] ), axis=1 )
	A = ar( V[ q[ :, [ 0, 1, 2 ] ] ] ) + ar( V[ q[ :, [ 0, 2, 3 ] ] ] )
	u2 = lambda P: .5 * abs(
		( P[ :, 1, 0 ] - P[ :, 0, 0 ] ) * ( P[ :, 2, 1 ] - P[ :, 0, 1 ] )
		- ( P[ :, 1, 1 ] - P[ :, 0, 1 ] ) * ( P[ :, 2, 0 ] - P[ :, 0, 0 ] )
	)
	U = u2( uv0[ :, [ 0, 1, 2 ] ] ) + u2( uv0[ :, [ 0, 2, 3 ] ] )
	want = np.zeros( n )
	info = []
	for i in range( n ):
		m = isl == i
		c = np.median( B[ q[ m ] ].reshape( -1, 3 ), 0 )
		head = np.nonzero( m )[ 0 ][ 0 ] < len( H0 )
		tile = int( np.floor( uv0[ m ][ :, :, 0 ].mean() ) )
		more = ( 3.6 if tile == 0 else 1.25 ) if head else (
			1.95 if abs( c[ 0 ] ) > .33 else 1.35 if c[ 2 ] < .06 else 1.
		)
		want[ i ] = more * ( A[ m ].sum() / U[ m ].sum() ) ** .5
		info.append(
			( int( m.sum() ), round( float( A[ m ].sum() ), 4 ), 'head' if head else 'body', more )
		)
	lo = np.array( [ uv0[ isl == i ].min( ( 0, 1 ) ) for i in range( n ) ] )
	hi = np.array( [ uv0[ isl == i ].max( ( 0, 1 ) ) for i in range( n ) ] )
	# texels a metre at the least
	a, z_ = 100., 4000.
	for _ in range( 24 ):
		k = ( a + z_ ) / 2
		box = [
			tuple( np.ceil( ( hi[ i ] - lo[ i ] ) * want[ i ] * k ).astype( int ) + 2 * PAD )
			for i in range( n )
		]
		flip = [ b_[ 0 ] > b_[ 1 ] for b_ in box ]
		at = pack( [ b_[ ::-1 ] if f else b_ for b_, f in zip( box, flip ) ], SIZE )
		a, z_ = ( k, z_ ) if at else ( a, k )
	k = a
	box = [
		tuple( np.ceil( ( hi[ i ] - lo[ i ] ) * want[ i ] * k ).astype( int ) + 2 * PAD )
		for i in range( n )
	]
	flip = [ b_[ 0 ] > b_[ 1 ] for b_ in box ]
	at = np.array( pack( [ b_[ ::-1 ] if f else b_ for b_, f in zip( box, flip ) ], SIZE ), float )
	flip = np.array( flip )

	def put( x, i ):
		p = ( x - lo[ i ][ :, None ] ) * ( want[ i ] * k )[ :, None, None ]
		f = flip[ i ]
		h = ( ( hi - lo ) * want[ :, None ] * k )[ i ]
		q = p.copy()
		q[ f, :, 0 ], q[ f, :, 1 ] = h[ f, 1 ][ :, None ] - p[ f, :, 1 ], p[ f, :, 0 ]
		# ( turned, never mirrored )
		return ( q + at[ i ][ :, None ] + PAD ) / SIZE

	fi = islands( F, uv )
	key = lambda f, u: ( f.astype( np.int64 ) << 40 ) ^ (
		np.round( u[ ..., 0 ] * 1e4 ).astype( np.int64 ) << 20
	) ^ np.round( u[ ..., 1 ] * 1e4 ).astype( np.int64 )
	ca = { x: y for x, y in zip( key( at0[ q ], uv0 ).ravel().tolist(), np.repeat( isl, 4 ).tolist() ) }
	m_ = np.full( fi.max() + 1, -1 )
	fk = key( F, uv )
	first = np.isin( F, at0 )
	r, c = np.nonzero( first )
	for f, x in zip( fi[ r ].tolist(), fk[ r, c ].tolist() ):
		if m_[ f ] < 0 and x in ca:
			m_[ f ] = ca[ x ]
	assert ( m_ >= 0 ).all(), 'a piece of the fine mesh is not found on the coarse one'
	out0, out = put( uv0, isl ), put( uv, m_[ fi ] )
	np.savez(
		DATA + 'atlas.npz', uv0=out0.astype( np.float32 ), uv=out.astype( np.float32 ),
		island=isl.astype( np.int16 ), at0=at0
	)
	fill = ( u2( out0[ :, [ 0, 1, 2 ] ] ) + u2( out0[ :, [ 0, 2, 3 ] ] ) ).sum()
	print(
		n, 'pieces; at least', round( k ), 'texels a metre, the face', round( k * 3.6 ), '; filled',
		round( float( fill ), 3 )
	)
	return out0, isl, info
