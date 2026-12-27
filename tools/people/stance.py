"""From the base bodies to ours: the limbs get their length and slimness, the muscles their strength, and
the person stands. Moves points of the unmoved body ( metres ); `g` is each point's way along the skin to
the nearest hand's tip, from reach(). The chest, neck and head never move, but for an old back ( stooped()
).
"""

import os
from surface import *

J = dict(
	female=dict(
		s=( .160, .012, 1.300 ), e=( .251, .023, 1.038 ), w=( .345, -.020, .872 ), t=( .421, -.104, .704 ),
		h=( .085, .010, .860 ), k=( .108, .008, .440 ), a=( .122, .040, .075 ), d=0.
	),
	male=dict(
		s=( .178, .000, 1.315 ), e=( .293, -.002, 1.092 ), w=( .366, -.050, .912 ), t=( .441, -.125, .767 ),
		h=( .090, -.010, .880 ), k=( .137, .012, .460 ), a=( .172, .052, .080 ), d=-.02
	)
)

def reach( who ):
	f = DATA + f'reach-{who}.npy'
	if os.path.exists( f ):
		return np.load( f )
	b = np.load( DATA + f'body-{who}.npz' )
	V, T = b[ 'v2' ].astype( float ), tris( b[ 'L2' ] )
	e = np.concatenate( [ T[ :, :2 ], T[ :, 1: ], T[ :, [ 2, 0 ] ] ] )
	L = np.linalg.norm( V[ e[ :, 0 ] ] - V[ e[ :, 1 ] ], axis=1 )
	d = np.full( len( V ), 9. )
	high = V[ :, 2 ] > .45
	d[ np.argmax( V[ :, 0 ] * high ) ] = 0
	d[ np.argmin( V[ :, 0 ] * high ) ] = 0
	while True:
		o = d.copy()
		np.minimum.at( d, e[ :, 0 ], d[ e[ :, 1 ] ] + L )
		np.minimum.at( d, e[ :, 1 ], d[ e[ :, 0 ] ] + L )
		if ( o - d ).max() < 1e-6:
			break
	np.save( f, d.astype( np.float32 ) )
	return d

def relief( who ):
	"""What stands out from or lies under the body's smooth shape, along the normal ( metres ): its muscles
	and bones, to be made stronger. Kept in a file.
	"""
	f = DATA + f'relief-{who}.npy'
	if os.path.exists( f ):
		return np.load( f )
	b = np.load( DATA + f'body-{who}.npz' )
	V, F = b[ 'v2' ].astype( float ), b[ 'L2' ]
	N = vnormals( V, F )
	S = V
	e = np.linalg.norm( V[ F[ :, 1 ] ] - V[ F[ :, 0 ] ], axis=1 ).mean()
	S = smooth( V, F, np.ones( len( V ) ), int( ( .017 / e ) ** 2 * 2.2 ), .9 )
	h = ( ( V - S ) * N ).sum( 1 )
	h -= smooth( h[ :, None ], F, np.ones( len( V ) ), 200, .9 )[ :, 0 ]
	np.save( f, h.astype( np.float32 ) )
	print( 'relief', who, 'edge', e.round( 4 ), 'rms mm', ( h.std() * 1e3 ).round( 2 ) )
	return h

