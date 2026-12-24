# Valerie Invoices staging and production releases

The staging branch is staging. Main is the Vercel production source. Do not repoint production at staging. Use the registered staging deployment and synthetic data for independent QA.

1. Open a feature pull request to staging. Verify the candidate revision, automated tests, lint and types. After integration, check the exact staging deployment and smoke-test the affected invoice and PDF flows.
2. Reconcile any production-only commits into staging first. Prepare a history-preserving production pull request. Check the final merged tree, PR head and latest base, then get exact-candidate approval from Steve.
3. Before moving main, confirm Vercel holds production domain assignment for manual promotion or has another verified barrier. Hold the merge when an unapproved SHA could become visible. Recheck the deployment identity and obtain Steve's approval of its exact tested SHA before making it public.
4. Record the prior deployment and verify database compatibility and restore options. A Vercel rollback switches application builds. A separate recovery decision is required for database changes.
5. Preserve staging and verify that any production-only fix is reconciled into it. Keep the same procedure for hotfixes.

The regression workflow uses Node 22, the configured Vercel runtime major. It tests the GitHub PR merge revision against the event base and head, then runs tests, lint, type checking and an app build without provider credentials. The owner must approve enforcement changes and verify that GitHub requires the check on both branches before relying on it.
