"""Strands and what is made of them: plaits, twisted cords, curls, and Field, the distance to the body
that keeps what falls out of it.
"""

from surface import *

def along( P ):
	return np.concatenate( [ [ 0 ], np.cumsum( np.linalg.norm( np.diff( P, axis=0 ), axis=1 ) ) ] )

def frames( P, up=None ):
	"""Tangent, normal, side at every point of a path; `up` are wished-for normals, else the frame is
	carried along without twist
	"""
	T = nz( np.gradient( P, axis=0 ) )
	if up is None:
		N = np.empty_like( P )
		a = np.array( [ 0, 0, 1. ] ) if abs( T[ 0, 2 ] ) < .9 else np.array( [ 1., 0, 0 ] )
		N[ 0 ] = nz( np.cross( T[ 0 ], np.cross( a, T[ 0 ] ) ) )
		for i in range( 1, len( P ) ):
			v = N[ i - 1 ] - T[ i ] * ( N[ i - 1 ] @ T[ i ] )
			N[ i ] = v / max( np.linalg.norm( v ), 1e-9 )
	else:
		N = nz( up - T * ( up * T ).sum( 1 )[ :, None ] )
	return T, N, np.cross( T, N )

class Strands:
	def __init__( s ):
		s.P, s.R, s.n, s.k = [], [], [], []

	def add( s, H, r, taper=.35, kind=0 ):
		"""H ( hairs, points, 3 ); r the radius, a number or one a hair"""
		m, k = H.shape[ :2 ]
		t = np.linspace( 0, 1, k )
		prof = np.minimum( 1, ( 1 - t ) / max( taper, 1e-3 ) ) ** .6 * .92 + .08
		s.P.append( H.reshape( -1, 3 ).astype( np.float32 ) )
		s.R.append(
			(
				np.broadcast_to( np.asarray( r, float ), ( m, ) )[ :, None ] * prof
			).ravel().astype( np.float32 )
		)
		s.n.append( np.full( m, k ) )
		s.k.append( np.full( m, kind ) )

	def out( s ):
		return np.concatenate( s.P ), np.concatenate( s.R ), np.concatenate( s.n ), np.concatenate( s.k )

def plait(
	S, path, nrm, rg, w=.42, h=.20, lam=1.75, rs=.255, hairs=95, r=.0052, step=.085, grow=( .55, 1.6 ),
	end=1., lift=.16, stray=.05
):
	"""A three-strand plait along `path` ( cm ) with the scalp's normals; grow: its size at the root and
	the length it takes to be full
	"""
	s = along( path )
	L = s[ -1 ]
	m = max( 12, int( L / step ) )
	q = np.linspace( 0, L, m )
	P = np.stack( [ np.interp( q, s, path[ :, k ] ) for k in range( 3 ) ], 1 )
	U = nz( np.stack( [ np.interp( q, s, nrm[ :, k ] ) for k in range( 3 ) ], 1 ) )
	T, N, B = frames( P, U )
	f0 = rg.uniform( 0, 6.28 )
	size = grow[ 0 ] + ( 1 - grow[ 0 ] ) * ss( 0, grow[ 1 ], q )
	lift = ( lift * np.minimum( 1, size + .15 ) )
	size = size * (
		1 + ( end - 1 ) * ss( L - 1.5, L, q )
	) * ( 1 + .09 * np.sin( q * 1.3 + f0 ) + .06 * np.sin( q * 3.1 + 2 * f0 ) )
	loose = .22 * np.sin( q * .9 + 3 * f0 ) + .10 * np.sin( q * 2.3 + 5 * f0 )
	for j in range( 3 ):
		f = 2 * np.pi * ( q + loose ) / lam + 2 * np.pi * j / 3 + f0
		C = P + B * ( w * size * np.sin( f ) )[ :, None ] + N * (
			lift + h * size * np.sin( 2 * f )
		)[ :, None ]
		t1, n1, b1 = frames( C, N )
		a = rg.uniform( 0, 2 * np.pi, hairs )
		d = np.sqrt( rg.uniform( .30, 1, hairs ) )
		jit = rg.normal( 0, .06, ( hairs, 1 ) ) * np.sin(
			q[ None ] * rg.uniform( .6, 2.4, ( hairs, 1 ) ) + rg.uniform( 0, 6.28, ( hairs, 1 ) )
		)
		d = d[ :, None ] + jit + (
			rg.uniform( 0, 1, ( hairs, 1 ) ) < stray
		) * rg.uniform( .1, .7, ( hairs, 1 ) ) * np.maximum(
			0, np.sin( q[ None ] * 1.1 + rg.uniform( 0, 6.28, ( hairs, 1 ) ) )
		) ** 3
		H = C[ None ] + rs * ( d * np.cos( a )[ :, None ] * size )[ ..., None ] * n1[ None ] * .9 + rs * (
			d * np.sin( a )[ :, None ] * size
		)[ ..., None ] * b1[ None ]
		S.add( H, r * rg.uniform( .8, 1.15, hairs ), .03, 1 )
	return P + N * lift[ :, None ]

