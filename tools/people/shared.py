"""The file everybody shares: the drawn mesh with its texture places, the masks by which a skin is painted
( where it is oily, how coarse its pores, where it reddens ), the patterns that repeat over it, the bones,
and what of a body never shows under a child's dress.
"""

from surface import *
import skin
import traits
from cloths import FIGURES, PITCH
from mesh import cut
from pack import s8, save, u8
from shade import even

def make( children ):
	"""The file everybody shares: OUTshared.bin. children: the names of all that have been made, whose dresses
	say which part of a body is never seen under one and is not drawn there
	"""
	import base
	import figure
	w = np.load( DATA + 'whole.npz' )
	F = w[ 'F' ]
	i, T, cuv, isl, src = cut()
	V, _, h, _, off, raw, _, at_ = figure.figure( base.anybody() )
	P = V[ i, 3:6 ]
	B = figure.place( V[ :, 3:6 ], at_ )[ i ]
	N = vnormals( V[ :, :3 ], F )[ i ]
	g = V[ i, 8 ]
	h = h[ i ]
	lid = np.clip( V[ i, 6 ], 0, 1 ) * h
	inside = np.clip( V[ i, 7 ], 0, 1 ) * h
	n3 = skin.n3
	x, y, z = P.T
	X = abs( x )
	front = ss( 2., 6., z )
	S = np.stack( [ X, y, z ], 1 )
	head = h > .5
	m = {}
	# the skin's own unevenness: two fields of each size, which each person mixes by an angle of their own
	for k, s in enumerate( ( 101, 202 ) ):
		m[ f'big{k}' ] = n3( P, .16, 3, s ) * .5 + .5
		m[ f'mid{k}' ] = n3( P, .9, 3, s + 1 ) * .5 + .5
	tip = np.exp( -( ( X / 1.25 ) ** 2 + ( ( y - .1 ) / .9 ) ** 2 + ( ( z - 12.6 ) / 1.3 ) ** 2 ) )
	under = np.exp( -( ( X / 1.3 ) ** 2 + ( ( y + .75 ) / .5 ) ** 2 + ( ( z - 11.9 ) / 1. ) ** 2 ) )
	cheek = np.exp( -( ( ( X - 4.4 ) / 1.9 ) ** 2 + ( ( y - .3 ) / 1.5 ) ** 2 ) ) * front
	ear = ss(
		.1, .7, X - ( 6.78 + .27 * np.clip( y, -3, 4 ) )
	) * ss( -3, -1.6, y ) * ( 1 - ss( 4, 5, y ) ) * ( abs( z ) < 3 )
	m[ 'red' ] = .55 * tip + .5 * under + .26 * cheek + .55 * ear
	m[ 'blush' ] = np.exp(
		-( ( ( X - 4.7 ) / 1.7 ) ** 2 + ( ( y - .9 - .28 * ( X - 4.7 ) ) / 1.25 ) ** 2 )
	) * front
	m[ 'pale' ] = (
		np.exp( -( ( X / .75 ) ** 2 + ( ( y - 2.6 ) / 2.2 ) ** 2 ) ) * front * .22
		+ .16 * np.exp( -( ( X / 1.6 ) ** 2 + ( ( y + 6.3 ) / 1.2 ) ** 2 ) ) * front
	) / .4
	m[ 'lids' ] = np.exp( -( ( ( X - 3.2 ) / 1.7 ) ** 2 + ( ( y - 3.4 ) / .95 ) ** 2 ) ** 2 ) * front
	lm = skin.d_lid( S )
	top_ = ss( 3.2, 3.8, y )
	rim_ = np.exp( -( lm / ( ( .10 + .11 * top_ ) * .9 ) ) ** 2 ) * front
	dl, f = skin.line( S[ :, :2 ], ( ( 4.25, 3.60 ), ( 4.75, 3.80 ), ( 5.35, 4.15 ) ), ( .20, .19, .06 ) )
	wing = .34 * ( 1 - ss( .0, 1.6, dl ) ) * ( 1 - .6 * f ) * front
	m[ 'rim' ] = np.maximum( rim_ * ( .30 + .70 * top_ ), wing )
	d = in2d( np.stack( [ X, y ], 1 ), skin.lipshape() )
	mouth = ss( 8., 9.2, z )
	lip = ( 1 - ss( -.09, .05, d ) ) * mouth
	d = np.where( mouth > .5, d, .5 )
	m[ 'oil' ] = (
		.35 + .5 * np.exp( -( X / 2.2 ) ** 2 ) * front * ss( -1, 1, y ) + .3 * cheek + .5 * tip
	) / 1.7
	m[ 'pore' ] = np.clip( .45 + .6 * tip + .55 * cheek + .25 * front, 0, 1.2 ) / 1.2
	ex = skin.exposure( B, N, h )
	pm = skin.palms( B, N, g, 'male' ) * ( 1 - h )
	m[ 'sun' ], m[ 'palm' ] = ex, pm
	e = P * h[ :, None ] + B * 100 * ( 1 - h[ :, None ] )
	m[ 'blot' ] = ss( .0, .6, skin.blend( e, .55, 31 ) )
	m[ 'flush' ] = skin.blend( e, .30, 32 ) * .5 + .5
	face_ = h * ss( 4., 7., z )
	nose = np.exp( -( ( x / 1.5 ) ** 2 + ( ( y - 1.2 ) / 1.9 ) ** 2 ) ) * face_
	chk = np.exp( -( ( ( X - 3.6 ) / 2.1 ) ** 2 + ( ( y - .6 ) / 1.5 ) ** 2 ) ) * face_
	brow_ = np.exp( -( ( ( y - 7. ) / 1.9 ) ** 2 ) ) * face_
	shoulder = ( 1 - h ) * ss( .35, .85, N[ :, 2 ] ) * ss( 1.20, 1.32, B[ :, 2 ] )
	side = N[ :, 0 ] * np.sign( B[ :, 0 ] )
	fore = ( 1 - h ) * ( 1 - ss( .44, .56, g ) ) * ss( .02, .10, g ) * ss( .0, .7, side + .5 * N[ :, 2 ] )
	m[ 'freck' ] = np.clip(
		1.0 * nose + .95 * chk + .35 * brow_ + .8 * shoulder + .45 * fore, 0, 1
	) * ( 1 - lip ) * ( 1 - pm )
	m[ 'aged' ] = np.clip(
		.75 * chk * ss( 2.6, 4.6, X ) + .8 * brow_ * ss( 2.5, 5., X ) + .45 * brow_ + .30 * face_
		+ .55 * shoulder + 1.0 * fore + .9 * ( 1 - h ) * ( 1 - ss( .10, .17, g ) ) * ( 1 - pm ),
		0, 1
	) * ( 1 - lip )
	m[ 'moles' ] = np.clip(
		( .12 * ( 1 - h ) + 1.9 * face_ + .5 * h ) * ( 1 - lip ) * ( 1 - pm ) * ( 1 - .8 * nose )
		* ( ( h < .5 ) | ( z > 1. ) ) / 2,
		0, 1
	)
	m[ 'deep' ] = ss( .3, .9, inside )
	m[ 'lid' ] = lid
	m[ 'head' ] = h
	# the inner corner of an eye is filled with red, wet flesh: the socket that shows round the small
	# round piece there ( traits.corner ) is as that is, not the dark of the inside, or it looks like a bead
	# before a hole
	by = (
		1 - ss( .45, .85, np.linalg.norm( S - np.array( ( 2.0, 3.35, 8.95 ) ), axis=1 ) )
	) * h * ( inside > .2 )
	m[ 'deep' ] = m[ 'deep' ] * ( 1 - by )
	m[ 'lid' ] = np.maximum( lid, by )
	# how far a place lies from the lids' edges and the lips' outline ( cm ): the lines there are drawn by
	# the pixel
	U = figure.back( V[ :, :3 ], off )[ i ]
	near = [
		np.sqrt(
			np.concatenate(
				[
					( ( U[ a:a + 4000, None ] - r[ ::4 ] ) ** 2 ).sum( 2 ).min( 1 )
					for a in range( 0, len( U ), 4000 )
				]
			)
		)
		for r in traits.rails( raw )
	]
	on = head & ( inside < .2 )
	m[ 'above' ] = np.where( on, np.minimum( near[ 0 ], near[ 2 ] ), 9. ) / .5
	m[ 'below' ] = np.where( on, np.minimum( near[ 1 ], near[ 3 ] ), 9. ) / .5
	m[ 'lips' ] = d / .5 * .5 + .5
	# how thin the flesh is: ears, the wings of the nose, fingers
	z1 = np.load( DATA + 'anybody.npz' )
	W = z1[ 'V' ].astype( float )
	W0 = W[ i ]
	Nw = vnormals( W, F )[ i ]
	tree = Tree( W0, T )
	far = np.min(
		[ tree.trace( W0 - Nw * .0012, -nz( Nw + .35 * d_ ), .05 )[ 0 ] for d_ in even( 9, None ) ], 0
	)
	m[ 'thin' ] = ( 1 - ss( .005, .017, np.where( far > 0, far, .05 ) ) ) * np.maximum(
		1 - h,
		np.maximum(
			ss( 6.4, 7.1, X ) * ( z < 3.5 ),
			.6 * np.exp( -( ( ( X - 1.9 ) / .55 ) ** 2 + ( ( y + .25 ) / .6 ) ** 2 ) ) * front
		)
	)
	na = np.load( DATA + 'nails.npz' )[ 'nail' ]
	ch = np.load( DATA + 'ink-chart.npz' )[ 'at' ]
	nh = int( w[ 'nh' ] )
	nail = np.zeros( ( len( i ), 3 ) )
	chart = np.zeros( ( len( i ), 4 ) )
	low = i >= nh
	nail[ low ] = na[ w[ 'body' ][ i[ low ] - nh ] ]
	chart[ low ] = ch[ w[ 'body' ][ i[ low ] - nh ] ]
	say(
		'nail', nail.min( 0 ).round( 2 ), nail.max( 0 ).round( 2 ), 'on',
		int( ( nail[ :, 2 ] > .5 ).sum() ), 'chart', chart.min( 0 ).round( 2 ), chart.max( 0 ).round( 2 )
	)
	# the mesh: points are split where the sheet is cut; the faces a child's dress hides come last
	e = W0[ T ]
	A = .5 * np.linalg.norm( np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1 )
	u2 = .5 * abs(
		( cuv[ :, 1, 0 ] - cuv[ :, 0, 0 ] ) * ( cuv[ :, 2, 1 ] - cuv[ :, 0, 1 ] )
		- ( cuv[ :, 1, 1 ] - cuv[ :, 0, 1 ] ) * ( cuv[ :, 2, 0 ] - cuv[ :, 0, 0 ] )
	)
	size = np.array(
		[ ( A[ isl == k ].sum() / u2[ isl == k ].sum() ) ** .5 for k in range( isl.max() + 1 ) ]
	)
	metric = cuv.astype( float ) * size[ isl ][ :, None, None ]
	key = np.concatenate(
		[ T.reshape( -1, 1 ), np.round( cuv.reshape( -1, 2 ) * 4e4 ) ], 1
	).astype( np.int64 )
	_, first, inv = np.unique( key, axis=0, return_index=True, return_inverse=True )
	inv = inv.reshape( T.shape )
	hid = np.stack( [ np.load( f'{DATA}{k}-hair.npz' )[ 'hide' ] for k in children ] )
	hid = hid.all( 0 ).reshape( -1, 16 ).all( 1 )[ src ]
	say( len( children ), 'children; triangles under every dress', int( hid.sum() ), 'of', len( hid ) )
	import breeches
	order = np.argsort( hid, kind='stable' )
	order = order[ ~breeches.gone( T, P, h )[ order ] ]
	say( 'triangles under everybody\'s breeches', len( hid ) - len( order ) )
	tri = inv[ order ]
	shown = int( ( ~hid[ order ] ).sum() )
	at_v = T.reshape( -1 )[ first ]
	n_ = np.cross(
		W0[ at_v ][ tri[ :, 1 ] ] - W0[ at_v ][ tri[ :, 0 ] ],
		W0[ at_v ][ tri[ :, 2 ] ] - W0[ at_v ][ tri[ :, 0 ] ]
	)
	say(
		'triangles facing out',
		round( float( ( ( n_ * Nw[ at_v ][ tri[ :, 0 ] ] ).sum( 1 ) > 0 ).mean() ), 4 )
	)
	names = list( m )
	numbers = dict(
		masks=names, points=len( i ), corners=len( first ), child=3 * shown,
		scale=dict( pale=.4, oil=1.7, pore=1.2, moles=2., line=.5 )
	)
	arrays = dict(
		point=at_v.astype( np.uint16 ), index=tri.astype( np.uint16 ),
		metric=metric.reshape( -1, 2 )[ first ].astype( np.float32 ), place=P.astype( np.float32 ),
		masks=np.stack( [ u8( m[ k ] ) for k in names ], 1 ),
		nail=np.concatenate( [ s8( nail[ :, :2 ] / 2 ), s8( nail[ :, 2: ] ), s8( nail[ :, 2: ] ) ], 1 ),
		chart=chart.astype( np.float32 ), **tiles()
	)
	import grips
	grips.add_shared( numbers, arrays )
	save( 'shared', numbers, arrays )

