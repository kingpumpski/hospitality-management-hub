"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  getModulesForBusinessType,
  moduleRegistry,
  type BusinessType,
} from "@/modules/registry";

const groups = [
  { title: "Guest and property operations", keys: ["hotel-pms", "front-desk", "housekeeping", "laundry", "room-service", "crm", "property-admin"] },
  { title: "Food, beverage and service", keys: ["restaurant", "pos", "bar", "pub", "club", "cafeteria", "kitchen"] },
  { title: "Business management", keys: ["inventory", "procurement", "finance", "workforce", "events", "facilities", "food-safety"] },
  { title: "Platform and intelligence", keys: ["executive", "analytics", "workflow", "communications", "documents", "ai-assistant", "integrations", "saas-admin", "sustainability"] },
] as const;

const businessTypes: Array<{ value: BusinessType | "ALL"; label: string }> = [
  { value: "ALL", label: "All business types" },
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

export function ModuleDirectory() {
  const [query, setQuery] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType | "ALL">("ALL");
  const available = useMemo(
    () => businessType === "ALL" ? moduleRegistry : getModulesForBusinessType(businessType),
    [businessType],
  );
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return available;
    return available.filter((item) =>
      [item.name, item.description, item.key, ...item.permissions]
        .some((value) => value.toLocaleLowerCase().includes(normalized)),
    );
  }, [available, query]);
  const visibleKeys = useMemo(() => new Set(filtered.map((item) => item.key)), [filtered]);

  return (
    <section className="ghop-directory" aria-labelledby="module-directory-title">
      <div className="ghop-directory-heading">
        <div>
          <span className="ghop-eyebrow">MODULE CATALOGUE</span>
          <h2 id="module-directory-title">Find a workspace</h2>
          <p>Search by module, capability or permission, or narrow the catalogue to a business model.</p>
        </div>
        <span className="ghop-directory-count" aria-live="polite">{filtered.length} of {moduleRegistry.length} workspaces</span>
      </div>
      <div className="ghop-directory-controls">
        <label className="ghop-directory-search">
          <span>Search workspaces</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try reservations, inventory or analytics"
          />
        </label>
        <label className="ghop-directory-type">
          <span>Business model</span>
          <select value={businessType} onChange={(event) => setBusinessType(event.target.value as BusinessType | "ALL")}>
            {businessTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        {(query || businessType !== "ALL") && (
          <button className="ghop-directory-reset" type="button" onClick={() => { setQuery(""); setBusinessType("ALL"); }}>
            Clear filters
          </button>
        )}
      </div>
      {filtered.length === 0 ? (
        <div className="ghop-directory-empty" role="status">
          <strong>No matching workspaces</strong>
          <p>Try a different search term or clear the current filters.</p>
        </div>
      ) : groups.map((group) => {
        const items = group.keys
          .filter((key) => visibleKeys.has(key))
          .map((key) => filtered.find((item) => item.key === key))
          .filter((item): item is (typeof moduleRegistry)[number] => Boolean(item));
        if (items.length === 0) return null;
        return (
          <section className="ghop-module-group" key={group.title}>
            <div className="ghop-section-heading"><h3>{group.title}</h3><span>{items.length} workspaces</span></div>
            <div className="ghop-module-grid">
              {items.map((item) => (
                <Link className={`ghop-module-card workspace--${item.design}`} href={item.route} key={item.key}>
                  <span className="ghop-card-tag">{item.activation === "platform" ? "PLATFORM CAPABILITY" : "OPTIONAL MODULE"}</span>
                  <strong>{item.name}</strong>
                  <p>{item.description}</p>
                  <span className="ghop-card-open">Open workspace <span aria-hidden="true">→</span></span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </section>
  );
}
