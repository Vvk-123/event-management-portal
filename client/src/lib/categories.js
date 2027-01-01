/** Lists a category tree as { id, path }, for example "Entertainment › Music". */
export function flattenCategories(nodes, prefix = '') {
  return nodes.flatMap(({ id, name, children }) => {
    const path = prefix + name;
    return [{ id, path }, ...flattenCategories(children, `${path} › `)];
  });
}
