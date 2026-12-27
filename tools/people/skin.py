"""What is on the skin, point by point: lips, scalp, palms, moles, scars. P: places on the mean face in cm
( the body carries on in the same frame ); B: places on the unmoved body in metres. The colours
themselves are the renderer's; the files carry only what it cannot work out ( shared.py for everybody,
marks() for one person ).
"""

from scan import *

def n3( P, s, o=3, seed=1, g=.5 ):
	return fbm( np.asarray( P, np.float32 ), s, o, g, seed )

def line( Q, pts, wid, n=60 ):
	"""How near ( 0..1 ) to a drawn line on the front of the face; wid: its half width along the way"""
	c = curve( pts, n )
	w = np.interp( np.linspace( 0, 1, n ), np.linspace( 0, 1, len( wid ) ), wid )
	d = np.full( len( Q ), 9. )
	f = np.zeros( len( Q ) )
	for a in range( 0, len( Q ), 40000 ):
		q = Q[ a:a + 40000, None, :c.shape[ 1 ] ] - c
		r = np.sqrt( ( q ** 2 ).sum( 2 ) ) / w
		i = r.argmin( 1 )
		d[ a:a + 40000 ] = r[ np.arange( len( i ) ), i ]
		f[ a:a + 40000 ] = i / ( n - 1 )
	return d, f

LIP = np.array(
	[
		( 2.46, -3.50 ), ( 2.0, -3.10 ), ( 1.5, -2.78 ), ( 1.0, -2.50 ), ( .5, -2.33 ), ( .22, -2.40 ),
		( 0, -2.48 )
	]
)

LOW = np.array( [ ( 0, -4.47 ), ( .5, -4.43 ), ( 1.0, -4.31 ), ( 1.6, -4.09 ), ( 2.1, -3.80 ) ] )

def lipline():
	half = np.concatenate( [ LIP, LOW ] )
	return np.concatenate( [ curve( half[ :7 ], 24 ), curve( half[ 7: ], 24 ) ] )

def lipshape():
	"""The right half of the lips as a closed outline that runs a little past the middle"""
	c = lipline()
	return np.concatenate( [ c[ :24 ], np.array( [ [ -.4, -2.48 ], [ -.4, -4.47 ] ] ), c[ 24: ] ] )

def d_lid( S ):
	"""How far ( cm, seen from the front ) a place is from the edge of the eye"""
	V = data()[ 'V' ]
	e = V[ lids()[ 0 ] ].astype( float )[ :, :2 ]
	c = curve( e, 120, True )
	d = np.full( len( S ), 9. )
	k = np.nonzero(
		( S[ :, 2 ] > 6 ) & ( abs( S[ :, 0 ] - 3.2 ) < 2.4 ) & ( abs( S[ :, 1 ] - 3.5 ) < 1.8 )
	)[ 0 ]
	d[ k ] = np.sqrt( ( ( S[ k, None, :2 ] - c ) ** 2 ).sum( 2 ).min( 1 ) )
	return d

def on_skin( H, V, C ):
	"""A line round the head let down on the skin V, seen from the head's middle C. The outline was drawn
	for another neck and hung up to two centimetres clear of this one: no place was ever near it, and
	hair that should thin out toward it ended there as if cut
	"""
	V = V[ V[ :, 1 ] > -9 ]
	u, r = nz( V - C ), np.linalg.norm( V - C, axis=1 )
	h = nz( H - C )
	out = np.zeros( len( H ) )
	for i in range( len( H ) ):
		d = u @ h[ i ]
		k = np.argpartition( -d, 24 )[ :24 ]
		k = k[ r[ k ] < r[ k ].min() + .8 ]
		w = 1 / ( 1.00002 - d[ k ] )
		# ( behind the ear lies the skull: the nearer of the two )
		out[ i ] = ( r[ k ] * w ).sum() / w.sum()
	return C + h * out[ :, None ]