# as tiles that repeat
def wavy( n, size, octaves, seed, rough=.6 ):
	"""Noise that joins its own edges: n waves across the tile, then twice as many, and so on; about .5
	"""
	out, amp, top = np.zeros( ( size, size ) ), 1., 0.
	for o in range( octaves ):
		rg = np.random.default_rng( seed * 31 + o )
		m = n * 2 ** o
		a = rg.uniform( 0, 2 * np.pi, ( m, m ) )
		gx, gy = np.cos( a ), np.sin( a )
		t = ( np.arange( size ) + .5 ) / size * m
		i = np.floor( t ).astype( int )
		f = t - i
		s = f ** 3 * ( f * ( f * 6 - 15 ) + 10 )
		at = lambda dj, di: gx[
			( i[ :, None ] + dj ) % m, ( i[ None ] + di ) % m
		] * ( f[ None ] - di ) + gy[
			( i[ :, None ] + dj ) % m, ( i[ None ] + di ) % m
		] * ( f[ :, None ] - dj )
		u, v = s[ None ], s[ :, None ]
		out += amp * (
			( at( 0, 0 ) * ( 1 - u ) + at( 0, 1 ) * u ) * ( 1 - v )
			+ ( at( 1, 0 ) * ( 1 - u ) + at( 1, 1 ) * u ) * v
		)
		top += amp
		amp *= rough
	return .5 + .72 * out / top

