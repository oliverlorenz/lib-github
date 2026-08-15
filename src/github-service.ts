import type { Octokit } from '@octokit/rest';
import type {
  Blob,
  CreateBlobResponseWithPath,
  CreateCommitResponse,
  CreateOrUpdateFileResponse,
  CreateTreeResponse,
  DeleteFileResponse,
  FileContent,
  FileToCommit,
  GetCommitResponse,
  GetRefResponse,
  GetTreeResponse,
  ListNotificationsResponse,
  ListPullRequestsResponse,
  NotificationThread,
  UpdateBranchResponse,
} from './types.js';

export class GitHubService {
  constructor(private readonly octokit: Octokit) {}

  public async getRef(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
  ): Promise<GetRefResponse> {
    const response = await this.octokit.git.getRef({
      owner: githubOwner,
      repo: githubRepo,
      ref: `heads/${branchName}`,
    });
    return response.data;
  }

  public async getTree(
    githubOwner: string,
    githubRepo: string,
    sha: string,
  ): Promise<GetTreeResponse> {
    const response = await this.octokit.git.getTree({
      owner: githubOwner,
      repo: githubRepo,
      tree_sha: sha,
      recursive: 'true',
    });
    return response.data;
  }

  public async getFullTree(githubOwner: string, githubRepo: string, sha: string): Promise<Blob[]> {
    const tree = await this.getTree(githubOwner, githubRepo, sha);
    return tree.tree;
  }

  public async createTree(
    githubOwner: string,
    githubRepo: string,
    blobs: Blob[],
  ): Promise<CreateTreeResponse> {
    const response = await this.octokit.git.createTree({
      owner: githubOwner,
      repo: githubRepo,
      tree: blobs.map((blob) => ({
        path: blob.path,
        mode: '100644',
        type: 'blob',
        sha: blob.sha,
      })),
    });
    return response.data;
  }

  public async createBlob(
    githubOwner: string,
    githubRepo: string,
    path: string,
    content: string,
  ): Promise<CreateBlobResponseWithPath> {
    const response = await this.octokit.git.createBlob({
      owner: githubOwner,
      repo: githubRepo,
      content,
      encoding: 'utf-8',
    });
    return { ...response.data, path };
  }

  public async getCommit(
    githubOwner: string,
    githubRepo: string,
    sha: string,
  ): Promise<GetCommitResponse> {
    const response = await this.octokit.git.getCommit({
      owner: githubOwner,
      repo: githubRepo,
      commit_sha: sha,
    });
    return response.data;
  }

  public async createCommit(
    githubOwner: string,
    githubRepo: string,
    message: string,
    treeSha: string,
    parentSha: string,
  ): Promise<CreateCommitResponse> {
    const response = await this.octokit.git.createCommit({
      owner: githubOwner,
      repo: githubRepo,
      message,
      tree: treeSha,
      parents: [parentSha],
    });
    return response.data;
  }

  public async updateBranch(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    commitSha: string,
  ): Promise<UpdateBranchResponse> {
    const response = await this.octokit.git.updateRef({
      owner: githubOwner,
      repo: githubRepo,
      ref: `heads/${branchName}`,
      sha: commitSha,
    });
    return response.data;
  }

  public async getShas(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
  ): Promise<{ latestCommitSha: string; baseTreeSha: string }> {
    const ref = await this.getRef(githubOwner, githubRepo, branchName);
    const latestCommitSha = ref.object.sha;

    const commit = await this.getCommit(githubOwner, githubRepo, latestCommitSha);
    const baseTreeSha = commit.tree.sha;

    return { latestCommitSha, baseTreeSha };
  }

  public async updateRef(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    commitSha: string,
  ): Promise<UpdateBranchResponse> {
    const response = await this.octokit.git.updateRef({
      owner: githubOwner,
      repo: githubRepo,
      ref: `heads/${branchName}`,
      sha: commitSha,
    });
    return response.data;
  }

  public async createUpdatedTree(
    githubOwner: string,
    githubRepo: string,
    baseTree: Blob[],
    filesToCommit: FileToCommit[],
  ): Promise<string> {
    const existingPaths = filesToCommit.map((f) => f.path);

    // Remove existing entries that are being updated
    const preservedTree = baseTree
      .filter(
        (entry) =>
          entry.type === 'blob' && entry.path !== undefined && !existingPaths.includes(entry.path),
      )
      .map((entry) => ({
        path: entry.path,
        mode: entry.mode,
        type: entry.type,
        sha: entry.sha,
      }));

    // Create blobs for new/updated files
    const newBlobs = await Promise.all(
      filesToCommit.map(async (file) => {
        const blob = await this.createBlob(githubOwner, githubRepo, file.path, file.content);

        return {
          path: file.path,
          mode: '100644',
          type: 'blob',
          sha: blob.sha,
        };
      }),
    );

    const fullTree = [...preservedTree, ...newBlobs];
    const createdTree = await this.createTree(githubOwner, githubRepo, fullTree);

    return createdTree.sha;
  }

