"""A person as the file the game reads: the mesh it draws, how open each point lies to the light, the hair
as strands with how it stops light, what is worn, and the numbers of the skin and the eyes.
"""

import zlib
from PIL import Image
from surface import *
import ages
import bones
import breeches
import brows
import corner
import eyeshade
import figure
import grips
import looks
import skin
import traits
from cloths import KIND, worn
from cloud import (
	WIDE, around, cloud, depth_bytes, depths, distances, finer, nearest, pieces, through,
	with_head
)
from hairline import EDGE
from moles import moles
from pack import box16, oct16, s8, save, turned, u8
from shade import APART, NEAR, clipped, covered, even, evened, frame, horizon, leaks, opened

Image.MAX_IMAGE_PIXELS = None

# how far at most ( m ) from a strand those lie that it stands for: a loose one's end lies far from any
# other, but near the skin none may leave the scalp
SPREAD, NARROW = .006, .0015

LONE = ( 8., 60. )

def levelled( V, N, T, P, h, rounds=30 ):
	"""The body with the dent under the outer end of the collarbone evened: the mesh sinks there by a few
	millimetres in one place, and a low sun made a bruise of it
	"""
	d = np.sqrt(
		( ( abs( P[ :, 0 ] ) - 11.9 ) / 1.3 ) ** 2 + ( P[ :, 1 ] + 16.9 ) ** 2
		+ ( ( P[ :, 2 ] - 1.4 ) / 1.3 ) ** 2
	)
	w = ( 1 - ss( 1.2, 3.6, d ) ) * ( h < .5 )
	e = np.unique(
		np.sort( np.concatenate( [ T[ :, [ 0, 1 ] ], T[ :, [ 1, 2 ] ], T[ :, [ 2, 0 ] ] ] ), 1 ), axis=0
	)
	a, b = np.concatenate( [ e, e[ :, ::-1 ] ] ).T
	n = np.maximum( np.bincount( a, minlength=len( V ) ), 1 )[ :, None ]
	X = V.copy()
	for _ in range( rounds ):
		X += .5 * w[ :, None ] * (
			np.stack( [ np.bincount( a, X[ b, j ], len( X ) ) for j in range( 3 ) ], 1 ) / n - X
		)
	say(
		'under the collarbone evened by at most',
		round( 1000 * float( np.linalg.norm( X - V, axis=1 ).max() ), 1 ), 'mm'
	)
	return X, nz( N + ( vnormals( X, np.c_[ T, np.full( len( T ), -1 ) ] ) - N ) * np.sqrt( w )[ :, None ] )

