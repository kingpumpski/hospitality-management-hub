import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".test-build/**",
    ".platform-contract-build/**",
    ".security-build/**",
    ".outbox-build/**",
    ".rbac-build/**",
    ".assignment-build/**",
    ".pms-build/**",
    ".housekeeping-build/**",
    ".availability-build/**",
    ".commerce-build/**",
    ".inventory-build/**",
    ".finance-build/**",
    ".costing-build/**",
    ".payment-build/**",
    ".restaurant-build/**",
    ".reservation-build/**",
    ".housekeeping-task-build/**",
    ".procurement-build/**",
    ".workforce-build/**",
    ".folio-build/**",
  ]),
]);

export default eslintConfig;
