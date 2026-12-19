/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// Some dependencies of the app read `process.env` when they load, which a real browser lacks.
// Import this before them in browser tests.
(globalThis as { process?: unknown }).process ??= { env: {} };
