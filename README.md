# lib-github

a description

## Installation

To install lib-github, use npm:

```bash
npm install @oliverlorenz/lib-github
```

This package is ESM-only. Use `import`, not `require`.

## Usage

```ts
import { Octokit } from '@octokit/rest';
import { GitHubService } from '@oliverlorenz/lib-github';

const githubService = new GitHubService(
  new Octokit({ auth: process.env.GITHUB_TOKEN }),
);
```

### Notifications

```ts
const notifications = await githubService.getNotifications({
  unread: true,
  repositoryOwner: 'oliverlorenz',
  repositoryName: 'lib-github',
});

await githubService.markNotificationAsRead(Number(notifications[0].id));
await githubService.markNotificationAsDone(Number(notifications[0].id));
```

### Pull requests

```ts
const pullRequests = await githubService.listPullRequests('oliverlorenz', 'lib-github', {
  state: 'open',
});
```

### File CRUD

```ts
const file = await githubService.getFile('oliverlorenz', 'lib-github', 'README.md');

await githubService.createFile(
  'oliverlorenz',
  'lib-github',
  'docs/new-file.md',
  '# New file',
  'docs: add new file',
);

await githubService.updateFile(
  'oliverlorenz',
  'lib-github',
  'docs/new-file.md',
  '# Updated file',
  'docs: update new file',
  file.sha,
);

await githubService.deleteFile(
  'oliverlorenz',
  'lib-github',
  'docs/new-file.md',
  'docs: remove new file',
  file.sha,
);
```

All four methods accept an optional `branch` (or `ref` for `getFile`) parameter to target a branch other than the repository's default.
