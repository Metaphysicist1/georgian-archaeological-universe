# Atlas releases

Open a pull request against `main` and wait for **Verify Atlas**. It checks
the registry and JavaScript, generates the offline bundle, and exercises the
Atlas and explorer in Chrome at desktop and mobile sizes.

After merging, the **Atlas** workflow tests the merged revision and deploys
its `public/` artifact to GitHub Pages if the revision still heads `main`.
The generated `Atlas.html` is checked in CI and can be built locally with
`python3 tools/offline.py`.

Find the run in **Actions → Atlas** and the published revision under
**Deployments → github-pages**. Deployments run one at a time and skip revisions
already superseded when their turn starts. For a transient failure, choose
**Run workflow** and select `main` to test and deploy its current revision.
To roll back a content change, merge a revert through the same checks.
