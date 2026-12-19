# Security Architecture — CineAI Studio

1. **Zero Embedded Secrets:** Private API keys are never bundled in client JavaScript, Android APKs, desktop binaries, or GitHub files.
2. **Vault References Only:** `provider_configs.secret_ref_key` and `ProviderRegistry.setSecretReference()` store pointer names only; raw keys matching common prefixes (`sk-`, `AIza`, `Bearer `) are rejected.
3. **Export Isolation:** `stripSecretsDeep()` recursively removes secret-like keys before writing version snapshots or exported `.cineai.json` project packages.
4. **Log Redaction:** `redactSecrets()` scrubs keys, bearer tokens, and password assignments before error summaries are persisted or displayed.
5. **Explicit Paid-Cost Gate:** `JobQueue.startJob()` blocks any job with `estimatedCostUsd > 0` until `approvePaidCost()` is explicitly called.
6. **Consent Safeguards:** `inspectScene()` fails any scene referencing a realistic likeness (`isRealisticLikeness: true`) when `consentVerified` is `false`.