def strewn( n, size, seed, kind, r=None, L=1. ):
	"""Points one to a cell on a tile that joins its own edges. kind 'pits': the way to the nearest one, in
	cells; 'net': how near the line between two; 'spots': how deep inside a spot ( 1 its middle ), and
	the spot's own number
	"""
	rg = np.random.default_rng( seed )
	q = rg.uniform( .02, .98, ( n, n, 2 ) )
	idn = rg.uniform( 0, 1, ( n, n ) )
	rad = None if r is None else (
		r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * rg.uniform( 0, 1, ( n, n ) ) ** 2
	) / L * n
	t = ( np.arange( size ) + .5 ) / size * n
	i = np.floor( t ).astype( int )
	X, Y = np.meshgrid( t, t )
	I, J = np.meshgrid( i, i )
	d1, d2 = np.full( ( size, size ), 9. ), np.full( ( size, size ), 9. )
	who = np.zeros( ( size, size ) )
	best = np.full( ( size, size ), -9. )
	for a in range( -2, 3 ):
		for b in range( -2, 3 ):
			c = ( J + a ) % n, ( I + b ) % n
			d = np.hypot( X - ( I + b + q[ c ][ ..., 0 ] ), Y - ( J + a + q[ c ][ ..., 1 ] ) )
			if kind == 'spots':
				v = 1 - d / rad[ c ]
				k = v > best
				best[ k ], who[ k ] = v[ k ], idn[ c ][ k ]
			else:
				k = d < d1
				d2 = np.where( k, d1, np.minimum( d2, d ) )
				d1 = np.where( k, d, d1 )
	return ( np.clip( best, 0, 1 ), who ) if kind == 'spots' else d1 if kind == 'pits' else ( d2 - d1 ) / 2