# the muscles, as ridges laid on the skin of the unmoved body: between two joints from share t0 to t1, set
# off from the line between them ( metres on the
# base man, x outward ), how wide, how high at strength 1, and which way the skin there looks
MUSCLE = dict(
	delt=( 's', 'e', -.10, .42, ( .035, .000, .010 ), .048, .013, ( 1, 0, .3 ) ),
	deltf=( 's', 'e', -.05, .30, ( .010, -.045, .005 ), .036, .008, ( .4, -1, .2 ) ),
	biceps=( 's', 'e', .38, .86, ( .000, -.040, .000 ), .032, .009, ( 0, -1, 0 ) ),
	triceps=( 's', 'e', .22, .74, ( .010, .042, .000 ), .036, .011, ( .3, 1, 0 ) ),
	fore=( 'e', 'w', .02, .50, ( .032, -.010, .000 ), .036, .009, ( 1, -.3, 0 ) ),
	forein=( 'e', 'w', .05, .50, ( -.025, -.015, .000 ), .034, .006, ( -1, -.4, 0 ) ),
	quad=( 'h', 'k', .10, .74, ( .015, -.075, .000 ), .056, .012, ( 0, -1, 0 ) ),
	vast=( 'h', 'k', .16, .78, ( .068, -.020, .000 ), .050, .011, ( 1, -.2, 0 ) ),
	tear=( 'h', 'k', .74, .88, ( -.030, -.050, .000 ), .032, .009, ( -.7, -.7, 0 ) ),
	ham=( 'h', 'k', .22, .76, ( .000, .070, .000 ), .052, .011, ( 0, 1, 0 ) ),
	inner=( 'h', 'k', .12, .55, ( -.060, .010, .000 ), .045, .006, ( -1, .2, 0 ) ),
	calfin=( 'k', 'a', .10, .42, ( -.028, .050, .000 ), .036, .013, ( -.5, .9, 0 ) ),
	calfout=( 'k', 'a', .08, .38, ( .030, .045, .000 ), .034, .011, ( .6, .8, 0 ) ),
	shin=( 'k', 'a', .14, .55, ( .030, -.030, .000 ), .030, .006, ( .8, -.6, 0 ) )
)
TRUNK = dict(
	pec=( ( .040, -.110, 1.235 ), ( .125, -.075, 1.275 ), .052, .013, ( .1, -1, 0 ) ),
	pecup=( ( .050, -.085, 1.305 ), ( .125, -.055, 1.315 ), .036, .006, ( 0, -1, .4 ) ),
	lat=( ( .158, .050, 1.235 ), ( .128, .040, 1.060 ), .052, .015, ( 1, .35, 0 ) ),
	trap=( ( .040, .035, 1.410 ), ( .130, .030, 1.365 ), .034, .013, ( .2, .2, 1 ) ),
	blade=( ( .070, .100, 1.300 ), ( .130, .085, 1.240 ), .050, .007, ( .3, 1, 0 ) ),
	spine=( ( .030, .080, 1.180 ), ( .032, .070, .990 ), .026, .005, ( 0, 1, 0 ) ),
	glute=( ( .070, .100, .880 ), ( .110, .085, .830 ), .062, .011, ( .2, 1, 0 ) ),
	side=( ( .140, -.010, 1.060 ), ( .135, -.010, .975 ), .045, .006, ( 1, 0, 0 ) ),
	belly=( ( .034, -.095, 1.165 ), ( .030, -.095, .950 ), .026, .0052, ( 0, -1, 0 ) )
)
# the cross lines of the belly's muscle, on the man
CREASE = ( 1.052, 1.098, 1.142 )