def rope( path, r, lay=2.2, strands=3, sides=9, seed=0, up=None, step=.10, lump=.0 ):
	"""A twisted cord as a mesh: V, F, and per vertex the angle round its strand, the way along, the strand
	"""
	s = along( path )
	n = max( 8, int( s[ -1 ] / ( step * r / .15 ) ) )
	q = np.linspace( 0, s[ -1 ], n )
	P = np.stack( [ np.interp( q, s, path[ :, k ] ) for k in range( 3 ) ], 1 )
	T, N, B = frames(
		P, None if up is None else np.stack( [ np.interp( q, s, up[ :, k ] ) for k in range( 3 ) ], 1 )
	)
	V, F, A = [], [], []
	rg = np.random.default_rng( seed )
	o = 0
	ph = np.linspace( 0, 2 * np.pi, sides, endpoint=False )
	rr = r * .56
	for j in range( strands ):
		f = 2 * np.pi * q / ( lay * r * 2.4 ) + 2 * np.pi * j / strands
		wob = 1 + lump * np.sin( q / r * 1.9 + j * 2.1 + rg.uniform( 0, 6 ) )
		C = P + ( r * .50 ) * ( np.cos( f )[ :, None ] * N + np.sin( f )[ :, None ] * B )
		t, a, b = frames( C, np.cos( f )[ :, None ] * N + np.sin( f )[ :, None ] * B )
		V.append(
			(
				C[ :, None ]
				+ ( rr * wob )[ :, None, None ]
				* (
					np.cos( ph )[ None, :, None ] * a[ :, None ]
					+ np.sin( ph )[ None, :, None ] * b[ :, None ]
				)
			).reshape( -1, 3 )
		)
		i = np.arange( n * sides ).reshape( n, sides ) + o
		k = np.roll( i, -1, 1 )
		F.append( np.stack( [ i[ :-1 ], k[ :-1 ], k[ 1: ], i[ 1: ] ], -1 ).reshape( -1, 4 ) )
		A.append( np.stack( [ np.tile( ph, n ), np.repeat( q, sides ), np.full( n * sides, j ) ], 1 ) )
		o += n * sides
	return np.concatenate( V ), np.concatenate( F ), np.concatenate( A )

