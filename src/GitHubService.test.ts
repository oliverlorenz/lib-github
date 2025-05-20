import { Octokit } from '@octokit/rest';
import { GitHubService } from './GitHubService';
import { describe, it, beforeEach, expect } from 'vitest';
import { config } from 'dotenv';
const GITHUB_OWNER = 'oliverlorenz';
const GITHUB_REPO = 'test';
config();
describe('GitHubService', () => {
  let service: GitHubService;

  beforeEach(() => {
    service = new GitHubService(
      new Octokit({
        auth: process.env.GITHUB_TOKEN,
      }),
    );
  });

  describe('fetchHead', () => {
    it('should fetch the head reference for the specified branch', async () => {
      const result = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      expect(result).toEqual(
        expect.objectContaining({
          ref: 'refs/heads/main',
        }),
      );
    });
  });

  describe('fetchTree', () => {
    it('should fetch the tree for the given sha', async () => {
      // First, get the head commit to obtain a valid sha
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const sha = head.object.sha;

      // Now fetch the tree for that sha
      const treeData = await service.getTree(GITHUB_OWNER, GITHUB_REPO, sha);

      expect(treeData).toHaveProperty('sha');
      expect(treeData).toHaveProperty('tree');
      expect(Array.isArray(treeData.tree)).toBe(true);
    });

    it('should throw an error for an invalid sha', async () => {
      await expect(service.getTree(GITHUB_OWNER, GITHUB_REPO, 'invalidsha123')).rejects.toThrow();
    });
  });

  describe('createTree', () => {
    it('should create a tree with given blobs and baseTreeSha', async () => {
      // Get the head commit and its tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const commitSha = head.object.sha;
      const headTree = await service.getTree(GITHUB_OWNER, GITHUB_REPO, commitSha);

      // Create a blob to use in the tree
      const blob = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        'test-file-' + Date.now() + '.txt',
        'test content',
      );
      const tree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, [blob]);

      expect(tree).toHaveProperty('sha');
      expect(tree).toHaveProperty('tree');
      expect(Array.isArray(tree.tree)).toBe(true);
      expect(tree.tree.some((entry: any) => entry.path === blob.path)).toBe(true);
    });

    it('should throw an error if baseTreeSha is invalid', async () => {
      const blobs = [
        {
          url: 'invalid-file.txt',
          sha: 'invalidsha123',
        },
      ];
      await expect(
        service.createTree(GITHUB_OWNER, GITHUB_REPO, blobs),
      ).rejects.toThrow();
    });
  });

  describe('createBlob', () => {
    it('should create a blob and return its url and sha', async () => {
      const content = 'sample blob content ' + Date.now();
      const result = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        'test-file-' + Date.now() + '.txt',
        content,
      );

      expect(result).toHaveProperty('sha');
      expect(typeof result.sha).toBe('string');
      expect(result).toHaveProperty('url');
      expect(typeof result.url).toBe('string');
    });

    it('should throw an error when creating a blob with invalid repo', async () => {
      await expect(
        service.createBlob(
          GITHUB_OWNER,
          'nonexistent-repo-' + Date.now(),
          'test-file-' + Date.now() + '.txt',
          'content',
        ),
      ).rejects.toThrow();
    });

    it('should create a blob with empty content', async () => {
      const result = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        'test-file-' + Date.now() + '.txt',
        '',
      );
      expect(result).toHaveProperty('sha');
      expect(typeof result.sha).toBe('string');
      expect(result).toHaveProperty('url');
      expect(typeof result.url).toBe('string');
    });
  });

  describe('createCommit', () => {
    it('should create a commit with valid treeSha and parentSha', async () => {
      // Get the head commit and its tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const parentSha = head.object.sha;
      const headTree = await service.getTree(GITHUB_OWNER, GITHUB_REPO, parentSha);

      // Create a blob and a new tree for the commit
      const blob = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        'commit-test-file-' + Date.now() + '.txt',
        'commit test content',
      );

      const newTree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, [blob]);

      const message = 'Test commit ' + Date.now();
      const commit = await service.createCommit(
        GITHUB_OWNER,
        GITHUB_REPO,
        message,
        newTree.sha,
        parentSha,
      );

      expect(commit).toHaveProperty('sha');
      expect(commit).toHaveProperty('message', message);
      expect(commit).toHaveProperty('tree');
      expect(commit.tree.sha).toBe(newTree.sha);
      expect(Array.isArray(commit.parents)).toBe(true);
      expect(commit.parents.some((p: any) => p.sha === parentSha)).toBe(true);
    });

    it('should throw an error if treeSha is invalid', async () => {
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const parentSha = head.object.sha;
      await expect(
        service.createCommit(
          GITHUB_OWNER,
          GITHUB_REPO,
          'Invalid treeSha test',
          'invalidsha123',
          parentSha,
        ),
      ).rejects.toThrow();
    });

    it('should throw an error if parentSha is invalid', async () => {
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const headTree = await service.getTree(GITHUB_OWNER, GITHUB_REPO, head.object.sha);
      await expect(
        service.createCommit(
          GITHUB_OWNER,
          GITHUB_REPO,
          'Invalid parentSha test',
          headTree.sha,
          'invalidsha123',
        ),
      ).rejects.toThrow();
    });
  });

  describe('updateBranch', () => {
    it('should update the branch reference to the given commitSha', async () => {
      // Get the head commit and its tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const parentSha = head.object.sha;

      // Create a blob and a new tree for the commit
      const blob = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        'update-branch-test-file-' + Date.now() + '.txt',
        'update branch test content',
      );
      const blobs = [
        {
          url: 'update-branch-test-file-' + Date.now() + '.txt',
          sha: blob.sha,
          path: blob.path,
        },
      ];
      const newTree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, blobs);

      // Create a new commit
      const message = 'Update branch test ' + Date.now();
      const commit = await service.createCommit(
        GITHUB_OWNER,
        GITHUB_REPO,
        message,
        newTree.sha,
        parentSha,
      );

      // Update the branch to point to the new commit
      const result = await service.updateBranch(GITHUB_OWNER, GITHUB_REPO, 'main', commit.sha);

      expect(result).toHaveProperty('ref', 'refs/heads/main');
      expect(result).toHaveProperty('object');
      expect(result.object).toHaveProperty('sha', commit.sha);
    });

    it('should throw an error if branchName is invalid', async () => {
      // Use a random commit sha (valid or not, doesn't matter for this test)
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      await expect(
        service.updateBranch(
          GITHUB_OWNER,
          GITHUB_REPO,
          'nonexistent-branch-' + Date.now(),
          head.object.sha,
        ),
      ).rejects.toThrow();
    });

    it('should throw an error if commitSha is invalid', async () => {
      await expect(
        service.updateBranch(GITHUB_OWNER, GITHUB_REPO, 'main', 'invalidsha123'),
      ).rejects.toThrow();
    });
  });
  describe('getFullTree', () => {
    it('should return an array of blobs for a valid tree sha', async () => {
      // Get the head commit to obtain a valid sha
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const sha = head.object.sha;

      // Get the tree sha from the commit
      const commit = await service.getCommit(GITHUB_OWNER, GITHUB_REPO, sha);
      const treeSha = commit.tree.sha;

      // Call getFullTree
      const blobs = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, treeSha);

      expect(Array.isArray(blobs)).toBe(true);
      if (blobs.length > 0) {
        expect(blobs[0]).toHaveProperty('path');
        expect(blobs[0]).toHaveProperty('type');
        expect(blobs[0]).toHaveProperty('sha');
      }
    });

    it('should return an empty array for an empty tree', async () => {
      // Create an empty tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const commitSha = head.object.sha;
      const emptyTree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, []);

      const blobs = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, emptyTree.sha);
      expect(Array.isArray(blobs)).toBe(true);
      expect(blobs.length).toBe(0);
    });

    it('should throw an error for an invalid sha', async () => {
      await expect(
        service.getFullTree(GITHUB_OWNER, GITHUB_REPO, 'invalidsha123'),
      ).rejects.toThrow();
    });
  });

  describe('getShas', () => {
    it('should return latestCommitSha and baseTreeSha for a valid branch', async () => {
      const result = await service.getShas(GITHUB_OWNER, GITHUB_REPO, 'main');
      expect(result).toHaveProperty('latestCommitSha');
      expect(result).toHaveProperty('baseTreeSha');
      expect(typeof result.latestCommitSha).toBe('string');
      expect(typeof result.baseTreeSha).toBe('string');
      expect(result.latestCommitSha.length).toBeGreaterThan(0);
      expect(result.baseTreeSha.length).toBeGreaterThan(0);
    });

    it('should throw an error for a non-existent branch', async () => {
      await expect(
        service.getShas(GITHUB_OWNER, GITHUB_REPO, 'nonexistent-branch-' + Date.now()),
      ).rejects.toThrow();
    });

    it('should throw an error for a non-existent repo', async () => {
      await expect(
        service.getShas(GITHUB_OWNER, 'nonexistent-repo-' + Date.now(), 'main'),
      ).rejects.toThrow();
    });
  });

  describe('updateRef', () => {
    it('should update the branch reference to the given commitSha', async () => {
      // Get the head commit and its tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const parentSha = head.object.sha;
      const headTree = await service.getTree(GITHUB_OWNER, GITHUB_REPO, parentSha);

      // Create a blob and a new tree for the commit
      const blob = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        'update-ref-test-file-' + Date.now() + '.txt',
        'update ref test content',
      );
      const blobs = [
        {
          path: blob.path,
          mode: '100644',
          type: 'blob',
          sha: blob.sha,
        },
      ];
      const newTree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, blobs);

      // Create a new commit
      const message = 'Update ref test ' + Date.now();
      const commit = await service.createCommit(
        GITHUB_OWNER,
        GITHUB_REPO,
        message,
        newTree.sha,
        parentSha,
      );

      // Update the branch to point to the new commit using updateRef
      const result = await service.updateRef(GITHUB_OWNER, GITHUB_REPO, 'main', commit.sha);

      expect(result).toHaveProperty('ref', 'refs/heads/main');
      expect(result).toHaveProperty('object');
      expect(result.object).toHaveProperty('sha', commit.sha);
    });

    it('should throw an error if branchName is invalid', async () => {
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      await expect(
        service.updateRef(
          GITHUB_OWNER,
          GITHUB_REPO,
          'nonexistent-branch-' + Date.now(),
          head.object.sha,
        ),
      ).rejects.toThrow();
    });

    it('should throw an error if commitSha is invalid', async () => {
      await expect(
        service.updateRef(GITHUB_OWNER, GITHUB_REPO, 'main', 'invalidsha123'),
      ).rejects.toThrow();
    });

    it('should throw an error if repo is invalid', async () => {
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      await expect(
        service.updateRef(GITHUB_OWNER, 'nonexistent-repo-' + Date.now(), 'main', head.object.sha),
      ).rejects.toThrow();
    });
  });

  describe('createUpdatedTree', () => {
    it('should create a new tree with new files added', async () => {
      // Get the base tree (head commit's tree)
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const commit = await service.getCommit(GITHUB_OWNER, GITHUB_REPO, head.object.sha);
      const baseTreeSha = commit.tree.sha;
      const baseTree = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, baseTreeSha);

      // Prepare files to commit (new files)
      const filesToCommit = [
        {
          path: `new-file-${Date.now()}.txt`,
          content: 'new file content',
        },
      ];

      const newTreeSha = await service.createUpdatedTree(
        GITHUB_OWNER,
        GITHUB_REPO,
        baseTree,
        filesToCommit,
      );

      expect(typeof newTreeSha).toBe('string');
      expect(newTreeSha.length).toBeGreaterThan(0);
    });

    it('should update an existing file in the tree', async () => {
      // Add a file first
      const filePath = `update-file-${Date.now()}.txt`;
      const initialContent = 'initial content';
      const filesToCommit = [{ path: filePath, content: initialContent }];

      // Get base tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const commit = await service.getCommit(GITHUB_OWNER, GITHUB_REPO, head.object.sha);
      const baseTreeSha = commit.tree.sha;
      const baseTree = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, baseTreeSha);

      // Add the file
      const firstTreeSha = await service.createUpdatedTree(
        GITHUB_OWNER,
        GITHUB_REPO,
        baseTree,
        filesToCommit,
      );

      // Now update the file
      const updatedContent = 'updated content';
      const updatedFilesToCommit = [{ path: filePath, content: updatedContent }];
      const newBaseTree = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, firstTreeSha);

      const updatedTreeSha = await service.createUpdatedTree(
        GITHUB_OWNER,
        GITHUB_REPO,
        newBaseTree,
        updatedFilesToCommit,
      );

      expect(typeof updatedTreeSha).toBe('string');
      expect(updatedTreeSha.length).toBeGreaterThan(0);
      expect(updatedTreeSha).not.toBe(firstTreeSha);
    });

    it('should preserve files not being updated', async () => {
      // Add two files
      const file1 = `preserve-file1-${Date.now()}.txt`;
      const file2 = `preserve-file2-${Date.now()}.txt`;
      const filesToCommit = [
        { path: file1, content: 'content1' },
        { path: file2, content: 'content2' },
      ];

      // Get base tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const commit = await service.getCommit(GITHUB_OWNER, GITHUB_REPO, head.object.sha);
      const baseTreeSha = commit.tree.sha;
      const baseTree = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, baseTreeSha);

      // Add both files
      const firstTreeSha = await service.createUpdatedTree(
        GITHUB_OWNER,
        GITHUB_REPO,
        baseTree,
        filesToCommit,
      );

      // Now update only file1
      const updatedFilesToCommit = [{ path: file1, content: 'new content1' }];
      const newBaseTree = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, firstTreeSha);

      const updatedTreeSha = await service.createUpdatedTree(
        GITHUB_OWNER,
        GITHUB_REPO,
        newBaseTree,
        updatedFilesToCommit,
      );

      expect(typeof updatedTreeSha).toBe('string');
      expect(updatedTreeSha.length).toBeGreaterThan(0);
      expect(updatedTreeSha).not.toBe(firstTreeSha);
    });

    it('should throw an error if createBlob fails (invalid repo)', async () => {
      const filesToCommit = [{ path: `fail-file-${Date.now()}.txt`, content: 'fail content' }];
      await expect(
        service.createUpdatedTree(
          GITHUB_OWNER,
          'nonexistent-repo-' + Date.now(),
          [],
          filesToCommit,
        ),
      ).rejects.toThrow();
    });

    it('should create a tree with no changes if filesToCommit is empty', async () => {
      // Get base tree
      const head = await service.getRef(GITHUB_OWNER, GITHUB_REPO, 'main');
      const commit = await service.getCommit(GITHUB_OWNER, GITHUB_REPO, head.object.sha);
      const baseTreeSha = commit.tree.sha;
      const baseTree = await service.getFullTree(GITHUB_OWNER, GITHUB_REPO, baseTreeSha);

      const newTreeSha = await service.createUpdatedTree(GITHUB_OWNER, GITHUB_REPO, baseTree, []);

      expect(typeof newTreeSha).toBe('string');
      expect(newTreeSha.length).toBeGreaterThan(0);
    });
  });

  describe('commit', () => {
    it('should commit new files to the branch and update the branch ref', async () => {
      const filePath = `commit-file-${Date.now()}.txt`;
      const fileContent = 'commit file content';
      const message = 'Test commit via commit() ' + Date.now();

      const result = await service.commit(
        GITHUB_OWNER,
        GITHUB_REPO,
        'main',
        [{ path: filePath, content: fileContent }],
        message,
      );

      expect(result).toHaveProperty('ref', 'refs/heads/main');
      expect(result).toHaveProperty('object');
      expect(typeof result.object.sha).toBe('string');
    });

    it('should update an existing file in the branch', async () => {
      const filePath = `commit-update-file-${Date.now()}.txt`;
      const initialContent = 'initial commit content';
      const updatedContent = 'updated commit content';
      const initialMessage = 'Initial commit for update test ' + Date.now();
      const updateMessage = 'Update commit for update test ' + Date.now();

      // First commit to add the file
      await service.commit(
        GITHUB_OWNER,
        GITHUB_REPO,
        'main',
        [{ path: filePath, content: initialContent }],
        initialMessage,
      );

      // Now update the file
      const result = await service.commit(
        GITHUB_OWNER,
        GITHUB_REPO,
        'main',
        [{ path: filePath, content: updatedContent }],
        updateMessage,
      );

      expect(result).toHaveProperty('ref', 'refs/heads/main');
      expect(result).toHaveProperty('object');
      expect(typeof result.object.sha).toBe('string');
    });

    it('should throw an error if branch does not exist', async () => {
      await expect(
        service.commit(
          GITHUB_OWNER,
          GITHUB_REPO,
          'nonexistent-branch-' + Date.now(),
          [{ path: `file-${Date.now()}.txt`, content: 'content' }],
          'Test commit to nonexistent branch',
        ),
      ).rejects.toThrow();
    });

    it('should throw an error if repo does not exist', async () => {
      await expect(
        service.commit(
          GITHUB_OWNER,
          'nonexistent-repo-' + Date.now(),
          'main',
          [{ path: `file-${Date.now()}.txt`, content: 'content' }],
          'Test commit to nonexistent repo',
        ),
      ).rejects.toThrow();
    });

    it('should commit with an empty filePaths array (no changes)', async () => {
      const message = 'Test commit with no file changes ' + Date.now();
      const result = await service.commit(GITHUB_OWNER, GITHUB_REPO, 'main', [], message);
      expect(result).toHaveProperty('ref', 'refs/heads/main');
      expect(result).toHaveProperty('object');
      expect(typeof result.object.sha).toBe('string');
    });
  });

  describe('createTree', () => {
    it('should create a tree with a single blob', async () => {
      const blob = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        `tree-test-file-${Date.now()}.txt`,
        'tree test content',
      );
      const tree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, [blob]);
      expect(tree).toHaveProperty('sha');
      expect(tree).toHaveProperty('tree');
      expect(Array.isArray(tree.tree)).toBe(true);
      expect(tree.tree.some((entry: any) => entry.path === blob.path)).toBe(true);
    });

    it('should create a tree with multiple blobs', async () => {
      const blob1 = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        `tree-multi-file1-${Date.now()}.txt`,
        'multi 1',
      );
      const blob2 = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        `tree-multi-file2-${Date.now()}.txt`,
        'multi 2',
      );
      const tree = await service.createTree(GITHUB_OWNER, GITHUB_REPO, [blob1, blob2]);
      expect(tree).toHaveProperty('sha');
      expect(tree.tree.some((entry: any) => entry.path === blob1.path)).toBe(true);
      expect(tree.tree.some((entry: any) => entry.path === blob2.path)).toBe(true);
    });

    it('should throw an error if a blob sha is invalid', async () => {
      const invalidBlob = {
        path: `invalid-blob-${Date.now()}.txt`,
        mode: '100644',
        type: 'blob',
        sha: 'invalidsha123',
      };
      await expect(service.createTree(GITHUB_OWNER, GITHUB_REPO, [invalidBlob])).rejects.toThrow();
    });

    it('should throw an error if repo is invalid', async () => {
      const blob = await service.createBlob(
        GITHUB_OWNER,
        GITHUB_REPO,
        `tree-invalid-repo-file-${Date.now()}.txt`,
        'content',
      );
      await expect(
        service.createTree(GITHUB_OWNER, 'nonexistent-repo-' + Date.now(), [blob]),
      ).rejects.toThrow();
    });
  });
});
