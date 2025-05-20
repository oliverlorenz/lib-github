import { Octokit } from '@octokit/rest';
import { Blob, FileToCommit } from './Types';

export class GitHubService {
  constructor(private readonly octokit: Octokit) {}

  async getRef(githubOwner: string, githubRepo: string, branchName: string) {
    const response = await this.octokit.git.getRef({
      owner: githubOwner,
      repo: githubRepo,
      ref: `heads/${branchName}`,
    });
    return response.data;
  }

  async getTree(githubOwner: string, githubRepo: string, sha: string) {
    const response = await this.octokit.git.getTree({
      owner: githubOwner,
      repo: githubRepo,
      tree_sha: sha,
      recursive: 'true',
    });
    return response.data;
  }

  async getFullTree(githubOwner: string, githubRepo: string, sha: string): Promise<Blob[]> {
    const tree = await this.getTree(githubOwner, githubRepo, sha);
    return tree.tree;
  }

  async createTree(githubOwner: string, githubRepo: string, blobs: Blob[]) {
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

  async createBlob(
    githubOwner: string,
    githubRepo: string,
    path: string,
    content: string,
  ): Promise<{
    url: string;
    sha: string;
    path: string;
  }> {
    const response = await this.octokit.git.createBlob({
      owner: githubOwner,
      repo: githubRepo,
      content,
      encoding: 'utf-8',
    });
    return { ...response.data, path };
  }

  async getCommit(githubOwner: string, githubRepo: string, sha: string) {
    const response = await this.octokit.git.getCommit({
      owner: githubOwner,
      repo: githubRepo,
      commit_sha: sha,
    });
    return response.data;
  }

  async createCommit(
    githubOwner: string,
    githubRepo: string,
    message: string,
    treeSha: string,
    parentSha: string,
  ) {
    const response = await this.octokit.git.createCommit({
      owner: githubOwner,
      repo: githubRepo,
      message,
      tree: treeSha,
      parents: [parentSha],
    });
    return response.data;
  }

  async updateBranch(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    commitSha: string,
  ) {
    const response = await this.octokit.git.updateRef({
      owner: githubOwner,
      repo: githubRepo,
      ref: `heads/${branchName}`,
      sha: commitSha,
    });
    return response.data;
  }

  async getShas(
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

  async updateRef(githubOwner: string, githubRepo: string, branchName: string, commitSha: string) {
    const response = await this.octokit.git.updateRef({
      owner: githubOwner,
      repo: githubRepo,
      ref: `heads/${branchName}`,
      sha: commitSha,
    });
    return response.data;
  }

  async createUpdatedTree(
    githubOwner: string,
    githubRepo: string,
    baseTree: Blob[],
    filesToCommit: FileToCommit[],
  ) {
    const existingPaths = filesToCommit.map((f) => f.path);

    // Remove existing entries that are being updated
    const preservedTree = baseTree
      .filter((entry) => entry.type === 'blob' && entry.path && !existingPaths.includes(entry.path))
      .map((entry) => ({
        path: entry.path!,
        mode: entry.mode!,
        type: entry.type!,
        sha: entry.sha!,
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

  async commit(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    filesToCommitList: FileToCommit[],
    message: string,
  ) {
    const { latestCommitSha, baseTreeSha } = await this.getShas(
      githubOwner,
      githubRepo,
      branchName,
    );

    const baseTree = await this.getFullTree(githubOwner, githubRepo, baseTreeSha);

    const newTreeSha = await this.createUpdatedTree(githubOwner, githubRepo, baseTree, filesToCommitList);

    const commit = await this.createCommit(
      githubOwner,
      githubRepo,
      message,
      newTreeSha,
      latestCommitSha,
    );

    return this.updateBranch(githubOwner, githubRepo, branchName, commit.sha);
  }
}