def scalp( P, edge, skin=None ):
	"""1 where hair grows: outside the half outline `edge`, which runs from the middle of the forehead
	before and behind the ear to the nape ( hairline.EDGE ). skin: the places of a whole head, when P is
	not one
	"""
	C = np.array( [ 0, 4., 1. ] )
	H = on_skin( curve( edge, 220 ), P if skin is None else skin, C )
	ax = nz( np.array( [ 0, -.05, 1. ] ) )
	up = nz( np.array( [ 0, 1, 0 ] ) - ax * ax[ 1 ] )

	def flat( V ):
		u = nz( V )
		r = np.arccos( np.clip( u @ ax, -1, 1 ) )
		s, c = abs( u[ :, 0 ] ), u @ up
		l = np.hypot( s, c ).clip( 1e-9 )
		# the head unrolled about the way ahead
		return np.stack( [ r * s / l, r * c / l ], 1 )

	out = in2d( flat( P - C ), flat( H - C ) ) > 0
	d = np.full( len( P ), 9. )
	k = np.nonzero( P[ :, 1 ] > -9 )[ 0 ]
	for i in range( 0, len( k ), 20000 ):
		d[ k[ i:i + 20000 ] ] = np.sqrt(
			(
				(
					abs( P[ k[ i:i + 20000 ], None ] * ( 1, 0, 0 ) )
					+ P[ k[ i:i + 20000 ], None ] * ( 0, 1, 1 ) - H
				) ** 2
			).sum( 2 ).min( 1 )
		)
	low = ss( 1., -3., P[ :, 2 ] )
	d = np.where( out, d, -d ) + .30 * n3( P, .8, 3, 78 ) + .16 * n3( P, 3.1, 2, 79 )
	# by the way to the line itself: beside the ear an angle would give a hard edge; down the nape hair
	# thins out over twice as long a way
	return np.clip( ss( 0, 1, ( d + .25 + .30 * low ) / ( 1.2 + 1.1 * low ) ), 0, 1 ) * ( P[ :, 1 ] > -9 )

WHITE, MEL, BLOOD = np.array( [ .655, .445, .345 ] ), np.array(
	[ 1.33, 1.66, 2.02 ]
), np.array( [ .06, .50, .40 ] )

def tone( mel, blood=.5 ):
	"""The skin's colour ( linear ) for so much melanin and blood: .08 a pale northern skin, .25 one that
	lives indoors, .3 to .6 our people, 1 very dark
	"""
	return WHITE * np.exp( -MEL * mel ) * np.exp( -BLOOD * ( blood - .5 ) )

def exposure( B, N, h ):
	"""How much sun a place sees over the years: what looks up and out, not what is beneath the chin, under
	the arms or inside the thighs
	"""
	side = N[ :, 0 ] * np.sign( B[ :, 0 ] )
	return np.clip(
		.18 + .62 * ss( -.45, .80, N[ :, 2 ] ) + .16 * ss( -.1, .9, side )
		+ .10 * ss( 0, 1., -N[ :, 1 ] ) * h,
		0, 1
	)

def palms( B, N, g, body ):
	"""1 on the palms and the soles, which hardly tan and have little pigment"""
	d = -.02 if body == 'male' else 0.
	hand = 1 - ss( .150 + d, .185 + d, g )
	inw = ss( .10, .65, -N[ :, 0 ] * np.sign( B[ :, 0 ] ) )
	sole = ss( .55, .95, -N[ :, 2 ] ) * ( 1 - ss( .02, .05, B[ :, 2 ] ) )
	return np.maximum( hand * inw, sole )

def blend( P, s, seed ):
	return fbm( np.asarray( P, np.float32 ), s, 3, .5, seed )

