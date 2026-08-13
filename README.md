# lib-github

a description

## Installation

To install lib-github, use npm:

```bash
npm install @oliverlorenz/lib-github
```

## Usage

```ts
import { Octokit } from '@octokit/rest';
import { GitHubService } from '@oliverlorenz/lib-github';

const githubService = new GitHubService(
  new Octokit({ auth: process.env.GITHUB_TOKEN }),
);
```