def muscles( who, V, N, g, much ):
	"""How far each point of the unmoved body rises for the muscles named in `much` ( name: strength ):
	metres along the normal
	"""
	j, m = {
		k: np.array( v ) for k, v in J[ who ].items() if k != 'd'
	}, { k: np.array( v ) for k, v in J[ 'male' ].items() if k != 'd' }
	d = J[ who ][ 'd' ]
	Q = np.stack( [ abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ] ], 1 )
	n = np.stack( [ N[ :, 0 ] * np.sign( V[ :, 0 ] ), N[ :, 1 ], N[ :, 2 ] ], 1 )
	arm = 1 - ss( .55 + d, .70 + d, g )
	near = 1 - ss( .66 + d, .80 + d, g )
	up = np.zeros( len( V ) )
	# the trunk's places are given on the man: carried to the other body by the heights of hip and
	# shoulder and by its breadth
	z0, z1 = m[ 'h' ][ 2 ], m[ 's' ][ 2 ]
	to = lambda p: np.array(
		[
			p[ 0 ] * j[ 's' ][ 0 ] / m[ 's' ][ 0 ], p[ 1 ] * .92 if who == 'female' else p[ 1 ],
			j[ 'h' ][ 2 ] + ( p[ 2 ] - z0 ) * ( j[ 's' ][ 2 ] - j[ 'h' ][ 2 ] ) / ( z1 - z0 )
		]
	)
	for k, h in much.items():
		if k in MUSCLE:
			a, b, t0, t1, off, r, H, look = MUSCLE[ k ]
			A, B = j[ a ], j[ b ]
			ends = A + ( B - A ) * t0 + off, A + ( B - A ) * t1 + off
			mask = near if a in 'sew' else 1 - arm
		else:
			p, q, r, H, look = TRUNK[ k ]
			ends = to( np.array( p ) ), to( np.array( q ) )
			mask = 1 - arm
		f = ss( -.15, .55, n @ nz( np.array( look, float ) ) ) * mask
		c = np.nonzero( f > .5 )[ 0 ]
		line = []
		for t in np.linspace( 0, 1, 14 ):
			x = ends[ 0 ] + ( ends[ 1 ] - ends[ 0 ] ) * t
			# the ridge itself lies on the skin
			line.append( Q[ c[ ( ( Q[ c ] - x ) ** 2 ).sum( 1 ).argmin() ] ] )
		line = smooth_line( np.array( line ) )
		k_ = np.nonzero( f > .001 )[ 0 ]
		e = np.full( len( V ), 9. )
		for s in range( 0, len( k_ ), 40000 ):
			i = k_[ s:s + 40000 ]
			e[ i ] = np.sqrt( ( ( Q[ i, None ] - line ) ** 2 ).sum( 2 ).min( 1 ) )
		ridge = np.exp( -( e / r ) ** 2 )
		if k == 'belly':
			ridge = ridge * (
				1 - min( 1., h ) * .60
				* np.minimum(
					1,
					sum(
						np.exp( -( ( Q[ :, 2 ] - to( np.array( ( 0, 0, c_ ) ) )[ 2 ] ) / .008 ) ** 2 )
						for c_ in CREASE
					)
				)
			)
		up += h * H * f * ridge
	return up

def flesh( who, V, g ):
	"""1 where muscle lies under the skin, near 0 where bone does ( ribs, collar bones, breastbone, hip
	bones, the joints ): what may be made to stand out without a gaunt look
	"""
	j, d = J[ who ], J[ who ][ 'd' ]
	x, y, z = abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ]
	arm = 1 - ss( .55 + d, .70 + d, g )
	q = np.stack( [ x, y, z ], 1 )
	off = np.ones( len( V ) )
	for k, r in ( ( 'e', .050 ), ( 'w', .060 ), ( 'k', .060 ), ( 'a', .090 ) ):
		off = np.minimum( off, ss( r * .7, r * 1.7, np.linalg.norm( q - np.array( j[ k ] ), axis=1 ) ) )
	u = ( z - j[ 'h' ][ 2 ] ) / ( j[ 's' ][ 2 ] - j[ 'h' ][ 2 ] )
	front = 1 - ss( -.04, .02, y )
	belly = front * ( 1 - ss( .055, .095, x ) ) * ss( .10, .22, u ) * ( 1 - ss( .66, .76, u ) )
	behind = ss( .01, .05, y ) * ss( .22, .36, u ) * ( 1 - ss( 1.10, 1.20, u ) )
	chest = front * ss( .74, .82, u ) * ( 1 - ss( .98, 1.06, u ) ) * ss( .03, .06, x )
	leg = 1 - ss( -.12, .02, u )
	trunk = np.maximum( np.maximum( belly * .9, behind ), np.maximum( chest * .7, .10 ) )
	return off * np.maximum( arm, np.maximum( leg, trunk * ( 1 - leg ) ) )

def smooth_line( P, n=4 ):
	P = P.copy()
	for _ in range( n ):
		P[ 1:-1 ] += .5 * ( ( P[ :-2 ] + P[ 2: ] ) / 2 - P[ 1:-1 ] )
	return P

def turn( p, c, axis, ang ):
	"""P turned about the line through c along axis, by an angle a point ( degrees )"""
	k = nz( np.asarray( axis, float ) )
	a = np.radians( ang )[ :, None ]
	v = p - c
	return c + v * np.cos( a ) + np.cross( k, v ) * np.sin( a ) + k * ( v @ k )[ :, None ] * (
		1 - np.cos( a )
	)

