// Helper dung chung cho cac lib kiem tra Controller/Service/DTO/Validator/Cross-service.
// Khong tu doc file/khong console.log/khong exit() o day - chi la ham thuan tuy.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const VIETNAMESE_CHAR = /[àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

export function hasVietnamese(text) {
  return VIETNAMESE_CHAR.test(text);
}

export function readFile(path) {
  try { return readFileSync(path, 'utf-8'); } catch { return null; }
}

/** Trich xuat khoi code trong { } tu vi tri bat dau (dung bracket counter) */
export function extractBraces(code, startIdx) {
  let depth = 1;
  let i = startIdx + 1;
  while (i < code.length && depth > 0) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}') depth--;
    i++;
  }
  return code.substring(startIdx + 1, i - 1);
}

/** Tim vi tri dau { mo dau cua 1 khoi */
export function findOpenBrace(code, startIdx) {
  let i = startIdx;
  while (i < code.length && code[i] !== '{') i++;
  return i < code.length ? i : -1;
}

/** Tim vi tri dau > dong tuong ung voi dau < mo tai openIdx (dung bracket counter) */
export function findMatchingAngle(code, openIdx) {
  let depth = 1;
  let i = openIdx + 1;
  while (i < code.length && depth > 0) {
    if (code[i] === '<') depth++;
    else if (code[i] === '>') depth--;
    i++;
  }
  return depth === 0 ? i - 1 : -1;
}

export function countLines(text) {
  return text.split('\n').length;
}

/** Lay XML summary comment phia tren 1 method */
export function getSummaryAbove(code, methodStartIdx) {
  const before = code.substring(Math.max(0, methodStartIdx - 500), methodStartIdx);
  const match = before.match(/\/{3}\s*<summary>([\s\S]*?)<\/summary>/);
  return match ? match[1].trim() : null;
}

/** Tim tat ca action method (co Http attribute) trong controller. Tra ve { name, httpMethod, line, body, summary } */
export function findActionMethods(code) {
  const methods = [];
  const re = /\[(HttpGet|HttpPost|HttpPut|HttpDelete|HttpPatch)(?:\("([^"]*)"\))?\][\s\S]*?public\s+async\s+Task<IActionResult>\s+(\w+)\s*\(/g;
  let match;
  while ((match = re.exec(code)) !== null) {
    const httpMethod = match[1].replace('Http', '').toUpperCase();
    const methodName = match[3];
    const line = code.substring(0, match.index).split('\n').length;
    const openBrace = findOpenBrace(code, match.index + match[0].length);
    if (openBrace === -1) continue;
    const body = extractBraces(code, openBrace);
    const summary = getSummaryAbove(code, match.index);
    methods.push({ name: methodName, httpMethod, line, body, summary });
  }
  return methods;
}

/** Tim tat ca public method trong service (public ... Task<T> Name(...) { ... }) */
export function findPublicServiceMethods(code) {
  const methods = [];
  const re = /public\s+(?:(?:virtual|override|static|abstract)\s+)?(?:async\s+)?Task</g;
  let match;
  while ((match = re.exec(code)) !== null) {
    const openIdx = match.index + match[0].length - 1;
    const closeIdx = findMatchingAngle(code, openIdx);
    if (closeIdx === -1) continue;

    const returnType = code.substring(openIdx + 1, closeIdx).trim();
    const after = code.substring(closeIdx + 1);
    const nameMatch = after.match(/^\s*(\w+)\s*\(/);
    if (!nameMatch) continue;
    const methodName = nameMatch[1];

    const fullMatchEnd = closeIdx + 1 + nameMatch.index + nameMatch[0].length;
    const line = code.substring(0, match.index).split('\n').length;
    const openBrace = findOpenBrace(code, fullMatchEnd);
    if (openBrace === -1) continue;
    const body = extractBraces(code, openBrace);
    const summary = getSummaryAbove(code, match.index);
    methods.push({ name: methodName, returnType, line, body, summary });
  }
  return methods;
}

export function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Tim cac file dang ky DI trong project (ServiceRegistrationExtensions.cs, *Registration*.cs, Program.cs) */
export function findDiRegistrationFiles(serviceFilePath) {
  let dir = dirname(serviceFilePath);
  let projectRoot = null;
  while (dir && dir !== resolve(dir, '..')) {
    if (existsSync(join(dir, 'Program.cs'))) { projectRoot = dir; break; }
    dir = resolve(dir, '..');
  }
  if (!projectRoot) return [];

  const result = [];
  const extensionsDir = join(projectRoot, 'Extensions');
  if (existsSync(extensionsDir)) {
    for (const entry of readdirSync(extensionsDir)) {
      if (/Registration.*\.cs$/.test(entry)) result.push(join(extensionsDir, entry));
    }
  }
  const programCs = join(projectRoot, 'Program.cs');
  if (existsSync(programCs)) result.push(programCs);
  return result;
}
