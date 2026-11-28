export function drawReferenceLines(root, svg, round) {
  if (!root || !svg || !round) return;
  const base = root.getBoundingClientRect();
  const scale = base.width / (root.offsetWidth || 1);
  if (!scale) return;

  const cells = new Map([...root.querySelectorAll('[data-ref]')].map((el) => [el.dataset.ref, el]));
  const point = (el, bottom) => {
    const b = el.getBoundingClientRect();
    return [(b.left + b.width / 2 - base.left) / scale, ((bottom ? b.bottom : b.top) - base.top) / scale];
  };

  const segments = [];
  function connect(from, to, rotate = false) {
    if (!from || !to) return;
    const [x, y] = point(from, true);
    const [u, v] = point(to, false);
    const fromRow = from.parentElement.getBoundingClientRect();
    const toRow = to.parentElement.getBoundingClientRect();
    const mid = ((fromRow.bottom + toRow.top) / 2 - base.top) / scale;
    segments.push(`<path d="M${x} ${y} V${mid} H${u} V${v}" class="${rotate ? 'ref-purple' : ''}"/>`);
  }

  for (const n of round.nodes) {
    const from = cells.get(n.nodeId);
    for (const [j, dest] of [n.winnerDestination, n.loserDestination].entries()) {
      const result = cells.get(`${n.nodeId}-${j}`);
      const target = cells.get(dest);
      connect(from, result ?? target, !result && target?.classList.contains('ref-rotate'));
      if (result && target) connect(result, target, target.classList.contains('ref-rotate'));
    }
  }

  svg.setAttribute('width', String(root.offsetWidth));
  svg.setAttribute('height', String(root.offsetHeight));
  svg.innerHTML = segments.join('');
}

export function drawLayerTreeLines(root, svg, round, state, pickedPlayer, getTeamPlayers) {
  if (!root || !svg || !round || !state) return;
  const base = root.getBoundingClientRect();
  const dims = { w: root.offsetWidth, h: root.offsetHeight };
  const factor = base.width / (dims.w || 1);
  if (!factor) return;

  const lookup = (k, v) => root.querySelector(`[${k}="${v}"]`);
  const box = (el) => {
    const b = el.getBoundingClientRect();
    return {
      x: (b.left - base.left) / factor,
      y: (b.top - base.top) / factor,
      w: b.width / factor,
      h: b.height / factor,
    };
  };

  const paths = [];
  const rows = new Map();

  function addPath(a, b, via, color, index, side, extra = '') {
    const ay = a.y + a.h;
    const by = side ? b.y + b.h : b.y;
    const ax = a.x + a.w * (0.35 + index * 0.27);
    const bx = b.x + b.w * (0.43 + index * 0.14);
    paths.push(`<path d="M${ax} ${ay} V${via} H${bx} V${by}" stroke="${color}" ${extra} marker-end="url(#v-${color.slice(1)})"/>`);
  }

  for (const n of round.nodes) {
    const a = lookup('data-node', n.nodeId);
    const g = lookup('data-gutter', n.layerIndex);
    if (!a || !g) continue;
    const ba = box(a);
    const bg = box(g);
    const slot = rows.get(n.layerIndex) ?? 0;

    for (const [j, d] of [n.winnerDestination, n.loserDestination].entries()) {
      const targetNode = round.nodes.find((node) => node.nodeId === d);
      if (targetNode) {
        const b = lookup('data-node', d);
        if (b) {
          const actual = n.matchIds
            .map((i) => state.matches[i - 1])
            .filter((m) => m && m.winner !== null)
            .map((m) => m.teams[j ? 1 - m.winner : m.winner]);
          const people = actual.flatMap((id) => getTeamPlayers(id));
          if (pickedPlayer !== null && !people.includes(pickedPlayer)) continue;
          const finished = n.nodeStatus === 'DONE';
          const color = !finished ? '#8899ae' : targetNode.drawRequired ? '#bf9bf8' : j ? '#ffb66f' : '#77bcff';
          addPath(
            ba,
            box(b),
            bg.y + 8 + slot * 5 + j * 3,
            color,
            j,
            false,
            `data-from="${n.nodeId}" data-to="${targetNode.nodeId}" data-teams="${actual.join(',')}" data-players="${people.join(',')}"`
          );
        }
      } else if (d === 'Q' || d === 'X') {
        const teams = (round[d] || []).filter((x) => x.layer === n.layerIndex && n.teamIds.includes(x.id));
        teams.forEach((q, i) => {
          if (pickedPlayer !== null && !getTeamPlayers(q.id).includes(pickedPlayer)) return;
          const b = lookup('data-terminal', q.id);
          if (b) addPath(ba, box(b), bg.y + 16 + slot * 5 + i * 4, d === 'Q' ? '#69e4ae' : '#ff8494', j, true, `data-team="${q.id}"`);
        });
      }
    }
    rows.set(n.layerIndex, slot + 1);
  }

  svg.setAttribute('width', String(dims.w));
  svg.setAttribute('height', String(dims.h));
  const markers = ['#8899ae', '#bf9bf8', '#ffb66f', '#77bcff', '#69e4ae', '#ff8494']
    .map(
      (c) =>
        `<marker id="v-${c.slice(1)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="${c}"/></marker>`
    )
    .join('');
  svg.innerHTML = `<defs>${markers}</defs>${paths.join('')}`;
}