def stooped( who, P0, P1, g, turn, deg, zc, y=.045 ):
	"""An old back: from the loins to the shoulders it rounds forward by `deg`, the arms hang from where
	the shoulders have come to, the head goes with the neck and looks where it looked. P0: the points of
	the unmoved body, P1: as they stand; turn: how much of the head's turn each takes. Returns them, and
	how far the head has moved
	"""
	d = J[ who ][ 'd' ]
	h = np.linspace( .90, zc + .05, 240 )
	th = np.radians( deg ) * ss( .96, 1.36, h )
	k = P0[ :, 2 ]
	b = ( abs( P0[ :, 0 ] ) < .04 ) & ( abs( P0[ :, 1 ] - y ) < .12 ) & ( k > .85 )
	o = np.argsort( k[ b ] )
	# where each height of the unmoved trunk stands
	hz = np.interp(
		h, k[ b ][ o ], np.convolve( np.pad( P1[ b, 2 ][ o ], 20, 'edge' ), np.ones( 41 ) / 41, 'valid' )
	)
	c = np.zeros( ( 240, 2 ) )
	dz = np.diff( hz )
	c[ 0 ] = ( y, hz[ 0 ] )
	c[ 1:, 0 ] = y - np.cumsum( np.sin( ( th[ 1: ] + th[ :-1 ] ) / 2 ) * dz )
	c[ 1:, 1 ] = hz[ 0 ] + np.cumsum( np.cos( ( th[ 1: ] + th[ :-1 ] ) / 2 ) * dz )
	at = lambda q, v: np.interp( q, h, v )

	def bend( q, p ):
		a = at( q, th )
		u, v = p[ :, 1 ] - y, p[ :, 2 ] - at( q, hz )
		return np.stack(
			[
				p[ :, 0 ], at( q, c[ :, 0 ] ) + u * np.cos( a ) - v * np.sin( a ),
				at( q, c[ :, 1 ] ) + u * np.sin( a ) + v * np.cos( a )
			],
			1
		)

	q = np.clip( k, h[ 0 ], h[ -1 ] )
	arm = 1 - ss( .50 + d, .71 + d, g )
	T = bend( q, P1 )
	s = np.array( J[ who ][ 's' ] )
	s1 = np.array( [ [ 0, s[ 1 ], at( s[ 2 ], hz ) ] ] )
	hang = P1 + ( bend( np.array( [ s[ 2 ] ] ), s1 ) - s1 )
	n1 = np.array( [ [ 0, y * .4, at( zc, hz ) ] ] )
	move = ( bend( np.array( [ zc ] ), n1 ) - n1 )[ 0 ]
	O = T + ( hang - T ) * arm[ :, None ]
	O = O + ( P1 + move - O ) * turn[ :, None ]
	low = ( k < h[ 0 ] ) & ( arm < .01 )
	O[ low ] = P1[ low ]
	return O, move

