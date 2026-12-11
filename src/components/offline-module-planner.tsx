"use client";

import { useMemo, useState } from "react";
import {
  getModulesForBusinessType,
  moduleRegistry,
  resolveModuleDependencies,
  type BusinessType,
  type ModuleKey,
} from "@/modules/registry";

const businessTypes: Array<{ value: BusinessType; label: string }> = [
  { value: "HOTEL", label: "Hotel" },
  { value: "RESORT", label: "Resort" },
  { value: "RESTAURANT", label: "Restaurant" },
  { value: "BAR", label: "Bar" },
  { value: "PUB", label: "Pub" },
  { value: "CLUB", label: "Club" },
  { value: "CAFETERIA", label: "Cafeteria" },
  { value: "CATERING", label: "Catering" },
  { value: "EVENT_VENUE", label: "Event venue" },
  { value: "MULTI_PROPERTY", label: "Multi-property group" },
];

export function OfflineModulePlanner() {
  const [businessType, setBusinessType] = useState<BusinessType>("HOTEL");
  const [requested, setRequested] = useState<ModuleKey[]>([]);

  const compatibleModules = useMemo(
    () => getModulesForBusinessType(businessType),
    [businessType],
  );
  const resolved = useMemo(
    () => resolveModuleDependencies(requested),
    [requested],
  );
  const resolvedSet = useMemo(() => new Set(resolved), [resolved]);
  const requestedSet = useMemo(() => new Set(requested), [requested]);
  const moduleByKey = useMemo(
    () => new Map(moduleRegistry.map((item) => [item.key, item])),
    [],
  );

  function toggleModule(key: ModuleKey, checked: boolean) {
    setRequested((current) => checked
      ? [...current, key]
      : current.filter((item) => item !== key));
  }

  return (
    <section className="ghop-planner" aria-labelledby="module-planner-title">
      <div className="ghop-planner-heading">
        <div>
          <span className="ghop-eyebrow">DATABASE-INDEPENDENT TOOL</span>
          <h2 id="module-planner-title">Build a module implementation scope</h2>
          <p>Preview a business-specific module set and its dependency chain before tenant configuration is connected.</p>
        </div>
        <label className="ghop-planner-business">
          <span>Business model</span>
          <select
            value={businessType}
            onChange={(event) => {
              setBusinessType(event.target.value as BusinessType);
              setRequested([]);
            }}
          >
            {businessTypes.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="ghop-planner-layout">
        <div className="ghop-planner-choices">
          <div className="ghop-planner-subheading">
            <strong>Available workspaces</strong>
            <span>{compatibleModules.length} compatible</span>
          </div>
          <div className="ghop-planner-choice-list">
            {compatibleModules.map((item) => (
              <label className="ghop-planner-choice" key={item.key}>
                <input
                  type="checkbox"
                  checked={requestedSet.has(item.key)}
                  onChange={(event) => toggleModule(item.key, event.target.checked)}
                />
                <span className="ghop-planner-choice-copy">
                  <strong>{item.name}</strong>
                  <small>{item.description}</small>
                </span>
                <span className="ghop-planner-choice-type">
                  {item.activation === "platform" ? "Core" : "Optional"}
                </span>
              </label>
            ))}
          </div>
        </div>

        <aside className="ghop-planner-result" aria-live="polite">
          <div className="ghop-planner-subheading">
            <strong>Dependency preview</strong>
            <span>{resolved.length} modules</span>
          </div>
          {resolved.length === 0 ? (
            <p className="ghop-planner-empty">Choose one or more workspaces to see the dependency-first implementation scope.</p>
          ) : (
            <ol className="ghop-planner-resolved">
              {resolved.map((key, index) => {
                const item = moduleByKey.get(key);
                if (!item) return null;
                return (
                  <li key={key}>
                    <span className="ghop-planner-order">{index + 1}</span>
                    <span><strong>{item.name}</strong><small>{requestedSet.has(key) ? "Requested workspace" : "Required dependency"}</small></span>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="ghop-planner-footnote">
            <strong>Planning preview only</strong>
            <p>This tool does not activate modules, change permissions, save tenant settings or create database records. Final activation requires authenticated tenant configuration.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