def make( who, most=720000 ):
	p = looks.of( who )
	z = np.load( DATA + who + '.npz' )
	q = np.load( DATA + who + '-hair.npz' )
	w = np.load( DATA + 'whole.npz' )
	gm = np.load( DATA + 'gamemesh.npz' )
	i, T = gm[ 'points' ], gm[ 'tri' ].astype( np.int32 )
	W = z[ 'V' ].astype( float )
	F = w[ 'F' ]
	ground = float( z[ 'marks' ][ 1 ] )
	N = vnormals( W, F )[ i ]
	V = W[ i ]
	P = z[ 'rest' ][ i ].astype( float )
	h = z[ 'head' ][ i ]
	V, N = levelled( V, N, T, P, h )
	rg = np.random.default_rng( 5 )
	arrays = {}
	say( who )
	if p[ 'child' ]:
		assert 'hide' in q.files, 'a child without its dress'
	# hair: how it stops light; then the strands
	HP, HR, Hn, Hk = q[ 'P' ].astype( float ), q[ 'R' ].astype( float ), q[ 'n' ].astype( int ), q[ 'kind' ]
	D, lo, cell = cloud( HP, HR, Hn )
	D, lo = with_head( D, lo, cell, V[ ( h > .5 ) & ( P[ :, 1 ] > -13 ) & ( abs( P[ :, 0 ] ) < 10.5 ) ] )
	s_ = np.array( D.shape )
	cells = (
		np.stack( np.meshgrid( *[ np.arange( k ) for k in s_ ], indexing='ij' ), -1 ).reshape( -1, 3 ) + .5
	) * cell + lo
	ray = even( 40, None )
	skin_d = distances( Tree( V, T ), V, T, cells ).reshape( s_ )
	skull = np.clip( .5 - skin_d / cell, 0, 1 )
	say( 'cells within the body', int( skull.sum() ), 'of', skull.size )
	arrays[ 'around' ] = around( D + 400 * skull, skull, lo, cell, cells, ray )

	def smooth_at( G, O, lo=lo, cell=cell ):
		n_ = np.array( G.shape )
		c = np.clip( ( O - lo ) / cell - .5, 0, n_ - 1.001 )
		j = np.floor( c ).astype( int )
		t = c - j
		r = np.zeros( len( O ) )
		for o in np.ndindex( 2, 2, 2 ):
			r += np.prod( np.where( o, t, 1 - t ), 1 ) * G[ tuple( np.minimum( j + o, n_ - 1 ).T ) ]
		return r

	say(
		'hair', len( Hn ), 'strands, cells', tuple( s_ ), 'of', round( cell * 100, 1 ), 'cm, thickest',
		round( float( D.max() ) ), '/ m'
	)
	start = np.cumsum( Hn ) - Hn
	scalp = skin.scalp( P, EDGE[ p[ 'line' ] ], z[ 'rest' ].astype( float )[ z[ 'head' ] > .5 ] ) * h
	beard_ = np.zeros( len( Hn ), bool )
	if p[ 'whiskers' ]:
		at_ = nearest( V, HP[ start ] )
		beard_ = ( P[ at_, 1 ] < 4.8 ) & ( P[ at_, 2 ] > .8 ) & ( h[ at_ ] > .5 ) & ( scalp[ at_ ] < .5 )
		say( 'beard', int( beard_.sum() ), 'strands' )
	own = rg.permutation( np.nonzero( ( Hn > 1 ) & ~beard_ )[ 0 ] )
	length = np.zeros( len( Hn ) )
	e = np.linalg.norm( np.diff( HP, axis=0 ), axis=1 )
	c_ = np.concatenate( [ [ 0 ], np.cumsum( e ) ] )
	length = c_[ start + Hn - 1 ] - c_[ start ]
	width = HR[ start + np.maximum( Hn // 3, 0 ) ]
	sample = own[ :1500 ]
	cat = np.concatenate( [ np.arange( start[ j ], start[ j ] + Hn[ j ] ) for j in sample ] )
	a_, _, _ = pieces( HP[ cat ], Hn[ sample ], .0008 )
	per = len( a_ ) / len( sample )
	keep = own[ :max( 2500, int( most / 8 / per ) ) ]
	cat = np.concatenate( [ np.arange( start[ j ], start[ j ] + Hn[ j ] ) for j in keep ] )
	A, whose, part = pieces( HP[ cat ], Hn[ keep ], .0008 )
	# ( a hair that hangs loose, with next to nothing round it at its end or along half its way, is seen
	# for itself: it goes in a curve where one of many may go in straight pieces )
	dens = smooth_at( D, HP )
	dens = dens[ np.lexsort( ( dens, np.repeat( np.arange( len( Hn ) ), Hn ) ) ) ]
	lone = np.nonzero( ( dens[ start ] < LONE[ 0 ] ) | ( dens[ start + Hn // 2 ] < LONE[ 1 ] ) )
	lone = np.nonzero( np.isin( keep, lone[ 0 ] ) )[ 0 ]
	cat = np.concatenate(
		[ np.arange( start[ j ], start[ j ] + Hn[ j ] ) for j in keep[ lone ] ]
	) if len( lone ) else None
	if len( lone ):
		a_, w_, p_ = pieces( *finer( HP[ cat ], Hn[ keep[ lone ] ] ), .0001 )
		m_ = ~np.isin( whose, lone )
		say( 'loose', len( lone ), 'strands, in', len( a_ ), 'pieces, before', int( ( ~m_ ).sum() ) )
		A, whose, part = np.concatenate( [ A[ m_ ], a_ ] ), np.concatenate(
			[ whose[ m_ ], lone[ w_ ] ]
		), np.concatenate( [ part[ m_ ], p_ ] )
	wide = ( width * length )[ ~beard_ ].sum() / ( width[ keep ] * length[ keep ] ).sum()
	rad = width[ keep ][ whose ]
	who_ = whose.astype( float )
	kind = np.zeros( len( A ), int )
	say(
		'kept', len( keep ), 'of', len( Hn ), 'in', len( A ), 'pieces, each', round( wide, 2 ),
		'times as broad'
	)
	sets = [ ( A, rad, whose, part, kind, Hk[ keep ][ whose ] * 0 ) ]
	more = 0
	for name, k_, m_ in ( ( 'lash', 2, None ), ( 'brow', 1, 7 ), ( 'stub', 3, 4 ), ( 'fur', 3, 4 ) ):
		if name + 'P' not in z.files:
			continue
		B, R = z[ name + 'P' ].astype( float ), z[ name + 'R' ]
		n = z[ 'lashN' ].astype( int ) if name == 'lash' else np.full( len( R ) // m_, m_ )
		st = np.cumsum( n ) - n
		b, wh, pa = pieces( B, n, 9. )
		sets.append(
			(
				b, R[ st ][ wh ], wh + 500000 * k_, pa,
				np.full( len( b ), k_ ), 0 * wh
			)
		)
	if beard_.any():
		j_ = np.nonzero( beard_ & ( Hn > 1 ) )[ 0 ]
		cat = np.concatenate( [ np.arange( start[ j ], start[ j ] + Hn[ j ] ) for j in j_ ] )
		b, wh, pa = pieces( HP[ cat ], Hn[ j_ ], .0006 )
		sets.append( ( b, width[ j_ ][ wh ], wh + 2000000, pa, np.full( len( b ), 4 ), 0 * wh ) )
	A, rad, whose, part, kind = [ np.concatenate( [ s[ k ] for s in sets ] ) for k in range( 5 ) ]
	order_ = np.where(
		( kind == 0 ) | ( kind > 2 ), rg.permutation( whose.max() + 1 )[ whose ] / ( whose.max() + 1. ), -1.
	)
	o = np.lexsort( ( part[ :, 0 ], whose, order_ ) )
	A, rad, whose, part, kind = A[ o ], rad[ o ], whose[ o ], part[ o ], kind[ o ]
	first = int( ( kind == 1 ).sum() + ( kind == 2 ).sum() )
	pts, hbox = box16( turned( A.reshape( -1, 3 ), ground ) )
	k_ = np.repeat( kind, 8 )
	D5, lo5, c5 = cloud( HP, HR, Hn, .005, 90 )
	r_ = np.sqrt(
		max( wide, 1. ) / np.pi
		/ np.maximum( smooth_at( D5, A.reshape( -1, 3 ), lo5, c5 ) / ( 2 * HR.mean() * np.pi / 4 ), 1. )
	)
	r_ = np.where(
		k_ == 0,
		np.clip(
			r_, .00005,
			NARROW + ( SPREAD - NARROW )
			* ss(
				.15, .6,
				(
					part[ :, :1 ] + ( part[ :, 1: ] - part[ :, :1 ] ) * np.linspace( 0, 1, 8 )[ None ]
				).ravel()
			)
		),
		0.
	)
	say(
		'the strands left out lie within, mm',
		( np.percentile( r_[ k_ == 0 ], [ 5, 50, 95 ] ) * 1e3 ).round( 2 )
	)
	r1 = np.random.default_rng( 9 ).uniform( 0, 1, whose.max() + 1 )[ whose ]
	r2 = np.random.default_rng( 10 ).uniform( 0, 1, whose.max() + 1 )[ whose ]
	rmax = float( rad.max() )
	arrays[ 'strand' ] = np.concatenate(
		[ pts, np.round( r_ / SPREAD * 65535 ).astype( np.uint16 )[ :, None ] ], 1
	).astype( np.uint16 )
	arrays[ 'piece' ] = np.stack(
		[
			kind.astype( np.uint8 ), u8( rad / rmax ), u8( r1 ), u8( r2 ), u8( part[ :, 0 ] ),
			u8( part[ :, 1 ] )
		],
		1
	)
	G_ = arrays[ 'around' ][ ::-1 ].transpose( 2, 0, 1, 3 ) / 255. * 2 - 1
	ends_ = A[ :, [ 0, 7 ] ].reshape( -1, 3 )
	over_, dense_ = depths(
		HP, HR, Hn, ends_,
		nz(
			np.stack(
				[
					smooth_at( G_[ ..., 0 ], ends_ ), -smooth_at( G_[ ..., 2 ], ends_ ),
					smooth_at( G_[ ..., 1 ], ends_ )
				],
				1
			) + 1e-4
		)
	)
	arrays[ 'depth' ] = depth_bytes( over_, dense_ )
	say(
		'the hair over the strands takes, optical depths',
		np.percentile( over_, [ 10, 50, 90 ] ).round( 2 ), 'dense, / m',
		np.percentile( dense_, [ 50, 95 ] ).round( 0 )
	)
	top = float( np.percentile( D[ D > 0 ], 99.5 ) )
	# ( slices along -y, rows along z, x runs fastest: z ahead, y up in the game's axes )
	arrays[ 'cloud' ] = np.stack(
		[ u8( np.sqrt( np.clip( D / top, 0, 1 ) ) ), u8( .5 - skin_d / ( 2 * WIDE ) ) ], -1
	).transpose( 1, 2, 0, 3 )[ ::-1 ]
	# what they wear, and how open each point of skin and cloth lies
	B4 = bones.kept()
	W4 = grips.dense( B4, i )
	g = worn( q, ground, z, p[ 'fleshtone' ] )
	VV, TT, low = V, T, None
	N0 = N.copy()
	if g:
		g, low = breeches.add( g, V, N, T, P, h, W4, p[ 'child' ] )
		say( 'breeches', low[ 'points' ], 'points, from and to', low[ 'reach' ] )
	if g:
		VV, TT = np.concatenate( [ V, g[ 0 ] ] ), np.concatenate( [ T, g[ 4 ] + len( V ) ] )
	gv, gn = turned( VV, ground ), turned( np.concatenate( [ N, g[ 1 ] ] ) if g else N )
	if g:
		fl_ = g[ 3 ][ :, 0 ] == KIND[ 'flesh' ]
		g[ 1 ][ fl_ ] = nz(
			g[ 1 ][ fl_ ] + 1.6 * ( z[ 'nodR' ].astype( float ) @ np.array( [ 0, -1., 0 ] ) )[ None ]
		)
		gn[ len( V ): ] = turned( g[ 1 ] )
	# ( the shade is worked out with the limbs apart: grips.py `Ajar`. gv, gn: as they stand; pv, pn:
	# there )
	at_j = bones.places( turned( W, ground ), B4 )
	w4, on4 = grips.beside(
		gv[ len( V ): ], g[ 4 ], gv[ :len( V ) ], at_j, W4
	) if g else ( W4[ :0 ], None )
	if low:
		w4[ low[ 'at' ] ] = low[ 'W' ]
		on4[ low[ 'at' ] ] = 0
	ajar = grips.Ajar( at_j, np.concatenate( [ W4, w4 ] ) )
	skin_, cloth_ = slice( 0, len( V ) ), slice( len( V ), None )
	pv, pn = ajar.place( gv ), ajar.turn( gn )
	there = lambda n, i: ajar.along( frame( n )[ 0 ], n, i )
	tree = Tree( pv, TT )

	def open_( O, n, off=.0012, tree=tree ):
		return np.mean( [ tree.trace( O + n * off, nz( n + r * .999 ), .6, 1 )[ 1 ] < 0 for r in ray ], 0 )

	op = open_( pv[ skin_ ], pn[ skin_ ] )
	veil = through( D, lo, cell, V + N * 1.2 * cell, ray )
	cosw = np.clip( N @ ray.T, 0, 1 )
	veil = ( veil * cosw ).sum( 1 ) / cosw.sum( 1 )
	near5 = through( D5, lo5, c5, V + N * .001, ray, 1.2 * cell )
	under = np.where( h > .5, ( near5 * cosw ).sum( 1 ) / cosw.sum( 1 ), 1. )
	veil = veil * under
	say( 'under the hair', np.percentile( under[ h > .5 ], [ 5, 25, 50 ] ).round( 2 ) )
	say(
		'open', np.percentile( op, [ 5, 50, 95 ] ).round( 2 ), 'through the hair',
		np.percentile( veil[ h > .5 ], [ 5, 50, 95 ] ).round( 2 )
	)
	# ( before anything reads how open the skin lies: what a cloth covers takes that of the skin beside it
	# )
	broad_ = Tree(
		pv, np.concatenate( [ T, ( g[ 4 ] + len( V ) )[ g[ 3 ][ g[ 4 ][ :, 0 ], 0 ] == 0 ] ] )
	) if g else tree
	x_, y_, z_ = P.T
	nares_ = ( h > .5 ) & ( abs( abs( x_ ) - .85 ) < .65 ) & ( y_ > -.95 ) & ( y_ < .6 ) & ( z_ > 10.5 )
	hz = horizon(
		broad_, pv[ skin_ ], pn[ skin_ ], 16, leaks( op - .38 * nares_ ), along=there( gn[ skin_ ], skin_ )
	)
	low_ = ( 1 - ss( -7, -5, P[ :, 1 ] ) ) * ss( -32, -27, P[ :, 1 ] ) * (
		1 - ss( 13, 17, abs( P[ :, 0 ] ) )
	)
	k_ = np.nonzero( low_ )[ 0 ]
	hz[ k_ ] += (
		np.minimum(
			hz[ k_ ],
			horizon( broad_, pv[ k_ ], pn[ k_ ], 16, leaks( op[ k_ ] ), APART, along=there( gn[ k_ ], k_ ) )
		)
		- hz[ k_ ]
	) * low_[ k_ ][ :, None ]
	nares_ &= op < .62
	# ( round a nostril's opening no light at all gets in under the tip of the nose: a bright sliver stood
	# in it )
	shut0 = hz[ nares_ ].copy()
	B_ = figure.place(
		P, np.load( DATA + f"neck-{ 'f' if p[ 'body' ] == 'female' else 'm' }.npz" )[ 'off' ]
	)
	if g:
		only = Tree( gv[ len( V ): ], g[ 4 ][ g[ 3 ][ g[ 4 ][ :, 0 ], 0 ] != KIND[ 'flesh' ] ] )
		cov = covered( only, gv[ :len( V ) ], gn[ :len( V ) ] )
		shut_ = np.nonzero( ( op < .12 ) & ( h < .5 ) & ~cov )[ 0 ]
		near_ = nearest( only.v, gv[ shut_ ] )
		cov[ shut_[ np.linalg.norm( only.v[ near_ ] - gv[ shut_ ], axis=1 ) < .015 ] ] = True
		hz, x_ = opened( hz, np.stack( [ op, veil ], 1 ), gv[ :len( V ) ], gn[ :len( V ) ], T, cov )
		op, veil = x_.T
		say( int( cov.sum() ), 'points of the skin lie under what is worn' )
	# the navel: a pit of a few points at this mesh, black where flesh hands the light on
	wide_, tall_ = p[ 'navel' ][ 1:3 ]
	pit = ( h < .5 ) & ( B_[ :, 1 ] < -.05 ) & (
		np.hypot( B_[ :, 0 ] / wide_, ( B_[ :, 2 ] - p[ 'navel' ][ 0 ] ) / tall_ ) < 2.0
	)
	hz[ pit ] *= .60 if hz[ pit ].mean() > .85 else .88
	op[ pit ] = np.maximum( op[ pit ], .48 )
	say( int( pit.sum() ), 'points in the navel' )
	# the lids' rims and the corners of the eyes: the row of points behind the edge stands in the socket's
	# dark and would draw a black line round the eye, where wet flesh hands the light on: they lie as the
	# open skin beside them does, and have its light
	ey = turned( z[ 'eyeC' ], ground )
	er = np.atleast_1d( z[ 'eyeR' ] ).astype( float )
	rim_ = ( h > .5 ) & (
		np.linalg.norm( gv[ :len( V ), None ] - ey[ None ], axis=2 ) < er * 1.9
	).any( 1 ) & ( ( op < .35 ) | ( hz.mean( 1 ) > .80 ) )
	_, x_ = opened( hz, gn[ :len( V ) ], gv[ :len( V ) ], gn[ :len( V ) ], T, rim_, 8 )
	gn[ :len( V ) ][ rim_ ] = nz( x_[ rim_ ] )
	N = np.stack( [ gn[ :len( V ), 0 ], -gn[ :len( V ), 2 ], gn[ :len( V ), 1 ] ], 1 )
	hz, x_ = opened( hz, np.stack( [ op, veil ], 1 ), gv[ :len( V ) ], gn[ :len( V ) ], T, rim_, 8 )
	op, veil = x_.T
	op[ rim_ ] *= .85
	say( int( rim_.sum() ), 'points of the rims' )
	root_ = ( h > .5 ) & (
		abs( abs( P[ :, 0 ] ) - 7.83 ) < .43
	) & ( abs( P[ :, 1 ] - 3.35 ) < .5 ) & ( abs( P[ :, 2 ] + .7 ) < .85 ) & (
		( op < .6 ) | ( hz.mean( 1 ) > .80 )
	)
	hz, x_ = opened( hz, np.stack( [ op, veil ], 1 ), gv[ :len( V ) ], gn[ :len( V ) ], T, root_, 8 )
	op, veil = x_.T
	op[ root_ ] *= .8
	# ( the fold is a hair's breadth wide, but the triangles that run out of it are seen: they stood there
	# as a black dash )
	say( int( root_.sum() ), "points at the bottom of the fold over the ears' roots" )
	# brows, lashes, beards and the hair of the body: which way they face, how open they lie and what
	# stands before them, one row a piece in the file's order
	few = np.nonzero( kind > 0 )[ 0 ]
	if len( few ):
		_, one_, back_ = np.unique( whose[ few ], return_index=True, return_inverse=True )
		mid_ = turned( A[ few[ one_ ] ][ :, 3 ], ground )
		at_ = nearest( gv[ :len( V ) ], mid_ )
		ahead_ = turned( ( z[ 'nodR' ].astype( float ) @ np.array( [ 0, -1., 0 ] ) )[ None ] )
		lash_ = kind[ few[ one_ ] ] == 2
		n_s = np.where( lash_[ :, None ], ahead_, gn[ at_ ] )
		n_p = ajar.turn( n_s, at_ )
		hs = horizon( tree, ajar.place( mid_, at_ ) + n_p * .0006, n_p, 8, along=there( n_s, at_ ) )
		arrays[ 'stand' ] = np.concatenate(
			[
				np.round( n_s * 127 + 128 ).astype( np.uint8 ),
				u8( np.where( lash_, .8, op[ at_ ] ) )[ :, None ], u8( hs )
			],
			1
		)[ back_ ]
		say(
			'short hairs', len( one_ ), 'in', len( few ), 'pieces; the sky is hidden up to, degrees',
			np.degrees( np.arcsin( np.percentile( hs, [ 50, 90 ] ) ) ).round( 0 )
		)
	else:
		arrays[ 'stand' ] = np.zeros( ( 0, 12 ), np.uint8 )
	pos, vbox = box16( turned( V, ground ) )
	arrays.update( position=pos, normal=oct16( turned( N ) ), open=np.stack( [ u8( op ), u8( veil ) ], 1 ) )
	shade = 1 - p[ 'brow' ][ 'under' ] * brows.density( P, p[ 'brow' ] ) * ( h > .5 )
	lm = p[ 'traits' ].get( 'margin', ( 0, 0, 0, 0, 1, .058 ) )
	V0, _, _, eyes, off_, raw = figure.figure( p )[ :6 ]
	shade = shade * (
		1 - .92 * lm[ 3 ] * traits.crease( figure.back( V0[ i, :3 ], off_ ), eyes, p[ 'traits' ], raw )
		* ( h > .5 )
	) if 'fold' in p[ 'traits' ] and lm[ 3 ] else shade
	arrays[ 'mark' ] = np.stack( [ u8( scalp ), u8( shade ), u8( under ), u8( under * 0 ) ], 1 )
	say( 'shade of brow and fold, least', shade.min().round( 2 ) )
	mv_, mr_, all_, less_ = moles(
		np.where( h[ :, None ] > .5, P, B_ * 100 ), h, T, z[ 'mole' ][ i ].astype( float ),
		z[ 'moler' ][ i ].astype( float )
	)
	say( all_, 'moles,', less_, 'left out beside another' )
	m_ = np.concatenate( [ np.clip( mv_, -1.27, 1.27 ) / 1.27, mr_[ :, None ] * 4 ], 1 )
	s_c = z[ 'scar' ][ i ]
	arrays[ 'mole' ] = s8( m_ )
	arrays[ 'scar' ] = s8(
		np.stack(
			[
				np.clip( s_c[ :, 0 ], -1.2, 1.2 ) / 1.2, np.clip( s_c[ :, 1 ], -1.6, 1.6 ) / 1.6,
				s_c[ :, 2 ], 0 * s_c[ :, 0 ]
			],
			1
		)
	)
	# the edges of the nostrils run aslant over the rows of the mesh, and their shade ran in teeth: it is
	# drawn even along the rows. ( Between the lips that made it worse: a point there lies a millimetre
	# from the edge of the shade, and drawn toward its neighbours it was half a millimetre wrong: the lips
	# keep what was measured. )
	x_, y_, z_ = P.T
	e_ = np.concatenate( [ T[ :, [ 0, 1 ] ], T[ :, [ 1, 2 ] ], T[ :, [ 2, 0 ] ] ] )
	a_e, b_e = np.concatenate( [ e_, e_[ :, ::-1 ] ] ).T
	beside_ = np.maximum( np.bincount( a_e, minlength=len( op ) ), 1 )
	by_lips = in2d( np.stack( [ abs( x_ ), y_ ], 1 ), skin.lipshape() )
	lips_ = ( h > .5 ) & ( z_ > 7.5 ) & ( y_ > -7 ) & ( y_ < 0 ) & ( by_lips < .45 )
	lips = lips_ & ( by_lips < .06 ) & ( y_ < -1.5 )
	lips_ |= ( h > .5 ) & ( z_ > 9. ) & ( y_ > -1.8 ) & ( y_ < .5 ) & ( abs( x_ ) < 2.2 )
	seam_ = lips_ & ( op < .40 )
	seam_ = lips_ & ( seam_ | ( np.bincount( a_e, seam_[ b_e ], len( op ) ) > 0 ) )
	for _ in range( 2 ):
		even_ = seam_ & ~lips
		hz[ even_ ] = evened( hz, gv[ :len( V ) ], gn[ :len( V ) ], T )[ even_ ]
		op[ seam_ ] = ( op + np.bincount( a_e, op[ b_e ], len( op ) ) / beside_ )[ seam_ ] / 2
	arrays[ 'open' ] = np.stack( [ u8( op ), u8( veil ) ], 1 )
	own_ = clipped( hz, gn[ :len( V ) ], T )
	hz = evened( own_, gv[ :len( V ) ], gn[ :len( V ) ], T, 2 )
	hz[ lips ] = own_[ lips ]
	hz[ nares_ ] = np.maximum( hz[ nares_ ], shut0 )
	arrays[ 'horizon' ] = u8( hz )
	say(
		'its own shade: the sky is hidden up to, degrees',
		np.degrees( np.arcsin( np.percentile( hz, [ 50, 90, 99 ] ) ) ).round( 0 ), 'at the nose',
		float( hz.mean() ).__round__( 3 )
	)
	axes_ = eyeshade.axes(
		*[
			turned( ( z[ 'nodR' ].astype( float ) @ np.array( v ) )[ None ] )[ 0 ]
			for v in ( [ 0, -1., 0 ], [ 0, 0, 1. ] )
		]
	)
	lp_, ln_ = turned( z[ 'lashP' ].astype( float ), ground ), z[ 'lashN' ].astype( int )
	side_ = np.linalg.norm( lp_[ np.cumsum( ln_ ) - ln_ ][ :, None ] - ey[ None ], axis=2 ).argmin( 1 )
	on_ = np.repeat( side_, ln_ )
	kap_ = np.radians( p[ 'kappa' ] )
	bare_ = Tree(
		pv, np.concatenate( [ T, ( g[ 4 ] + len( V ) )[ g[ 3 ][ g[ 4 ][ :, 0 ], 0 ] != KIND[ 'flesh' ] ] ] )
	) if g else tree
	eyes_ = [
		eyeshade.shades(
			bare_, ey[ e ], er[ e ], axes_,
			( lp_[ on_ == e ], z[ 'lashR' ][ on_ == e ].astype( float ), ln_[ side_ == e ] ),
			np.array( [ np.sin( kap_ * ( 1 - 2 * e ) ), 0, np.cos( kap_ ) ] ), NEAR
		)
		for e in range( 2 )
	]
	arrays.update(
		eyeHorizon=u8( np.concatenate( [ v[ 0 ] for v in eyes_ ] ) ),
		eyeFan=u8( np.concatenate( [ v[ 1 ] for v in eyes_ ] ) ),
		eyeOpen=u8( np.concatenate( [ v[ 3 ] for v in eyes_ ] ) )
	)
	lets = float( np.mean( [ v[ 2 ] for v in eyes_ ] ) )
	say( 'the lashes let through', round( lets, 2 ) )
	# ( the cloths' heights are asked without the arms, which move the most of all: a hand's shade painted
	# on a skirt would stay there, and stood in spots )
	if g:
		O_, n_, Op, np_ = gv[ cloth_ ], gn[ cloth_ ], pv[ cloth_ ], pn[ cloth_ ]
		a_, b_ = open_( Op, np_ ), open_( Op, -np_ )
		own_ = g[ 6 ]
		k_ = np.bincount( own_, ( b_ - a_ ) ) > 0
		k_ &= np.bincount( own_, g[ 3 ][ :, 0 ] ) == 0
		k_[ own_[ low[ 'at' ] ][ 0 ] ] = False
		back = k_[ own_ ]
		say( int( k_.sum() ), 'cloths turned right side out' )
		a_, b_ = np.where( back, b_, a_ ), np.where( back, a_, b_ )
		n_, np_ = np.where( back[ :, None ], -n_, n_ ), np.where( back[ :, None ], -np_, np_ )
		g[ 1 ][ back ] *= -1
		fl = back[ g[ 4 ][ :, 0 ] ]
		g[ 4 ][ fl ] = g[ 4 ][ fl ][ :, ::-1 ]
		fk = g[ 3 ][ :, 0 ] == KIND[ 'flesh' ]
		a_, b_ = np.where( fk, .55, a_ ), np.where( fk, .55, .16 + .84 * b_ )
		arm_ = ( h < .5 ) & ( abs( B_[ :, 0 ] ) > .22 )
		at_w = nearest( gv[ :len( V ) ], O_ )
		on_arm = arm_[ at_w ].astype( float )
		on_arm = (
			np.bincount( own_, on_arm ) / np.maximum( np.bincount( own_ ), 1 ) > .8
		)[ own_ ] & ( g[ 3 ][ :, 0 ] != 0 )
		calm_ = np.concatenate(
			[ T[ ~arm_[ T ].any( 1 ) ], g[ 4 ][ ~on_arm[ g[ 4 ] ].any( 1 ) ] + len( V ) ]
		)
		calm = Tree( pv, calm_ )
		hw = horizon( calm, Op, np_, 8, leaks( a_ ), along=there( n_, cloth_ ) )
		# ( a cord over a shoulder sinks into it where the arm is raised, and stood black on whoever let it
		# hang: a cord lies as open as the opener of the two leaves it )
		cord = np.nonzero( g[ 3 ][ :, 0 ] == KIND[ 'cord' ] )[ 0 ]
		if len( cord ):
			O, n, t = O_[ cord ], n_[ cord ], frame( n_[ cord ] )[ 0 ]
			hangs_ = Tree( gv, calm_ )
			a_[ cord ] = np.maximum( a_[ cord ], open_( O, n, tree=Tree( gv, TT ) ) )
			hw[ cord ] = np.minimum(
				hw[ cord ], horizon( hangs_, O, n, 8, leaks( a_[ cord ] ), along=( t, np.cross( t, n ) ) )
			)
	# ( jade and shell let the light through: they do not stand in their own way, nothing of them is
	# closed, and what comes in at one place comes out at another; or the narrow sides of a ring would be
	# black )
	lit = np.isin( g[ 3 ][ :, 0 ], ( KIND[ 'jade' ], KIND[ 'shell' ] ) ) if g else np.zeros( 0, bool )
	if lit.any():
		free = Tree( pv, np.concatenate( [ T, g[ 4 ][ ~lit[ g[ 4 ][ :, 0 ] ] ] + len( V ) ] ) )
		a_[ lit ] = open_( Op[ lit ], np_[ lit ], tree=free )
		a_[ lit ] = (
			a_ + ( np.bincount( own_, a_ ) / np.maximum( np.bincount( own_ ), 1 ) )[ own_ ]
		)[ lit ] / 2
		hw[ lit ] = horizon(
			free, Op[ lit ], np_[ lit ], 8, 1., along=[ d_[ lit ] for d_ in there( n_, cloth_ ) ]
		)
	if g:
		cov = covered( tree, Op, np_, .025 ) & ( g[ 3 ][ :, 0 ] == 0 )
		hw, x_ = opened( hw, np.stack( [ a_, b_ ], 1 ), O_, n_, g[ 4 ], cov, 4 )
		a_, b_ = x_.T
		say( int( cov.sum() ), 'points of the cloths lie under others' )
		hw = evened( clipped( hw, n_, g[ 4 ] ), O_, n_, g[ 4 ] )
		hw[ fk ] = np.minimum( hw[ fk ], .5 )
		a_, b_, hw = breeches.like( low, O_, n_, own_, a_, b_, hw )
		arrays[ 'wornHorizon' ] = u8( hw )
		wp, wbox = box16( turned( g[ 0 ], ground ) )
		arrays.update(
			wornPosition=wp, wornNormal=oct16( turned( g[ 1 ] ) ), wornPlace=g[ 2 ].astype( np.float32 ),
			wornStyle=g[ 3 ], wornOpen=np.stack( [ u8( a_ ), u8( b_ ) ], 1 ),
			wornIndex=g[ 4 ].astype( np.uint16 if len( g[ 0 ] ) < 65536 else np.uint32 )
		)
	if p[ 'ink' ]:
		im = Image.open( DATA + who + '-ink.png' ).convert( 'L' ).resize( ( 1024, 1536 ), Image.BOX )
		arrays[ 'ink' ] = np.asarray( im )
	if p[ 'age' ] > 30:
		f_ = np.asarray( Image.open( DATA + who + '-folds.png' ) ).astype( np.float32 ) / 65535 - .5
		px = 2 * ages.SPAN * 9.2 / f_.shape[ 1 ] * .01
		k = .00017 * 18.8 / px
		gy, gx = np.gradient( f_ )
		sl = lambda v: np.asarray(
			Image.fromarray( v.astype( np.float32 ) ).resize( ( 1024, 768 ), Image.BOX )
		)
		arrays[ 'folds' ] = np.stack(
			[
				u8( sl( gx * k ) * .5 + .5 ), u8( sl( gy * k ) * .5 + .5 ),
				u8( sl( np.clip( -f_ * 3, 0, 1 ) ) ),
				u8( np.sqrt( np.clip( sl( ( gx ** 2 + gy ** 2 ) * k * k ), 0, 1 ) ) )
			],
			-1
		)
	if low and len( few ):
		# ( the hair of the thighs under the breeches stood out through them )
		gone_ = ( kind[ few ] == 3 ) & ( low[ 'sunk' ] > 0 )[ at_[ back_ ] ]
		stay_ = np.ones( len( A ), bool )
		stay_[ few[ gone_ ] ] = False
		arrays[ 'stand' ] = arrays[ 'stand' ][ ~gone_ ]
		arrays[ 'strand' ] = arrays[ 'strand' ].reshape( len( A ), 8, 4 )[ stay_ ].reshape( -1, 4 )
		arrays[ 'piece' ], arrays[ 'depth' ], A = arrays[ 'piece' ][ stay_ ], arrays[
			'depth'
		][ stay_ ], A[ stay_ ]
		say( 'hairs under the breeches left out', int( gone_.sum() ) )
	numbers = dict(
		name=who, sex=p[ 'sex' ], child=p[ 'child' ], age=p[ 'age' ], seed=zlib.crc32( who.encode() ) % 9973,
		turnOfNoise=float( np.random.default_rng( p[ 'noise' ] ).uniform( 0, 6.283 ) ), tone=p[ 'tone' ],
		life={ k: float( v ) for k, v in p[ 'life' ].items() }, **p[ 'skin' ], partend=None,
		margin=[ float( v ) for v in lm ], dim=p[ 'dim' ], shine=p[ 'shine' ], gloss=p[ 'gloss' ],
		relief=p[ 'fine' ], specks=p[ 'specks' ], hue=p[ 'hue' ], browhue=p[ 'browhue' ], white=p[ 'white' ],
		eye=dict(
			centre=turned( z[ 'eyeC' ], ground ), radius=er, iris=p[ 'iris' ], pupil=p[ 'pupil' ],
			limb=float( z[ 'limb' ] ),
			# how high the upper lid stands on the ball: its shade lies there
			lidtop=float( np.sin( np.radians( p[ 'traits' ][ 'lid' ][ 2 ][ 1 ] ) ) ), sclera=p[ 'sclera' ],
			lets=lets, kappa=p[ 'kappa' ]
		),
		ahead=turned( ( z[ 'nodR' ].astype( float ) @ np.array( [ 0, -1., 0 ] ) )[ None ] )[ 0 ],
		up=turned( ( z[ 'nodR' ].astype( float ) @ np.array( [ 0, 0, 1. ] ) )[ None ] )[ 0 ], box=vbox,
		hair=dict(
			box=hbox, first=first, pieces=len( A ), radius=rmax * 1., wide=float( wide ), spread=SPREAD,
			cell=cell,
			lo=[ float( lo[ 0 ] ), float( lo[ 2 ] - ground ), float( -( lo[ 1 ] + cell * s_[ 1 ] ) ) ],
			cells=[ int( s_[ 0 ] ), int( s_[ 2 ] ), int( s_[ 1 ] ) ], thick=top
		),
		worn=dict( box=wbox, dyes=g[ 5 ] ) if g else None, height=float( W[ :, 2 ].max() - ground )
	)
	say(
		'its bones',
		grips.add( who, numbers, arrays, ( gv[ cloth_ ], g[ 6 ], g[ 7 ], w4, on4, low ) if g else None )
	)
	if low:
		arrays[ 'position' ] = np.round(
			np.clip(
				( turned( V - N0 * low[ 'sunk' ][ :, None ], ground ) - np.array( vbox[ 'lo' ] ) )
				/ np.array( vbox[ 'size' ] ),
				0, 1
			) * 65535
		).astype( np.uint16 )
	say( 'points of flesh in the corners of the eyes', corner.beside( numbers, arrays ) )
	save( who, numbers, arrays )
