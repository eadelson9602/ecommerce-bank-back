export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith('.js') && isRelative(specifier)) {
    try {
      return await nextResolve(specifier.slice(0, -3) + '.ts', context);
    } catch {
      return nextResolve(specifier, context);
    }
  }

  return nextResolve(specifier, context);
}

function isRelative(specifier) {
  return specifier.startsWith('./') || specifier.startsWith('../');
}
