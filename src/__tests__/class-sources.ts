import ts from 'typescript'

/** One class the source puts on an element, and where. */
export interface ClassUse {
  name: string
  where: string
}

export interface ClassSources {
  classes: ClassUse[]
  /** Classes the code selects (`useReveal`, `querySelector`): hooks, which need no rule of their own. */
  hooks: string[]
}

/** Reads the module an import names; undefined for one outside `src/`. */
export type ReadModule = (specifier: string, from: string) => { file: string; code: string } | undefined

interface Module {
  file: string
  source: ts.SourceFile
  /** Every named value in the file: constants, functions, destructuring defaults. Scopes are ignored; a name used twice resolves to the last. */
  values: Map<string, ts.Node>
  imports: Map<string, { specifier: string; name: string }>
}

type Emit = (text: string, node: ts.Node, module: Module) => void

const CLASS_NAME = /^(?:className|[a-z]\w*ClassName)$/
/** Calls whose argument at this index is a CSS selector. */
const SELECTOR_ARGUMENT: Record<string, number> = { querySelector: 0, querySelectorAll: 0, closest: 0, matches: 0, useReveal: 1 }
/** classList methods, and the arguments of each that are classes. */
const CLASS_LIST: Record<string, (args: readonly ts.Expression[]) => readonly ts.Expression[]> = {
  add: (args) => args,
  remove: (args) => args,
  replace: (args) => args,
  toggle: (args) => args.slice(0, 1),
}
/** Methods whose result carries their receiver's classes: `[…].filter(Boolean).join(' ')`. */
const PASS_THROUGH = new Set(['join', 'filter', 'trim'])

/** A table's own key, never one every object has, such as `toString`. */
const isOwn = (table: object, key: string) => Object.prototype.hasOwnProperty.call(table, key)

const nameOf = (name: ts.Node) => (ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined)

const isFunction = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)

/** A template part's text without the tokens a substitution beside it completes (`text-${size}`). */
function whole(text: string, cutStart: boolean, cutEnd: boolean): string {
  const start = cutStart ? text.replace(/^\S+/, '') : text
  return cutEnd ? start.replace(/\S+$/, '') : start
}

/**
 * The classes a source file puts on elements, read from the TypeScript AST
 * rather than scanned as words, so a comment or a label never counts.
 *
 * It starts where a class is set (a `className` or `*ClassName` attribute,
 * prop, default or option, and `classList` changes) and follows the value to
 * its strings: both branches of a conditional, the side of `&&` that can be a
 * string, a constant or an import, the values of a map, what a function
 * returns. It skips what cannot be a class: a condition, a key, an index, an
 * argument, and the part of a template a substitution completes.
 */
