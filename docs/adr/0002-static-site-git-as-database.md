# No backend: the git repo is the database, and the Curator works through a token-gated admin page

The budget is $0, and Visitors have no accounts, so there is no server and no database. Clips are JSON files in the public GitHub repo. The site is a static build served by GitHub Pages.

Nothing runs on a schedule. The Curator uses a hidden `/admin` route on the same site. They paste a GitHub fine-grained token, scoped to this repo only with **Actions: write** and **Contents: write**, which is stored only in their browser. With it, the admin page:

- starts the **Discover** job (find new Source Videos, analyse them, commit Drafts with Confidence ≥ 0.8 as Published) and the **Prune** job (remove Clips whose Source Video is no longer public or embeddable), using `workflow_dispatch`, and shows their progress;
- lists the last Discover run's Drafts, Published and Discarded, and can **Publish anyway** or **Unpublish** a Clip by committing a JSON change through the GitHub API.

## Considered options

- An admin page that only works locally, through the dev server, running the scripts directly. It's simpler, but it can't be used from a phone.
- An admin backend with its own secret. That needs a server, which breaks the $0 budget.

## Consequences

- The token is the only admin credential. Without it, `/admin` can do nothing. The YouTube and Gemini keys stay in GitHub Actions secrets and never reach the browser.
- Visitor-specific state (Favorites) lives only on the Visitor's device. Nothing Visitors do can be stored by us.
- A push made with `GITHUB_TOKEN` doesn't start other workflows, so Discover and Prune end by deploying the site themselves. Admin-page commits made with the Curator's token do start the normal deploy-on-push workflow.
- The app uses hash routes (`#/admin`), so GitHub Pages needs no `404.html` fallback.
