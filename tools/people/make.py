# /// script
# requires-python = ">=3.12"
# dependencies = [ "numpy==2.2.4", "pillow==11.1.0" ]
# ///
"""Makes people out of their cards: a file for each and the one they share, as packages/render/people reads.

When to use: after a card, a face or a rule of the making has changed, and once at first, for the library.
A person is a card of a few dozen numbers ( game/content/people/cards ) and a face of 934 ( …/faces );
nobody is mended by hand: what is wrong with one is wrong with a rule here or a card.

Usage:
    uv run tools/people/make.py library
    uv run tools/people/make.py p05 om74 --jobs 4
    uv run tools/people/make.py all
    uv run tools/people/make.py shared

Arguments:
    library   what everybody is made from: one mesh, its neck, nails, sheet, bones; once, about two minutes
    <name …>  the people of these cards; `all` for every card
    shared    the file everybody shares, last: it reads the dresses of the children that have been made

Options:
    --jobs <n>     so many people at the same time ( default 2; each takes about 2 GB and two minutes )
    --data <dir>   the library and what one step leaves for the next ( default artifacts/people/library )
    --cards <dir>  the folder of cards/ and faces/ ( default game/content/people )
    --out <dir>    where the finished files go ( default artifacts/people/files )

Needs: a C compiler, and in the data folder ict.npz ( tools/people/ictpack.py ) and body-male.npz and
body-female.npz ( tools/people/basepack.py ), packed from two models that may be used freely.

What it writes: <out>/<name>.bin and <out>/shared.bin; the log of each step in <data>/logs. No GPU.

Exit codes: 0 all made; 1 a step failed, its log is named; 2 a name without a card, or a source missing.
"""

import sys
from pathlib import Path

HERE = Path( __file__ ).resolve().parent
sys.path.insert( 0, str( HERE.parent / 'kit' ) )
from help import answer_help
answer_help( __file__ )

import argparse
import os
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

SOURCES = ( 'ict.npz', 'body-male.npz', 'body-female.npz' )
# each step is its own process: it takes much memory, and gives it back
LIBRARY = (
	( 'whole', 'make()' ), ( 'neck', "make( 'm' )" ), ( 'neck', "make( 'f' )" ), ( 'nails', 'make()' ),
	( 'ink', 'chart()' ), ( 'figure', 'anybody()' ), ( 'atlas', 'make()' ), ( 'mesh', 'make()' ),
	( 'bones', 'make()' )
)
PERSON = ( 'figure', 'attire', 'export' )

def fail( code, *words ):
	print( *words, file=sys.stderr )
	sys.exit( code )

def options():
	a = argparse.ArgumentParser( add_help=False )
	a.add_argument( 'what', nargs='*' )
	a.add_argument( '--jobs', type=int, default=2 )
	for k in ( 'data', 'cards', 'out' ):
		a.add_argument( '--' + k )
	o = a.parse_args()
	for k in ( 'data', 'cards', 'out' ):
		if getattr( o, k ):
			os.environ[ 'PEOPLE_' + k.upper() ] = str( Path( getattr( o, k ) ).resolve() )
	return o

def step( module, call, log ):
	"""Runs one step; its last line when it fails, else None"""
	with open( log, 'w' ) as f:
		done = subprocess.run(
			[ sys.executable, '-c', f'import {module}; {module}.{call}' ], stdout=f, stderr=f,
			env=dict( os.environ, PYTHONPATH=str( HERE ), PYTHONDONTWRITEBYTECODE='1', OMP_NUM_THREADS='1' )
		)
	if done.returncode:
		return ( Path( log ).read_text().strip().split( '\n' ) or [ '' ] )[ -1 ]

def main():
	o = options()
	import paths
	data, logs = Path( paths.DATA ), Path( paths.DATA, 'logs' )
	logs.mkdir( parents=True, exist_ok=True )
	Path( paths.OUT ).mkdir( parents=True, exist_ok=True )
	missing = [ s for s in SOURCES if not ( data / s ).exists() ]
	if missing:
		fail( 2, f'{", ".join( missing )} missing in {data}: see tools/people/ictpack.py and basepack.py --help' )
	cards = { p.stem for p in Path( paths.CARDS, 'cards' ).glob( '*.json' ) }
	names = sorted( cards ) if o.what == [ 'all' ] else o.what
	unknown = [ n for n in names if n not in cards and n not in ( 'library', 'shared' ) ]
	if unknown or not names:
		fail( 2, 'no card for ' + ', '.join( unknown ) if unknown else 'nothing to make: see --help' )

	def run( steps, name ):
		t = time.time()
		for module, call in steps:
			log = logs / f'{name}-{module}.txt'
			why = step( module, call, log )
			if why:
				print( f'{name}: {module} failed: {why}\n  {log}', flush=True )
				return False
		print( f'{name}: made in {time.time() - t:.0f} s', flush=True )
		return True

	ok = run( LIBRARY, 'library' ) if 'library' in names else True
	people = [ n for n in names if n in cards ]
	if ok and people:
		if not ( data / 'bones.npz' ).exists():
			fail( 2, 'the library is not made yet: uv run tools/people/make.py library' )
		with ThreadPoolExecutor( max( 1, o.jobs ) ) as pool:
			ok = all( list( pool.map( lambda n: run( [ ( m, f'make( {n!r} )' ) for m in PERSON ], n ), people ) ) )
	if ok and 'shared' in names:
		children = [ n for n in sorted( cards ) if paths.card( n )[ 'frame' ][ 'age' ] < 18 ]
		children = [ n for n in children if ( data / f'{n}-hair.npz' ).exists() ]
		if not children:
			fail( 2, 'no child has been made yet, and the shared file reads their dresses' )
		ok = run( [ ( 'shared', f'make( {children!r} )' ) ], 'shared' )
	sys.exit( 0 if ok else 1 )

if __name__ == '__main__':
	main()
