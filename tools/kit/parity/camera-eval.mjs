// Whether an ad-hoc view's eval only places the camera, so that its page can serve another view.
//
// A scene jump puts back the camera and the scene's options, and nothing else (capture-set.mjs's
// header). An eval passes when its source, read and never run, can change nothing else:
// - it assigns only to its own variables, never to a member (`a.b = 1`), and has no `delete`,
//   `new`, `import` or tagged template;
// - it calls only functions of its own, `Math`, the array and number methods below, and what the
//   views table names in `CAMERA_EVAL`: `places`, the helpers it gives every eval that place the
//   camera or measure the scene, and `reads`, the scene's methods that only answer.
// Whatever it does not know it refuses, which costs that view a page of its own and never a wrong
// picture.
import ts from 'typescript';

// methods that return without changing what they are called on
const PURE = new Set( [ 'at', 'concat', 'entries', 'every', 'filter', 'find', 'findIndex', 'flat', 'flatMap', 'forEach', 'includes', 'indexOf', 'join', 'keys', 'map',
	'reduce', 'slice', 'some', 'toFixed', 'values' ] );
// methods that change an array: passed on a variable of the eval's own or a fresh list
const OWN = new Set( [ 'fill', 'pop', 'push', 'reverse', 'shift', 'sort', 'splice', 'unshift' ] );

/** `calls`: the views table's CAMERA_EVAL, { places, reads }. */
export function onlyPlacesCamera( js, { places = [], reads = [] } = {} ) {

	const source = ts.createSourceFile( 'eval.js', `async () => {${ js }\n}`, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS );
	if ( source.parseDiagnostics.length ) return false;
	// the eval's own names: its functions, and its variables that hold something it made (a list, a
	// number), so not one that is another name of a part of the scene
	const functions = new Set( places ), values = new Set(), names = new Set();
	const made = ( e ) => ! e || ts.isArrayLiteralExpression( e ) || ts.isNumericLiteral( e ) || ts.isPrefixUnaryExpression( e )
		|| ts.isCallExpression( e ) && ts.isPropertyAccessExpression( e.expression ) && [ 'map', 'filter', 'slice', 'concat', 'flat', 'flatMap' ].includes( e.expression.name.text );
	const bind = ( name ) => {

		if ( ts.isIdentifier( name ) ) names.add( name.text );
		else for ( const e of name.elements ) if ( ! ts.isOmittedExpression( e ) ) bind( e.name );

	};
	const declare = ( node ) => {

		if ( ts.isParameter( node ) ) { bind( node.name ); if ( ts.isIdentifier( node.name ) ) functions.add( node.name.text ); }
		if ( ts.isVariableDeclaration( node ) ) {

			bind( node.name );
			if ( ts.isIdentifier( node.name ) ) {

				if ( node.initializer && ( ts.isArrowFunction( node.initializer ) || ts.isFunctionExpression( node.initializer ) ) ) functions.add( node.name.text );
				else if ( made( node.initializer ) ) values.add( node.name.text );

			}

		}
		if ( ts.isFunctionDeclaration( node ) && node.name ) functions.add( node.name.text );
		ts.forEachChild( node, declare );

	};
	declare( source );
	const ownTarget = ( e ) => {

		while ( ts.isParenthesizedExpression( e ) ) e = e.expression;
		if ( ts.isArrayLiteralExpression( e ) ) return e.elements.every( ownTarget );
		return ts.isIdentifier( e ) && names.has( e.text );

	};
	const callable = ( e ) => {

		if ( ts.isIdentifier( e ) ) return functions.has( e.text );
		if ( ! ts.isPropertyAccessExpression( e ) ) return false;
		const method = e.name.text, on = e.expression;
		if ( ts.isIdentifier( on ) && on.text === 'Math' ) return true;
		if ( PURE.has( method ) || reads.includes( method ) ) return true;
		return OWN.has( method ) && ( ts.isIdentifier( on ) ? values.has( on.text ) : made( on ) );

	};
	const passes = ( node ) => {

		if ( ts.isBinaryExpression( node ) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment && ! ownTarget( node.left ) ) return false;
		if ( ( ts.isPrefixUnaryExpression( node ) || ts.isPostfixUnaryExpression( node ) ) && ( node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken ) && ! ownTarget( node.operand ) ) return false;
		if ( ts.isDeleteExpression( node ) || ts.isNewExpression( node ) || ts.isTaggedTemplateExpression( node ) ) return false;
		if ( ts.isCallExpression( node ) && ! callable( node.expression ) ) return false;
		return ! ts.forEachChild( node, ( child ) => ! passes( child ) );

	};
	return passes( source );

}
