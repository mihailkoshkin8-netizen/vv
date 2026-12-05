'use strict';

const fs = require('node:fs');
const path = require('node:path');

const UPDATES_DIR = path.join(__dirname, '..', 'updates');
const MANIFEST = path.join(UPDATES_DIR, 'manifest.json');

function readManifest() {
  try {
    return JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  } catch {
    return { latest: '1.0.0', minSupported: '1.0.0', patches: [] };
  }
}

function versionParts(value) {
  return String(value || '0')
    .split(/[.-]/)
    .map((part) => Number.parseInt(part, 10) || 0);
}

function compareVersions(a, b) {
  const pa = versionParts(a);
  const pb = versionParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/** Returns only the patches the client can apply on top of its current build. */
function check(clientVersion) {
  const manifest = readManifest();
  const patches = (manifest.patches || [])
    .filter((patch) => {
      if (compareVersions(clientVersion, patch.version) >= 0) return false;
      if (patch.minVersion && compareVersions(clientVersion, patch.minVersion) < 0) return false;
      return true;
    })
    .map((patch) => ({
      version: patch.version,
      notes: patch.notes || '',
      content: patch.content || null,
      hotfix: patch.hotfix ? `/updates/${patch.hotfix}` : null,
      hash: patch.hash || null,
    }));

  return {
    latest: manifest.latest || '1.0.0',
    minSupported: manifest.minSupported || '1.0.0',
    mustUpdate: compareVersions(clientVersion, manifest.minSupported || '1.0.0') < 0,
    patches,
  };
}

module.exports = { check, compareVersions, readManifest, UPDATES_DIR };
