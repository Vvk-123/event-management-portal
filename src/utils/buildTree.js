/**
 * Turns a flat list of { id, parentId } rows into a nested tree of any depth.
 * Every row is visited once to index it and once to place it, so the work grows
 * in line with the number of rows. The order of the list is kept at each level.
 */
function buildTree(rows) {
  const nodes = new Map(rows.map((row) => [row.id, { ...row, children: [] }]));
  const roots = [];

  for (const node of nodes.values()) {
    const siblings = node.parentId === null ? roots : nodes.get(node.parentId).children;
    siblings.push(node);
  }
  return roots;
}

module.exports = buildTree;