def cloth_tiles( n=64, S=512, P=256 ):
	"""Weave: n threads by n: slope along both, how light, the slope squared; figures: a layer each, 1
	where the second colour lies
	"""
	rg = np.random.default_rng( 12 )
	t = ( np.arange( S ) + .5 ) / S * n
	U, W = np.meshgrid( t, t )
	R = lambda x, a, b, c, d: c + ( d - c ) * np.clip( ( x - a ) / ( b - a ), 0, 1 )
	own = lambda q, along_: np.clip(
		.5 + .17 * rg.normal( size=n )[ np.floor( q ).astype( int ) % n ]
		+ .06 * np.sin(
			along_ / n * 2 * np.pi * rg.integers( 1, 4, n )[ np.floor( q ).astype( int ) % n ]
			+ rg.uniform( 0, 6.28, n )[ np.floor( q ).astype( int ) % n ]
		),
		0, 1
	)
	nu, nv = own( U, W ), own( W, U )
	su, sv = np.sin( U * np.pi ), np.sin( W * np.pi )
	over = ss( -.25, .25, su * sv )
	mix = lambda a, b: a + ( b - a ) * over
	h = mix( abs( sv ) ** .8 * R( nv, .3, .7, .75, 1.15 ), abs( su ) ** .8 * R( nu, .3, .7, .75, 1.15 ) )
	k = mix( R( nv, .25, .75, .74, 1.16 ), R( nu, .25, .75, .74, 1.16 ) ) * R( h, .05, .6, .62, 1.05 )
	px = n * PITCH * .01 / S
	gx, gy = [ ( np.roll( h, -1, a ) - np.roll( h, 1, a ) ) / 2 * .00027 / px for a in ( 1, 0 ) ]
	say(
		'weave: slope', round( float( np.sqrt( ( gx ** 2 + gy ** 2 ).mean() ) ), 3 ), 'light',
		k.mean().round( 3 ), k.std().round( 3 )
	)
	saw = lambda x, m: abs( x / m % 1 - .5 )
	out = [ np.zeros( ( P, P ) ) ]
	for j, ( a, b ) in enumerate( FIGURES[ 1: ] ):
		x, y = np.meshgrid(
			np.floor( ( np.arange( P * 4 ) + .5 ) / P / 4 * a ),
			np.floor( ( np.arange( P * 4 ) + .5 ) / P / 4 * b )
		)
		dia = lambda m, w: abs( saw( x, m ) + saw( y, m ) - .5 ) < w
		if j == 0:
			f = ( saw( y, 22 ) < .10 ) | ( saw( y, 22 ) < .24 ) & ( saw( y, 22 ) > .19 )
		elif j == 1:
			f = dia( 18, .055 ) | ( saw( x, 18 ) + saw( y, 18 ) < .12 )
		elif j == 2:
			f = saw( y + np.sin( x * 6.28318 / 26 ) * 3.2, 11 ) < .13
		elif j == 3:
			r_ = np.maximum( abs( x - 9.5 ), abs( y - 9.5 ) )
			f = ( ( r_ + .5 ) % 4 < 2 ) & ~( ( abs( x - 9.5 ) < 1.6 ) & ( y > 9.5 ) & ( r_ > 2.5 ) )
		else:
			f = ( y < 44 ) & ( y > 12 ) & dia( 16, .07 ) | ( y < 10 ) & ( y > 5 ) | ( y < 52 ) & ( y > 47 )
		out.append( f.astype( float ).reshape( P, 4, P, 4 ).mean( ( 1, 3 ) ) )
	return dict(
		weave=np.stack(
			[ u8( gx * .5 + .5 ), u8( gy * .5 + .5 ), u8( k / 1.3 ), u8( gx ** 2 + gy ** 2 ) ], -1
		),
		figures=np.stack( [ u8( f ) for f in out ] )
	)

