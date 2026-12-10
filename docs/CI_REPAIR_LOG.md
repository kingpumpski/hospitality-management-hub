# CI repair log

## Observed failures and repairs

### npm dependency lock
The original lockfile was rejected by `npm ci` because the resolved `picomatch` versions did not match the dependency graph. The quality workflow now rebuilds the lockfile from the manifest with optional packages included, commits the normalized lockfile on this feature branch, and performs a clean install with optional dependencies enabled.

### TypeScript project check
The root layout used a `LayoutProps` type that was not available in the current project configuration. It now declares its children as React `ReactNode`.

### Lint
The first lint run identified reserved `module` identifiers, CommonJS test imports, and generated test output being scanned. The registry and route manifest identifiers were renamed, Node test files explicitly opt into CommonJS imports, and generated test output directories are ignored.

### Native CSS compiler
After the preceding checks passed, the production build failed because the Linux GNU Lightning CSS native binary was missing from the installed dependency tree. The lockfile regeneration now starts from the package manifest and includes optional platform packages; the next CI run must confirm that the Linux native binary is installed and that the production build completes.

## Verification discipline
A passing registry test, access-policy test, TypeScript check or lint run is recorded only when its GitHub Actions step reports success. A production build remains unverified until its own step completes successfully. Do not infer build readiness from earlier checks.

The quality workflow now regenerates the lockfile from scratch with optional native packages included, verifies the Linux GNU binaries are present, and rebases its lockfile commit on the latest branch head to avoid overwriting concurrent work. The next workflow run is the acceptance check for this repair.
