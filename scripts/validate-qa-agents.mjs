import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const raw = await readFile(new URL('../qa/agents.json', import.meta.url), 'utf8');
const registry = JSON.parse(raw);
assert.equal(registry.schemaVersion, 1, 'Unsupported QA registry schema');
assert.equal(registry.product, 'Nila Cafe POS');
assert.equal(registry.packageId, 'com.adksoftwares.nilacafe');
assert.equal(registry.agents.length, 20, 'Expected exactly 20 QA agent suites');

const ids = new Set();
for (const agent of registry.agents) {
  assert.match(agent.id, /^agent-\d{2}$/);
  assert.ok(agent.name && agent.domain && agent.scope, `Incomplete agent: ${agent.id}`);
  assert.ok(['critical', 'high'].includes(agent.priority), `Invalid priority: ${agent.id}`);
  assert.ok(!ids.has(agent.id), `Duplicate agent id: ${agent.id}`);
  ids.add(agent.id);
}
assert.ok(registry.guardrails.some((item) => item.includes('not synthetic human')), 'Human-tester guardrail missing');
console.log(`Validated ${registry.agents.length} Nila Cafe QA agent suites.`);