def tiles():
	"""Relief: 5 cm; soft: 12 cm; spots: 8 cm. Slopes are of the skin itself ( rise over run ), .5 is flat
	"""
	S, H = 1024, .00017
	slope = lambda h, L: [
		( np.roll( h, -1, ax ) - np.roll( h, 1, ax ) ) / 2 * H / ( L / h.shape[ 0 ] ) for ax in ( 1, 0 )
	]
	h = ss(
		0, .42, strewn( round( 8.5 * 5 ), S, 3, 'pits' )
	) * .62 * .75 + ss( 0, .10, strewn( 75, S, 4, 'net' ) ) * .30 + wavy( 130, S, 3, 5 ) * .42
	gx, gy = slope( h, .05 )
	fine = wavy( 30, S, 4, 6 )
	say(
		'relief: slope', round( float( np.sqrt( ( gx ** 2 + gy ** 2 ).mean() ) ), 3 ), 'at most',
		round( float( np.hypot( gx, gy ).max() ), 2 ), 'fine', fine.std().round( 3 )
	)
	relief = np.stack( [ u8( gx * .5 + .5 ), u8( gy * .5 + .5 ), u8( gx ** 2 + gy ** 2 ), u8( fine ) ], -1 )
	s2 = 512
	sx, sy = slope( wavy( 31, s2, 3, 7, .5 ) * 1.6, .12 )
	soft = np.stack(
		[
			u8( sx * 2.5 + .5 ), u8( sy * 2.5 + .5 ), u8( wavy( 20, s2, 4, 8, .65 ) ),
			u8( wavy( 84, s2, 3, 9, .6 ) )
		],
		-1
	)
	say(
		'soft slope', round( float( np.sqrt( ( sx ** 2 + sy ** 2 ).mean() ) ), 3 ), 'at most',
		round( float( np.hypot( sx, sy ).max() ), 2 )
	)
	a, ia = strewn( 24, S, 10, 'spots', ( .026, .064 ), 8. )
	b, ib = strewn( 16, S, 11, 'spots', ( .045, .125 ), 8. )
	return dict(
		relief=relief, soft=soft, spots=np.stack( [ u8( a ), u8( ia ), u8( b ), u8( ib ) ], -1 ),
		**cloth_tiles()
	)