class Field:
	"""Signed distance to the posed body on a grid ( metres ), by passing each cell its nearest surface
	point. `whole`: the surface has no holes within the grid, so what cannot be reached from outside is
	inside, beyond a thin edge too
	"""

	def __init__( s, V, N, lo, hi, h=.0125, whole=False ):
		s.lo, s.h = np.array( lo, float ), h
		s.n = np.ceil( ( np.array( hi ) - lo ) / h ).astype( int ) + 1
		k = ( ( V > s.lo ) & ( V < np.array( hi ) ) ).all( 1 )
		V, N = V[ k ], N[ k ]
		I = np.full( s.n, -1, np.int64 )
		c = np.round( ( V - s.lo ) / h ).astype( int )
		c = np.minimum( c, s.n - 1 )
		I[ c[ :, 0 ], c[ :, 1 ], c[ :, 2 ] ] = np.arange( len( V ) )
		X = np.stack(
			np.meshgrid( *[ np.arange( m ) * h + l for m, l in zip( s.n, s.lo ) ], indexing='ij' ), -1
		)
		D = np.where( I >= 0, ( ( X - V[ I ] ) ** 2 ).sum( -1 ), 1e9 )
		for st in ( 16, 8, 4, 2, 1, 1 ):
			for d in np.ndindex( 3, 3, 3 ):
				if d == ( 1, 1, 1 ):
					continue
				J = np.full_like( I, -1 )
				a = [
					(
						slice( max( 0, -( e - 1 ) * st ), m - max( 0, ( e - 1 ) * st ) ),
						slice( max( 0, ( e - 1 ) * st ), m - max( 0, -( e - 1 ) * st ) )
					)
					for e, m in zip( d, s.n )
				]
				J[ tuple( x[ 0 ] for x in a ) ] = I[ tuple( x[ 1 ] for x in a ) ]
				e = np.where( J >= 0, ( ( X - V[ J ] ) ** 2 ).sum( -1 ), 1e9 )
				b = e < D
				I[ b ] = J[ b ]
				D[ b ] = e[ b ]
		D = np.sqrt( D )
		# by the normal of the nearest point: right close to the skin, but not beyond a thin edge as the
		# ear's
		out = ( ( X - V[ I ] ) * N[ I ] ).sum( -1 ) >= 0
		if not whole:
			s.D = D * np.where( out, 1, -1 )
			s.G = np.stack( np.gradient( s.D, h ), -1 )
			# ( a trunk without its arms has holes: what is reached from outside through them would be
			# outside, and a man's necklace fell through his chest )
			return
		free, wide = D > .9 * h, D > 1.7 * h
		seen = np.zeros_like( free )
		seen[ [ 0, -1 ] ] = seen[ :, [ 0, -1 ] ] = seen[ :, :, -1 ] = True
		# so, away from the skin, what can be reached from outside is outside, and the rest is not ( the
		# body goes on below the grid: its floor is no way in; nor are the holes of the eyes, which are
		# narrower than `wide` )
		seen &= wide & out

		def spread( seen, where ):
			m = seen.copy()
			for i in range( 3 ):
				a = np.moveaxis( m, i, 0 )
				b = np.moveaxis( seen, i, 0 )
				a[ 1: ] |= b[ :-1 ]
				a[ :-1 ] |= b[ 1: ]
			return m & where

		while ( m := spread( seen, wide ) ).sum() > seen.sum():
			seen = m
		for _ in range( 2 ):
			seen = spread( seen, free )
		s.D = D * np.where( np.where( free, seen, out ), 1, -1 )
		s.G = np.stack( np.gradient( s.D, h ), -1 )

	def __call__( s, P ):
		q = np.clip( ( P - s.lo ) / s.h, 0, s.n - 1.001 )
		i = q.astype( int )
		t = q - i
		d = np.zeros( len( P ) )
		g = np.zeros( ( len( P ), 3 ) )
		for e in np.ndindex( 2, 2, 2 ):
			w = np.prod( np.where( e, t, 1 - t ), 1 )
			a = tuple( ( i + e ).T )
			d += w * s.D[ a ]
			g += w[ :, None ] * s.G[ a ]
		return d, nz( g )

def clear_of( P, sdf, clear, n=24, stiff=1 ):
	"""A hanging path pushed out of the body where it would sink in; elsewhere it stays free"""
	P = P.copy()
	for _ in range( n ):
		d, N = sdf( P )
		P[ 1: ] += ( N * np.maximum( 0, clear - d )[ :, None ] * .8 )[ 1: ]
		P = smooth_path( P, stiff )
	return P

