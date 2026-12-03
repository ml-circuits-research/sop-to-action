export function inspectIr(row, circuit, expression, goal, { a, values }) {
  const [prompt] = row.turns;
  const all = type => circuit.byType(type);
  const ref = (wire, key) => circuit.get(a(wire, key));
  const number = (wire, key) => Number(a(wire, key));
  const sameSet = (left, right) => new Set(left).size === left.length
    && new Set(right).size === right.length && left.length === right.length && left.every(id => right.includes(id));

  return all('expr.parse_result').map(result => {
    const query = ref(result, 'query');
    const turn = ref(result, 'turn');
    const start = number(query, 'start');
    const end = number(query, 'end');
    const tokenIds = values(result, 'token');
    const nodeIds = values(result, 'node');
    const tokens = tokenIds.map(id => circuit.get(id));
    const nativeReceipt = all('exec.receipt').find(wire =>
      a(wire, 'activation') === query?.id && a(wire, 'scope') === 'expression_analysis'
        && a(wire, 'operation') === 'tool.parse_expression_ir'
        && sameSet(values(wire, 'writes'), [result.id, ...tokenIds, ...nodeIds]));
    const sameQuery = wire => a(wire, 'query') === query?.id && a(wire, 'turn') === turn?.id;
    const bounded = (low, high) => Number.isSafeInteger(low) && Number.isSafeInteger(high)
      && start <= low && low < high && high <= end;
    const sourceExact = query?.type === 'tool.parse_expression_ir' && turn?.type === 'turn.input'
      && a(turn, 'text') === prompt && a(result, 'turn') === a(query, 'turn')
      && a(result, 'grammar') === a(query, 'grammar') && Number.isSafeInteger(start) && Number.isSafeInteger(end)
      && 0 <= start && start < end && end <= prompt.length && prompt.slice(start, end) === a(query, 'text');
    let offset = start;
    const exactTokens = tokens.length > 0 && tokens.every((token, index) => {
      const low = number(token, 'start');
      const high = number(token, 'end');
      const exact = token?.type === 'expr.token' && sameQuery(token) && number(token, 'index') === index
        && bounded(low, high) && offset <= low && /^\s*$/u.test(prompt.slice(offset, low))
        && prompt.slice(offset, low) === a(token, 'gap')
        && prompt.slice(low, high) === a(token, 'text');
      offset = high;
      return exact;
    }) && /^\s*$/u.test(prompt.slice(offset, end));
    const walkedNodes = new Set();
    const walkedTokens = new Set();

    function takeToken(token) {
      if (!token || !tokenIds.includes(token.id) || walkedTokens.has(token.id)) return false;
      walkedTokens.add(token.id);
      return true;
    }

    function visit(node) {
      if (node?.type !== 'expr.node' || !nodeIds.includes(node.id) || !sameQuery(node) || walkedNodes.has(node.id)) return false;
      walkedNodes.add(node.id);
      const first = number(node, 'start');
      const last = number(node, 'end');
      const token = ref(node, 'token');
      if (!bounded(first, last) || !takeToken(token)) return false;
      const tokenStart = number(token, 'start');
      const tokenEnd = number(token, 'end');
      const child = ref(node, 'child');
      const kind = a(node, 'kind');
      if (kind === 'literal') {
        return a(token, 'kind') === 'literal' && a(node, 'literal') === a(token, 'literal')
          && first === tokenStart && last === tokenEnd;
      }
      if (kind === 'group') {
        const close = ref(node, 'close');
        return a(token, 'kind') === 'open' && a(close, 'kind') === 'close'
          && takeToken(close) && first === tokenStart && last === number(close, 'end')
          && tokenEnd <= number(child, 'start') && number(child, 'end') <= number(close, 'start') && visit(child);
      }
      const operator = ref(node, 'operator');
      if (a(token, 'kind') !== 'operator' || !values(token, 'operator').includes(operator?.id)) return false;
      if (kind === 'prefix') {
        return a(operator, 'fixity') === 'prefix' && first === tokenStart && last === number(child, 'end')
          && tokenEnd <= number(child, 'start') && visit(child);
      }
      if (kind === 'infix') {
        const left = ref(node, 'left');
        const right = ref(node, 'right');
        const separator = ref(node, 'separator');
        return a(operator, 'fixity') === 'infix' && first === number(left, 'start') && last === number(right, 'end')
          && number(left, 'end') <= tokenStart && tokenEnd <= number(right, 'start')
          && (!separator || (takeToken(separator) && a(separator, 'kind') === 'separator'
            && tokenEnd <= number(separator, 'start') && number(separator, 'end') <= number(right, 'start')))
          && visit(left) && visit(right);
      }
      return false;
    }

    const root = ref(result, 'root');
    const exactAst = a(result, 'status') === 'parsed' && start === number(root, 'start')
      && end === number(root, 'end') && visit(root)
      && sameSet(nodeIds, [...walkedNodes]) && sameSet(tokenIds, [...walkedTokens]);
    const verified = all('ground.expression_verified').filter(wire => {
      const request = ref(wire, 'request');
      return request?.type === 'ground.expression' && ref(request, 'source')?.type === 'syntax.clause'
        && a(request, 'turn') === turn?.id && a(wire, 'source') === a(request, 'source')
        && a(request, 'input') === a(query, 'grammar') && number(request, 'start') === start
        && number(request, 'end') === end && a(request, 'text') === a(query, 'text')
        && a(wire, 'result') === result.id && a(wire, 'query') === query?.id
        && a(wire, 'root') === root?.id && a(wire, 'turn') === turn?.id
        && a(wire, 'grammar') === a(query, 'grammar') && number(wire, 'start') === start
        && number(wire, 'end') === end && a(wire, 'text') === a(query, 'text')
        && sameSet(values(wire, 'node'), nodeIds) && sameSet(values(wire, 'token'), tokenIds);
    });
    const sealReceipts = all('exec.receipt').filter(receipt => a(receipt, 'scope') === 'expression_validation');
    const wasSealed = id => sealReceipts.some(receipt => values(receipt, 'writes').includes(id));
    const shape = (wire, extra = []) => JSON.stringify(Object.entries(wire.attrs)
      .filter(([key]) => !extra.includes(key)).sort());
    function sealedInventory(type, ids) {
      const proofs = all(type).filter(proof => a(proof, 'result') === result.id);
      return sameSet(proofs.map(proof => a(proof, 'origin')), ids) && proofs.every(proof => {
        const original = ref(proof, 'origin');
        return original && shape(proof, ['result', 'origin']) === shape(original) && wasSealed(proof.id);
      });
    }
    const exactSeal = verified.length === 1 && wasSealed(verified[0].id)
      && sealedInventory('ground.expression_node_proof', nodeIds)
      && sealedInventory('ground.expression_token_proof', tokenIds);
    const parse = all('ground.expression_parse').find(wire => a(wire, 'request') === expression?.id
      && a(wire, 'result') === result.id && a(wire, 'root') === root?.id && a(wire, 'query') === query?.id
      && number(wire, 'arity') === nodeIds.length);
    const authorities = all('ground.expression_authority').filter(wire => a(wire, 'request') === expression?.id
      && a(wire, 'result') === result.id && a(wire, 'root') === root?.id);
    const mappings = all('ground.expression_node_map').filter(wire => a(wire, 'result') === result.id);
    const mappedRoot = mappings.filter(wire => a(wire, 'node') === root?.id);
    const ownsChosenGoal = Boolean(parse && a(verified[0], 'request') === expression?.id && authorities.length === 1 && a(goal, 'parse') === result.id
      && a(goal, 'source') === expression?.id && a(expression, 'turn') === turn?.id
      && number(expression, 'start') === start && number(expression, 'end') === end
      && a(expression, 'text') === a(query, 'text') && mappedRoot.length === 1
      && a(mappedRoot[0], 'value') === a(goal, 'root')
      && sameSet(nodeIds, mappings.map(wire => a(wire, 'node'))));
    const mapped = id => ref(mappings.find(wire => a(wire, 'node') === id), 'value');
    const mappedLiteral = (node, value) => node?.type === 'plan.arithmetic_node'
      && a(node, 'op') === 'literal' && a(node, 'literal') === value;
    const loweringExact = ownsChosenGoal && nodeIds.every(id => {
      const node = circuit.get(id);
      const plan = mapped(id);
      if (plan?.type !== 'plan.arithmetic_node') return false;
      const kind = a(node, 'kind');
      const child = mapped(a(node, 'child'));
      if (kind === 'literal') return mappedLiteral(plan, a(node, 'literal'));
      if (kind === 'group') return plan.id === child?.id;
      const operations = all('ground.expression_operation').filter(operation =>
        a(operation, 'operator') === a(node, 'operator'));
      if (operations.length !== 1) return false;
      const [operation] = operations;
      const form = a(operation, 'form');
      const primitive = a(operation, 'primitive');
      const constant = a(operation, 'constant');
      const planLeft = ref(plan, 'left');
      const planRight = ref(plan, 'right');
      if (form === 'identity') return kind === 'prefix' && plan.id === child?.id;
      if (a(plan, 'op') !== primitive) return false;
      if (form === 'prefix_left') return kind === 'prefix' && mappedLiteral(planLeft, constant) && planRight?.id === child?.id;
      const left = mapped(a(node, 'left'));
      const right = mapped(a(node, 'right'));
      if (kind !== 'infix' || planRight?.id !== right?.id) return false;
      if (form === 'binary') return planLeft?.id === left?.id;
      return form === 'preprocess_left' && a(planLeft, 'op') === a(operation, 'preparatory')
        && a(planLeft, 'left') === left?.id && mappedLiteral(ref(planLeft, 'right'), constant);
    });
    const consumedClauses = all('ground.expression_operator_clause').filter(wire => a(wire, 'result') === result.id)
      .map(wire => {
        const clause = ref(wire, 'clause');
        const source = ref(wire, 'source');
        const operator = ref(wire, 'operator');
        const attachment = ref(wire, 'attachment');
        const argument = ref(wire, 'argument');
        const left = ref(wire, 'left');
        const right = ref(wire, 'right');
        const policy = ref(wire, 'policy');
        const token = ref(operator, 'token');
        const leftOperand = ref(operator, 'left');
        const rightOperand = ref(operator, 'right');
        function attests(owner, fields, low, high) {
          return all('turn.lexical_span').filter(span => a(span, 'turn') === turn?.id
            && a(span, 'source') === owner?.id && fields.includes(a(span, 'field'))
            && (low === undefined || number(span, 'start') === low)
            && (high === undefined || number(span, 'end') === high)
            && prompt.slice(number(span, 'start'), number(span, 'end')) === a(span, 'text')).length === 1;
        }
        const verb = a(clause, 'verb');
        const marker = a(argument, 'marker');
        const exact = clause?.type === 'syntax.clause' && a(clause, 'form') === 'nonfinite'
          && a(expression, 'source') === source?.id && nodeIds.includes(operator?.id)
          && a(operator, 'operator') === a(policy, 'operator') && a(policy, 'verb') === verb?.toLowerCase()
          && a(policy, 'marker') === marker?.toLowerCase()
          && a(token, 'text')?.toLowerCase().replace(/\s+/gu, ' ') === [verb, marker].join(' ').toLowerCase()
          && values(source, 'subject').includes(left?.id)
          && attachment?.type === 'syntax.relation' && a(attachment, 'from') === left?.id && a(attachment, 'to') === clause.id
          && argument?.type === 'syntax.relation' && a(argument, 'from') === clause.id && a(argument, 'to') === right?.id
          && attests(left, ['head'], number(leftOperand, 'start'), number(leftOperand, 'end'))
          && attests(right, ['head', 'dependent'], number(rightOperand, 'start'), number(rightOperand, 'end'))
          && attests(clause, ['verb'], number(token, 'start'), undefined)
          && attests(argument, ['marker'], undefined, number(token, 'end'));
        return { id: wire.id, originalClause: clause?.id, source: source?.id, operator: operator?.id,
          attachment: attachment?.id, argument: argument?.id, left: left?.id, right: right?.id, policy: policy?.id, exact: Boolean(exact) };
      });
    return {
      id: result.id, status: a(result, 'status'), reason: a(result, 'reason'), query: query?.id, receipt: nativeReceipt?.id,
      start, end, text: a(query, 'text'), root: root?.id, tokens: tokens.map(token => ({
        id: token?.id, text: a(token, 'text'), kind: a(token, 'kind'), start: number(token, 'start'), end: number(token, 'end'),
      })), nodes: nodeIds.map(id => ({ id, attrs: circuit.get(id)?.attrs })),
      authority: authorities[0]?.id, mappings: mappings.map(wire => ({ node: a(wire, 'node'), plan: a(wire, 'value') })),
      consumedClauses, sourceExact, exactTokens, exactAst, seal: verified[0]?.id, exactSeal, ownsChosenGoal, loweringExact,
      exact: Boolean(nativeReceipt && sourceExact && exactTokens && exactAst && exactSeal && loweringExact),
    };
  });
}