def marks( p, P, B, N, h, g, edge ):
	"""The marks of one life on the skin of the look p, of which each point near one knows the way to its
	middle, so that its edge is sharp however coarse the mesh: moles ( mole: the way, moler: the radius,
	cm ) and old scars ( scar: how far across, how far along in half lengths, 1 where there is one ).
	Also lip and inner, where the lips are and where they meet
	"""
	rg = np.random.default_rng( 7000 + p[ 'seed' ] )
	life = p[ 'life' ]
	x, y, z = P.T
	d = in2d( np.stack( [ abs( x ), y ], 1 ), lipshape() )
	lip = ( 1 - ss( -p[ 'skin' ][ 'lipsoft' ], .05, d ) ) * ss( 8., 9.2, z )
	inner = lip * np.exp( -( ( y + 3.42 + .02 * x ** 2 ) / .30 ) ** 2 )
	bare = ( 1 - lip ) * ( 1 - scalp( P, edge ) * h ) * ( 1 - palms( B, N, g, p[ 'body' ] ) * ( 1 - h ) )
	face = h * ss( 4., 7., z )
	nose = np.exp( -( ( x / 1.5 ) ** 2 + ( ( y - 1.2 ) / 1.9 ) ** 2 ) ) * face
	shoulder = ( 1 - h ) * ss( .35, .85, N[ :, 2 ] ) * ss( 1.20, 1.32, B[ :, 2 ] )
	fore = ( 1 - h ) * ( 1 - ss( .44, .56, g ) ) * ss( .02, .10, g ) * ss(
		.0, .7, N[ :, 0 ] * np.sign( B[ :, 0 ] ) + .5 * N[ :, 2 ]
	)
	# cm, on the head and on the body
	W = np.where( h[ :, None ] > .5, P, B * 100 )

	n = int( rg.poisson( 1.5 + 13 * life[ 'moles' ] ) )
	way, radius = np.full( ( len( P ), 3 ), 9., np.float32 ), np.full( len( P ), .01, np.float32 )
	w = ( .12 * ( 1 - h ) + 1.9 * face + .5 * h ) * bare * ( 1 - .8 * nose ) * ( abs( x ) > .5 )
	w = w * ( ( h < .5 ) | ( z > 1. ) )
	for j in rg.choice( len( P ), n, p=w / w.sum(), replace=False ) if n else []:
		r = float( np.clip( rg.lognormal( -2.35, .42 ), .045, .24 ) )
		q = W - W[ j ]
		k = np.nonzero( ( ( q ** 2 ).sum( 1 ) < ( 3.2 * r + .5 ) ** 2 ) & ( ( h > .5 ) == ( h[ j ] > .5 ) ) )[ 0 ]
		k = k[ ( q[ k ] ** 2 ).sum( 1 ) / r ** 2 < ( way[ k ] ** 2 ).sum( 1 ) / radius[ k ] ** 2 ]
		way[ k ], radius[ k ] = q[ k ], r

	scar = np.tile( np.array( [ 9., 0., 0. ], np.float32 ), ( len( P ), 1 ) )
	for i in range( int( rg.poisson( 2.4 * life[ 'scars' ] ) + ( life[ 'scars' ] > .55 ) ) ):
		w = (
			face * ( rg.uniform() < .35 ) * ( 1 - lip ) * ( abs( x ) > 1.2 )
			+ ( 1 - h ) * ( .5 + fore + shoulder )
		) * bare
		j = rg.choice( len( P ), p=w / w.sum() )
		on_head = h[ j ] > .5
		L = rg.uniform( .9, 2.4 ) if on_head else rg.uniform( 2.5, 7. )
		q = W - W[ j ]
		along = nz( np.array( [ rg.normal( 0, .6 ), 1., 0. ] ) ) if on_head else nz(
			np.cross( N[ j ], rg.normal( 0, 1, 3 ) )
		)
		across = nz( np.cross( np.array( [ 0, 0, 1. ] ) if on_head else N[ j ], along ) )
		u, v = q @ along, q @ across
		v = v + .07 * L * ( ( u / L ) ** 2 * 4 - 1 ) * rg.choice( [ -1, 1 ] ) + .03 * np.sin( u * 5 + i )
		k = np.nonzero(
			( ( h > .5 ) == on_head ) & ( abs( u ) < .75 * L ) & ( abs( v ) < 1.2 )
			& ( ( q ** 2 ).sum( 1 ) < L ** 2 )
		)[ 0 ]
		k = k[ abs( v[ k ] ) < abs( scar[ k, 0 ] ) ]
		scar[ k ] = np.stack( [ v[ k ], u[ k ] / ( .5 * L ), np.ones( len( k ) ) ], 1 )
	return dict( lip=lip, inner=inner, mole=way, moler=radius, scar=scar )
