export type FileToCommit = {
  path: string;
  content: string;
};

export type Blob = {
  path?: string;
  mode?: string;
  type?: string;
  sha?: string;
  size?: number;
  url?: string;
};