  public async commit(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    filesToCommitList: FileToCommit[],
    message: string,
  ): Promise<UpdateBranchResponse> {
    const { latestCommitSha, baseTreeSha } = await this.getShas(
      githubOwner,
      githubRepo,
      branchName,
    );

    const baseTree = await this.getFullTree(githubOwner, githubRepo, baseTreeSha);

    const newTreeSha = await this.createUpdatedTree(
      githubOwner,
      githubRepo,
      baseTree,
      filesToCommitList,
    );

    const commit = await this.createCommit(
      githubOwner,
      githubRepo,
      message,
      newTreeSha,
      latestCommitSha,
    );

    return this.updateBranch(githubOwner, githubRepo, branchName, commit.sha);
  }

  public async getNotifications(
    params: {
      since?: string;
      repositoryOwner?: string;
      titleSearchTerm?: string;
      repositoryName?: string;
      unread?: boolean;
      type?: string;
      reason?: string;
    } = {},
  ): Promise<ListNotificationsResponse> {
    let page = 1;
    let allNotifications: ListNotificationsResponse = [];
    let hasMorePages = true;

    while (hasMorePages) {
      const response = await this.octokit.activity.listNotificationsForAuthenticatedUser({
        per_page: 50,
        page,
        since: params.since,
      });

      if (response.data.length === 0) {
        hasMorePages = false;
      } else {
        allNotifications = allNotifications.concat(response.data);
        page++;
      }
    }

    const { titleSearchTerm, repositoryOwner, unread, repositoryName, type, reason } = params;

    if (titleSearchTerm !== undefined) {
      allNotifications = allNotifications.filter((notification: NotificationThread) =>
        notification.subject.title.toLowerCase().includes(titleSearchTerm.toLowerCase()),
      );
    }

    if (repositoryOwner !== undefined) {
      allNotifications = allNotifications.filter(
        (notification: NotificationThread) =>
          notification.repository.owner.login === repositoryOwner,
      );
    }

    if (unread !== undefined) {
      allNotifications = allNotifications.filter(
        (notification: NotificationThread) => notification.unread === unread,
      );
    }

    if (repositoryName !== undefined) {
      allNotifications = allNotifications.filter(
        (notification: NotificationThread) => notification.repository.name === repositoryName,
      );
    }

    if (type !== undefined) {
      allNotifications = allNotifications.filter(
        (notification: NotificationThread) => notification.subject.type === type,
      );
    }

    if (reason !== undefined) {
      allNotifications = allNotifications.filter(
        (notification: NotificationThread) => notification.reason === reason,
      );
    }

    return allNotifications;
  }

  public async markNotificationAsRead(threadId: number): Promise<void> {
    await this.octokit.activity.markThreadAsRead({
      thread_id: threadId,
    });
  }

  public async markNotificationAsDone(threadId: number): Promise<void> {
    await this.octokit.activity.markThreadAsDone({
      thread_id: threadId,
    });
  }

  public async listPullRequests(
    githubOwner: string,
    githubRepo: string,
    filters: {
      state?: 'open' | 'closed' | 'all';
      head?: string;
      base?: string;
    } = {},
  ): Promise<ListPullRequestsResponse> {
    const response = await this.octokit.pulls.list({
      owner: githubOwner,
      repo: githubRepo,
      state: filters.state,
      head: filters.head,
      base: filters.base,
    });

    return response.data;
  }

  public async getFile(
    githubOwner: string,
    githubRepo: string,
    path: string,
    ref?: string,
  ): Promise<FileContent> {
    const response = await this.octokit.repos.getContent({
      owner: githubOwner,
      repo: githubRepo,
      path,
      ref,
    });

    const data = response.data;
    if (Array.isArray(data) || data.type !== 'file') {
      throw new Error(`Path "${path}" does not point to a file`);
    }

    return {
      path: data.path,
      content: Buffer.from(data.content, 'base64').toString('utf-8'),
      sha: data.sha,
      size: data.size,
    };
  }

  public async createFile(
    githubOwner: string,
    githubRepo: string,
    path: string,
    content: string,
    message: string,
    branch?: string,
  ): Promise<CreateOrUpdateFileResponse> {
    const response = await this.octokit.repos.createOrUpdateFileContents({
      owner: githubOwner,
      repo: githubRepo,
      path,
      message,
      content: Buffer.from(content, 'utf-8').toString('base64'),
      branch,
    });
    return response.data;
  }

  public async updateFile(
    githubOwner: string,
    githubRepo: string,
    path: string,
    content: string,
    message: string,
    sha: string,
    branch?: string,
  ): Promise<CreateOrUpdateFileResponse> {
    const response = await this.octokit.repos.createOrUpdateFileContents({
      owner: githubOwner,
      repo: githubRepo,
      path,
      message,
      content: Buffer.from(content, 'utf-8').toString('base64'),
      sha,
      branch,
    });
    return response.data;
  }

  public async deleteFile(
    githubOwner: string,
    githubRepo: string,
    path: string,
    message: string,
    sha: string,
    branch?: string,
  ): Promise<DeleteFileResponse> {
    const response = await this.octokit.repos.deleteFile({
      owner: githubOwner,
      repo: githubRepo,
      path,
      message,
      sha,
      branch,
    });
    return response.data;
  }
}
