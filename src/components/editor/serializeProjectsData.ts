import { Project } from '../../types/project';

const IDENT_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

function serializeValue(val: unknown, indent: number): string {
  const pad = ' '.repeat(indent);
  const childPad = ' '.repeat(indent + 2);

  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'string') return JSON.stringify(val);

  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    const allPrimitive = val.every(
      (item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
    );
    if (allPrimitive) {
      const inline = `[${val.map((item) => serializeValue(item, 0)).join(', ')}]`;
      if (inline.length <= 96 && !inline.includes('\n')) {
        return inline;
      }
    }
    const items = val.map((item) => `${childPad}${serializeValue(item, indent + 2)}`);
    return `[\n${items.join(',\n')}\n${pad}]`;
  }

  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).filter(
      ([, v]) => v !== undefined
    );
    if (entries.length === 0) return '{}';

    const allSimple = entries.every(
      ([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
    );
    if (allSimple && entries.length <= 4) {
      const inline = `{ ${entries
        .map(([k, v]) => `${IDENT_RE.test(k) ? k : JSON.stringify(k)}: ${serializeValue(v, 0)}`)
        .join(', ')} }`;
      if (inline.length <= 96 && !inline.includes('\n')) {
        return inline;
      }
    }

    const lines = entries.map(([k, v]) => {
      const key = IDENT_RE.test(k) ? k : JSON.stringify(k);
      return `${childPad}${key}: ${serializeValue(v, indent + 2)}`;
    });
    return `{\n${lines.join(',\n')}\n${pad}}`;
  }

  return String(val);
}

/**
 * Serializes the full `Project[]` array back into clean, valid TypeScript
 * matching `src/data/projectsData.ts`.
 */
export function serializeProjectsData(projects: Project[]): string {
  const serializedItems = projects
    .map((proj, idx) => `  // ${idx + 1}. ${proj.title}\n  ${serializeValue(proj, 2)}`)
    .join(',\n');

  return `import { Project } from '../types/project';\n\nexport const projectsData: Project[] = [\n${serializedItems}\n];\n`;
}
