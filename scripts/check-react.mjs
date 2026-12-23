import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const rendererRequire = createRequire(require.resolve('react-dom'));
const manifest = require('../package.json');
assert.equal(require.resolve('react'), rendererRequire.resolve('react'));
assert.equal(require('react'), rendererRequire('react'));
assert.equal(require('react/package.json').version, manifest.dependencies.react);
assert.equal(require('react-dom/package.json').version, manifest.dependencies['react-dom']);
assert.equal(manifest.dependencies.react, manifest.dependencies['react-dom']);

// The application uses named React imports and direct top-level hook calls.
function checkFile(path) {
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^use[A-Z]/.test(node.expression.text)) {
      let ancestor = node.parent;
      while (ts.isVariableDeclaration(ancestor) || ts.isVariableDeclarationList(ancestor) ||
             ts.isVariableStatement(ancestor) || ts.isExpressionStatement(ancestor)) {
        ancestor = ancestor.parent;
      }
      assert.ok(ts.isBlock(ancestor) && ts.isFunctionLike(ancestor.parent),
        `Hook must be a direct function-body statement: ${path}: ${node.expression.text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
}

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.tsx?$/.test(path)) checkFile(path);
  }
}
walk('src');
console.log('React and ReactDOM resolve to one matching React instance; direct hook call audit passed.');
