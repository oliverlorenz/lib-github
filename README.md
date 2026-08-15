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
