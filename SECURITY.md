# Security policy

## Reporting a vulnerability

Please do not open a public issue for an exploitable vulnerability. Contact the
maintainers privately and include the affected version, reproduction steps, and
the expected impact.

## Dependency policy

GhostNoted keeps runtime dependencies separate from packaging and test tooling.
Before a release, run:

```bash
npm audit --omit=dev
npm run typecheck
npm test
npm run build
```

As of 2026-07-26, the production dependency audit reports zero known
vulnerabilities. The complete development-tree audit reports transitive
high-severity advisories under Electron Builder's packaging toolchain. NPM
offers no non-breaking update and its forced suggestion would downgrade
Electron Builder from version 26 to version 22, so that unsafe downgrade is not
applied. These build-time-only dependencies are not bundled into the shipped
application. Dependabot is configured to surface an upstream fix when one
becomes available.