class Stance:
	def __init__( s, who, build, stand, zc ):
		s.j = { k: np.array( v ) if k != 'd' else v for k, v in J[ who ].items() }
		s.b, s.st, s.zc = build, stand, zc

	def weights( s, p, g ):
		d = s.j[ 'd' ]
		return 1 - ss( .50 + d, .71 + d, g ), 1 - ss( .370 + d, .450 + d, g ), 1 - ss(
			.180 + d, .240 + d, g
		)

	def heights( s, trunk=None ):
		"""Where build() puts a height of the base body; `trunk`: as if the trunk were stretched by that
		much
		"""
		f = lambda k, d: s.b.get( k, d )
		tr = trunk or f( 'trunk', 1.05 )
		zs = np.linspace( -.05, 1.8, 400 )
		k = 1 + ( tr - 1 ) * (
			1 - ss( s.zc - .12, s.zc - .02, zs )
		) + ( f( 'leg', 1.14 ) - tr ) * ( 1 - ss( .80, .92, zs ) ) - ( f( 'leg', 1.14 ) - 1 ) * (
			1 - ss( .07, .13, zs )
		)
		c = np.concatenate( [ [ 0 ], np.cumsum( ( k[ 1: ] + k[ :-1 ] ) / 2 * np.diff( zs ) ) ] )
		c += s.zc - np.interp( s.zc, zs, c )
		return lambda v: np.interp( v, zs, c )

	def build( s, p, g ):
		b, j = s.b, s.j
		f = lambda k, d: b.get( k, d )
		m = np.array( [ 1, 1, 1. ] )
		S = np.sign( p[ :, 0 ] )
		q = p * np.stack( [ S, S * 0 + 1, S * 0 + 1 ], 1 )
		arm, fore, hand = s.weights( p, g )
		z = q[ :, 2 ].copy()
		o = q.copy()
		# the torso and the legs: slimmer, and longer the lower they are
		body = ( 1 - arm )[ :, None ]
		leg = 1 - ss( .72, .88, z )
		foot = 1 - ss( .06, .13, z )
		hk, ka = j[ 'k' ] - j[ 'h' ], j[ 'a' ] - j[ 'k' ]
		t1 = np.clip( ( j[ 'h' ][ 2 ] - z ) / ( j[ 'h' ][ 2 ] - j[ 'k' ][ 2 ] ), -.3, 1 )[ :, None ]
		t2 = np.clip( ( j[ 'k' ][ 2 ] - z ) / ( j[ 'k' ][ 2 ] - j[ 'a' ][ 2 ] ), 0, 1.3 )[ :, None ]
		ax = j[ 'h' ] + hk * t1 + ka * t2
		r = q - ax
		r[ :, 2 ] = 0
		thin = leg * ( 1 - foot )
		o += body * (
			thin * (
				f( 'thigh', .92 ) + ( f( 'shin', .92 ) - f( 'thigh', .92 ) ) * t2.clip( 0, 1 )[ :, 0 ] - 1
			)
		)[ :, None ] * r
		if f( 'apart', 1. ) != 1:
			low = 1 - ss( .66, .80, z )
			# a small body's legs stand as near each other as they are short; between them, at the top,
			# nothing crosses the middle
			o[ :, 0 ] += body[ :, 0 ] * leg * ( f( 'apart', 1. ) - 1 ) * (
				ax[ :, 0 ] * low + np.minimum( q[ :, 0 ], ax[ :, 0 ] ) * ( 1 - low )
			)
		w = ( 1 - leg ) * (
			1 - ss( s.zc - .16, s.zc - .02, z ) * ( 1 - f( 'yoke', 0. ) * ss( .055, .120, q[ :, 0 ] ) )
		)
		hip = np.exp( -( ( z - .86 ) / .10 ) ** 2 )
		waist = np.exp( -( ( z - 1.05 ) / .07 ) ** 2 )
		kx = 1 + w * ( f( 'wide', 1. ) - 1 ) + ( f( 'hip', .94 ) - 1 ) * hip * ( 1 - leg * .5 ) + (
			f( 'waist', 1. ) - 1
		) * waist
		ky = 1 + w * ( f( 'deep', .96 ) - 1 )
		yc = np.interp( z, ( .8, .95, 1.1, 1.3 ), ( .02, .0, -.01, .0 ) )
		o[ :, 0 ] += body[ :, 0 ] * q[ :, 0 ] * ( kx - 1 )
		o[ :, 1 ] += body[ :, 0 ] * ( q[ :, 1 ] - yc ) * ( ky - 1 )
		if f( 'bust', 1. ) != 1:
			r_ = np.exp(
				-( ( ( q[ :, 0 ] - .085 ) / .062 ) ** 2 + ( ( z - 1.205 ) / .070 ) ** 2 ) ** 1.5
			) * ss( -.040, -.075, q[ :, 1 ] ) * body[ :, 0 ]
			o[ :, 1 ] += r_ * ( f( 'bust', 1. ) - 1 ) * ( q[ :, 1 ] + .085 ).clip( None, 0 )
		Z = s.heights()
		o[ :, 2 ] = o[ :, 2 ] + body[ :, 0 ] * ( Z( z ) - z )
		# the arms: longer along each part, slimmer about their middle, carried by the shoulder
		sh = np.array( [ ( f( 'wide', 1. ) - 1 ) * j[ 's' ][ 0 ], 0, Z( j[ 's' ][ 2 ] ) - j[ 's' ][ 2 ] ] )
		o += arm[ :, None ] * sh
		parts = (
			( 's', 'e', f( 'upper', 1.08 ) ), ( 'e', 'w', f( 'fore', 1.12 ) ),
			( 'w', 't', f( 'hand', 1.05 ) )
		)
		near = np.full( len( q ), 9. )
		rad = np.zeros_like( q )
		for a, b_, k in parts:
			u = j[ b_ ] - j[ a ]
			L = np.linalg.norm( u )
			u = u / L
			t = np.clip( ( q - j[ a ] ) @ u, 0, L * ( 1.2 if b_ == 't' else 1 ) )
			o += ( arm * ( k - 1 ) * t )[ :, None ] * u
			v = q - j[ a ] - t[ :, None ] * u
			e = np.linalg.norm( v, axis=1 )
			c_ = ( e < near ) & ( b_ != 't' )
			rad[ c_ ] = v[ c_ ]
			near[ c_ ] = e[ c_ ]
		o += ( arm * ( 1 - hand ) * ( f( 'arm', .92 ) - 1 ) )[ :, None ] * rad
		if f( 'ball', 1. ) != 1:
			# the round of the shoulder, as slight as the arm that hangs from it
			o += (
				( 1 - ss( .66 + s.j[ 'd' ], .84 + s.j[ 'd' ], g ) ) * ( 1 - arm ) * ( f( 'ball', 1. ) - 1 )
			)[ :, None ] * ( q - j[ 's' ] )
		if f( 'palm', 1. ) != 1:
			u = j[ 't' ] - j[ 'w' ]
			u = u / np.linalg.norm( u )
			v = q - j[ 'w' ]
			v = v - ( v @ u )[ :, None ] * u
			o += ( arm * hand * ( f( 'palm', 1. ) - 1 ) )[ :, None ] * v
		if f( 'sole', 1. ) != 1:
			k_ = ( 1 - arm ) * ( 1 - ss( .09, .19, z ) ) * ( f( 'sole', 1. ) - 1 )
			o[ :, 0 ] += k_ * ( q[ :, 0 ] - j[ 'a' ][ 0 ] )
			o[ :, 1 ] += k_ * ( q[ :, 1 ] - j[ 'a' ][ 1 ] )
		o[ :, 0 ] *= S
		return o

	def joint( s, k, side ):
		"""Where a joint has come to by build()"""
		p = s.j[ k ][ None ]
		g = dict( s=.70, e=.41, w=.21, t=0. ).get( k, 9. )
		return s.build( p + 1e-9, np.array( [ g + s.j[ 'd' ] ] ) )[ 0 ] * ( side, 1, 1 )

	def stand( s, p0, o, g ):
		"""O = build( p0 ); the weights are read from p0"""
		f = s.st
		arm, fore, hand = s.weights( p0, g )
		z, x = p0[ :, 2 ], p0[ :, 0 ]
		o = o.copy()
		trunk = 1 - arm
		X, Y, Z_ = np.eye( 3 )
		for sd, n in ( ( 1, 'l' ), ( -1, 'r' ) ):
			on = ( x * sd > 0 )
			a = f.get( 'arm' + n, ( 14, 0, -14, 0 ) )
			A = arm * on
			E, W, S_ = ( s.joint( k, sd ) for k in 'ews' )
			o = s.curl( o, W, s.joint( 't', sd ), hand * on, sd, a[ 6 ] ) if len( a ) > 6 else o
			o = turn( o, W, X, a[ 3 ] * hand * on )
			if len( a ) > 5:
				u = nz( W - E )
				w_ = ss( .05, 1., ( o - E ) @ u / np.linalg.norm( W - E ) ) * fore * on
				# the forearm rolls more and more toward the wrist
				o = turn( o, E, u, sd * a[ 5 ] * np.maximum( w_, hand * on ) )
			o = turn( o, E, X, a[ 2 ] * fore * on )
			o = turn( o, E, Y, sd * ( a[ 4 ] if len( a ) > 4 else 0 ) * fore * on )
			o = turn( o, S_, X, a[ 1 ] * A )
			o = turn( o, S_, Y, sd * a[ 0 ] * A )
			l = f.get( 'leg' + n, ( 0, 0, 0, 0 ) )
			H, K, T = ( s.joint( k, sd ) for k in 'hka' )
			side = ss( -.03, .03, x * sd ) * trunk
			hip = ( 1 - ss( .80, .95, z ) ) * side
			o = turn( o, T, X, l[ 3 ] * ( 1 - ss( .05, .11, z ) ) * side )
			o = turn( o, K, X, l[ 2 ] * ( 1 - ss( .39, .49, z ) ) * side )
			o = turn( o, H, X, l[ 1 ] * hip )
			o = turn( o, H, Y, sd * l[ 0 ] * hip )
			o = turn( o, H, Z_, sd * l[ 4 ] * hip if len( l ) > 4 else 0 * hip )
		pel = ( 1 - ss( .95, 1.14, z ) ) * trunk
		h = f.get( 'pelvis', ( 0, 0, 0 ) )
		c = np.array( [ 0, 0, s.joint( 'h', 1 )[ 2 ] + .14 ] )
		o = turn( o, c, Y, h[ 0 ] * pel )
		o[ :, 0 ] += h[ 1 ] * pel
		o = turn( o, c, Z_, h[ 2 ] * pel )
		return o

	def curl( s, o, W, T, k, sd, bend ):
		"""The fingers of a loose hand: bent more and more past the knuckles, `bend` degrees at the middle
		finger's tip, the small finger most
		"""
		i = np.nonzero( k > .98 )[ 0 ]
		if not len( i ):
			return o
		u = nz( T - W )
		q = o[ i ] - W
		c = q - ( q @ u )[ :, None ] * u
		_, _, B = np.linalg.svd( c[ ::max( 1, len( c ) // 4000 ) ], full_matrices=False )
		n = nz( B[ 1 ] - u * ( B[ 1 ] @ u ) )
		n = n * -np.sign( n[ 0 ] * sd )
		v = np.cross( n, u )
		v = v * -np.sign( v[ 1 ] )
		L = np.linalg.norm( T - W )
		t = q @ u
		a, b = q @ v, q @ n
		t0 = .50 * L
		e = np.maximum( t - t0 - 1.6 * np.maximum( a - .032, 0 ), 0 )
		full = L - t0
		kb = np.radians( bend ) / full * ( 1 - .22 * np.clip( a / .035, -1, 1 ) )
		f = kb * e
		R = 1 / kb
		t2 = np.where( e > 0, t - e + R * np.sin( f ) + b * -np.sin( f ), t )
		b2 = np.where( e > 0, R * ( 1 - np.cos( f ) ) + b * np.cos( f ), b )
		o = o.copy()
		o[ i ] = W + t2[ :, None ] * u + a[ :, None ] * v + b2[ :, None ] * n
		return o

	def __call__( s, p, g ):
		"""The hips tilt until both feet stand on the same ground"""
		o = s.build( p, g )
		feet = ( p[ :, 2 ] < .12 )
		h = list( s.st.get( 'pelvis', ( 0, 0, 0 ) ) )
		q, b, gg = p[ feet ], o[ feet ], g[ feet ]
		L = q[ :, 0 ] > 0
		if 'legl' in s.st:
			for _ in range( 6 ):
				s.st = { **s.st, 'pelvis': tuple( h ) }
				r = s.stand( q, b, gg )
				d = r[ L, 2 ].min() - r[ ~L, 2 ].min()
				h[ 0 ] += np.degrees( d / ( 2 * s.joint( 'h', 1 )[ 0 ] + .04 ) ) * .9
			s.tilt = h[ 0 ]
			s.gap = d
		return s.stand( p, o, g )
