/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const registry = require("../../.test-build/registry.js");

test("registry metadata has unique keys/routes and valid dependency graph", () => {
  assert.deepEqual(registry.validateModuleRegistry(), []);
  assert.equal(new Set(registry.moduleRegistry.map((item) => item.key)).size, registry.moduleRegistry.length);
  assert.equal(new Set(registry.moduleRegistry.map((item) => item.route)).size, registry.moduleRegistry.length);
});

test("dependency closure includes transitive dependencies exactly once", () => {
  const resolved = registry.resolveModuleDependencies(["restaurant", "restaurant"]);
  assert.deepEqual(resolved, ["pos", "crm", "restaurant"]);
  assert.equal(new Set(resolved).size, resolved.length);
});

test("dependency validation reports missing dependencies", () => {
  const result = registry.validateModuleDependencies(["restaurant"]);
  assert.equal(result.valid, false);
  assert.deepEqual(result.missing, [
    { module: "restaurant", dependency: "pos" },
    { module: "restaurant", dependency: "crm" },
  ]);
});

test("dependency validation reports duplicate and unknown module keys", () => {
  const result = registry.validateModuleDependencies(["pos", "pos", "not-a-module"]);
  assert.equal(result.valid, false);
  assert.deepEqual(result.duplicates, ["pos"]);
  assert.deepEqual(result.unknown, ["not-a-module"]);
});

test("business-type lookup only returns compatible modules", () => {
  const modules = registry.getModulesForBusinessType("HOTEL");
  assert.ok(modules.some((item) => item.key === "hotel-pms"));
  assert.ok(modules.some((item) => item.key === "front-desk"));
  assert.ok(!modules.some((item) => item.key === "club"));
});

test("unknown requested modules are rejected", () => {
  assert.throws(() => registry.resolveModuleDependencies(["unknown"]), /Unknown module/);
});

test("every registered route resolves to its owning module", () => {
  for (const item of registry.moduleRegistry) {
    assert.equal(registry.getModuleByRoute(item.route)?.key, item.key);
    assert.equal(registry.getModuleByRoute(`${item.route}/`)?.key, item.key);
  }
  assert.equal(registry.getModuleByRoute("/missing-route"), undefined);
});


test("all registered dependencies are available for each supported business type", () => {
  const types = [
    "HOTEL", "RESORT", "RESTAURANT", "BAR", "PUB",
    "CLUB", "CAFETERIA", "CATERING", "EVENT_VENUE", "MULTI_PROPERTY",
  ];
  for (const type of types) {
    const compatible = new Set(
      registry.getModulesForBusinessType(type).map((item) => item.key),
    );
    for (const item of registry.getModulesForBusinessType(type)) {
      for (const dependency of item.dependencies) {
        assert.ok(
          compatible.has(dependency),
          `${type}: ${item.key} requires incompatible dependency ${dependency}`,
        );
      }
    }
  }
});


test("module search matches names, descriptions, keys and permission identifiers", () => {
  assert.ok(registry.searchModules("reservations").some((item) => item.key === "hotel-pms"));
  assert.ok(registry.searchModules("inventory").some((item) => item.key === "inventory"));
  assert.ok(registry.searchModules("pms.rooms.view").some((item) => item.key === "hotel-pms"));
  assert.ok(registry.searchModules("  HOTEL-PMS  ").some((item) => item.key === "hotel-pms"));
  assert.deepEqual(registry.searchModules("no-such-capability"), []);
});

test("module search can be restricted to a business-compatible module collection", () => {
  const compatible = registry.getModulesForBusinessType("CLUB");
  const results = registry.searchModules("service", compatible);
  assert.ok(results.every((item) => item.businessTypes.includes("CLUB")));
});