def curl(
	S, G, rg, hairs=110, a0=.0016, a1=.0075, pitch=.027, wide=.0032, r=.000048, step=.0035, frizz=.10,
	kind=0, close=1., roots=None, reach=.032
):
	"""A lock of curls about the middle line G ( metres ); roots: where each of its hairs begins, all over
	the lock's own patch of scalp: they come together on the way out, over `reach`
	"""
	hairs = hairs if roots is None else len( roots )
	s = along( G )
	L = s[ -1 ]
	m = int( L / step )
	q = np.linspace( 0, L, m )
	P = np.stack( [ np.interp( q, s, G[ :, k ] ) for k in range( 3 ) ], 1 )
	P = smooth_path( P, 6 )
	T, N, B = frames( P )
	f0 = rg.uniform( 0, 6.28 )
	turn = rg.choice( [ -1, 1 ] )
	pit = pitch * rg.uniform( .8, 1.3 )
	fq = f0 + turn * 2 * np.pi * ( q / pit + .35 * np.sin( q * 55 + rg.uniform( 0, 6 ) ) * ss( 0, .1, q ) )
	ir = [ rg.uniform( 0, 6.28 ) for _ in range( 4 ) ]
	amp = (
		a0 + ( a1 * rg.uniform( .7, 1.25 ) - a0 ) * ss( .0, .16, q )
	) * ( 1 + .26 * np.sin( q * 37 + ir[ 0 ] ) + .12 * np.sin( q * 80 + ir[ 1 ] ) )
	fq = fq + turn * ( .8 * np.sin( q * 27 + ir[ 2 ] ) + .22 * np.sin( q * 64 + ir[ 3 ] ) )
	odd = rg.uniform( 0, 1, hairs ) < frizz
	df = np.where( odd, rg.normal( 0, 1.3, hairs ), rg.normal( 0, .30 * close, hairs ) )
	da = np.where( odd, rg.uniform( .5, 1.9, hairs ), rg.normal( 1, .17 * close, hairs ) )
	u = rg.normal( 0, wide, ( hairs, 2 ) ) * ( 1 + .8 * odd[ :, None ] )
	sl = rg.normal( 0, .004 * close, hairs )
	keep = rg.uniform( .80, 1.0, hairs )
	Q = np.linspace( 0, 1, m )[ None ] * keep[ :, None ]
	idx = Q * ( m - 1 )
	i0 = np.minimum( idx.astype( int ), m - 2 )
	t = ( idx - i0 )[ ..., None ]
	at = lambda X: X[ i0 ] * ( 1 - t ) + X[ i0 + 1 ] * t
	Pm, Nm, Bm = at( P ), at( N ), at( B )
	fm = np.interp(
		idx, np.arange( m ), fq
	) + df[ :, None ] * ( .35 + .65 * Q ) + turn * 2 * np.pi * sl[ :, None ] / pit
	am = np.interp( idx, np.arange( m ), amp ) * da[ :, None ]
	spread = .55 + .9 * Q
	H = Pm + (
		am * np.cos( fm ) + u[ :, :1 ] * spread
	)[ ..., None ] * Nm + ( am * np.sin( fm ) + u[ :, 1: ] * spread )[ ..., None ] * Bm
	if roots is not None:
		H = H + ( roots - H[ :, 0 ] )[ :, None ] * ( 1 - ss( 0, min( reach, .7 * L ), Q * L ) )[ ..., None ]
	S.add( H, r * rg.uniform( .75, 1.2, hairs ), .25, kind )

def smooth_path( P, n ):
	P = P.copy()
	for _ in range( n ):
		P[ 1:-1 ] += .5 * ( ( P[ :-2 ] + P[ 2: ] ) / 2 - P[ 1:-1 ] )
	return P

DOWN = np.array( [ 0, 0, -1. ] )

def blur( G, n ):
	G = G.copy()
	for _ in range( n ):
		G[ :, 1:-1 ] += .5 * ( ( G[ :, :-2 ] + G[ :, 2: ] ) / 2 - G[ :, 1:-1 ] )
	return G
