import { Octokit } from '@octokit/rest';
import {
  Blob,
  CreateBlobResponseWithPath,
  CreateCommitResponse,
  CreateTreeResponse,
  FileToCommit,
  GetCommitResponse,
  GetRefResponse,
  GetTreeResponse,
  UpdateBranchResponse,
} from './Types';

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
      .filter((entry) => entry.type === 'blob' && entry.path && !existingPaths.includes(entry.path))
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

  public async getFileContent(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    filePath: string,
  ): Promise<string | null> {
    try {
      const response = await this.octokit.repos.getContent({
        owner: githubOwner,
        repo: githubRepo,
        path: filePath,
        ref: branchName,
      });

      if ('content' in response.data) {
        return Buffer.from(response.data.content, 'base64').toString('utf-8');
      }
    } catch (error) {
      console.error(`Error getting file content: ${error}`);
    }
    return null;
  }

  public async getOrCreateFileContent(
    githubOwner: string,
    githubRepo: string,
    branchName: string,
    filePath: string,
    initialContent: string,
  ): Promise<string> {
    const existingContent = await this.getFileContent(
      githubOwner,
      githubRepo,
      branchName,
      filePath,
    );

    if (existingContent) {
      return existingContent;
    }
    return initialContent;
  }
}
