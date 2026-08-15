import type { Octokit } from '@octokit/rest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockDeep } from 'vitest-mock-extended';
import { GitHubService } from './github-service.js';
import type {
  Blob,
  GetCommitResponse,
  GetFileResponse,
  GetRefResponse,
  GetTreeResponse,
  ListNotificationsResponse,
  ListPullRequestsResponse,
  NotificationThread,
} from './types.js';

describe('GitHubService', () => {
  let octokit: Octokit;
  let service: GitHubService;

  beforeEach(() => {
    octokit = mockDeep<Octokit>();
    service = new GitHubService(octokit);
  });

  describe('getRef', () => {
    it('returns the ref data for the given branch', async () => {
      const refResponse = { object: { sha: 'abc123' } } as GetRefResponse;
      vi.mocked(octokit.git.getRef).mockResolvedValue({ data: refResponse } as never);

      const result = await service.getRef('owner', 'repo', 'main');

      expect(octokit.git.getRef).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        ref: 'heads/main',
      });
      expect(result).toEqual(refResponse);
    });
  });

  describe('getTree', () => {
    it('returns the recursive tree for the given sha', async () => {
      const treeResponse = { tree: [{ path: 'a.ts', sha: 'sha1' }] } as GetTreeResponse;
      vi.mocked(octokit.git.getTree).mockResolvedValue({ data: treeResponse } as never);

      const result = await service.getTree('owner', 'repo', 'sha1');

      expect(octokit.git.getTree).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        tree_sha: 'sha1',
        recursive: 'true',
      });
      expect(result).toEqual(treeResponse);
    });
  });

  describe('getFullTree', () => {
    it('returns the tree entries array', async () => {
      const blobs: Blob[] = [{ path: 'a.ts', sha: 'sha1' }];
      vi.mocked(octokit.git.getTree).mockResolvedValue({ data: { tree: blobs } } as never);

      const result = await service.getFullTree('owner', 'repo', 'sha1');

      expect(result).toEqual(blobs);
    });
  });

  describe('createTree', () => {
    it('maps blobs to tree entries and creates the tree', async () => {
      const blobs: Blob[] = [{ path: 'a.ts', sha: 'sha1' }];
      vi.mocked(octokit.git.createTree).mockResolvedValue({ data: { sha: 'tree-sha' } } as never);

      const result = await service.createTree('owner', 'repo', blobs);

      expect(octokit.git.createTree).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        tree: [{ path: 'a.ts', mode: '100644', type: 'blob', sha: 'sha1' }],
      });
      expect(result).toEqual({ sha: 'tree-sha' });
    });
  });

  describe('createBlob', () => {
    it('creates a blob and attaches the given path', async () => {
      vi.mocked(octokit.git.createBlob).mockResolvedValue({ data: { sha: 'blob-sha' } } as never);

      const result = await service.createBlob('owner', 'repo', 'a.ts', 'content');

      expect(octokit.git.createBlob).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        content: 'content',
        encoding: 'utf-8',
      });
      expect(result).toEqual({ sha: 'blob-sha', path: 'a.ts' });
    });
  });

  describe('getCommit', () => {
    it('returns the commit data for the given sha', async () => {
      const commitResponse = { tree: { sha: 'tree-sha' } } as GetCommitResponse;
      vi.mocked(octokit.git.getCommit).mockResolvedValue({ data: commitResponse } as never);

      const result = await service.getCommit('owner', 'repo', 'commit-sha');

      expect(octokit.git.getCommit).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        commit_sha: 'commit-sha',
      });
      expect(result).toEqual(commitResponse);
    });
  });

  describe('createCommit', () => {
    it('creates a commit with the given tree and parent', async () => {
      vi.mocked(octokit.git.createCommit).mockResolvedValue({
        data: { sha: 'new-commit-sha' },
      } as never);

      const result = await service.createCommit(
        'owner',
        'repo',
        'message',
        'tree-sha',
        'parent-sha',
      );

      expect(octokit.git.createCommit).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        message: 'message',
        tree: 'tree-sha',
        parents: ['parent-sha'],
      });
      expect(result).toEqual({ sha: 'new-commit-sha' });
    });
  });

  describe('updateBranch', () => {
    it('updates the branch ref to the given commit sha', async () => {
      vi.mocked(octokit.git.updateRef).mockResolvedValue({
        data: { ref: 'refs/heads/main' },
      } as never);

      const result = await service.updateBranch('owner', 'repo', 'main', 'commit-sha');

      expect(octokit.git.updateRef).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        ref: 'heads/main',
        sha: 'commit-sha',
      });
      expect(result).toEqual({ ref: 'refs/heads/main' });
    });
  });

  describe('updateRef', () => {
    it('updates the ref to the given commit sha', async () => {
      vi.mocked(octokit.git.updateRef).mockResolvedValue({
        data: { ref: 'refs/heads/main' },
      } as never);

      const result = await service.updateRef('owner', 'repo', 'main', 'commit-sha');

      expect(octokit.git.updateRef).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        ref: 'heads/main',
        sha: 'commit-sha',
      });
      expect(result).toEqual({ ref: 'refs/heads/main' });
    });
  });

  describe('getShas', () => {
    it('resolves the latest commit sha and base tree sha for a branch', async () => {
      vi.mocked(octokit.git.getRef).mockResolvedValue({
        data: { object: { sha: 'commit-sha' } },
      } as never);
      vi.mocked(octokit.git.getCommit).mockResolvedValue({
        data: { tree: { sha: 'tree-sha' } },
      } as never);

      const result = await service.getShas('owner', 'repo', 'main');

      expect(result).toEqual({ latestCommitSha: 'commit-sha', baseTreeSha: 'tree-sha' });
    });
  });

  describe('createUpdatedTree', () => {
    it('preserves untouched blobs and replaces files being committed', async () => {
      const baseTree: Blob[] = [
        { path: 'keep.ts', mode: '100644', type: 'blob', sha: 'keep-sha' },
        { path: 'update.ts', mode: '100644', type: 'blob', sha: 'old-sha' },
        { path: 'submodule', mode: '160000', type: 'commit', sha: 'sub-sha' },
      ];
      vi.mocked(octokit.git.createBlob).mockResolvedValue({
        data: { sha: 'new-blob-sha' },
      } as never);
      vi.mocked(octokit.git.createTree).mockResolvedValue({
        data: { sha: 'updated-tree-sha' },
      } as never);

      const result = await service.createUpdatedTree('owner', 'repo', baseTree, [
        { path: 'update.ts', content: 'new content' },
      ]);

      expect(octokit.git.createTree).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        tree: [
          { path: 'keep.ts', mode: '100644', type: 'blob', sha: 'keep-sha' },
          { path: 'update.ts', mode: '100644', type: 'blob', sha: 'new-blob-sha' },
        ],
      });
      expect(result).toEqual('updated-tree-sha');
    });
  });

  describe('commit', () => {
    it('orchestrates the full commit flow and updates the branch', async () => {
      vi.mocked(octokit.git.getRef).mockResolvedValue({
        data: { object: { sha: 'latest-commit-sha' } },
      } as never);
      vi.mocked(octokit.git.getCommit).mockResolvedValue({
        data: { tree: { sha: 'base-tree-sha' } },
      } as never);
      vi.mocked(octokit.git.getTree).mockResolvedValue({ data: { tree: [] } } as never);
      vi.mocked(octokit.git.createBlob).mockResolvedValue({ data: { sha: 'blob-sha' } } as never);
      vi.mocked(octokit.git.createTree).mockResolvedValue({
        data: { sha: 'new-tree-sha' },
      } as never);
      vi.mocked(octokit.git.createCommit).mockResolvedValue({
        data: { sha: 'new-commit-sha' },
      } as never);
      vi.mocked(octokit.git.updateRef).mockResolvedValue({
        data: { ref: 'refs/heads/main' },
      } as never);

      const result = await service.commit(
        'owner',
        'repo',
        'main',
        [{ path: 'a.ts', content: 'content' }],
        'commit message',
      );

      expect(octokit.git.createCommit).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        message: 'commit message',
        tree: 'new-tree-sha',
        parents: ['latest-commit-sha'],
      });
      expect(octokit.git.updateRef).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        ref: 'heads/main',
        sha: 'new-commit-sha',
      });
      expect(result).toEqual({ ref: 'refs/heads/main' });
    });
  });

  describe('getNotifications', () => {
    type NotificationOverrides = {
      id?: string;
      unread?: boolean;
      reason?: string;
      subject?: { title: string; type: string };
      repository?: { name: string; owner: { login: string } };
    };

    const buildNotification = (overrides: NotificationOverrides = {}): NotificationThread =>
      ({
        id: '1',
        unread: true,
        reason: 'subscribed',
        subject: { title: 'A pull request', type: 'PullRequest' },
        repository: { name: 'repo', owner: { login: 'owner' } },
        ...overrides,
      }) as unknown as NotificationThread;

    it('paginates through all notification pages', async () => {
      const page1 = Array.from({ length: 50 }, (_, i) => buildNotification({ id: String(i) }));
      const page2 = [buildNotification({ id: '50' })];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: page1 } as never)
        .mockResolvedValueOnce({ data: page2 } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications();

      expect(octokit.activity.listNotificationsForAuthenticatedUser).toHaveBeenCalledTimes(3);
      expect(result).toHaveLength(51);
    });

    it('filters by titleSearchTerm case-insensitively', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ subject: { title: 'Fix bug', type: 'PullRequest' } }),
        buildNotification({ subject: { title: 'Add feature', type: 'PullRequest' } }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ titleSearchTerm: 'FIX' });

      expect(result).toHaveLength(1);
      expect(result[0].subject.title).toEqual('Fix bug');
    });

    it('filters by repositoryOwner', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ repository: { name: 'repo', owner: { login: 'owner-a' } } }),
        buildNotification({ repository: { name: 'repo', owner: { login: 'owner-b' } } }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ repositoryOwner: 'owner-a' });

      expect(result).toHaveLength(1);
      expect(result[0].repository.owner.login).toEqual('owner-a');
    });

    it('filters by unread', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ unread: true }),
        buildNotification({ unread: false }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ unread: false });

      expect(result).toHaveLength(1);
      expect(result[0].unread).toEqual(false);
    });

    it('filters by repositoryName', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ repository: { name: 'repo-a', owner: { login: 'owner' } } }),
        buildNotification({ repository: { name: 'repo-b', owner: { login: 'owner' } } }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ repositoryName: 'repo-a' });

      expect(result).toHaveLength(1);
      expect(result[0].repository.name).toEqual('repo-a');
    });

    it('filters by type', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ subject: { title: 'A', type: 'PullRequest' } }),
        buildNotification({ subject: { title: 'B', type: 'Issue' } }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ type: 'Issue' });

      expect(result).toHaveLength(1);
      expect(result[0].subject.type).toEqual('Issue');
    });

    it('filters by reason', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ reason: 'mention' }),
        buildNotification({ reason: 'subscribed' }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ reason: 'mention' });

      expect(result).toHaveLength(1);
      expect(result[0].reason).toEqual('mention');
    });

    it('applies multiple filters together', async () => {
      const notifications: ListNotificationsResponse = [
        buildNotification({ unread: true, reason: 'mention' }),
        buildNotification({ unread: true, reason: 'subscribed' }),
        buildNotification({ unread: false, reason: 'mention' }),
      ];
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser)
        .mockResolvedValueOnce({ data: notifications } as never)
        .mockResolvedValueOnce({ data: [] } as never);

      const result = await service.getNotifications({ unread: true, reason: 'mention' });

      expect(result).toHaveLength(1);
    });

    it('passes since through to the underlying API call', async () => {
      vi.mocked(octokit.activity.listNotificationsForAuthenticatedUser).mockResolvedValueOnce({
        data: [],
      } as never);

      await service.getNotifications({ since: '2026-01-01T00:00:00Z' });

      expect(octokit.activity.listNotificationsForAuthenticatedUser).toHaveBeenCalledWith({
        per_page: 50,
        page: 1,
        since: '2026-01-01T00:00:00Z',
      });
    });
  });

  describe('markNotificationAsRead', () => {
    it('marks the given thread as read', async () => {
      await service.markNotificationAsRead(123);

      expect(octokit.activity.markThreadAsRead).toHaveBeenCalledWith({ thread_id: 123 });
    });
  });

  describe('markNotificationAsDone', () => {
    it('marks the given thread as done', async () => {
      await service.markNotificationAsDone(123);

      expect(octokit.activity.markThreadAsDone).toHaveBeenCalledWith({ thread_id: 123 });
    });
  });

  describe('listPullRequests', () => {
    it('lists pull requests with no filters', async () => {
      const pullRequests: ListPullRequestsResponse = [{ number: 1 }] as ListPullRequestsResponse;
      vi.mocked(octokit.pulls.list).mockResolvedValue({ data: pullRequests } as never);

      const result = await service.listPullRequests('owner', 'repo');

      expect(octokit.pulls.list).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        state: undefined,
        head: undefined,
        base: undefined,
      });
      expect(result).toEqual(pullRequests);
    });

    it('lists pull requests with the given filters', async () => {
      const pullRequests: ListPullRequestsResponse = [{ number: 2 }] as ListPullRequestsResponse;
      vi.mocked(octokit.pulls.list).mockResolvedValue({ data: pullRequests } as never);

      const result = await service.listPullRequests('owner', 'repo', {
        state: 'open',
        head: 'owner:feature',
        base: 'main',
      });

      expect(octokit.pulls.list).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        state: 'open',
        head: 'owner:feature',
        base: 'main',
      });
      expect(result).toEqual(pullRequests);
    });
  });

  describe('getFile', () => {
    it('returns the decoded file content, path, sha and size', async () => {
      const fileResponse = {
        type: 'file',
        path: 'a.ts',
        content: Buffer.from('hello world', 'utf-8').toString('base64'),
        sha: 'file-sha',
        size: 11,
      } as GetFileResponse;
      vi.mocked(octokit.repos.getContent).mockResolvedValue({ data: fileResponse } as never);

      const result = await service.getFile('owner', 'repo', 'a.ts', 'main');

      expect(octokit.repos.getContent).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        path: 'a.ts',
        ref: 'main',
      });
      expect(result).toEqual({ path: 'a.ts', content: 'hello world', sha: 'file-sha', size: 11 });
    });

    it('throws when the path points to a directory', async () => {
      vi.mocked(octokit.repos.getContent).mockResolvedValue({ data: [] } as never);

      await expect(service.getFile('owner', 'repo', 'src')).rejects.toThrow(
        'Path "src" does not point to a file',
      );
    });
  });

  describe('createFile', () => {
    it('creates a file with base64-encoded content', async () => {
      vi.mocked(octokit.repos.createOrUpdateFileContents).mockResolvedValue({
        data: { commit: { sha: 'commit-sha' } },
      } as never);

      const result = await service.createFile(
        'owner',
        'repo',
        'a.ts',
        'hello world',
        'create a.ts',
        'main',
      );

      expect(octokit.repos.createOrUpdateFileContents).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        path: 'a.ts',
        message: 'create a.ts',
        content: Buffer.from('hello world', 'utf-8').toString('base64'),
        branch: 'main',
      });
      expect(result).toEqual({ commit: { sha: 'commit-sha' } });
    });
  });

  describe('updateFile', () => {
    it('updates a file with base64-encoded content and the given sha', async () => {
      vi.mocked(octokit.repos.createOrUpdateFileContents).mockResolvedValue({
        data: { commit: { sha: 'new-commit-sha' } },
      } as never);

      const result = await service.updateFile(
        'owner',
        'repo',
        'a.ts',
        'updated content',
        'update a.ts',
        'old-file-sha',
        'main',
      );

      expect(octokit.repos.createOrUpdateFileContents).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        path: 'a.ts',
        message: 'update a.ts',
        content: Buffer.from('updated content', 'utf-8').toString('base64'),
        sha: 'old-file-sha',
        branch: 'main',
      });
      expect(result).toEqual({ commit: { sha: 'new-commit-sha' } });
    });
  });

  describe('deleteFile', () => {
    it('deletes a file using the given sha', async () => {
      vi.mocked(octokit.repos.deleteFile).mockResolvedValue({
        data: { commit: { sha: 'delete-commit-sha' } },
      } as never);

      const result = await service.deleteFile(
        'owner',
        'repo',
        'a.ts',
        'delete a.ts',
        'file-sha',
        'main',
      );

      expect(octokit.repos.deleteFile).toHaveBeenCalledWith({
        owner: 'owner',
        repo: 'repo',
        path: 'a.ts',
        message: 'delete a.ts',
        sha: 'file-sha',
        branch: 'main',
      });
      expect(result).toEqual({ commit: { sha: 'delete-commit-sha' } });
    });
  });
});