export function drawAllTreeLines(tree, edges) {
  if (!tree || !edges) return;
  const origin = tree.getBoundingClientRect();
  const scale = origin.width / (tree.offsetWidth || 1) || 1;
  const positions = new Map([...tree.querySelectorAll('[data-tree-node]')].map((card) => [card.dataset.treeNode, card.getBoundingClientRect()]));
  const svg = tree.querySelector('svg');
  if (!svg) return;
  svg.setAttribute('viewBox', `0 0 ${tree.clientWidth} ${tree.clientHeight}`);

  const defs = ['win', 'loss', 'advance']
    .map(
      (kind) =>
        `<marker id="all-arrow-${kind}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path class="all-arrow ${kind}" d="M0 0 L8 4 L0 8 Z"/></marker>`
    )
    .join('');

  const paths = edges
    .map(([from, to, kind, picked]) => {
      const a = positions.get(from);
      const b = positions.get(to);
      if (!a || !b) return '';
      const x = (a.left + a.width * (kind === 'win' ? 0.42 : kind === 'loss' ? 0.58 : 0.5) - origin.left) / scale;
      const y = (a.bottom - origin.top) / scale;
      const z = (b.left + b.width * (kind === 'win' ? 0.43 : kind === 'loss' ? 0.57 : 0.5) - origin.left) / scale;
      const t = (b.top - origin.top) / scale;
      const mid = y + (t - y) * (kind === 'loss' ? 0.61 : 0.41);
      const skip = t - y > 65 && /-[QX]$/.test(to);
      const lane = to.endsWith('-X') ? tree.clientWidth - 38 : 38;
      const d = skip ? `M${x} ${y} V${y + 10} H${lane} V${t - 10} H${z} V${t}` : `M${x} ${y} V${mid} H${z} V${t}`;
      return `<path class="all-wire ${kind}${picked ? ' picked' : ''}" marker-end="url(#all-arrow-${kind})" d="${d}"/>`;
    })
    .join('');

  svg.innerHTML = `<defs>${defs}</defs>${paths}`;
}

export function drawPlayinLinks(container) {
  if (!container) return;
  for (const stage of container.querySelectorAll('.playin-stage')) {
    const winner = stage.querySelector('.ref-in')?.getBoundingClientRect();
    const link = stage.querySelector('.playin-link');
    if (!winner || !link) continue;
    const rect = link.getBoundingClientRect();
    const scale = rect.width / (link.offsetWidth || 1);
    if (!scale) continue;
    const x = (winner.left + winner.width / 2 - rect.left) / scale;
    const y = (winner.bottom - rect.top) / scale;
    const pathEl = link.querySelector('path');
    if (pathEl) pathEl.setAttribute('d', `M${x} ${y} V18 H${link.clientWidth / 2} V${link.clientHeight}`);
  }
}
