'use strict';

const path = require('path');

/**
 * Parse `luma check` stderr output into structured diagnostic records.
 *
 * Format emitted by the pure-ASM Luma compiler:
 *   error[E0401]: type mismatch in variable initialization
 *     --> path/to/file.lm:7:11
 *      |
 *    7 |     const bad: i64 = "notAnInt";
 *      |           ^^^
 *     caused by: ...
 *     defined at: path/to/file.lm:2:10 ('add')
 *     used by: function 'main'
 *     help / what you can do: ...
 */
function parseLumaDiagnostics(output, fallbackFile) {
  const lines = output.split(/\r?\n/);
  const diagnostics = [];
  let cur = null;

  const flush = () => {
    if (!cur) return;
    const parts = [cur.title];
    if (cur.causedBy) parts.push(`caused by: ${cur.causedBy}`);
    if (cur.help) parts.push(`help: ${cur.help}`);
    diagnostics.push({
      code: cur.code,
      message: parts.join('\n'),
      file: cur.file || fallbackFile || '',
      line: Math.max(0, (cur.line || 1) - 1),
      col: Math.max(0, (cur.col || 1) - 1),
      length: Math.max(1, cur.length || 1),
      related: cur.definedAt || null,
    });
    cur = null;
  };

  for (const rawLine of lines) {
    const header = rawLine.match(/^error\[(E\d+)\]:\s*(.+)$/);
    if (header) {
      flush();
      cur = {
        code: header[1],
        title: header[2].trim(),
        file: '',
        line: 1,
        col: 1,
        length: 1,
        causedBy: '',
        help: '',
        definedAt: null,
      };
      continue;
    }

    if (!cur) continue;

    const loc = rawLine.match(/^\s*-->\s+(.+):(\d+):(\d+)\s*$/);
    if (loc) {
      cur.file = loc[1].trim();
      cur.line = parseInt(loc[2], 10);
      cur.col = parseInt(loc[3], 10);
      continue;
    }

    const caret = rawLine.match(/^\s*\|\s*(\^+)\s*$/);
    if (caret) {
      cur.length = caret[1].length;
      continue;
    }

    const caused = rawLine.match(/^\s*caused by:\s*(.+)$/);
    if (caused) {
      cur.causedBy = caused[1].trim();
      continue;
    }

    const defAt = rawLine.match(/^\s*defined at:\s*(.+):(\d+):(\d+)(?:\s+\((.+)\))?\s*$/);
    if (defAt) {
      cur.definedAt = {
        file: defAt[1].trim(),
        line: Math.max(0, parseInt(defAt[2], 10) - 1),
        col: Math.max(0, parseInt(defAt[3], 10) - 1),
        label: defAt[4] ? `defined here (${defAt[4]})` : 'defined here',
      };
      continue;
    }

    const help = rawLine.match(/^\s*help \/ what you can do:\s*(.+)$/);
    if (help) {
      cur.help = help[1].trim();
      continue;
    }
  }

  flush();
  return diagnostics;
}

function resolveFilePath(diagFile, baseDir) {
  if (!diagFile) return '';
  if (path.isAbsolute(diagFile)) return diagFile;
  return baseDir ? path.resolve(baseDir, diagFile) : path.resolve(diagFile);
}

module.exports = {
  parseLumaDiagnostics,
  resolveFilePath,
};