export function readClassSources(file: string, code: string, readModule?: ReadModule): ClassSources {
  const modules = new Map<string, Module | undefined>()
  const classes = new Map<string, ClassUse>()
  const hooks = new Set<string>()

  function parse(path: string, text: string): Module {
    const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind)
    const module: Module = { file: path, source, values: new Map(), imports: new Map() }
    const index = (node: ts.Node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) module.values.set(node.name.text, node.initializer)
      else if (ts.isFunctionDeclaration(node) && node.name) module.values.set(node.name.text, node)
      else if (ts.isBindingElement(node) && ts.isIdentifier(node.name) && node.initializer) module.values.set(node.name.text, node.initializer)
      else if (ts.isImportSpecifier(node) && ts.isStringLiteral(node.parent.parent.parent.moduleSpecifier)) {
        const specifier = node.parent.parent.parent.moduleSpecifier.text
        module.imports.set(node.name.text, { specifier, name: (node.propertyName ?? node.name).text })
      }
      ts.forEachChild(node, index)
    }
    index(source)
    return module
  }

  function moduleAt(specifier: string, from: Module): Module | undefined {
    const read = readModule?.(specifier, from.file)
    if (!read) return undefined
    if (!modules.has(read.file)) modules.set(read.file, parse(read.file, read.code))
    return modules.get(read.file)
  }

  function resolve(name: string, module: Module): { node: ts.Node; module: Module } | undefined {
    const local = module.values.get(name)
    if (local) return { node: local, module }
    const imported = module.imports.get(name)
    const target = imported && moduleAt(imported.specifier, module)
    const node = imported && target?.values.get(imported.name)
    return target && node ? { node, module: target } : undefined
  }

  function returns(fn: ts.FunctionLikeDeclaration, module: Module, seen: Set<ts.Node>, emit: Emit) {
    if (!fn.body) return
    if (!ts.isBlock(fn.body)) return strings(fn.body, module, seen, emit)
    const visit = (node: ts.Node) => {
      if (ts.isReturnStatement(node) && node.expression) strings(node.expression, module, seen, emit)
      else if (!isFunction(node)) ts.forEachChild(node, visit)
    }
    ts.forEachChild(fn.body, visit)
  }

  function strings(node: ts.Node, module: Module, seen: Set<ts.Node>, emit: Emit): void {
    if (seen.has(node)) return
    seen.add(node)
    const into = (next: ts.Node | undefined) => next && strings(next, module, seen, emit)

    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return emit(node.text, node, module)
    if (ts.isTemplateExpression(node)) {
      emit(whole(node.head.text, false, true), node.head, module)
      node.templateSpans.forEach((span, i) => {
        into(span.expression)
        emit(whole(span.literal.text, true, i < node.templateSpans.length - 1), span.literal, module)
      })
      return
    }
    if (ts.isConditionalExpression(node)) return void [node.whenTrue, node.whenFalse].forEach(into)
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind
      if (operator === ts.SyntaxKind.AmpersandAmpersandToken) into(node.right)
      if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken) [node.left, node.right].forEach(into)
      return
    }
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isNonNullExpression(node) ||
      ts.isJsxExpression(node) ||
      ts.isSpreadElement(node)
    )
      return into(node.expression)
    if (ts.isArrayLiteralExpression(node)) return node.elements.forEach(into)
    if (ts.isObjectLiteralExpression(node)) {
      for (const property of node.properties) {
        if (ts.isPropertyAssignment(property)) into(property.initializer)
        if (ts.isShorthandPropertyAssignment(property)) into(property.name)
      }
      return
    }
    if (ts.isElementAccessExpression(node)) return into(node.expression)
    if (ts.isPropertyAccessExpression(node)) {
      const target = ts.isIdentifier(node.expression) ? resolve(node.expression.text, module) : undefined
      if (!target || !ts.isObjectLiteralExpression(target.node)) return
      const property = target.node.properties.find((p) => ts.isPropertyAssignment(p) && nameOf(p.name) === node.name.text)
      if (property && ts.isPropertyAssignment(property)) strings(property.initializer, target.module, seen, emit)
      return
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      if (ts.isPropertyAccessExpression(callee) && PASS_THROUGH.has(callee.name.text)) return into(callee.expression)
      const fn = ts.isIdentifier(callee) ? resolve(callee.text, module) : undefined
      if (fn && isFunction(fn.node)) returns(fn.node, fn.module, seen, emit)
      return
    }
    if (ts.isIdentifier(node)) {
      const value = resolve(node.text, module)
      if (value && !isFunction(value.node)) strings(value.node, value.module, seen, emit)
    }
  }

  const addClasses: Emit = (text, node, module) => {
    const line = module.source.getLineAndCharacterOfPosition(node.getStart(module.source)).line + 1
    for (const name of text.split(/\s+/).filter(Boolean)) {
      const where = `${module.file}:${line}`
      classes.set(`${name} ${where}`, { name, where })
    }
  }

  const addHooks: Emit = (text) => {
    const selector = text.replace(/\[[^\]]*\]/g, '')
    for (const [, name] of selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) if (name) hooks.add(name)
  }

  function calleeName(callee: ts.Expression): string | undefined {
    if (ts.isIdentifier(callee)) return callee.text
    if (ts.isPropertyAccessExpression(callee)) return callee.name.text
    return undefined
  }

  function visit(node: ts.Node, module: Module) {
    const classesIn = (value: ts.Node | undefined) => value && strings(value, module, new Set(), addClasses)

    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && CLASS_NAME.test(node.name.text)) classesIn(node.initializer)
    else if (ts.isPropertyAssignment(node) && CLASS_NAME.test(nameOf(node.name) ?? '')) classesIn(node.initializer)
    else if (ts.isBindingElement(node) && ts.isIdentifier(node.name) && CLASS_NAME.test(node.name.text)) classesIn(node.initializer)
    else if (ts.isCallExpression(node)) {
      const callee = node.expression
      const classList =
        ts.isPropertyAccessExpression(callee) &&
        ts.isPropertyAccessExpression(callee.expression) &&
        callee.expression.name.text === 'classList' &&
        isOwn(CLASS_LIST, callee.name.text) &&
        CLASS_LIST[callee.name.text]
      if (classList) classList(node.arguments).forEach(classesIn)
      const called = calleeName(callee) ?? ''
      const selectorAt = isOwn(SELECTOR_ARGUMENT, called) ? SELECTOR_ARGUMENT[called] : undefined
      const selector = selectorAt === undefined ? undefined : node.arguments[selectorAt]
      if (selector) strings(selector, module, new Set(), addHooks)
    }
    ts.forEachChild(node, (child) => visit(child, module))
  }

  const root = parse(file, code)
  modules.set(file, root)
  visit(root.source, root)
  return { classes: [...classes.values()], hooks: [...hooks] }
}
